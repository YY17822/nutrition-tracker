// 設定頁：營養目標、個人資料、Gemini API Key
import { getGoals, saveGoals, getProfile, saveProfile, getTheme, getGeminiKey, saveGeminiKey, clearGeminiKey } from '../data/settings.js';
import { calcEnergy } from '../logic/nutrition.js';
import { testKey } from '../services/gemini.js';
import { $, esc, showToast } from './dom.js';
import { on } from './events.js';
import { confirmDelete } from './confirm.js';
import { renderThemeSelect } from './theme.js';
import { renderAccount } from './account.js';

const GOAL_KEYS = ['protein', 'carbs', 'fat'];
const PROFILE_KEYS = ['height', 'weight', 'age', 'activity'];

export async function loadSettings() {
  const [goals, profile, key, theme] = await Promise.all([getGoals(), getProfile(), getGeminiKey(), getTheme()]);
  return () => {
    GOAL_KEYS.forEach(k => fill('g-' + k, goals[k]));
    PROFILE_KEYS.forEach(k => fill('p-' + k, profile[k]));
    renderGoalCalories(goals);
    renderEnergy(profile);
    renderThemeSelect(theme);
    renderAccount();
    fill('gemini-key-input', '');
    if (key) keyStatus('API Key 已設定', 'accent'); else keyStatus('尚未設定 API Key', 'text3');
  };
}

// 正在輸入的欄位不覆蓋，避免打到一半被舊資料蓋掉
function fill(id, value) {
  if (document.activeElement !== $(id)) $(id).value = value;
}
function renderGoalCalories(goals) {
  $('g-calories').textContent = `${goals.calories.toLocaleString()} kcal`;
}
function renderEnergy(profile) {
  const { bmr, tdee, bulk } = calcEnergy(profile);
  $('bmr-val').textContent = bmr + ' kcal';
  $('tdee-val').textContent = tdee + ' kcal';
  $('bulk-val').textContent = bulk + ' kcal';
}
function keyStatus(text, color) {
  $('key-status').innerHTML = `<span style="color:var(--${color})">${esc(text)}</span>`;
}
// 欄位清空或填 0 時沿用原本的值，不會存進錯的數字
function readFields(prefix, keys, current) {
  const next = { ...current };
  keys.forEach(k => { const v = parseFloat($(prefix + k).value); if (v > 0) next[k] = v; });
  return next;
}

on({
  'save-goals': async () => {
    await saveGoals(readFields('g-', GOAL_KEYS, await getGoals()));
    renderGoalCalories(await getGoals());
  },
  'save-profile': async () => {
    const profile = readFields('p-', PROFILE_KEYS, await getProfile());
    await saveProfile(profile);
    renderEnergy(profile);
  },
  'save-key': async () => {
    const input = $('gemini-key-input');
    const key = input.value.trim();
    if (!key || key.includes('•')) { showToast('請貼上你的 API Key'); return; }
    await saveGeminiKey(key);
    input.value = '';
    input.type = 'password';
    keyStatus('API Key 已儲存（僅存於本裝置）', 'accent');
    showToast('Gemini API Key 已儲存');
  },
  'clear-key': async () => {
    if (!await getGeminiKey()) { showToast('目前沒有儲存 API Key'); return; }
    if (!await confirmDelete({ title: '清除 API Key？', message: '清除後要重新貼上 Key，才能使用拍照辨識。', action: '清除' })) return;
    await clearGeminiKey();
    $('gemini-key-input').value = '';
    keyStatus('已清除，請重新輸入', 'text3');
    showToast('已清除 API Key');
  },
  'toggle-key': () => {
    const input = $('gemini-key-input');
    input.type = input.type === 'password' ? 'text' : 'password';
  },
  'test-key': async () => {
    const key = await getGeminiKey();
    if (!key) { showToast('請先儲存 API Key'); return; }
    keyStatus('測試中，最多約 30 秒⋯', 'text3');
    try {
      const results = await testKey(key);
      const usable = results.some(r => !r.error);
      keyStatus([
        usable ? 'Key 有效，可以使用拍照辨識' : 'Key 有效，但目前沒有模型回應，請稍後再試',
        ...results.map(r => `${r.model}：${r.error || `正常（${r.seconds.toFixed(1)} 秒）`}`),
      ].join('\n'), usable ? 'accent' : 'danger');
    } catch (err) {
      keyStatus('' + err.message, 'danger');
    }
  },
});
