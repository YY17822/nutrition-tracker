// 唯一直接碰 localStorage 的檔案。
// data/ 裡的函式都是 async，之後換成 Supabase 時，畫面程式不用改。

export function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw !== null) return JSON.parse(raw);
  } catch { /* 資料壞掉時用預設值 */ }
  return structuredClone(fallback);
}
export function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    throw new Error('儲存失敗，裝置空間可能不足');
  }
}
export function readText(key) { return localStorage.getItem(key) || ''; }
export function writeText(key, value) { localStorage.setItem(key, value); }
export function removeKey(key) { localStorage.removeItem(key); }

export function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}
