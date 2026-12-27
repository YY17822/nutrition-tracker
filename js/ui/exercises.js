// 運動種類設定頁：各類別顏色、健身動作、泳式
import { BODY_PARTS, CATEGORY_COLORS, GYM } from '../config.js';
import {
  getCategories, saveCategoryColors, getGymMoves, addGymMove, deleteGymMove,
  getSwimStrokes, addSwimStroke, deleteSwimStroke,
} from '../data/workouts.js';
import { $, esc, badges, showToast, themed } from './dom.js';
import { on } from './events.js';
import { confirmDelete } from './confirm.js';
import { icon } from './icons.js';
import { refreshPage } from './nav.js';

let openColorFor = null;       // 正在選顏色的類別
let newMovePart = BODY_PARTS[0];

export async function loadExercises() {
  const [categories, moves, strokes] = await Promise.all([getCategories(), getGymMoves(), getSwimStrokes()]);
  return () => draw(categories, moves, strokes);
}

function draw(categories, moves, strokes) {
  // 重畫時保留打到一半的名稱
  const typed = { move: $('move-name')?.value || '', stroke: $('stroke-name')?.value || '' };
  const bodies = { [GYM]: gymBody(moves), swim: swimBody(strokes) };
  $('category-cards').innerHTML = categories.map(c => `<div class="settings-card">
      <div class="category-head"><span style="color:${themed(c.color)}">${icon(c.id)}</span><span class="name">${c.label}</span>
        <button type="button" class="color-btn" data-action="toggle-colors" data-id="${c.id}" aria-expanded="${openColorFor === c.id}"><i style="background:${themed(c.color)}"></i>顏色</button>
      </div>
      ${openColorFor === c.id ? swatches(c, categories) : ''}
      ${bodies[c.id] ? `<div class="category-body">${bodies[c.id]}</div>` : ''}
    </div>`).join('');
  $('move-name').value = typed.move;
  $('stroke-name').value = typed.stroke;
}

function swatches(category, categories) {
  return `<div class="swatches">${CATEGORY_COLORS.map((color, i) => {
    const owner = categories.find(c => c.color === color);
    const mark = owner?.id === category.id ? '✓' : owner ? owner.label[0] : '';
    return `<button type="button" class="swatch" style="background:${themed(color)}" data-action="pick-color" data-id="${category.id}" data-color="${color}" aria-label="顏色 ${i + 1}${owner ? `，${owner.label}使用中` : ''}">${mark}</button>`;
  }).join('')}</div>
  <div class="field-note" style="margin-top:8px">有字的顏色正被其他類別使用，選了會互相交換。</div>`;
}

function chips(items, action) {
  return `<div class="chips">${items.map(i => `<span class="chip">${esc(i.name)}<button type="button" data-action="${action}" data-id="${esc(i.id)}" data-name="${esc(i.name)}" aria-label="刪除${esc(i.name)}">${icon('close')}</button></span>`).join('')}</div>`;
}

function addRow(id, placeholder, action) {
  return `<div class="inline-add"><input class="form-input" id="${id}" type="text" maxlength="30" placeholder="${placeholder}" aria-label="${placeholder}">
    <button type="button" class="btn btn-primary btn-sm" data-action="${action}">新增</button></div>`;
}

function gymBody(moves) {
  return `<div class="form-label">新增動作（先選部位）</div>
    <div class="meal-select">${badges(BODY_PARTS.map(p => [p, p]), newMovePart, 'pick-new-part')}</div>
    ${addRow('move-name', '動作名稱，例：啞鈴飛鳥', 'add-move')}
    ${BODY_PARTS.map(p => [p, moves.filter(m => m.part === p)]).filter(([, list]) => list.length)
      .map(([p, list]) => `<div class="chip-group"><div class="chip-group-name">${p}</div>${chips(list, 'delete-move')}</div>`).join('')}`;
}

function swimBody(strokes) {
  return addRow('stroke-name', '泳式名稱', 'add-stroke') + chips(strokes, 'delete-stroke');
}

// 檢查名稱、儲存、清空輸入框
async function addNamed(inputId, existing, save) {
  const name = $(inputId).value.trim();
  if (!name) { showToast('請輸入名稱'); return; }
  if (existing.some(x => x.name === name)) { showToast('已經有這個名稱了'); return; }
  await save(name);
  $(inputId).value = '';
  showToast(`已新增：${name}`);
  await refreshPage();
}

on({
  'toggle-colors': ({ id }) => { openColorFor = openColorFor === id ? null : id; return refreshPage(); },
  'pick-color': async ({ id, color }) => {
    const categories = await getCategories();
    const current = categories.find(c => c.id === id);
    const owner = categories.find(c => c.color === color);
    const changes = { [id]: color };
    if (owner && owner.id !== id) {
      changes[owner.id] = current.color; // 交換，確保每個類別顏色都不同
      showToast(`已和「${owner.label}」交換顏色`);
    }
    await saveCategoryColors(changes);
    openColorFor = null;
    await refreshPage();
  },
  'pick-new-part': ({ value }) => { newMovePart = value; return refreshPage(); },
  'add-move': async () => addNamed('move-name', await getGymMoves(), name => addGymMove({ name, part: newMovePart })),
  'add-stroke': async () => addNamed('stroke-name', await getSwimStrokes(), name => addSwimStroke({ name })),
  'delete-move': async ({ id, name }) => {
    if (!await confirmDelete({ title: `刪除「${name}」？`, message: '之後新增紀錄時不會再出現這個動作，過去的紀錄會保留。' })) return;
    await deleteGymMove(id);
    showToast('已刪除');
    await refreshPage();
  },
  'delete-stroke': async ({ id, name }) => {
    if (!await confirmDelete({ title: `刪除「${name}」？`, message: '之後新增紀錄時不會再出現這個泳式，過去的紀錄會保留。' })) return;
    await deleteSwimStroke(id);
    showToast('已刪除');
    await refreshPage();
  },
});
