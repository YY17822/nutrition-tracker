// 常用食物設定頁
import { getCommonFoods, addCommonFood, deleteCommonFood, reorderCommonFoods } from '../data/foods.js';
import { kcalFromMacros } from '../logic/nutrition.js';
import { $, esc, clearInputs, emptyState, numberOf, showToast } from './dom.js';
import { on } from './events.js';
import { confirmDelete } from './confirm.js';
import { refreshPage } from './nav.js';
import { makeSortable } from './sortable.js';
import { icon } from './icons.js';

export async function loadCommonFoods() {
  const foods = await getCommonFoods();
  return () => {
    $('common-sort-hint').hidden = foods.length < 2;
    $('common-food-list').innerHTML = foods.length ? foods.map(f => `
      <div class="common-food-item" data-id="${esc(f.id)}"><div class="common-food-inner">
        <div class="common-food-info">
          <div class="common-food-name">${esc(f.name)}</div>
          <div class="common-food-macros">蛋白 ${f.protein}g・碳水 ${f.carbs}g・脂肪 ${f.fat}g</div>
        </div>
        <div class="food-item-cal">${kcalFromMacros(f.protein, f.carbs, f.fat)} kcal</div>
        <button class="food-action-btn del" data-action="delete-common" data-id="${esc(f.id)}" data-name="${esc(f.name)}" aria-label="刪除">${icon('trash')}</button>
      </div></div>`).join('') : emptyState('還沒有常用食物。存起來後，飲食頁就能一鍵加入。');
  };
}

on({
  'add-common': async () => {
    const name = $('cf-name').value.trim();
    if (!name) { showToast('請輸入食物名稱'); return; }
    await addCommonFood({
      name, protein: numberOf('cf-protein'), carbs: numberOf('cf-carbs'), fat: numberOf('cf-fat'),
    });
    clearInputs('cf-name', 'cf-protein', 'cf-carbs', 'cf-fat');
    showToast(`已儲存：${name}`);
    await refreshPage();
  },
  'delete-common': async ({ id, name }) => {
    if (!await confirmDelete({ title: `刪除「${name}」？`, message: '會從常用食物和快速加入移除，過去的飲食紀錄會保留。' })) return;
    await deleteCommonFood(id);
    showToast('已刪除');
    await refreshPage();
  },
});

makeSortable($('common-food-list'), '.common-food-item', async ids => {
  try {
    await reorderCommonFoods(ids);
  } catch (err) {
    showToast(err.message);
    await refreshPage(); // 沒存成功就還原畫面
  }
});
