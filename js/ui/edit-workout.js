// 編輯一筆運動紀錄。欄位與新增共用 workout-form.js，類別本身不能改
import { BODY_PARTS, GYM } from '../config.js';
import { getCategories, getGymMoves, getSwimStrokes, getWorkoutLog, updateWorkoutLog } from '../data/workouts.js';
import { shortDate } from '../logic/date.js';
import { $, esc, showToast } from './dom.js';
import { on } from './events.js';
import { openSheet } from './edit-sheet.js';
import { refreshPage } from './nav.js';
import { createWorkoutForm } from './workout-form.js';

const form = createWorkoutForm('edit-workout-form', 'e');

on({
  'edit-workout': async ({ id }) => {
    const [log, categories, moves, strokes] = await Promise.all([getWorkoutLog(id), getCategories(), getGymMoves(), getSwimStrokes()]);
    if (!log) return;
    const category = categories.find(c => c.id === log.category);
    openSheet({
      title: `編輯${category.label}`,
      html: `${category.id === GYM ? moveSelect(log, moves) : ''}
        <div id="edit-workout-form"></div>
        <div class="form-group"><label class="form-label" for="e-date">日期</label>
          <input class="form-input" id="e-date" type="date" value="${log.date}"></div>`,
      onSave: () => save(log, moves),
    });
    form.open(category, { log, strokeNames: strokes.map(s => s.name) });
  },
});

function moveSelect(log, moves) {
  const option = (id, name) => `<option value="${esc(id)}" ${id === log.exerciseId ? 'selected' : ''}>${esc(name)}</option>`;
  const deleted = !moves.some(m => m.id === log.exerciseId);
  const groups = BODY_PARTS.map(p => [p, moves.filter(m => m.part === p)]).filter(([, list]) => list.length);
  return `<div class="form-group"><label class="form-label" for="e-move">動作</label>
    <select class="activity-select" id="e-move">
      ${deleted ? option(log.exerciseId, `${log.name}（已從動作清單刪除）`) : ''}
      ${groups.map(([p, list]) => `<optgroup label="${p}">${list.map(m => option(m.id, m.name)).join('')}</optgroup>`).join('')}
    </select></div>`;
}

async function save(log, moves) {
  const { fields, error } = form.read();
  if (error) return error;
  const date = $('e-date').value;
  if (!date) return '請選擇日期';
  const changes = { ...fields, date };
  if (log.category === GYM) {
    const moveId = $('e-move').value;
    const move = moveId !== log.exerciseId && moves.find(m => m.id === moveId);
    if (move) Object.assign(changes, { exerciseId: move.id, name: move.name, part: move.part });
  } else if (fields.minutes !== log.minutes) {
    // 依時間比例調整，沿用記錄當時的體重
    changes.calories = Math.round(log.calories * fields.minutes / log.minutes);
  }
  await updateWorkoutLog(log.id, changes);
  showToast(date === log.date ? '已更新' : `已更新，移到 ${shortDate(date)}`);
  await refreshPage();
}
