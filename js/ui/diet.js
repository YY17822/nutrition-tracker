// 飲食頁：營養卡、手動新增、食物清單
import { MEALS } from '../config.js';
import { state } from '../state.js';
import { getGoals } from '../data/settings.js';
import { getFoodLogs, addFoodLog, deleteFoodLog, getCommonFoods } from '../data/foods.js';
import { fmt, kcalFromMacros, sumFoods } from '../logic/nutrition.js';
import { $, esc, badges, clearInputs, emptyState, numberOf, showToast } from './dom.js';
import { on } from './events.js';
import { renderDateNav, browsedMonthRange } from './date-nav.js';

export async function renderDiet() {
  const [goals, logs, monthLogs, commonFoods] = await Promise.all([
    getGoals(), getFoodLogs(state.selectedDate), getFoodLogs(...browsedMonthRange()), getCommonFoods(),
  ]);
  renderNutCards(sumFoods(logs), goals);
  renderDateNav('diet-dates', new Set(monthLogs.map(l => l.date)));
  renderQuickRow(commonFoods);
  renderMeals();
  renderFoodList(logs);
}

function renderNutCards(totals, goals) {
  const defs = [
    { key: 'protein', name: '蛋白質', unit: 'g', val: fmt(totals.protein) },
    { key: 'carbs', name: '碳水', unit: 'g', val: fmt(totals.carbs) },
    { key: 'fat', name: '脂肪', unit: 'g', val: fmt(totals.fat) },
    { key: 'calories', name: '熱量', unit: 'kcal', val: Math.round(totals.calories) },
  ];
  $('nut-cards').innerHTML = defs.map(d => {
    const goal = goals[d.key];
    const pct = Math.min(d.val / goal * 100, 100);
    const rem = goal - d.val;
    const level = rem < 0 ? 'over' : pct >= 90 ? 'warn' : '';
    const remText = rem < 0 ? `超出 ${fmt(-rem)}${d.unit}` : `剩餘 ${fmt(rem)}${d.unit}`;
    return `<div class="nut-card${d.key === 'calories' ? ' highlight' : ''}">
      <div class="nut-card-name">${d.name}</div>
      <div class="nut-card-val">${d.val}<span>${d.unit}</span></div>
      <div class="nut-card-goal">目標 ${goal}${d.unit}</div>
      <div class="nut-card-rem rem-${level || 'ok'}">${remText}</div>
      <div class="progress-bar"><div class="progress-fill ${level}" style="width:${pct}%"></div></div>
    </div>`;
  }).join('');
}

function renderQuickRow(foods) {
  $('quick-row').innerHTML = foods.map(f => `<div class="quick-chip" data-action="open-quick" data-id="${esc(f.id)}">
      <span style="font-size:22px">${esc(f.emoji || '🍽️')}</span>
      <span class="quick-chip-name">${esc(f.name)}</span>
      <span class="quick-chip-cal">${kcalFromMacros(f.protein, f.carbs, f.fat)}kcal</span>
    </div>`).join('');
}

function renderMeals() {
  $('meal-select').innerHTML = badges(MEALS.map(m => [m, m]), state.selectedMeal, 'pick-meal');
}

function renderFoodList(logs) {
  if (!logs.length) {
    $('food-list').innerHTML = emptyState('🍽️', '這天還沒有紀錄<br>快速加入或手動新增食物');
    return;
  }
  $('food-list').innerHTML = MEALS.filter(m => logs.some(l => l.meal === m)).map(meal => `
    <div class="food-group">
      <div class="food-group-name">${meal}</div>
      ${logs.filter(l => l.meal === meal).map(it => `
        <div class="food-item"><div class="food-item-inner">
          <div class="food-item-info">
            <div class="food-item-name">${esc(it.name)}</div>
            <div class="food-item-macros">蛋白 ${fmt(it.protein)}g・碳水 ${fmt(it.carbs)}g・脂肪 ${fmt(it.fat)}g</div>
          </div>
          <div class="food-item-cal">${Math.round(it.calories)} kcal</div>
          <button class="food-action-btn del" data-action="delete-food" data-id="${esc(it.id)}" aria-label="刪除">🗑</button>
        </div></div>`).join('')}
    </div>`).join('');
}

function formMacros() {
  return { protein: numberOf('f-protein'), carbs: numberOf('f-carbs'), fat: numberOf('f-fat') };
}

on({
  'pick-meal': ({ value }) => { state.selectedMeal = value; renderMeals(); },
  'calc-kcal': () => {
    const { protein, carbs, fat } = formMacros();
    $('calc-kcal-val').textContent = kcalFromMacros(protein, carbs, fat) + ' kcal';
  },
  'add-food': async () => {
    const name = $('f-name').value.trim();
    if (!name) { showToast('請輸入食物名稱'); return; }
    const m = formMacros();
    await addFoodLog({
      date: state.selectedDate, name, ...m,
      calories: kcalFromMacros(m.protein, m.carbs, m.fat), meal: state.selectedMeal,
    });
    clearInputs('f-name', 'f-protein', 'f-carbs', 'f-fat');
    $('calc-kcal-val').textContent = '0 kcal';
    showToast(`✅ 已加入：${name}`);
    await renderDiet();
  },
  'delete-food': async ({ id }) => {
    await deleteFoodLog(id);
    showToast('已刪除');
    await renderDiet();
  },
});
