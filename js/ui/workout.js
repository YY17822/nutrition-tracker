// 運動頁：月曆 → 選擇運動 → 填寫紀錄 → 當日清單
import { BODY_PARTS, GYM } from '../config.js';
import { state } from '../state.js';
import { getProfile } from '../data/settings.js';
import {
  getCategories, getGymMoves, getSwimStrokes, getLastRecord,
  getWorkoutLogs, addWorkoutLog, deleteWorkoutLog, getSessions, saveSession,
} from '../data/workouts.js';
import { dowOf, shortDate } from '../logic/date.js';
import { fmt } from '../logic/nutrition.js';
import { categoriesByDate, formatSets, metCalories, parseDraftSets, summarizeWorkouts } from '../logic/workout.js';
import { $, esc, badges, clearInputs, emptyState, numberOf, showToast, themed } from './dom.js';
import { on } from './events.js';
import { confirmDelete } from './confirm.js';
import { icon } from './icons.js';
import { renderCalendar } from './calendar.js';
import { browsedMonthRange } from './date-nav.js';

const blankSet = () => ({ weight: '', reps: '' });
// 尚未送出的選擇與輸入
const draft = { category: GYM, part: BODY_PARTS[0], moveId: null, sets: [blankSet()], strokes: new Set() };
let categories = [];

export async function renderWorkout() {
  const [cats, logs, sessions] = await Promise.all([
    getCategories(), getWorkoutLogs(state.selectedDate), getSessions(state.selectedDate),
  ]);
  categories = cats;
  await renderMonth();
  renderCategories();
  await renderForm();
  $('session-minutes').value = sessions[0]?.minutes ?? '';
  renderSummary(logs, sessions);
  renderList(logs);
}

async function renderMonth() {
  const month = browsedMonthRange();
  const [logs, sessions] = await Promise.all([getWorkoutLogs(...month), getSessions(...month)]);
  renderCalendar('workout-calendar', categoriesByDate(logs, sessions), categories);
}

const currentCategory = () => categories.find(c => c.id === draft.category);

function renderCategories() {
  $('workout-categories').innerHTML = categories.map(c => {
    const active = c.id === draft.category;
    return `<button type="button" class="category-btn ${active ? 'active' : ''}" aria-pressed="${active}" data-action="pick-category" data-id="${c.id}"
      style="--c:${themed(c.color)}"><span class="category-icon">${icon(c.id)}</span>${c.label}</button>`;
  }).join('');
}

async function renderForm() {
  const c = currentCategory();
  const gym = c.id === GYM;
  $('workout-form-title').textContent = `${c.label}紀錄`;
  $('gym-fields').hidden = !gym;
  $('other-fields').hidden = gym;
  $('session-card').hidden = !gym;
  if (gym) await renderGymForm(); else await renderOtherForm(c);
}

async function renderGymForm() {
  $('workout-part').innerHTML = badges(BODY_PARTS.map(p => [p, p]), draft.part, 'pick-part');
  const moves = (await getGymMoves()).filter(m => m.part === draft.part);
  const has = moves.length > 0;
  $('workout-move').hidden = $('gym-sets').hidden = $('workout-submit').hidden = !has;
  $('workout-no-move').hidden = has;
  if (!has) { draft.moveId = null; return; }
  if (!moves.some(m => m.id === draft.moveId)) draft.moveId = moves[0].id;
  $('workout-move').innerHTML = options(moves);
  $('workout-move').value = draft.moveId;
  renderSets();
  await renderLastRecord();
}

async function renderOtherForm(c) {
  const swim = c.id === 'swim';
  $('w-stroke-group').hidden = !swim;
  $('w-name-group').hidden = !c.nameLabel;
  $('w-distance-group').hidden = !c.distanceUnit;
  $('w-elevation-group').hidden = !c.elevation;
  $('w-name-label').textContent = c.nameLabel || '';
  $('w-name').placeholder = c.namePlaceholder || '';
  $('w-distance-label').textContent = `距離 ${c.distanceUnit || ''}`;
  $('workout-submit').hidden = false;
  if (swim) {
    const strokes = await getSwimStrokes();
    renderStrokes(strokes);
    $('workout-submit').hidden = !strokes.length;
    $('workout-no-stroke').hidden = strokes.length > 0;
  }
}

function renderStrokes(strokes) {
  $('w-strokes').innerHTML = strokes.map(s => {
    const active = draft.strokes.has(s.id);
    return `<button type="button" class="meal-badge ${active ? 'active' : ''}" aria-pressed="${active}" data-action="toggle-stroke" data-id="${esc(s.id)}">${esc(s.name)}</button>`;
  }).join('');
}

function options(items) {
  return items.map(i => `<option value="${esc(i.id)}">${esc(i.name)}</option>`).join('');
}

async function renderLastRecord() {
  const last = await getLastRecord(draft.moveId, state.selectedDate);
  $('last-record').classList.toggle('none', !last);
  $('last-record').innerHTML = last
    ? `上次 ${shortDate(last.date)}：${formatSets(last.sets)}${last.note ? `<br>備註：${esc(last.note)}` : ''}`
    : '這個動作還沒有之前的紀錄';
}

function renderSets() {
  $('set-rows').innerHTML = draft.sets.map((s, i) => `<div class="set-row">
      <span class="set-no">${i + 1}</span>
      <input class="form-input" type="number" inputmode="decimal" min="0" step="0.5" placeholder="徒手免填" aria-label="第 ${i + 1} 組重量" value="${esc(s.weight)}" data-input="set-field" data-index="${i}" data-field="weight">
      <input class="form-input" type="number" inputmode="numeric" min="1" step="1" placeholder="次數" aria-label="第 ${i + 1} 組次數" value="${esc(s.reps)}" data-input="set-field" data-index="${i}" data-field="reps">
      <button type="button" class="food-action-btn" data-action="remove-set" data-index="${i}" aria-label="移除第 ${i + 1} 組" ${draft.sets.length === 1 ? 'disabled' : ''}>${icon('close')}</button>
    </div>`).join('');
}

function renderSummary(logs, sessions) {
  const s = summarizeWorkouts(logs, sessions);
  $('workout-day').textContent = `${shortDate(state.selectedDate)}（${dowOf(state.selectedDate)}）紀錄`;
  $('workout-summary').textContent = [
    s.setCount && `${s.setCount} 組`,
    s.volume && `${fmt(s.volume).toLocaleString()} kg`,
    s.hasCalories && `約 ${s.calories} kcal`,
  ].filter(Boolean).join('・');
}

function detailOf(log, c) {
  if (log.category === GYM) return formatSets(log.sets);
  return [
    `${log.minutes} 分鐘`,
    log.distance && `${log.distance} ${c.distanceUnit || 'km'}`,
    log.elevation && `爬升 ${log.elevation} m`,
  ].filter(Boolean).join('・');
}

function renderList(logs) {
  if (!logs.length) {
    $('workout-list').innerHTML = emptyState('這天還沒有運動紀錄。選一種運動開始記錄。');
    return;
  }
  $('workout-list').innerHTML = logs.map(l => {
    const c = categories.find(x => x.id === l.category);
    const tag = l.category === GYM ? l.part : (l.name === c.label ? '' : c.label);
    return `<div class="food-item"><div class="food-item-inner">
        <span class="color-bar" style="background:${themed(c.color)}"></span>
        <div class="food-item-info">
          <div class="food-item-name">${esc(l.name)} <span class="field-note">${esc(tag)}</span></div>
          <div class="workout-sets">${detailOf(l, c)}</div>
          ${l.note ? `<div class="workout-note">${esc(l.note)}</div>` : ''}
        </div>
        <button class="food-action-btn del" data-action="delete-workout" data-id="${esc(l.id)}" data-name="${esc(l.name)}" aria-label="刪除">${icon('trash')}</button>
      </div></div>`;
  }).join('');
}

// 依目前類別整理出要存的內容；有缺漏時回傳 { error }
async function buildLog(c) {
  if (c.id === GYM) {
    const move = (await getGymMoves()).find(m => m.id === draft.moveId);
    if (!move) return { error: '請先選擇動作' };
    const { sets, error } = parseDraftSets(draft.sets);
    return error ? { error } : { log: { exerciseId: move.id, name: move.name, part: move.part, sets } };
  }
  let name = c.label;
  let strokes;
  if (c.id === 'swim') {
    strokes = (await getSwimStrokes()).filter(s => draft.strokes.has(s.id)).map(s => s.name);
    if (!strokes.length) return { error: '請至少選一種泳式' };
    name = strokes.join('、');
  }
  if (c.nameLabel) name = $('w-name').value.trim();
  if (!name) return { error: `請輸入${c.nameLabel}` };
  const minutes = numberOf('w-minutes');
  if (minutes <= 0) return { error: '請輸入運動時間' };
  const optional = (enabled, id) => (enabled && numberOf(id) > 0 ? numberOf(id) : null);
  const { weight } = await getProfile();
  return {
    log: {
      name, minutes, ...(strokes && { strokes }),
      distance: optional(c.distanceUnit, 'w-distance'),
      elevation: optional(c.elevation, 'w-elevation'),
      calories: metCalories(c.met, weight, minutes),
    },
  };
}

on({
  'pick-category': ({ id }) => {
    // 不同類別的距離單位不同，切換時清掉避免填錯
    if (id !== draft.category) clearInputs('w-name', 'w-minutes', 'w-distance', 'w-elevation', 'w-note');
    draft.category = id;
    renderCategories();
    return renderForm();
  },
  'pick-part': ({ value }) => { draft.part = value; return renderGymForm(); },
  'toggle-stroke': async ({ id }) => {
    if (!draft.strokes.delete(id)) draft.strokes.add(id);
    renderStrokes(await getSwimStrokes());
  },
  'workout-move': (_, el) => { draft.moveId = el.value; return renderLastRecord(); },
  'set-field': ({ index, field }, el) => { draft.sets[index][field] = el.value; },
  'copy-set': () => { draft.sets.push({ ...draft.sets.at(-1) }); renderSets(); },
  'remove-set': ({ index }) => { draft.sets.splice(Number(index), 1); renderSets(); },

  'session-minutes': async (_, el) => {
    const date = state.selectedDate;
    const minutes = Math.max(0, parseFloat(el.value) || 0);
    const { weight } = await getProfile();
    const { met } = categories.find(c => c.id === GYM);
    await saveSession({ date, minutes, calories: metCalories(met, weight, minutes) });
    // 只更新月曆與摘要，避免打字到一半輸入框被重畫
    renderSummary(await getWorkoutLogs(date), await getSessions(date));
    await renderMonth();
  },

  'add-workout': async () => {
    const { log, error } = await buildLog(currentCategory());
    if (error) { showToast(error); return; }
    await addWorkoutLog({ date: state.selectedDate, category: draft.category, ...log, note: $('w-note').value.trim() });
    draft.sets = [blankSet()];
    draft.strokes.clear();
    clearInputs('w-name', 'w-minutes', 'w-distance', 'w-elevation', 'w-note');
    showToast(`已加入：${log.name}`);
    await renderWorkout();
  },
  'delete-workout': async ({ id, name }) => {
    if (!await confirmDelete({ title: `刪除「${name}」？`, message: '這筆運動紀錄刪除後無法復原。' })) return;
    await deleteWorkoutLog(id);
    showToast('已刪除');
    await renderWorkout();
  },
});
