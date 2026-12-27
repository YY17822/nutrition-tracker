// 編輯一筆飲食紀錄
import { MEALS } from '../config.js';
import { getFoodLog, updateFoodLog } from '../data/foods.js';
import { shortDate } from '../logic/date.js';
import { kcalFromMacros } from '../logic/nutrition.js';
import { $, esc, badges, numberOf, showToast } from './dom.js';
import { on } from './events.js';
import { openSheet } from './edit-sheet.js';
import { refreshPage } from './nav.js';

const MACROS = [['protein', '蛋白質 g'], ['carbs', '碳水 g'], ['fat', '脂肪 g']];
let log = null;
let meal = '';

const readMacros = () => Object.fromEntries(MACROS.map(([k]) => [k, Math.max(0, numberOf('e-' + k))]));
// 營養素沒改就保留原本的熱量
function calories() {
  const m = readMacros();
  return MACROS.every(([k]) => m[k] === log[k]) ? log.calories : kcalFromMacros(m.protein, m.carbs, m.fat);
}
function renderMeals() { $('e-meals').innerHTML = badges(MEALS.map(m => [m, m]), meal, 'edit-meal'); }
function renderCalories() { $('e-kcal').textContent = `${Math.round(calories())} kcal`; }

on({
  'edit-food': async ({ id }) => {
    log = await getFoodLog(id);
    if (!log) return;
    meal = log.meal;
    openSheet({
      title: '編輯飲食',
      html: `
        <div class="form-group"><label class="form-label" for="e-name">食物名稱</label>
          <input class="form-input" id="e-name" type="text" value="${esc(log.name)}"></div>
        <div class="meal-select" id="e-meals"></div>
        <div class="form-row">${MACROS.map(([k, label]) => `<div class="form-group"><label class="form-label" for="e-${k}">${label}</label>
          <input class="form-input" id="e-${k}" type="number" inputmode="decimal" min="0" step="0.1" value="${log[k]}" data-input="edit-macros"></div>`).join('')}</div>
        <div class="calc-kcal"><span class="calc-kcal-label">熱量（自動計算）</span><span class="calc-kcal-val" id="e-kcal"></span></div>
        <div class="form-group"><label class="form-label" for="e-date">日期</label>
          <input class="form-input" id="e-date" type="date" value="${log.date}"></div>`,
      onSave: saveFood,
    });
    renderMeals();
    renderCalories();
  },
  'edit-meal': ({ value }) => { meal = value; renderMeals(); },
  'edit-macros': renderCalories,
});

async function saveFood() {
  const name = $('e-name').value.trim();
  const date = $('e-date').value;
  if (!name) return '請輸入食物名稱';
  if (!date) return '請選擇日期';
  await updateFoodLog(log.id, { name, date, meal, ...readMacros(), calories: calories() });
  showToast(date === log.date ? '已更新' : `已更新，移到 ${shortDate(date)}`);
  await refreshPage();
}
