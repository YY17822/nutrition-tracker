// 啟用離線快取（sw.js），並在有新版時更新
export function startOffline({ onUpdate }) {
  if (!('serviceWorker' in navigator)) return;
  let touched = false; // 使用者開始操作後就不自動重新整理
  ['pointerdown', 'keydown'].forEach(type => addEventListener(type, () => { touched = true; }, { once: true }));

  const hadApp = !!navigator.serviceWorker.controller;
  const check = () => navigator.serviceWorker.controller?.postMessage('check-update');
  navigator.serviceWorker.addEventListener('message', e => {
    if (e.data !== 'updated') return;
    if (touched) onUpdate(); else location.reload();
  });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(console.error);
  if (hadApp) check();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
}
