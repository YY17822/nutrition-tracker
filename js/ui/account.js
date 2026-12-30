// 登入畫面，以及設定頁的「雲端同步」（狀態、登出）
import { belongsToOther, clearLocalData, getSyncStatus, syncNow } from '../data/sync.js';
import { saveSession } from '../data/session.js';
import { signIn, signOut } from '../services/supabase.js';
import { $, showToast } from './dom.js';
import { on } from './events.js';
import { confirmDelete } from './confirm.js';
import { switchPage } from './nav.js';

let loginError = '';

// 切換登入畫面與 App，並更新設定頁的同步狀態
export function renderAccount() {
  const s = getSyncStatus();
  document.documentElement.toggleAttribute('data-signed-in', !!s.email);
  if (!s.email) {
    const message = loginError || s.error || ''; // s.error：例如登入已過期
    $('login-error').textContent = message;
    $('login-error').hidden = !message;
    return;
  }
  $('account-email').textContent = s.email;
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

// 這台裝置有別的帳號的資料時，確認後清除；回傳 false 就不登入
async function confirmSwitch() {
  const ok = await confirmDelete({
    title: '換成另一個帳號？',
    message: '這台裝置上有前一個帳號的資料，換帳號會先從這台裝置清除，還沒上傳的紀錄會消失。',
    action: '清除並登入',
  });
  if (ok) clearLocalData();
  return ok;
}

on({
  'sign-in': async () => {
    const email = $('login-email').value.trim();
    const password = $('login-password').value;
    loginError = email && password ? '' : '請輸入 Email 和密碼';
    renderAccount();
    if (loginError) return;
    $('login-btn').textContent = '登入中⋯';
    try {
      const session = await signIn(email, password);
      if (belongsToOther(session.user.id) && !await confirmSwitch()) return;
      saveSession(session);
      $('login-password').value = '';
      document.activeElement?.blur?.(); // 收起手機鍵盤
      renderAccount();
      await switchPage('diet');
      syncNow(); // 在背景同步，不用等它完成
    } catch (err) {
      loginError = err.message;
      renderAccount();
    } finally {
      $('login-btn').textContent = '登入';
    }
  },
  'sign-out': async () => {
    const { pending } = getSyncStatus();
    const ok = await confirmDelete({
      title: '登出？',
      message: `會回到登入畫面。${pending ? `還有 ${pending} 筆沒上傳，會留在這台裝置，下次登入再繼續。` : '紀錄都已備份到雲端。'}`,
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
