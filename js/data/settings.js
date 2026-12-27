import { DEFAULT_GOALS, DEFAULT_PROFILE } from '../config.js';
import { kcalFromMacros } from '../logic/nutrition.js';
import { read, write, readText, writeText, removeKey } from './storage.js';

// 只存三大營養素；熱量目標每次由它們算出，兩者不會不一致
export async function getGoals() {
  const { protein, carbs, fat } = { ...DEFAULT_GOALS, ...read('goals', {}) };
  return { protein, carbs, fat, calories: kcalFromMacros(protein, carbs, fat) };
}
export async function saveGoals({ protein, carbs, fat }) { write('goals', { protein, carbs, fat }); }

export async function getProfile() { return { ...DEFAULT_PROFILE, ...read('profile', {}) }; }
export async function saveProfile(profile) { write('profile', profile); }

// 'dark' 深色、'light' 亮色、'system' 跟隨系統
export async function getTheme() { return read('theme', 'dark'); }
export async function saveTheme(theme) { write('theme', theme); }

// API Key 只留在這台裝置，之後接 Supabase 也不應該上傳
export async function getGeminiKey() { return readText('gemini_api_key'); }
export async function saveGeminiKey(key) { writeText('gemini_api_key', key); }
export async function clearGeminiKey() { removeKey('gemini_api_key'); }
