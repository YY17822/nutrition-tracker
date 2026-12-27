import { DEFAULT_GOALS, DEFAULT_PROFILE } from '../config.js';
import { read, write, readText, writeText, removeKey } from './storage.js';

export async function getGoals() { return { ...DEFAULT_GOALS, ...read('goals', {}) }; }
export async function saveGoals(goals) { write('goals', goals); }

export async function getProfile() { return { ...DEFAULT_PROFILE, ...read('profile', {}) }; }
export async function saveProfile(profile) { write('profile', profile); }

// 'dark' 深色、'light' 亮色、'system' 跟隨系統
export async function getTheme() { return read('theme', 'dark'); }
export async function saveTheme(theme) { write('theme', theme); }

// API Key 只留在這台裝置，之後接 Supabase 也不應該上傳
export async function getGeminiKey() { return readText('gemini_api_key'); }
export async function saveGeminiKey(key) { writeText('gemini_api_key', key); }
export async function clearGeminiKey() { removeKey('gemini_api_key'); }
