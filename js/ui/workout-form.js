// 運動紀錄的輸入欄位，新增與編輯共用。
// 欄位依 config.js 的類別設定決定；要加欄位只需改這裡和 logic/workout.js 的 buildWorkoutFields
import { GYM } from '../config.js';
import { buildWorkoutFields } from '../logic/workout.js';
import { $, esc } from './dom.js';
import { on } from './events.js';
import { createSetEditor } from './set-editor.js';

const forms = {};

// id：放欄位的容器；prefix：輸入框 id 的前綴，避免兩個表單撞名
export function createWorkoutForm(id, prefix) {
  const setEditor = createSetEditor(`${prefix}-sets`);
  let category = null;
  let strokes = []; // [{ name, on }]

  const field = (key, label, attrs, value = '') => `<div class="form-group"><label class="form-label" for="${prefix}-${key}">${label}</label>
      <input class="form-input" id="${prefix}-${key}" ${attrs} value="${esc(value ?? '')}"></div>`;
  const number = (key, label, value, placeholder = '選填') =>
    field(key, label, `type="number" inputmode="decimal" min="0" placeholder="${placeholder}"`, value);

  const gymHtml = () => `
    <div class="set-row set-head"><span></span><span>重量 kg</span><span>次數</span><span></span></div>
    <div id="${prefix}-sets"></div>
    <button type="button" class="btn btn-secondary copy-set" data-action="copy-set" data-editor="${prefix}-sets">複製上一組</button>`;

  const otherHtml = log => `
    ${category.id === 'swim' ? `<div class="form-label">泳式（可複選）</div><div class="meal-select" id="${prefix}-strokes"></div>` : ''}
    ${category.nameLabel ? field('name', category.nameLabel, `type="text" maxlength="30" placeholder="${category.namePlaceholder}"`, log?.name) : ''}
    <div class="two-col">
      ${number('minutes', '時間 分', log?.minutes, '0')}
      ${category.distanceUnit ? number('distance', `距離 ${category.distanceUnit}`, log?.distance) : ''}
      ${category.elevation ? number('elevation', '爬升高度 m', log?.elevation) : ''}
    </div>`;

  const form = {
    get category() { return category; },

    // log 有給就填入原值（編輯），沒給就是空白表單（新增）
    open(nextCategory, { log = null, strokeNames = [] } = {}) {
      category = nextCategory;
      $(id).innerHTML = `${category.id === GYM ? gymHtml() : otherHtml(log)}
        <div class="form-group"><label class="form-label" for="${prefix}-note">備註</label>
          <textarea class="form-input note-input" id="${prefix}-note" rows="2" maxlength="200" placeholder="選填，例：右肩有點緊">${esc(log?.note || '')}</textarea></div>`;
      if (category.id === GYM) {
        if (log) setEditor.reset(log.sets); else setEditor.render(); // 新增時保留填到一半的組別
      }
      if (category.id === 'swim') {
        strokes = [];
        form.setStrokes(strokeNames, log ? log.strokes || [log.name] : []);
      }
    },
    // 更新可選的泳式，保留已選的。selected 裡已從設定刪掉的泳式也會列出來
    setStrokes(names, selected = strokes.filter(s => s.on).map(s => s.name)) {
      strokes = [...new Set([...names, ...selected])].map(name => ({ name, on: selected.includes(name) }));
      form.drawStrokes();
    },
    drawStrokes() {
      $(`${prefix}-strokes`).innerHTML = strokes.map((s, i) =>
        `<button type="button" class="meal-badge ${s.on ? 'active' : ''}" aria-pressed="${s.on}" data-action="toggle-stroke" data-form="${id}" data-index="${i}">${esc(s.name)}</button>`).join('');
    },
    toggleStroke(index) { strokes[index].on = !strokes[index].on; form.drawStrokes(); },

    // 回傳 { fields } 或 { error }
    read() {
      const value = key => $(`${prefix}-${key}`)?.value ?? '';
      return buildWorkoutFields(category, {
        sets: setEditor.sets,
        strokes: strokes.filter(s => s.on).map(s => s.name),
        name: value('name'), minutes: value('minutes'), distance: value('distance'),
        elevation: value('elevation'), note: value('note'),
      });
    },
    clear() {
      const names = strokes.map(s => s.name);
      setEditor.clear();
      form.open(category, { strokeNames: names });
    },
  };
  forms[id] = form;
  return form;
}

on({ 'toggle-stroke': ({ form, index }) => forms[form].toggleStroke(Number(index)) });
