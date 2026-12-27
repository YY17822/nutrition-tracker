// 事件統一從這裡分派：
//   HTML 寫 data-action="名稱"（點擊）、data-input="名稱"（輸入）、data-change="名稱"（改變）
//   各頁用 on({ 名稱(資料, 元素, 事件) {} }) 登記要做的事
import { showToast } from './dom.js';

const handlers = {};
export function on(map) { Object.assign(handlers, map); }

async function dispatch(attr, event) {
  const el = event.target.closest?.(`[data-${attr}]`);
  if (!el) return;
  try {
    await handlers[el.dataset[attr]](el.dataset, el, event);
  } catch (err) {
    console.error(err);
    showToast('⚠️ ' + (err.message || '發生錯誤'));
  }
}

export function startEvents() {
  document.addEventListener('click', e => dispatch('action', e));
  document.addEventListener('input', e => dispatch('input', e));
  document.addEventListener('change', e => dispatch('change', e));
}
