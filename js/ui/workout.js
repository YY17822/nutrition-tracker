// 運動頁：月曆 → 選擇運動 → 填寫紀錄 → 當日清單
import { BODY_PARTS, GYM } from '../config.js';
import { state } from '../state.js';
import { getProfile } from '../data/settings.js';
import {
  getCategories, getGymMoves, getSwimStrokes, getAllGymLogs,
  getWorkoutLogs, addWorkoutLog, deleteWorkoutLog, getSessions, saveSession,
} from '../data/workouts.js';
import { dowOf, shortDate } from '../logic/date.js';
import { fmt } from '../logic/nutrition.js';
import { categoriesByDate, findLastRecord, formatSets, metCalories, summarizeWorkouts } from '../logic/workout.js';
import { $, esc, badges, emptyState, showToast, themed } from './dom.js';
import { on } from './events.js';
import { confirmDelete } from './confirm.js';
import { icon } from './icons.js';
import { refreshPage } from './nav.js';
import { renderCalendar } from './calendar.js';
import { createWorkoutForm } from './workout-form.js';
import { browsedMonthRange } from './date-nav.js';

const form = createWorkoutForm('workout-form', 'w');
const picked = { category: GYM, part: BODY_PARTS[0], moveId: null }; // 目前選到的運動
let data = null; // 這一頁用到的所有資料，載入後畫面都從這裡取用

async function loadData() {
  const month = browsedMonthRange();
  const [categories, moves, strokes, gymLogs, logs, sessions, monthLogs, monthSessions] = await Promise.all([
    getCategories(), getGymMoves(), getSwimStrokes(), getAllGymLogs(),
    getWorkoutLogs(state.selectedDate), getSessions(state.selectedDate),
    getWorkoutLogs(...month), getSessions(...month),
  ]);
  return { categories, moves, strokes, gymLogs, logs, sessions, monthLogs, monthSessions };
}

export async function loadWorkout() {
  const loaded = await loadData();
  return () => {
    data = loaded;
    drawCalendar();
    drawCategories();
    drawForm();
    $('session-minutes').value = data.sessions[0]?.minutes ?? '';
    drawSummary();
    drawList();
  };
}

const categoryOf = id => data.categories.find(c => c.id === id);

function drawCalendar() {
  renderCalendar('workout-calendar', categoriesByDate(data.monthLogs, data.monthSessions), data.categories);
}

function drawCategories() {
  $('workout-categories').innerHTML = data.categories.map(c => {
    const active = c.id === picked.category;
    return `<button type="button" class="category-btn ${active ? 'active' : ''}" aria-pressed="${active}" data-action="pick-category" data-id="${c.id}"
      style="--c:${themed(c.color)}"><span class="category-icon">${icon(c.id)}</span>${c.label}</button>`;
  }).join('');
}

// ─── 新增紀錄 ───
function drawForm() {
  const category = categoryOf(picked.category);
  const gym = category.id === GYM;
  const strokeNames = data.strokes.map(s => s.name);
  $('workout-form-title').textContent = `${category.label}紀錄`;
  $('gym-fields').hidden = !gym;
  $('session-card').hidden = !gym;

  // 類別沒換就不重建，保留填到一半的內容
  if (form.category?.id !== category.id) form.open(category, { strokeNames });
  else if (category.id === 'swim') form.setStrokes(strokeNames);

  const missing = gym ? !drawMoves() : category.id === 'swim' && !strokeNames.length;
  $('workout-entry').hidden = missing;
  $('workout-missing').hidden = !missing;
  $('workout-missing').textContent = `${gym ? '這個部位還沒有動作' : '還沒有泳式'}，請先到「運動種類」新增。`;
}

// 畫出部位、動作選單與上次成績；這個部位沒有動作時回傳 false
function drawMoves() {
  const moves = data.moves.filter(m => m.part === picked.part);
  $('workout-part').innerHTML = badges(BODY_PARTS.map(p => [p, p]), picked.part, 'pick-part');
  $('gym-move').hidden = !moves.length;
  if (!moves.length) return false;
  if (!moves.some(m => m.id === picked.moveId)) picked.moveId = moves[0].id;
  $('workout-move').innerHTML = moves.map(m => `<option value="${esc(m.id)}">${esc(m.name)}</option>`).join('');
  $('workout-move').value = picked.moveId;
  drawLastRecord();
  return true;
}

function drawLastRecord() {
  const last = findLastRecord(data.gymLogs, picked.moveId, state.selectedDate);
  $('last-record').classList.toggle('none', !last);
  $('last-record').innerHTML = last
    ? `上次 ${shortDate(last.date)}：${formatSets(last.sets)}${last.note ? `<br>備註：${esc(last.note)}` : ''}`
    : '這個動作還沒有之前的紀錄';
}

// ─── 當日紀錄 ───
function drawSummary() {
  const s = summarizeWorkouts(data.logs, data.sessions);
  $('workout-day').textContent = `${shortDate(state.selectedDate)}（${dowOf(state.selectedDate)}）紀錄`;
  $('workout-summary').textContent = [
    s.setCount && `${s.setCount} 組`,
    s.volume && `${fmt(s.volume).toLocaleString()} kg`,
    s.hasCalories && `約 ${s.calories} kcal`,
  ].filter(Boolean).join('・');
}

function detailOf(log, category) {
  if (log.category === GYM) return formatSets(log.sets);
  return [
    `${log.minutes} 分鐘`,
    log.distance && `${log.distance} ${category.distanceUnit || 'km'}`,
    log.elevation && `爬升 ${log.elevation} m`,
  ].filter(Boolean).join('・');
}

function drawList() {
  $('workout-edit-hint').hidden = !data.logs.length;
  if (!data.logs.length) {
    $('workout-list').innerHTML = emptyState('這天還沒有運動紀錄。選一種運動開始記錄。');
    return;
  }
  $('workout-list').innerHTML = data.logs.map(l => {
    const c = categoryOf(l.category);
    const tag = l.category === GYM ? l.part : (l.name === c.label ? '' : c.label);
    return `<div class="food-item"><div class="food-item-inner">
        <span class="color-bar" style="background:${themed(c.color)}"></span>
        <button type="button" class="row-btn" data-action="edit-workout" data-id="${esc(l.id)}"><div class="food-item-info">
          <div class="food-item-name">${esc(l.name)} <span class="field-note">${esc(tag)}</span></div>
          <div class="workout-sets">${detailOf(l, c)}</div>
          ${l.note ? `<div class="workout-note">${esc(l.note)}</div>` : ''}
        </div></button>
        <button class="food-action-btn del" data-action="delete-workout" data-id="${esc(l.id)}" data-name="${esc(l.name)}" aria-label="刪除">${icon('trash')}</button>
      </div></div>`;
  }).join('');
}

on({
  'pick-category': ({ id }) => { picked.category = id; drawCategories(); drawForm(); },
  'pick-part': ({ value }) => { picked.part = value; drawForm(); },
  'workout-move': (_, el) => { picked.moveId = el.value; drawLastRecord(); },

  'session-minutes': async (_, el) => {
    const date = state.selectedDate;
    const minutes = Math.max(0, parseFloat(el.value) || 0);
    const { weight } = await getProfile();
    await saveSession({ date, minutes, calories: metCalories(categoryOf(GYM).met, weight, minutes) });
    const loaded = await loadData();
    if (date !== state.selectedDate) return;
    data = loaded;
    drawSummary(); // 只更新摘要與月曆，不動輸入框，打字才不會中斷
    drawCalendar();
  },

  'add-workout': async () => {
    const date = state.selectedDate;
    const category = categoryOf(picked.category);
    const { fields, error } = form.read();
    if (error) { showToast(error); return; }
    const log = { date, category: category.id, ...fields };
    if (category.id === GYM) {
      const move = data.moves.find(m => m.id === picked.moveId);
      Object.assign(log, { exerciseId: move.id, name: move.name, part: move.part });
    } else {
      log.calories = metCalories(category.met, (await getProfile()).weight, log.minutes);
    }
    await addWorkoutLog(log);
    form.clear();
    showToast(`已加入：${log.name}`);
    await refreshPage();
  },
  'delete-workout': async ({ id, name }) => {
    if (!await confirmDelete({ title: `刪除「${name}」？`, message: '這筆運動紀錄刪除後無法復原。' })) return;
    await deleteWorkoutLog(id);
    showToast('已刪除');
    await refreshPage();
  },
});
