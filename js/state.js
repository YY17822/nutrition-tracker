// 畫面狀態（不會存起來的東西）
import { todayStr } from './logic/date.js';

const now = new Date();

export const state = {
  currentPage: 'diet',
  selectedDate: todayStr(),   // 飲食與運動共用同一個日期
  browseYear: now.getFullYear(),
  browseMonth: now.getMonth(), // 0-indexed
  selectedMeal: '早餐',
};

export function selectDate(dateStr) {
  const [y, m] = dateStr.split('-').map(Number);
  state.selectedDate = dateStr;
  state.browseYear = y;
  state.browseMonth = m - 1;
}
