// 把第一版的運動資料（重訓 strength／有氧 cardio）轉成現在的類別。
// 轉過的資料不會再動，每次啟動執行都安全。
import { GYM } from '../config.js';
import { read, write } from './storage.js';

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
  const moves = read('exercises', null);
  if (moves?.some(m => m.category)) {
    write('exercises', moves.filter(m => m.category === 'strength').map(({ id, name, part }) => ({ id, name, part })));
  }
}
