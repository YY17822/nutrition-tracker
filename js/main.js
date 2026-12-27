// 啟動：把各頁接起來
import './app-icon.js';
import './ui/quick-add.js';
import './ui/photo.js';
import './ui/edit-food.js';
import './ui/edit-workout.js';
import { state, selectDate } from './state.js';
import { todayStr } from './logic/date.js';
import { startEvents } from './ui/events.js';
import { fillIcons } from './ui/icons.js';
import { initNav, switchPage, refreshPage } from './ui/nav.js';
import { renderDiet } from './ui/diet.js';
import { renderCommonFoods } from './ui/common-foods.js';
import { renderWorkout } from './ui/workout.js';
import { renderExercises } from './ui/exercises.js';
import { renderReport } from './ui/report.js';
import { renderSettings } from './ui/settings.js';
import { migrateWorkouts } from './data/migrate.js';

migrateWorkouts();

fillIcons();
initNav({
  diet: renderDiet,
  common: renderCommonFoods,
  workout: renderWorkout,
  exercises: renderExercises,
  report: renderReport,
  settings: renderSettings,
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

switchPage('diet');
