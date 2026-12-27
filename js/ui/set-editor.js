// 健身組別輸入（重量 × 次數），新增紀錄與編輯視窗共用
// const editor = createSetEditor('容器 id')；editor.reset(sets) 填入內容，editor.clear() 清空，editor.sets 取得輸入
import { $, esc } from './dom.js';
import { on } from './events.js';
import { icon } from './icons.js';

const blank = () => ({ weight: '', reps: '' });
const editors = {};

export function createSetEditor(id) {
  const editor = {
    sets: [blank()],
    reset(sets) {
      // 重量 0 是徒手，輸入框留白
      editor.sets = sets.map(s => ({ weight: s.weight || '', reps: s.reps }));
      editor.render();
    },
    clear() { editor.sets = [blank()]; },
    render() {
      $(id).innerHTML = editor.sets.map((s, i) => `<div class="set-row">
          <span class="set-no">${i + 1}</span>
          <input class="form-input" type="number" inputmode="decimal" min="0" step="0.5" placeholder="徒手免填" aria-label="第 ${i + 1} 組重量" value="${esc(s.weight)}" data-input="set-field" data-editor="${id}" data-index="${i}" data-field="weight">
          <input class="form-input" type="number" inputmode="numeric" min="1" step="1" placeholder="次數" aria-label="第 ${i + 1} 組次數" value="${esc(s.reps)}" data-input="set-field" data-editor="${id}" data-index="${i}" data-field="reps">
          <button type="button" class="food-action-btn" data-action="remove-set" data-editor="${id}" data-index="${i}" aria-label="移除第 ${i + 1} 組" ${editor.sets.length === 1 ? 'disabled' : ''}>${icon('close')}</button>
        </div>`).join('');
    },
  };
  editors[id] = editor;
  return editor;
}

on({
  'set-field': ({ editor, index, field }, el) => { editors[editor].sets[index][field] = el.value; },
  'copy-set': ({ editor }) => {
    const e = editors[editor];
    e.sets.push({ ...e.sets.at(-1) });
    e.render();
  },
  'remove-set': ({ editor, index }) => {
    const e = editors[editor];
    e.sets.splice(Number(index), 1);
    e.render();
  },
});
