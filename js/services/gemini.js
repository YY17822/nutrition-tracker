// Gemini 食物照片辨識：照片 + 使用者的文字說明 → 逐項食物與營養
import { GEMINI_MODELS } from '../config.js';

const ANALYZE_TIMEOUT = 25; // 每個模型最多等幾秒

// ─── 給 AI 的指令 ───
function buildPrompt(description) {
  const hint = description
    ? `我的補充說明：${JSON.stringify(description)}\n說明和照片不一致時，以說明為準。`
    : '我沒有提供補充說明，請只根據照片判斷。';
  return `我正在健身，需要記錄這一餐的蛋白質、碳水、脂肪。
請盡量準確地估算，不要為了符合健身目標而高估或低估，也不需要評論吃得夠不夠。

${hint}

步驟：
1. 列出每一樣食物，包含看得出來的醬料和烹調用油。
2. 用餐具、容器的大小推估每樣食物「可食部分」的克數，不含骨頭和殼。
3. 依克數和烹調方式，估算每樣食物的蛋白質、碳水、脂肪（公克）。
4. 不確定的地方簡短寫在 note。

使用繁體中文。只回傳 JSON，格式：
{"meal_name":"這一餐的簡短名稱","items":[{"name":"食物","grams":數字,"protein":數字,"carbs":數字,"fat":數字}],"note":"備註"}
如果照片和說明都看不出食物，items 回傳空陣列，並在 note 說明原因。`;
}

// ─── 呼叫 API ───
const API = 'https://generativelanguage.googleapis.com/v1beta/models/';

// 超過 seconds 沒有回應就放棄，避免畫面一直停在等待
async function request(url, { signal, seconds, ...options } = {}) {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; controller.abort(); }, seconds * 1000);
  const cancel = () => controller.abort();
  signal?.addEventListener('abort', cancel);
  if (signal?.aborted) cancel();
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    const data = await res.json().catch(err => { if (controller.signal.aborted) throw err; return {}; });
    if (!res.ok) throw Object.assign(new Error(data.error?.message || 'HTTP ' + res.status), { status: res.status });
    return data;
  } catch (err) {
    if (err.status) throw err;
    if (timedOut) throw Object.assign(new Error('Google 太久沒有回應，請稍後再試，或先手動輸入'), { timedOut: true });
    if (signal?.aborted) throw err;
    throw new Error('連不上 Google，請檢查網路後再試');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
  }
}

async function generate(model, apiKey, contents, { signal, seconds }) {
  const call = body => request(`${API}${model}:generateContent?key=${encodeURIComponent(apiKey)}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal, seconds,
  });
  try {
    return await call({ contents, generationConfig: { thinkingConfig: { thinkingLevel: 'low' } } }); // 思考少一點，回應較快
  } catch (err) {
    if (err.status !== 400 || !/thinking/i.test(err.message)) throw err;
    return call({ contents }); // 模型不接受這個設定時，用預設值
  }
}

// 沒回應、忙線、額度用完或模型不存在時，值得換下一個模型
const shouldTryNext = err => err.timedOut || [404, 429, 500, 503, 504].includes(err.status);

function readableError(err) {
  if (err.status === 429) return new Error('目前的使用次數已達上限，請稍後再試，或先手動輸入');
  if ([500, 503, 504].includes(err.status)) return new Error('Google 的服務忙線中，請稍後再試');
  return err;
}

// 回傳 { mealName, items: [{ name, grams, protein, carbs, fat }], note, usedBackup }
// onBackup：主要模型失敗、開始改用備用模型時執行
export async function analyzeFood({ apiKey, base64, mime, description, signal, onBackup }) {
  const contents = [{ parts: [{ inline_data: { mime_type: mime, data: base64 } }, { text: buildPrompt(description) }] }];
  let lastError;
  for (const [i, model] of GEMINI_MODELS.entries()) {
    if (i > 0) onBackup?.();
    try {
      const data = await generate(model, apiKey, contents, { signal, seconds: ANALYZE_TIMEOUT });
      return { ...parseMeal(data), usedBackup: i > 0 };
    } catch (err) {
      if (signal?.aborted) throw err;
      lastError = err;
      if (!shouldTryNext(err)) break;
    }
  }
  throw readableError(lastError);
}

function parseMeal(data) {
  const parts = data.candidates?.[0]?.content?.parts || [];
  const parsed = extractJSON(parts.filter(p => !p.thought).map(p => p.text || '').join(''));
  if (!parsed) throw new Error('AI 的回覆無法解析，請再試一次');
  const amount = v => Math.max(0, Number(v) || 0);
  return {
    mealName: String(parsed.meal_name || '').trim(),
    items: (Array.isArray(parsed.items) ? parsed.items : []).map(i => ({
      name: String(i.name || '未知食物'),
      grams: Math.round(amount(i.grams)),
      protein: amount(i.protein), carbs: amount(i.carbs), fat: amount(i.fat),
    })),
    note: String(parsed.note || '').trim(),
  };
}

// 先確認 Key 本身有效（很快），再實際問每個模型一句話
// 回傳 [{ model, seconds }] 或 [{ model, error }]；Key 無效時直接丟出錯誤
export async function testKey(apiKey) {
  await request(`${API.slice(0, -1)}?pageSize=1&key=${encodeURIComponent(apiKey)}`, { seconds: 15 });
  return Promise.all(GEMINI_MODELS.map(async model => {
    const start = Date.now();
    try {
      await generate(model, apiKey, [{ parts: [{ text: 'say ok' }] }], { seconds: 20 });
      return { model, seconds: Math.max(0.1, (Date.now() - start) / 1000) };
    } catch (err) {
      return { model, error: err.timedOut ? '20 秒內沒有回應' : readableError(err).message };
    }
  }));
}

// 用括號計數法取出最外層 JSON，可正確處理巢狀結構
export function extractJSON(text) {
  const start = text.indexOf('{');
  if (start === -1) return null;
  let depth = 0, inString = false, escape = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (escape) { escape = false; continue; }
    if (c === '\\' && inString) { escape = true; continue; }
    if (c === '"') { inString = !inString; continue; }
    if (inString) continue;
    if (c === '{') depth++;
    if (c === '}' && --depth === 0) {
      try { return JSON.parse(text.slice(start, i + 1)); } catch { return null; }
    }
  }
  return null;
}
