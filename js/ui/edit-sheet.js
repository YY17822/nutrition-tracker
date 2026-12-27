// 從底部滑出的視窗外框，編輯紀錄與拍照辨識共用
// onSave：按「儲存」時執行，回傳錯誤文字就留在視窗；不給 onSave 就不顯示「儲存」
// onClose：視窗關閉時執行
// 點旁邊不會關閉，避免誤觸丟掉改到一半的內容
import { $, showToast } from './dom.js';
import { on } from './events.js';

let save = null;
let closed = null;

export function openSheet({ title, html, onSave = null, onClose = null }) {
  $('edit-title').textContent = title;
  $('edit-body').innerHTML = html;
  $('edit-body').scrollTop = 0;
  save = onSave;
  closed = onClose;
  $('edit-save').style.visibility = onSave ? '' : 'hidden';
  $('edit-modal').classList.add('open');
}
export function closeSheet() {
  const notify = closed;
  save = closed = null;
  document.activeElement?.blur?.(); // 收起手機鍵盤
  $('edit-modal').classList.remove('open');
  $('edit-body').innerHTML = '';
  notify?.();
}

on({
  'edit-cancel': () => closeSheet(),
  'edit-save': async () => {
    if (!save) return;
    const error = await save();
    if (error) showToast(error); else closeSheet();
  },
});
