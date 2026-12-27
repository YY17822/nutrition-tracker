// 快速加入視窗（選餐別與份量）
import { MEALS } from '../config.js';
import { state } from '../state.js';
import { addFoodLog, getCommonFoods } from '../data/foods.js';
import { scaleFood } from '../logic/nutrition.js';
import { $, badges, showToast } from './dom.js';
import { on } from './events.js';
import { refreshPage } from './nav.js';

const QTYS = [[0.5, '×½'], [1, '×1'], [1.5, '×1.5'], [2, '×2'], [3, '×3']];
const picked = { food: null, qty: 1, meal: '早餐' };

function render() {
  const scaled = scaleFood(picked.food, picked.qty);
  $('qm-title').textContent = `${picked.food.emoji || '🍽️'} ${picked.food.name}`;
  $('qm-meal-select').innerHTML = badges(MEALS.map(m => [m, m]), picked.meal, 'quick-meal');
  // 按鈕亮起哪個，一律由 picked.qty 決定，畫面不會和實際份量不同步
  $('qm-qty').innerHTML = QTYS.map(([q, label]) =>
    `<button type="button" class="qty-btn ${q === picked.qty ? 'active' : ''}" data-action="quick-qty" data-qty="${q}">${label}</button>`).join('');
  $('qm-preview').innerHTML = `<span style="font-size:12px;color:var(--accent)">蛋白 ${scaled.protein}g・碳水 ${scaled.carbs}g・脂肪 ${scaled.fat}g</span><span style="font-size:16px;font-weight:800;color:var(--accent)">${scaled.calories} kcal</span>`;
}
function close() { $('quick-modal').classList.remove('open'); }

on({
  'open-quick': async ({ id }) => {
    picked.food = (await getCommonFoods()).find(f => f.id === id);
    if (!picked.food) return;
    picked.qty = 1;
    picked.meal = state.selectedMeal;
    render();
    $('quick-modal').classList.add('open');
  },
  'quick-meal': ({ value }) => { picked.meal = value; render(); },
  'quick-qty': ({ qty }) => { picked.qty = Number(qty); render(); },
  'quick-backdrop': (_, el, e) => { if (e.target === el) close(); },
  'quick-confirm': async () => {
    const food = scaleFood(picked.food, picked.qty);
    await addFoodLog({ date: state.selectedDate, ...food, meal: picked.meal });
    close();
    showToast(`✅ 已加入：${food.name}`);
    await refreshPage();
  },
});
