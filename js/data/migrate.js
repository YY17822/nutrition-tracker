// 把舊版存在手機的資料轉成現在的格式。轉過的不會再動，每次啟動執行都安全。
// 等所有裝置都更新過，這個檔案就可以刪掉。
import { DEFAULT_COMMON_FOODS, DEFAULT_GOALS, DEFAULT_GYM_MOVES, DEFAULT_PROFILE, DEFAULT_SWIM_STROKES, GYM } from '../config.js';
import { read, write, removeKey } from './storage.js';
import { oldestTime } from './tables.js';

export function migrate() {
  updateCategories();
  const logs = read('workout_logs', []);
  addSyncFields('workout_logs');
  addSyncFields('food_logs');
  addSyncFields('workout_sessions');
  addSyncFields('common_foods', { oldKey: 'commonFoods', defaults: DEFAULT_COMMON_FOODS, extra: i => ({ sort_order: i }) });
  addSyncFields('gym_moves', { oldKey: 'exercises', defaults: DEFAULT_GYM_MOVES, usedBefore: logs });
  addSyncFields('swim_strokes', { defaults: DEFAULT_SWIM_STROKES });
  mergeSettings();
}

// 第一版的運動資料（重訓 strength／有氧 cardio）與淺色版的顏色
const CARDIO_CATEGORY = { 跑步: 'run', 飛輪: 'bike', 游泳: 'swim' };
const COLOR_UPDATE = {
  '#0f7a4a': '#35c27d', '#f08a24': '#ff9533', '#1d5fd6': '#4c8dff', '#c77dff': '#c79bff', '#6e4510': '#96602f',
  '#d42a4e': '#f2465f', '#8a8f98': '#8f98a5', '#14a3a8': '#25b8bd', '#e0b400': '#f5cf3d', '#f07ab8': '#ff9ccb',
};
function updateCategories() {
  const logs = read('workout_logs', []);
  if (logs.some(l => l.category === 'strength' || l.category === 'cardio')) {
    write('workout_logs', logs.map(l => {
      if (l.category === 'strength') return { ...l, category: GYM };
      if (l.category !== 'cardio') return l;
      const category = CARDIO_CATEGORY[l.name] || 'other';
      const distance = category === 'swim' && l.distance ? l.distance * 1000 : l.distance; // 游泳改用公尺
      return { ...l, category, distance, exerciseId: null };
    }));
  }
  const moves = read('exercises', null);
  if (moves?.some(m => m.category)) {
    write('exercises', moves.filter(m => m.category === 'strength').map(({ id, name, part }) => ({ id, name, part })));
  }
}

// id 前 8 碼是建立時間；預設項目沒有，就依原本的順序排
function createdAt(id, i) {
  const time = parseInt(String(id).slice(0, 8), 36);
  return time > Date.UTC(2025, 0, 1) && time <= Date.now() ? new Date(time).toISOString() : oldestTime(i);
}

// 替每一列補上同步需要的欄位；舊版直接移除的預設項目，補上「已刪除」的標記
function addSyncFields(name, { oldKey = null, defaults = [], usedBefore = [], extra = () => ({}) } = {}) {
  const old = oldKey && read(oldKey, null);
  const rows = old || read(name, null);
  if (!rows || (!old && rows.every(r => r.updated_at))) return;
  const now = new Date().toISOString();
  const next = rows.map((r, i) => (r.updated_at ? r : {
    created_at: createdAt(r.id, i), ...extra(i), ...r, updated_at: now, is_deleted: false, _dirty: true,
  }));
  const used = usedBefore.filter(l => l.category === GYM).map(l => ({ id: l.exerciseId, name: l.name, part: l.part }));
  for (const item of [...defaults, ...used]) {
    if (next.some(r => r.id === item.id)) continue;
    next.push({ created_at: oldestTime(), ...extra(next.length), ...item, updated_at: now, is_deleted: true, _dirty: true });
  }
  write(name, next);
  if (old) removeKey(oldKey);
}

// 目標、個人資料、類別顏色合併成一列設定
function mergeSettings() {
  const goals = read('goals', null);
  const profile = read('profile', null);
  const colors = read('category_colors', null);
  if (!goals && !profile && !colors) return;
  const saved = read('user_settings', [])[0];
  const g = { ...DEFAULT_GOALS, ...goals };
  write('user_settings', [{
    ...(saved || { protein_goal: g.protein, carbs_goal: g.carbs, fat_goal: g.fat, ...DEFAULT_PROFILE, category_colors: {} }),
    ...(goals && { protein_goal: g.protein, carbs_goal: g.carbs, fat_goal: g.fat }),
    ...profile,
    ...(colors && { category_colors: Object.fromEntries(Object.entries(colors).map(([id, c]) => [id, COLOR_UPDATE[c] || c])) }),
    id: 'me', updated_at: new Date().toISOString(), is_deleted: false, _dirty: true,
  }]);
  ['goals', 'profile', 'category_colors'].forEach(removeKey);
}
