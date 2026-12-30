// 手機上的資料表。App 一律先讀寫這裡，所以沒有網路也能記錄；sync.js 再和雲端同步。
// 每列除了自己的欄位，還有：
//   updated_at 最後修改時間、is_deleted 已刪除、_dirty 還沒上傳（只存在手機）
import { CATEGORIES, DEFAULT_COMMON_FOODS, DEFAULT_GOALS, DEFAULT_GYM_MOVES, DEFAULT_PROFILE, DEFAULT_SWIM_STROKES } from '../config.js';
import { read, write, removeKey } from './storage.js';

// 預設資料用很早的時間，任何實際的修改都會比它新
const OLDEST = Date.UTC(2000, 0, 1);
export const oldestTime = (i = 0) => new Date(OLDEST + i * 1000).toISOString();

let notify = () => {};
export function onLocalChange(fn) { notify = fn; }

function createTable(name, { key = 'id', conflict = 'user_id,id', order = 'created_at', columns, defaults = [], toRemote = r => r, fromRemote = r => r }) {
  const seeds = () => defaults.map((row, i) => ({
    created_at: oldestTime(i), ...row, updated_at: oldestTime(), is_deleted: false, _dirty: true,
  }));
  const load = () => read(name, null) ?? seeds();
  const save = rows => write(name, rows);

  // 修改時間一定比上一版晚，即使手機時鐘往回調
  function stamp(previous) {
    const now = Date.now();
    return new Date(previous ? Math.max(now, Date.parse(previous.updated_at) + 1) : now).toISOString();
  }
  function change(id, build) {
    const rows = load();
    const i = rows.findIndex(r => r[key] === id);
    const next = { created_at: new Date().toISOString(), ...rows[i], ...build(rows[i]), updated_at: stamp(rows[i]), _dirty: true };
    if (i < 0) rows.push(next); else rows[i] = next;
    save(rows);
    notify();
    return next;
  }

  return {
    name, conflict,
    all: () => load().filter(r => !r.is_deleted).sort((a, b) => (a[order] > b[order]) - (a[order] < b[order])),
    findDeleted: test => load().find(r => r.is_deleted && test(r)),
    put: row => change(row[key], () => ({ ...row, is_deleted: false })),
    remove(id) { if (load().some(r => r[key] === id)) change(id, () => ({ is_deleted: true })); },

    // ─── 給 sync.js 用 ───
    pending: () => load().filter(r => r._dirty),
    forUpload: row => {
      const remote = toRemote(row);
      return Object.fromEntries([...columns, 'updated_at', 'is_deleted'].map(c => [c, remote[c] ?? null]));
    },
    // 上傳期間又被改過的列（時間不同）維持待上傳
    markUploaded(uploaded) {
      const times = new Map(uploaded.map(r => [r[key], r.updated_at]));
      save(load().map(r => (times.get(r[key]) === r.updated_at ? { ...r, _dirty: false } : r)));
    },
    // 套用雲端的資料，較晚修改的為準；回傳畫面是否需要更新
    // cloudFirst：同一筆一律以雲端為準（這台裝置第一次加入帳號時）
    applyRemote(remoteRows, cloudFirst = false) {
      const rows = load();
      let changed = false;
      for (const remote of remoteRows) {
        const iso = c => (remote[c] ? new Date(remote[c]).toISOString() : undefined);
        const row = fromRemote({
          ...Object.fromEntries(columns.map(c => [c, remote[c]])),
          ...(remote.created_at && { created_at: iso('created_at') }),
          updated_at: iso('updated_at'), is_deleted: remote.is_deleted, _dirty: false,
        });
        const i = rows.findIndex(r => r[key] === row[key]);
        const local = rows[i];
        if (!cloudFirst && local?._dirty && local.updated_at > row.updated_at) continue; // 手機的比較新，等上傳
        if (local?.updated_at !== row.updated_at) changed = true;
        if (i < 0) rows.push(row); else rows[i] = row;
      }
      save(rows);
      return changed;
    },
    clear: () => removeKey(name),
  };
}

// ─── 各資料表。columns 對應 supabase/schema.sql 的欄位 ───
export const settingsTable = createTable('user_settings', {
  conflict: 'user_id',
  columns: ['protein_goal', 'carbs_goal', 'fat_goal', 'height', 'weight', 'age', 'activity', 'category_colors'],
  defaults: [{
    id: 'me',
    protein_goal: DEFAULT_GOALS.protein, carbs_goal: DEFAULT_GOALS.carbs, fat_goal: DEFAULT_GOALS.fat,
    ...DEFAULT_PROFILE, category_colors: {},
  }],
  fromRemote: row => ({ ...row, id: 'me' }), // 每人只有一列，手機上固定叫 me
});
export const commonFoodsTable = createTable('common_foods', {
  order: 'sort_order',
  columns: ['id', 'name', 'protein', 'carbs', 'fat', 'sort_order'],
  defaults: DEFAULT_COMMON_FOODS.map((f, i) => ({ ...f, sort_order: i })),
});
export const foodLogsTable = createTable('food_logs', {
  columns: ['id', 'date', 'meal', 'name', 'protein', 'carbs', 'fat', 'calories', 'created_at'],
});
export const gymMovesTable = createTable('gym_moves', {
  columns: ['id', 'name', 'part', 'created_at'],
  defaults: DEFAULT_GYM_MOVES,
});
export const swimStrokesTable = createTable('swim_strokes', {
  columns: ['id', 'name', 'created_at'],
  defaults: DEFAULT_SWIM_STROKES,
});

// 雲端的距離一律是公尺；手機上用該類別顯示的單位
const metersPerUnit = category => (CATEGORIES.find(c => c.id === category)?.distanceUnit === 'm' ? 1 : 1000);
const round = n => Math.round(n * 1000) / 1000;
export const workoutLogsTable = createTable('workout_logs', {
  columns: ['id', 'date', 'category', 'name', 'move_id', 'part', 'sets', 'strokes', 'minutes', 'distance_m', 'elevation', 'calories', 'note', 'created_at'],
  toRemote: ({ exerciseId, distance, ...row }) => ({
    ...row, move_id: exerciseId, note: row.note || '',
    distance_m: distance ? round(distance * metersPerUnit(row.category)) : null,
  }),
  fromRemote: ({ move_id, distance_m, ...row }) => ({
    ...row, exerciseId: move_id,
    distance: distance_m ? round(distance_m / metersPerUnit(row.category)) : null,
  }),
});
export const workoutSessionsTable = createTable('workout_sessions', {
  key: 'date', conflict: 'user_id,date', order: 'date',
  columns: ['date', 'minutes', 'calories'],
});

export const TABLES = [
  settingsTable, commonFoodsTable, foodLogsTable, gymMovesTable, swimStrokesTable, workoutLogsTable, workoutSessionsTable,
];
