// 飲食相關計算（純函式，不碰畫面也不碰資料）
import { BULK_SURPLUS } from '../config.js';

export function fmt(n) { return Math.round(n * 10) / 10; }
export function kcalFromMacros(p, c, f) { return Math.round(p * 4 + c * 4 + f * 9); }

export function sumFoods(items) {
  return items.reduce((acc, it) => {
    acc.protein += it.protein; acc.carbs += it.carbs; acc.fat += it.fat; acc.calories += it.calories;
    return acc;
  }, { protein: 0, carbs: 0, fat: 0, calories: 0 });
}

// 依克數等比例調整；原始克數是 0 時無法換算，維持原值
export function scaleByGrams({ grams: base, protein, carbs, fat }, grams) {
  const k = base > 0 ? grams / base : 1;
  return { protein: protein * k, carbs: carbs * k, fat: fat * k };
}
export function sumMacros(list) {
  const sum = key => fmt(list.reduce((s, x) => s + x[key], 0));
  return { protein: sum('protein'), carbs: sum('carbs'), fat: sum('fat') };
}

export function scaleFood(food, qty) {
  return {
    name: qty !== 1 ? `${food.name} ×${qty}` : food.name,
    protein: fmt(food.protein * qty),
    carbs: fmt(food.carbs * qty),
    fat: fmt(food.fat * qty),
    calories: kcalFromMacros(food.protein * qty, food.carbs * qty, food.fat * qty),
  };
}

// Mifflin-St Jeor（男性公式）
export function calcEnergy({ height, weight, age, activity }) {
  const bmr = Math.round(10 * weight + 6.25 * height - 5 * age + 5);
  const tdee = Math.round(bmr * activity);
  return { bmr, tdee, bulk: tdee + BULK_SURPLUS };
}

export function summarizeDiet(dates, logs, goals) {
  const days = dates.map(date => ({ date, ...sumFoods(logs.filter(l => l.date === date)) }));
  const active = days.filter(d => d.calories > 0);
  const avg = key => active.length ? Math.round(active.reduce((s, d) => s + d[key], 0) / active.length) : 0;
  const rate = key => active.length ? Math.round(active.filter(d => d[key] >= goals[key]).length / active.length * 100) : 0;
  return {
    days,
    avgCalories: avg('calories'), avgProtein: avg('protein'),
    proteinRate: rate('protein'), calorieRate: rate('calories'),
  };
}
