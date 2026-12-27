// 拍照辨識視窗
import { getGeminiKey } from '../data/settings.js';
import { analyzeFood } from '../services/gemini.js';
import { $, esc, showToast } from './dom.js';
import { on } from './events.js';
import { switchPage } from './nav.js';

let result = null;
let imageUrl = null;
let closable = false;

function open(html, canClose) {
  closable = canClose;
  $('ai-modal-body').innerHTML = html;
  $('ai-modal').style.display = 'block';
}
function close() {
  $('ai-modal').style.display = 'none';
  result = null;
  imageUrl = null;
}
const imageTag = () => imageUrl
  ? `<img src="${esc(imageUrl)}" alt="" style="width:100%;max-height:140px;object-fit:cover;border-radius:10px;margin-bottom:14px">` : '';

function showLoading() {
  open(`${imageTag()}<div style="text-align:center;padding:16px 0">
    <div class="ai-spinner" style="margin:0 auto 12px"></div>
    <div style="font-size:14px;color:var(--text2);font-weight:600">AI 正在分析食物營養⋯</div></div>`, false);
}
function showResult(r) {
  const rows = [['食物名稱', r.name], ['蛋白質', r.protein + ' g'], ['碳水化合物', r.carbs + ' g'], ['脂肪', r.fat + ' g'], ['熱量', r.calories + ' kcal']];
  open(`<div class="modal-title">📷 辨識結果</div>${imageTag()}
    ${rows.map(([k, v]) => `<div class="ai-result-row"><span class="ai-result-label">${k}</span><span class="ai-result-val">${esc(v)}</span></div>`).join('')}
    ${r.note ? `<div style="font-size:12px;color:var(--text3);margin-top:10px;padding:8px 10px;background:var(--surface2);border-radius:8px">💡 ${esc(r.note)}</div>` : ''}
    <div class="ai-btn-row">
      <button class="btn btn-secondary" style="flex:1" data-action="ai-close">取消</button>
      <button class="btn btn-primary" style="flex:2" data-action="ai-apply">✅ 填入表單</button>
    </div>`, true);
}
function showError(message) {
  open(`<div style="text-align:center;padding:16px 0">
      <div style="font-size:36px">😅</div>
      <div style="margin-top:10px;font-size:15px;font-weight:700">辨識失敗</div>
      <div style="margin-top:6px;font-size:13px;color:var(--text2)">無法辨識，請重試或手動輸入</div>
      <div style="margin-top:10px;font-size:11px;color:var(--danger);background:var(--danger-light);padding:8px 10px;border-radius:8px;word-break:break-all;text-align:left">${esc(message)}</div>
    </div>
    <div class="ai-btn-row">
      <button class="btn btn-secondary" style="flex:1" data-action="ai-close">關閉</button>
      <button class="btn btn-primary" style="flex:1" data-action="ai-retry">重試</button>
    </div>`, true);
}

function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('圖片讀取失敗'));
    reader.readAsDataURL(file);
  });
}

on({
  'pick-photo': () => $('photo-input').click(),
  'photo-selected': async (_, input) => {
    const file = input.files[0];
    if (!file) return;
    input.value = '';
    const apiKey = await getGeminiKey();
    if (!apiKey) {
      showToast('⚠️ 請先到設定頁填入 Gemini API Key');
      await switchPage('settings');
      return;
    }
    imageUrl = await readAsDataUrl(file);
    showLoading();
    try {
      const r = await analyzeFood({ apiKey, base64: imageUrl.split(',')[1], mime: file.type || 'image/jpeg' });
      if (!r.found) { showError(r.message); return; }
      result = r;
      showResult(r);
    } catch (err) {
      showError(err.message || '未知錯誤');
    }
  },
  'ai-backdrop': (_, el, e) => { if (closable && e.target === el) close(); },
  'ai-close': close,
  'ai-retry': () => { close(); $('photo-input').click(); },
  'ai-apply': () => {
    if (!result) return;
    $('f-name').value = result.name;
    $('f-protein').value = result.protein;
    $('f-carbs').value = result.carbs;
    $('f-fat').value = result.fat;
    $('calc-kcal-val').textContent = result.calories + ' kcal';
    close();
    showToast('✅ 已填入，確認後按加入今日');
    $('f-name').scrollIntoView({ behavior: 'smooth', block: 'center' });
  },
});
