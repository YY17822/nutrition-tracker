// 事件統一從這裡分派：
//   HTML 寫 data-action="名稱"（點擊）、data-input="名稱"（輸入）、data-change="名稱"（改變）、data-submit="名稱"（送出表單）
//   各頁用 on({ 名稱(資料, 元素, 事件) {} }) 登記要做的事
import { showToast } from './dom.js';

const handlers = {};
const running = new WeakSet(); // 還在處理中的按鈕
export function on(map) { Object.assign(handlers, map); }

async function dispatch(attr, event) {
  const el = event.target.closest?.(`[data-${attr}]`);
  if (!el) return;
  const once = attr === 'action' || attr === 'submit';
  if (once && running.has(el)) return; // 連點時只處理一次，避免重複存檔
  if (once) running.add(el);
  try {
    await handlers[el.dataset[attr]](el.dataset, el, event);
  } catch (err) {
    console.error(err);
    showToast(err.message || '發生錯誤');
  } finally {
    if (once) running.delete(el);
  }
}

export function startEvents() {
  document.addEventListener('click', e => dispatch('action', e));
  document.addEventListener('input', e => dispatch('input', e));
  document.addEventListener('change', e => dispatch('change', e));
  document.addEventListener('submit', e => { e.preventDefault(); dispatch('submit', e); });
}
