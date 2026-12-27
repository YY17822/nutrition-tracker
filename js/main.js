// 啟動：把各頁接起來
import './ui/quick-add.js';
import './ui/photo.js';
import './ui/edit-food.js';
import './ui/edit-workout.js';
import { state, selectDate } from './state.js';
import { todayStr } from './logic/date.js';
import { startEvents } from './ui/events.js';
import { fillIcons } from './ui/icons.js';
import { initNav, switchPage, refreshPage } from './ui/nav.js';
import { loadDiet } from './ui/diet.js';
import { loadCommonFoods } from './ui/common-foods.js';
import { loadWorkout } from './ui/workout.js';
import { loadExercises } from './ui/exercises.js';
import { loadReport } from './ui/report.js';
import { loadSettings } from './ui/settings.js';
import { migrate } from './data/migrate.js';
import { startSync } from './data/sync.js';
import { startOffline } from './services/offline.js';
import { showToast } from './ui/dom.js';
import { renderAccount } from './ui/account.js';

migrate();

fillIcons();
initNav({
  diet: loadDiet,
  common: loadCommonFoods,
  workout: loadWorkout,
  exercises: loadExercises,
  report: loadReport,
  settings: loadSettings,
});
startEvents();

// App 放在背景過夜後回來，自動換到新的今天（原本就在看別天則不動）
let knownToday = todayStr();
async function checkNewDay() {
  const today = todayStr();
  if (today === knownToday) return;
  const wasOnToday = state.selectedDate === knownToday;
  knownToday = today;
  if (wasOnToday) selectDate(today);
  if (state.currentPage !== 'settings') await refreshPage();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkNewDay(); });
window.addEventListener('pageshow', checkNewDay);
setInterval(checkNewDay, 30000);

// 視窗打開時，避免觸控穿透到底層頁面（iPhone Safari）
document.querySelectorAll('.modal-overlay').forEach(overlay => {
  overlay.addEventListener('touchmove', e => {
    if (!e.target.closest('.modal-scroll')) e.preventDefault();
  }, { passive: false });
});

// 下載到新資料後更新畫面；正在輸入或拖移時先等一下，不打斷操作
function refreshWhenIdle() {
  const busy = document.activeElement?.matches('input, textarea, select') || document.querySelector('.sorting');
  if (busy) setTimeout(refreshWhenIdle, 1000); else refreshPage();
}

switchPage('diet');
startSync({ status: renderAccount, data: refreshWhenIdle });
startOffline({ onUpdate: () => showToast('有新版本，關掉 App 重開後生效') });
