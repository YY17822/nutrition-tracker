// 把第一版的運動資料（重訓 strength／有氧 cardio）轉成現在的類別。
// 轉過的資料不會再動，每次啟動執行都安全。
import { GYM } from '../config.js';
import { read, write } from './storage.js';

// 淺色版的類別顏色 → 深色版對應的顏色
const COLOR_UPDATE = {
  '#0f7a4a': '#35c27d', '#f08a24': '#ff9533', '#1d5fd6': '#4c8dff', '#c77dff': '#c79bff', '#6e4510': '#96602f',
  '#d42a4e': '#f2465f', '#8a8f98': '#8f98a5', '#14a3a8': '#25b8bd', '#e0b400': '#f5cf3d', '#f07ab8': '#ff9ccb',
};
const CARDIO_CATEGORY = { 跑步: 'run', 飛輪: 'bike', 游泳: 'swim' };

export function migrateWorkouts() {
  const logs = read('workout_logs', []);
  if (logs.some(l => l.category === 'strength' || l.category === 'cardio')) {
    write('workout_logs', logs.map(l => {
      if (l.category === 'strength') return { ...l, category: GYM };
      if (l.category !== 'cardio') return l;
      const category = CARDIO_CATEGORY[l.name] || 'other';
      const distance = category === 'swim' && l.distance ? l.distance * 1000 : l.distance; // 游泳改用公尺
      return { ...l, category, distance };
    }));
  }
  const colors = read('category_colors', {});
  if (Object.values(colors).some(c => COLOR_UPDATE[c])) {
    write('category_colors', Object.fromEntries(Object.entries(colors).map(([id, c]) => [id, COLOR_UPDATE[c] || c])));
  }
  const moves = read('exercises', null);
  if (moves?.some(m => m.category)) {
    write('exercises', moves.filter(m => m.category === 'strength').map(({ id, name, part }) => ({ id, name, part })));
  }
}
