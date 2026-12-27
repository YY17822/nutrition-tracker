// 刪除前的確認視窗。用法：if (!await confirmDelete({ title, message })) return;
import { $ } from './dom.js';
import { on } from './events.js';

let resolveCurrent = null;
let returnFocusTo = null;

export function confirmDelete({ title, message = '', action = '刪除' }) {
  answer(false); // 若前一個還開著，視為取消
  $('confirm-title').textContent = title;
  $('confirm-message').textContent = message;
  $('confirm-yes').textContent = action;
  returnFocusTo = document.activeElement;
  $('confirm-modal').classList.add('open');
  $('confirm-no').focus({ preventScroll: true });
  return new Promise(resolve => { resolveCurrent = resolve; });
}

function answer(value) {
  if (!resolveCurrent) return;
  const resolve = resolveCurrent;
  resolveCurrent = null;
  $('confirm-modal').classList.remove('open');
  returnFocusTo?.focus?.({ preventScroll: true });
  resolve(value);
}

on({
  'confirm-yes': () => answer(true),
  'confirm-no': () => answer(false),
  'confirm-backdrop': (_, el, e) => { if (e.target === el) answer(false); },
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') answer(false); });
