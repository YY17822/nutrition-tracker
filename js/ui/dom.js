// 畫面共用小工具
export const $ = id => document.getElementById(id);

// 使用者或 AI 輸入的文字放進 HTML 前都要經過 esc
export function esc(value) {
  return String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
// 類別顏色以深色版色碼儲存；亮色主題有對應版本時自動換用（見 css/theme.css）
export function themed(color) { return `var(--c-${color.slice(1)}, ${color})`; }

// 讀輸入框的數字；空白或負數都當成 0
export function numberOf(id) { return Math.max(0, parseFloat($(id).value) || 0); }
export function clearInputs(...ids) { ids.forEach(id => { $(id).value = ''; }); }

let toastTimer;
export function showToast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2000);
}

export function emptyState(html) {
  return `<div class="empty">${html}</div>`;
}

export function badges(options, selected, action) {
  return options.map(([value, label]) =>
    `<button type="button" class="meal-badge ${value === selected ? 'active' : ''}" data-action="${action}" data-value="${esc(value)}">${esc(label)}</button>`
  ).join('');
}
