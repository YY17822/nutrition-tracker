// 飲食紀錄與常用食物
// food_logs：{ id, date, name, protein, carbs, fat, calories, meal }
import { newId } from './storage.js';
import { commonFoodsTable, foodLogsTable } from './tables.js';

export async function getFoodLogs(from, to = from) {
  return foodLogsTable.all().filter(l => l.date >= from && l.date <= to);
}
export async function getFoodLog(id) { return foodLogsTable.all().find(l => l.id === id); }
export async function addFoodLog(log) { foodLogsTable.put({ id: newId(), ...log }); }
export async function updateFoodLog(id, changes) { foodLogsTable.put({ id, ...changes }); }
export async function deleteFoodLog(id) { foodLogsTable.remove(id); }

export async function getCommonFoods() { return commonFoodsTable.all(); }
export async function addCommonFood(food) {
  const last = commonFoodsTable.all().at(-1);
  commonFoodsTable.put({ id: newId(), ...food, sort_order: last ? last.sort_order + 1 : 0 });
}
// ids：新的順序，只更新位置有變的
export async function reorderCommonFoods(ids) {
  commonFoodsTable.all().forEach(f => {
    const sort_order = ids.indexOf(f.id);
    if (sort_order !== f.sort_order) commonFoodsTable.put({ id: f.id, sort_order });
  });
}
export async function deleteCommonFood(id) { commonFoodsTable.remove(id); }
