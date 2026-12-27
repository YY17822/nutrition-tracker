export const DOWS = ['日', '一', '二', '三', '四', '五', '六'];

const pad = n => String(n).padStart(2, '0');

export function toDateStr(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export function todayStr() { return toDateStr(new Date()); }

export function monthDates(year, month) {
  const count = new Date(year, month + 1, 0).getDate();
  return Array.from({ length: count }, (_, i) => toDateStr(new Date(year, month, i + 1)));
}
export function lastNDates(n) {
  return Array.from({ length: n }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (n - 1 - i));
    return toDateStr(d);
  });
}
export function dowOf(dateStr) { return DOWS[new Date(dateStr + 'T12:00:00').getDay()]; }
export function shortDate(dateStr) {
  const [, m, d] = dateStr.split('-').map(Number);
  return `${m}/${d}`;
}
