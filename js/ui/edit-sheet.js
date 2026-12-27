// 編輯視窗的外框。onSave 回傳錯誤文字就留在視窗，沒有回傳就關閉
// 點旁邊不會關閉，避免誤觸丟掉改到一半的內容
import { $, showToast } from './dom.js';
import { on } from './events.js';

let save = null;

export function openSheet({ title, html, onSave }) {
  $('edit-title').textContent = title;
  $('edit-body').innerHTML = html;
  $('edit-body').scrollTop = 0;
  save = onSave;
  $('edit-modal').classList.add('open');
}
function closeSheet() {
  save = null;
  document.activeElement?.blur?.(); // 收起手機鍵盤
  $('edit-modal').classList.remove('open');
  $('edit-body').innerHTML = '';
}

on({
  'edit-cancel': closeSheet,
  'edit-save': async () => {
    if (!save) return;
    const error = await save();
    if (error) showToast(error); else closeSheet();
  },
});
