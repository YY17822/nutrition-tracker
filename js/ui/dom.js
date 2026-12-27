// 畫面共用小工具
export const $ = id => document.getElementById(id);

// 使用者或 AI 輸入的文字放進 HTML 前都要經過 esc
export function esc(value) {
  return String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
export function numberOf(id) { return parseFloat($(id).value) || 0; }
export function clearInputs(...ids) { ids.forEach(id => { $(id).value = ''; }); }

let toastTimer;
export function showToast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2000);
}

export function emptyState(icon, html) {
  return `<div class="empty"><div class="empty-icon">${icon}</div><div class="empty-text">${html}</div></div>`;
}

export function badges(options, selected, action) {
  return options.map(([value, label]) =>
    `<button type="button" class="meal-badge ${value === selected ? 'active' : ''}" data-action="${action}" data-value="${esc(value)}">${esc(label)}</button>`
  ).join('');
}
