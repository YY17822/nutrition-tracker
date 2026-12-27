// 飲食紀錄與常用食物
// food_logs：{ id, date, name, protein, carbs, fat, calories, meal }
import { DEFAULT_COMMON_FOODS } from '../config.js';
import { read, write, newId } from './storage.js';

const LOGS = 'food_logs';
const COMMON = 'commonFoods';

export async function getFoodLogs(from, to = from) {
  return read(LOGS, []).filter(l => l.date >= from && l.date <= to);
}
export async function addFoodLog(log) {
  const row = { id: newId(), ...log };
  write(LOGS, [...read(LOGS, []), row]);
  return row;
}
export async function getFoodLog(id) { return read(LOGS, []).find(l => l.id === id); }
export async function updateFoodLog(id, changes) {
  write(LOGS, read(LOGS, []).map(l => (l.id === id ? { ...l, ...changes } : l)));
}
export async function deleteFoodLog(id) {
  write(LOGS, read(LOGS, []).filter(l => l.id !== id));
}

export async function getCommonFoods() { return read(COMMON, DEFAULT_COMMON_FOODS); }
export async function addCommonFood(food) {
  write(COMMON, [...read(COMMON, DEFAULT_COMMON_FOODS), { id: newId(), ...food }]);
}
// ids：新的順序
export async function reorderCommonFoods(ids) {
  const foods = read(COMMON, DEFAULT_COMMON_FOODS);
  write(COMMON, [...foods].sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id)));
}
export async function deleteCommonFood(id) {
  write(COMMON, read(COMMON, DEFAULT_COMMON_FOODS).filter(f => f.id !== id));
}
