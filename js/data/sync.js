// 手機與雲端同步：先下載別台裝置的變動，再上傳這台還沒上傳的。
// 同一筆兩邊都改過時，較晚修改的為準（雲端也有同樣的規則，見 schema.sql）
import { fetchChanges, upsert } from '../services/supabase.js';
import { getSession } from './session.js';
import { read, write } from './storage.js';
import { TABLES, onLocalChange } from './tables.js';

const PAGE = 500;
const OVERLAP = 10000; // 每次多抓前 10 秒，避免漏掉同時寫入的資料
const WAIT = 2000;     // 修改後等 2 秒再上傳，連續輸入只送一次

// owner：手機上的資料屬於哪個帳號；cursors：每張表下載到哪裡；joined：是否完整下載過
const getState = () => ({ owner: null, cursors: {}, joined: false, lastSyncedAt: null, ...read('sync_state', {}) });
const patchState = changes => write('sync_state', { ...getState(), ...changes });

let running = null;
let again = false;
let timer = null;
let error = null;
let onStatus = () => {};
let onData = () => {};

// status：同步狀態改變時執行；data：下載到新資料、畫面需要更新時執行
export function startSync({ status, data }) {
  onStatus = status;
  onData = data;
  onLocalChange(() => { if (getSession()) schedule(WAIT); });
  window.addEventListener('online', () => syncNow());
  document.addEventListener('visibilitychange', () => { if (!document.hidden) syncNow(); });
  setInterval(() => { if (!document.hidden && pendingCount()) syncNow(); }, 60000); // 上次沒成功的定時重試
  syncNow();
}
function schedule(ms) {
  clearTimeout(timer);
  timer = setTimeout(syncNow, ms);
}

const pendingCount = () => TABLES.reduce((n, t) => n + t.pending().length, 0);
export function getSyncStatus() {
  return {
    email: getSession()?.user.email || null,
    syncing: !!running, error, pending: pendingCount(), lastSyncedAt: getState().lastSyncedAt,
  };
}

// 這台裝置的資料是否屬於另一個帳號
export function belongsToOther(userId) {
  const { owner } = getState();
  return !!owner && owner !== userId;
}
export function clearLocalData() {
  TABLES.forEach(t => t.clear());
  write('sync_state', {});
}

export function syncNow() {
  // 保險：資料屬於別的帳號時絕不同步，避免混在一起
  if (!getSession() || belongsToOther(getSession().user.id)) return Promise.resolve();
  if (running) { again = true; return running; }
  clearTimeout(timer);
  running = run().finally(() => {
    running = null;
    onStatus();
    if (again) { again = false; schedule(0); }
  });
  onStatus();
  return running;
}

async function run() {
  const userId = getSession().user.id;
  let changed = false;
  try {
    if (!getState().owner) patchState({ owner: userId, cursors: {} });
    // 第一次加入帳號的裝置，設定和清單以雲端為準，不會被這台的舊資料蓋掉；
    // 只有這台才有的紀錄照樣會上傳
    const cloudFirst = !getState().joined;
    for (const table of TABLES) changed = await download(table, cloudFirst) || changed;
    patchState({ joined: true });
    const rejected = [];
    for (const table of TABLES) rejected.push(...await upload(table, userId));
    if (rejected.length) throw new Error(`有 ${rejected.length} 筆資料無法上傳（${rejected[0].message}），其他資料已同步`);
    error = null;
    patchState({ lastSyncedAt: new Date().toISOString() });
  } catch (err) {
    const normal = err.offline || err.cancelled; // 沒網路或同步到一半登出，不當成錯誤
    error = normal ? null : err.message;
    if (!normal) console.error(err);
  }
  if (changed) onData();
}

async function download(table, cloudFirst) {
  let cursor = getState().cursors[table.name];
  let since = cursor && new Date(Date.parse(cursor) - OVERLAP).toISOString();
  let changed = false;
  let rows;
  do {
    rows = await fetchChanges(table.name, since, PAGE);
    if (!rows.length) break;
    changed = table.applyRemote(rows, cloudFirst) || changed;
    since = rows.at(-1).synced_at;
    patchState({ cursors: { ...getState().cursors, [table.name]: since } });
  } while (rows.length === PAGE);
  return changed;
}

// 回傳內容不合規定、被雲端拒絕的錯誤；其他錯誤（沒網路、設定沒開好）直接丟出
async function upload(table, userId) {
  const rejected = [];
  const send = async rows => {
    try {
      await upsert(table.name, table.conflict, rows.map(r => ({ user_id: userId, ...table.forUpload(r) })));
      table.markUploaded(rows);
    } catch (err) {
      if (err.status !== 400) throw err;
      // 整批裡只要有一筆有問題就會全部退回，改成逐筆送，不讓它卡住其他資料
      if (rows.length === 1) rejected.push(err);
      else for (const row of rows) await send([row]);
    }
  };
  const pending = table.pending();
  for (let i = 0; i < pending.length; i += PAGE) await send(pending.slice(i, i + PAGE));
  return rejected;
}
