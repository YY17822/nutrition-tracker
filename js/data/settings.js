import { kcalFromMacros } from '../logic/nutrition.js';
import { read, write, readText, writeText, removeKey } from './storage.js';
import { settingsTable } from './tables.js';

const current = () => settingsTable.all()[0];

// 只存三大營養素；熱量目標每次由它們算出，兩者不會不一致
export async function getGoals() {
  const { protein_goal: protein, carbs_goal: carbs, fat_goal: fat } = current();
  return { protein, carbs, fat, calories: kcalFromMacros(protein, carbs, fat) };
}
export async function saveGoals({ protein, carbs, fat }) {
  settingsTable.put({ id: 'me', protein_goal: protein, carbs_goal: carbs, fat_goal: fat });
}

export async function getProfile() {
  const { height, weight, age, activity } = current();
  return { height, weight, age, activity };
}
export async function saveProfile({ height, weight, age, activity }) {
  settingsTable.put({ id: 'me', height, weight, age, activity });
}

// ─── 以下只留在這台裝置，不會同步 ───
// 'dark' 深色、'light' 亮色、'system' 跟隨系統
export async function getTheme() { return read('theme', 'dark'); }
export async function saveTheme(theme) { write('theme', theme); }

export async function getGeminiKey() { return readText('gemini_api_key'); }
export async function saveGeminiKey(key) { writeText('gemini_api_key', key); }
export async function clearGeminiKey() { removeKey('gemini_api_key'); }
