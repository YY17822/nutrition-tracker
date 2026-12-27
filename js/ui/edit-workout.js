// 編輯一筆運動紀錄。欄位依類別而不同，類別本身不能改
import { BODY_PARTS, GYM } from '../config.js';
import { getCategories, getGymMoves, getSwimStrokes, getWorkoutLog, updateWorkoutLog } from '../data/workouts.js';
import { shortDate } from '../logic/date.js';
import { parseDraftSets } from '../logic/workout.js';
import { $, esc, numberOf, showToast } from './dom.js';
import { on } from './events.js';
import { openSheet } from './edit-sheet.js';
import { refreshPage } from './nav.js';
import { createSetEditor } from './set-editor.js';

const setEditor = createSetEditor('e-sets');
let log = null;
let category = null;
let moves = [];
let strokes = []; // [{ name, on }]

on({
  'edit-workout': async ({ id }) => {
    log = await getWorkoutLog(id);
    if (!log) return;
    category = (await getCategories()).find(c => c.id === log.category);
    const gym = category.id === GYM;
    const fields = gym ? await gymFields() : await otherFields();
    openSheet({
      title: `編輯${category.label}`,
      html: `${fields}
        <div class="form-group"><label class="form-label" for="e-note">備註</label>
          <textarea class="form-input note-input" id="e-note" rows="2" maxlength="200" placeholder="選填">${esc(log.note || '')}</textarea></div>
        <div class="form-group"><label class="form-label" for="e-date">日期</label>
          <input class="form-input" id="e-date" type="date" value="${log.date}"></div>`,
      onSave: saveWorkout,
    });
    if (gym) setEditor.reset(log.sets);
    if (category.id === 'swim') renderStrokes();
  },
  'edit-stroke': ({ index }) => { strokes[index].on = !strokes[index].on; renderStrokes(); },
});

async function gymFields() {
  moves = await getGymMoves();
  const option = (id, name) => `<option value="${esc(id)}" ${id === log.exerciseId ? 'selected' : ''}>${esc(name)}</option>`;
  const deleted = !moves.some(m => m.id === log.exerciseId);
  return `<div class="form-group"><label class="form-label" for="e-move">動作</label>
      <select class="activity-select" id="e-move">
        ${deleted ? option(log.exerciseId, `${log.name}（已從動作清單刪除）`) : ''}
        ${BODY_PARTS.map(p => [p, moves.filter(m => m.part === p)]).filter(([, list]) => list.length)
          .map(([p, list]) => `<optgroup label="${p}">${list.map(m => option(m.id, m.name)).join('')}</optgroup>`).join('')}
      </select></div>
    <div class="set-row set-head"><span></span><span>重量 kg</span><span>次數</span><span></span></div>
    <div id="e-sets"></div>
    <button type="button" class="btn btn-secondary" style="margin:4px 0 16px" data-action="copy-set" data-editor="e-sets">複製上一組</button>`;
}

async function otherFields() {
  const number = (id, label, value) => `<div class="form-group"><label class="form-label" for="${id}">${label}</label>
    <input class="form-input" id="${id}" type="number" inputmode="decimal" min="0" value="${value ?? ''}"></div>`;
  let head = '';
  if (category.id === 'swim') {
    // 這筆紀錄用過、但之後從設定刪掉的泳式也要列出來
    const used = log.strokes || [log.name];
    const names = [...new Set([...(await getSwimStrokes()).map(s => s.name), ...used])];
    strokes = names.map(name => ({ name, on: used.includes(name) }));
    head = '<div class="form-label">泳式（可複選）</div><div class="meal-select" id="e-strokes"></div>';
  } else if (category.nameLabel) {
    head = `<div class="form-group"><label class="form-label" for="e-name">${category.nameLabel}</label>
      <input class="form-input" id="e-name" type="text" maxlength="30" value="${esc(log.name)}"></div>`;
  }
  return `${head}<div class="two-col">
    ${number('e-minutes', '時間 分', log.minutes)}
    ${category.distanceUnit ? number('e-distance', `距離 ${category.distanceUnit}`, log.distance) : ''}
    ${category.elevation ? number('e-elevation', '爬升高度 m', log.elevation) : ''}</div>`;
}

function renderStrokes() {
  $('e-strokes').innerHTML = strokes.map((s, i) =>
    `<button type="button" class="meal-badge ${s.on ? 'active' : ''}" aria-pressed="${s.on}" data-action="edit-stroke" data-index="${i}">${esc(s.name)}</button>`).join('');
}

// 整理要更新的欄位；有缺漏時回傳 { error }
function readGym() {
  const { sets, error } = parseDraftSets(setEditor.sets);
  if (error) return { error };
  const id = $('e-move').value;
  const move = id === log.exerciseId ? null : moves.find(m => m.id === id);
  return { changes: { sets, ...(move && { exerciseId: move.id, name: move.name, part: move.part }) } };
}
function readOther() {
  const changes = {};
  if (category.id === 'swim') {
    changes.strokes = strokes.filter(s => s.on).map(s => s.name);
    if (!changes.strokes.length) return { error: '請至少選一種泳式' };
    changes.name = changes.strokes.join('、');
  } else if (category.nameLabel) {
    changes.name = $('e-name').value.trim();
    if (!changes.name) return { error: `請輸入${category.nameLabel}` };
  }
  const minutes = numberOf('e-minutes');
  if (minutes <= 0) return { error: '請輸入運動時間' };
  changes.minutes = minutes;
  // 依時間比例調整，沿用記錄當時的體重
  if (minutes !== log.minutes) changes.calories = Math.round(log.calories * minutes / log.minutes);
  if (category.distanceUnit) changes.distance = Math.max(0, numberOf('e-distance')) || null;
  if (category.elevation) changes.elevation = Math.max(0, numberOf('e-elevation')) || null;
  return { changes };
}

async function saveWorkout() {
  const { changes, error } = category.id === GYM ? readGym() : readOther();
  if (error) return error;
  const date = $('e-date').value;
  if (!date) return '請選擇日期';
  await updateWorkoutLog(log.id, { ...changes, date, note: $('e-note').value.trim() });
  showToast(date === log.date ? '已更新' : `已更新，移到 ${shortDate(date)}`);
  await refreshPage();
}
