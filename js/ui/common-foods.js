// 常用食物設定頁
import { FOOD_EMOJIS } from '../config.js';
import { getCommonFoods, addCommonFood, deleteCommonFood } from '../data/foods.js';
import { kcalFromMacros } from '../logic/nutrition.js';
import { $, esc, clearInputs, emptyState, numberOf, showToast } from './dom.js';
import { on } from './events.js';

export async function renderCommonFoods() {
  const foods = await getCommonFoods();
  $('common-food-list').innerHTML = foods.length ? foods.map(f => `
    <div class="common-food-item"><div class="common-food-inner">
      <div class="common-food-icon">${esc(f.emoji || '🍽️')}</div>
      <div class="common-food-info">
        <div class="common-food-name">${esc(f.name)}</div>
        <div class="common-food-macros">蛋白 ${f.protein}g・碳水 ${f.carbs}g・脂肪 ${f.fat}g・${kcalFromMacros(f.protein, f.carbs, f.fat)}kcal</div>
      </div>
      <button class="food-action-btn del" data-action="delete-common" data-id="${esc(f.id)}" aria-label="刪除">🗑</button>
    </div></div>`).join('') : emptyState('⭐', '尚無常用食物');
}

on({
  'add-common': async () => {
    const name = $('cf-name').value.trim();
    if (!name) { showToast('請輸入食物名稱'); return; }
    await addCommonFood({
      name, protein: numberOf('cf-protein'), carbs: numberOf('cf-carbs'), fat: numberOf('cf-fat'),
      emoji: FOOD_EMOJIS[Math.floor(Math.random() * FOOD_EMOJIS.length)],
    });
    clearInputs('cf-name', 'cf-protein', 'cf-carbs', 'cf-fat');
    showToast(`✅ 已儲存：${name}`);
    await renderCommonFoods();
  },
  'delete-common': async ({ id }) => {
    await deleteCommonFood(id);
    showToast('已刪除');
    await renderCommonFoods();
  },
});
