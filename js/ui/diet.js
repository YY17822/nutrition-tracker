// 飲食頁：營養卡、手動新增、食物清單
import { MEALS } from '../config.js';
import { state } from '../state.js';
import { getGoals } from '../data/settings.js';
import { getFoodLogs, addFoodLog, deleteFoodLog, getCommonFoods } from '../data/foods.js';
import { fmt, kcalFromMacros, sumFoods } from '../logic/nutrition.js';
import { $, esc, badges, clearInputs, emptyState, numberOf, showToast } from './dom.js';
import { on } from './events.js';
import { confirmDelete } from './confirm.js';
import { icon } from './icons.js';
import { refreshPage } from './nav.js';
import { renderDateNav, browsedMonthRange } from './date-nav.js';

export async function loadDiet() {
  const [goals, logs, monthLogs, commonFoods] = await Promise.all([
    getGoals(), getFoodLogs(state.selectedDate), getFoodLogs(...browsedMonthRange()), getCommonFoods(),
  ]);
  return () => {
    renderNutCards(sumFoods(logs), goals);
    renderDateNav('diet-dates', new Set(monthLogs.map(l => l.date)));
    renderQuickRow(commonFoods);
    renderMeals();
    renderFoodList(logs);
  };
}

// 熱量是槓片圓環，三大營養素是右側的橫條
function renderNutCards(totals, goals) {
  const eaten = Math.round(totals.calories);
  const left = Math.round(goals.calories - eaten);
  const length = 2 * Math.PI * 60;
  const filled = Math.min(eaten / goals.calories, 1) * length;
  const macros = [['protein', '蛋白質'], ['carbs', '碳水'], ['fat', '脂肪']];
  $('nut-cards').innerHTML = `
    <div class="plate">
      <svg viewBox="0 0 148 148" aria-hidden="true">
        <circle class="plate-track" cx="74" cy="74" r="60"/>
        <circle class="plate-fill" cx="74" cy="74" r="60" stroke-dasharray="${filled} ${length}" transform="rotate(-90 74 74)"/>
        <circle class="plate-lip" cx="74" cy="74" r="49"/>
      </svg>
      <div class="plate-text"><strong>${Math.abs(left).toLocaleString()}</strong><span>${left < 0 ? '超出' : '剩餘'} kcal</span></div>
    </div>
    <div class="macros">${macros.map(([key, name]) => {
      const val = fmt(totals[key]);
      const rem = fmt(goals[key] - totals[key]);
      return `<div class="macro">
        <div class="macro-head"><span>${name}</span><span><b>${val}</b> / ${goals[key]} g</span></div>
        <div class="macro-bar"><div class="${key}" style="width:${Math.min(val / goals[key] * 100, 100)}%"></div></div>
        <div class="macro-rem">${rem < 0 ? `超出 ${-rem} g` : `剩餘 ${rem} g`}</div>
      </div>`;
    }).join('')}</div>
    <div class="plate-total"><span>已攝取熱量</span><span><b>${eaten.toLocaleString()}</b> / ${goals.calories.toLocaleString()} kcal</span></div>`;
}

function renderQuickRow(foods) {
  $('quick-row').innerHTML = foods.map(f => `<div class="quick-chip" data-action="open-quick" data-id="${esc(f.id)}">
      <span class="quick-chip-name">${esc(f.name)}</span>
      <span class="quick-chip-cal">${kcalFromMacros(f.protein, f.carbs, f.fat)} kcal</span>
    </div>`).join('');
}

function renderMeals() {
  $('meal-select').innerHTML = badges(MEALS.map(m => [m, m]), state.selectedMeal, 'pick-meal');
}

function renderFoodList(logs) {
  $('food-edit-hint').hidden = !logs.length;
  if (!logs.length) {
    $('food-list').innerHTML = emptyState('這天還沒有紀錄。從上方快速加入，或拍照、手動新增。');
    return;
  }
  $('food-list').innerHTML = MEALS.filter(m => logs.some(l => l.meal === m)).map(meal => `
    <div class="food-group">
      <div class="food-group-name">${meal}</div>
      ${logs.filter(l => l.meal === meal).map(it => `
        <div class="food-item"><div class="food-item-inner">
          <button type="button" class="row-btn" data-action="edit-food" data-id="${esc(it.id)}">
          <div class="food-item-info">
            <div class="food-item-name">${esc(it.name)}</div>
            <div class="food-item-macros">蛋白 ${fmt(it.protein)}g・碳水 ${fmt(it.carbs)}g・脂肪 ${fmt(it.fat)}g</div>
          </div>
          <div class="food-item-cal">${Math.round(it.calories)} kcal</div>
          </button>
          <button class="food-action-btn del" data-action="delete-food" data-id="${esc(it.id)}" data-name="${esc(it.name)}" aria-label="刪除">${icon('trash')}</button>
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
    showToast(`已加入：${name}`);
    await refreshPage();
  },
  'delete-food': async ({ id, name }) => {
    if (!await confirmDelete({ title: `刪除「${name}」？`, message: '這筆飲食紀錄刪除後無法復原。' })) return;
    await deleteFoodLog(id);
    showToast('已刪除');
    await refreshPage();
  },
});
