// 設定頁的「雲端同步」：登入、登出、同步狀態
import { belongsToOther, clearLocalData, getSyncStatus, syncNow } from '../data/sync.js';
import { signIn, signOut } from '../services/supabase.js';
import { $, showToast } from './dom.js';
import { on } from './events.js';
import { confirmDelete } from './confirm.js';
import { refreshPage } from './nav.js';

export function renderAccount() {
  const s = getSyncStatus();
  $('account-form').hidden = !!s.email;
  $('account-info').hidden = !s.email;
  $('account-error').hidden = !s.error;
  $('account-error').textContent = s.error || '';
  $('account-email').textContent = s.email || '';
  $('sync-status').textContent = statusText(s);
  $('sync-status').style.color = s.error ? 'var(--danger)' : '';
}

function statusText({ syncing, error, pending, lastSyncedAt }) {
  if (syncing) return '同步中⋯';
  if (error) return error;
  if (pending) return `${pending} 筆資料已存在手機，有網路時會自動上傳`;
  if (!lastSyncedAt) return '尚未同步';
  return `已同步，上次 ${new Date(lastSyncedAt).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}`;
}

on({
  'sign-in': async () => {
    const email = $('account-email-input').value.trim();
    const password = $('account-password').value;
    if (!email || !password) { showToast('請輸入 Email 和密碼'); return; }
    $('sign-in-btn').textContent = '登入中⋯';
    try {
      const { user } = await signIn(email, password);
      if (belongsToOther(user.id)) {
        const ok = await confirmDelete({
          title: '換成另一個帳號？',
          message: '這台裝置上有前一個帳號的資料，換帳號會先從這台裝置清除，還沒上傳的紀錄會消失。',
          action: '清除並登入',
        });
        if (!ok) { await signOut(); return; }
        clearLocalData();
      }
      $('account-password').value = '';
      showToast('已登入，開始同步');
      await syncNow();
    } finally {
      $('sign-in-btn').textContent = '登入';
      renderAccount();
    }
    await refreshPage();
  },
  'sign-out': async () => {
    const { pending } = getSyncStatus();
    const ok = await confirmDelete({
      title: '登出？',
      message: `資料會留在這台裝置，但不再同步。${pending ? `還有 ${pending} 筆沒上傳，下次登入會繼續。` : ''}`,
      action: '登出',
    });
    if (!ok) return;
    await signOut();
    renderAccount();
  },
  'sync-now': async () => {
    await syncNow();
    const { error, pending } = getSyncStatus();
    showToast(error ? '同步失敗，原因請看上方' : pending ? '目前沒有網路，稍後會自動上傳' : '已同步');
  },
});
