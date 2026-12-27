// 拍照辨識：選照片 → 補充說明 → AI 辨識 → 逐項調整克數 → 加入紀錄
import { MEALS } from '../config.js';
import { state } from '../state.js';
import { getGeminiKey } from '../data/settings.js';
import { addFoodLog } from '../data/foods.js';
import { fmt, kcalFromMacros, scaleByGrams, sumMacros } from '../logic/nutrition.js';
import { analyzeFood } from '../services/gemini.js';
import { preparePhoto } from '../services/image.js';
import { $, esc, badges, showToast } from './dom.js';
import { on } from './events.js';
import { openSheet, closeSheet } from './edit-sheet.js';
import { icon } from './icons.js';
import { refreshPage, switchPage } from './nav.js';

let photo = null;
let description = '';
let request = null; // 進行中的辨識，可取消
let items = [];     // { base: AI 的原始估計, grams: 目前克數 }
let meal = '';

function sheet(title, html) {
  openSheet({ title, html, onClose: reset });
}
function reset() {
  request?.abort();
  request = photo = null;
  description = '';
  items = [];
}

const photoTag = () => `<img class="photo-preview" src="${esc(photo.dataUrl)}" alt="要辨識的照片">`;
const descriptionField = label => `<div class="form-group"><label class="form-label" for="ai-description">${label}</label>
    <textarea class="form-input note-input" id="ai-description" rows="3" maxlength="300" placeholder="例：雞腿便當，飯只吃一半，雞腿約 150g">${esc(description)}</textarea></div>`;

// ─── 1. 補充說明 ───
function showDescribe() {
  sheet('拍照辨識', `${photoTag()}
    ${descriptionField('補充說明（選填）')}
    <div class="field-note" style="margin:-6px 0 16px">寫下照片看不出來的事會更準，例如克數、醬料、油炸或清蒸、有沒有吃完。</div>
    <button class="btn btn-primary" data-action="ai-start">開始辨識</button>`);
}

// ─── 2. 辨識 ───
async function start() {
  description = $('ai-description').value.trim();
  const apiKey = await getGeminiKey();
  const current = request = new AbortController();
  sheet('辨識中', `${photoTag()}
    <div class="ai-loading"><div class="ai-spinner"></div><div id="ai-status">正在辨識每樣食物和份量⋯</div><div class="field-note" id="ai-seconds"></div></div>`);
  const begin = Date.now();
  const ticker = setInterval(() => {
    if (request === current) $('ai-seconds').textContent = `已等候 ${Math.round((Date.now() - begin) / 1000)} 秒`;
  }, 1000);
  try {
    const result = await analyzeFood({ apiKey, base64: photo.base64, mime: photo.mime, description, signal: current.signal,
      onBackup: () => { if (request === current) $('ai-status').textContent = '主要模型沒有回應，改用備用模型⋯'; },
    });
    clearInterval(ticker);
    if (request !== current) return; // 等待時已關閉或重新辨識
    if (result.items.length) showResult(result);
    else showError(result.note || '照片裡認不出食物');
  } catch (err) {
    if (request === current) showError(err.message || '發生錯誤');
  } finally {
    clearInterval(ticker);
  }
}

function showError(message) {
  sheet('辨識失敗', `${photoTag()}
    <p class="ai-error">${esc(message)}</p>
    ${descriptionField('補充說明（選填）')}
    <button class="btn btn-primary" data-action="ai-start">重新辨識</button>`);
}

// ─── 3. 結果 ───
function showResult({ mealName, items: found, note, usedBackup }) {
  items = found.map(base => ({ base, grams: base.grams }));
  meal = state.selectedMeal;
  sheet('辨識結果', `
    <div class="form-group"><label class="form-label" for="ai-name">餐點名稱</label>
      <input class="form-input" id="ai-name" type="text" value="${esc(mealName || found.map(i => i.name).join('、'))}"></div>
    <div class="meal-select" id="ai-meals"></div>
    <div class="field-note">克數不對可以直接改，營養會跟著重算。</div>
    <div id="ai-items"></div>
    <div class="ai-total" id="ai-total" aria-live="polite"></div>
    ${note ? `<p class="ai-note">${esc(note)}</p>` : ''}
    ${usedBackup ? '<p class="ai-note">主要模型沒有回應或忙線，這次改用備用模型，準確度可能較低。</p>' : ''}
    <button class="btn btn-primary" data-action="ai-add">加入紀錄</button>
    <div class="ai-again">
      ${descriptionField('不準嗎？補充說明後再辨識一次')}
      <button class="btn btn-secondary" data-action="ai-start">重新辨識</button>
    </div>`);
  renderMeals();
  renderItems();
}

function renderMeals() { $('ai-meals').innerHTML = badges(MEALS.map(m => [m, m]), meal, 'ai-meal'); }

const macrosText = m => `蛋白 ${fmt(m.protein)}g・碳水 ${fmt(m.carbs)}g・脂肪 ${fmt(m.fat)}g`;

function renderItems() {
  $('ai-items').innerHTML = items.map((item, i) => `<div class="ai-item">
      <div class="ai-item-info"><div class="food-item-name">${esc(item.base.name)}</div><div class="food-item-macros" id="ai-macros-${i}"></div></div>
      <input class="settings-row-input" type="number" inputmode="numeric" min="0" aria-label="${esc(item.base.name)}克數" value="${item.grams}" data-input="ai-grams" data-index="${i}">
      <span class="ai-unit">g</span>
      <button type="button" class="food-action-btn" data-action="ai-remove" data-index="${i}" aria-label="移除${esc(item.base.name)}" ${items.length === 1 ? 'disabled' : ''}>${icon('close')}</button>
    </div>`).join('');
  renderAmounts();
}
// 只更新數字，不重畫輸入框，打字才不會中斷
function renderAmounts() {
  items.forEach((item, i) => { $('ai-macros-' + i).textContent = macrosText(scaleByGrams(item.base, item.grams)); });
  const total = totalMacros();
  $('ai-total').innerHTML = `<span>${macrosText(total)}</span><b>${kcalFromMacros(total.protein, total.carbs, total.fat).toLocaleString()} kcal</b>`;
}
function totalMacros() { return sumMacros(items.map(i => scaleByGrams(i.base, i.grams))); }

on({
  'pick-photo': async () => {
    if (await getGeminiKey()) { $('photo-input').click(); return; }
    showToast('請先到設定頁填入 Gemini API Key');
    await switchPage('settings');
  },
  'photo-selected': async (_, input) => {
    const file = input.files[0];
    if (!file) return;
    input.value = '';
    photo = await preparePhoto(file);
    showDescribe();
  },
  'ai-start': start,
  'ai-meal': ({ value }) => { meal = value; renderMeals(); },
  'ai-grams': ({ index }, el) => { items[index].grams = Math.max(0, parseFloat(el.value) || 0); renderAmounts(); },
  'ai-remove': ({ index }) => { items.splice(Number(index), 1); renderItems(); },
  'ai-add': async () => {
    const name = $('ai-name').value.trim();
    if (!name) { showToast('請輸入餐點名稱'); return; }
    const total = totalMacros();
    await addFoodLog({
      date: state.selectedDate, name, ...total,
      calories: kcalFromMacros(total.protein, total.carbs, total.fat), meal,
    });
    closeSheet();
    showToast(`已加入：${name}`);
    await refreshPage();
  },
});
