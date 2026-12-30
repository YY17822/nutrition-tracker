// Supabase 的登入與資料存取（直接呼叫它的 API，不需要另外載入套件，離線時也不受影響）
// 登入憑證由 data/session.js 保存
import { SUPABASE_KEY, SUPABASE_SCHEMA, SUPABASE_URL } from '../config.js';
import { clearSession, getSession, saveSession } from '../data/session.js';

const TIMEOUT = 20000;

async function request(path, { token, headers, body, ...options } = {}) {
  let res;
  let text;
  try {
    res = await fetch(SUPABASE_URL + path, {
      ...options,
      headers: {
        apikey: SUPABASE_KEY,
        ...(token && { Authorization: `Bearer ${token}` }),
        ...(body && { 'Content-Type': 'application/json' }),
        ...headers,
      },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT),
    });
    text = await res.text();
  } catch {
    throw Object.assign(new Error('連不上雲端，請檢查網路'), { offline: true });
  }
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { /* 不是 JSON 就只看狀態碼 */ }
  if (!res.ok) {
    const code = data?.error_code || data?.code || '';
    throw Object.assign(new Error(explain(code, res.status) || data?.msg || data?.message || `雲端錯誤（${res.status}）`), { status: res.status, code });
  }
  return data;
}

// 常見的錯誤直接說明該怎麼處理
function explain(code, status) {
  return {
    invalid_credentials: 'Email 或密碼不正確',
    email_not_confirmed: '這個 Email 還沒完成驗證，請先到信箱點驗證信',
    over_request_rate_limit: '嘗試太多次，請過幾分鐘再試',
    PGRST106: `雲端還沒開放 ${SUPABASE_SCHEMA}，請到 Supabase 的 Data API 設定，把它加進 Exposed schemas`,
    PGRST205: '雲端找不到資料表，請先在 Supabase 執行 schema.sql',
    '42P01': '雲端找不到資料表，請先在 Supabase 執行 schema.sql',
    '42501': '雲端拒絕存取，請重新執行 schema.sql 設定權限',
  }[code] || (status === 429 ? '嘗試太多次，請過幾分鐘再試' : status >= 500 ? '雲端暫時無法使用，稍後會自動再試' : '');
}

// ─── 登入 ───
const toSession = data => ({
  access_token: data.access_token,
  refresh_token: data.refresh_token,
  expires_at: Date.now() + data.expires_in * 1000,
  user: { id: data.user.id, email: data.user.email },
});
// 只回傳憑證，由呼叫的地方確認後再用 saveSession 保存，保存後才算登入
export async function signIn(email, password) {
  return toSession(await request('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password } }));
}
export async function signOut() {
  const session = getSession();
  clearSession();
  // 通知雲端讓憑證失效；沒網路也照樣登出
  if (session) await request('/auth/v1/logout?scope=local', { method: 'POST', token: session.access_token }).catch(() => {});
}

const cancelled = () => Object.assign(new Error('尚未登入'), { cancelled: true });
let refreshing = null; // 同時間只更新一次憑證
function refresh(session) {
  refreshing ??= request('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: session.refresh_token } })
    .then(data => {
      if (!getSession()) throw cancelled(); // 更新途中已經登出
      const next = toSession(data);
      saveSession(next);
      return next;
    })
    .catch(err => {
      if ([400, 401, 403].includes(err.status)) {
        clearSession();
        throw new Error('登入已過期，請重新登入');
      }
      throw err;
    })
    .finally(() => { refreshing = null; });
  return refreshing;
}

// ─── 資料 ───
async function rest(path, options = {}) {
  let session = getSession();
  if (!session) throw cancelled();
  if (session.expires_at - Date.now() < 60000) session = await refresh(session);
  const call = token => request('/rest/v1/' + path, {
    ...options, token,
    headers: { 'Accept-Profile': SUPABASE_SCHEMA, 'Content-Profile': SUPABASE_SCHEMA, ...options.headers },
  });
  try {
    return await call(session.access_token);
  } catch (err) {
    if (err.status !== 401) throw err;
    return call((await refresh(session)).access_token);
  }
}
// 有就更新、沒有就新增
export function upsert(table, conflict, rows) {
  return rest(`${table}?on_conflict=${conflict}`, {
    method: 'POST', body: rows, headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
  });
}
// 取得 synced_at 之後有變動的資料，由舊到新
export function fetchChanges(table, since, limit) {
  const filter = since ? `&synced_at=gt.${encodeURIComponent(since)}` : '';
  return rest(`${table}?select=*${filter}&order=synced_at.asc&limit=${limit}`);
}
