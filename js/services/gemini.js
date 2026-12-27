// Gemini 食物照片辨識：照片 + 使用者的文字說明 → 逐項食物與營養
import { GEMINI_MODELS } from '../config.js';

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

const number = description => ({ type: 'number', minimum: 0, description });
const SCHEMA = {
  type: 'object',
  properties: {
    meal_name: { type: 'string', description: '這一餐的簡短名稱' },
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string', description: '食物名稱' },
          grams: number('可食部分的公克數'),
          protein: number('蛋白質公克數'),
          carbs: number('碳水化合物公克數'),
          fat: number('脂肪公克數'),
        },
        required: ['name', 'grams', 'protein', 'carbs', 'fat'],
      },
    },
    note: { type: 'string', description: '不確定的地方；沒有就留空' },
  },
  required: ['meal_name', 'items', 'note'],
};

// ─── 呼叫 API ───
async function callModel(model, apiKey, body, signal) {
  let res;
  try {
    res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal }
    );
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new Error('連不上 Google，請檢查網路後再試');
  }
  if (!res.ok) {
    const detail = await res.json().catch(() => ({}));
    const err = new Error(detail.error?.message || 'HTTP ' + res.status);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

// 模型忙線、額度用完或不存在時，值得換下一個模型
const shouldTryNext = err => [404, 429, 500, 503].includes(err.status);

function readableError(err) {
  if (err.status === 429) return new Error('目前的使用次數已達上限，請稍後再試，或先手動輸入');
  if (err.status === 503 || err.status === 500) return new Error('Google 的服務忙線中，請稍後再試');
  return err;
}

// 回傳 { mealName, items: [{ name, grams, protein, carbs, fat }], note, usedBackup }
export async function analyzeFood({ apiKey, base64, mime, description, signal }) {
  const contents = [{ parts: [{ inline_data: { mime_type: mime, data: base64 } }, { text: buildPrompt(description) }] }];
  const structured = { contents, generationConfig: { responseFormat: { text: { mimeType: 'APPLICATION_JSON', schema: SCHEMA } } } };
  let lastError;
  for (const [i, model] of GEMINI_MODELS.entries()) {
    try {
      let data;
      try {
        data = await callModel(model, apiKey, structured, signal);
      } catch (err) {
        // API 不接受結構化格式時，改靠指令裡的格式說明
        if (err.status !== 400 || !/response_?format|schema|unknown name/i.test(err.message)) throw err;
        data = await callModel(model, apiKey, { contents }, signal);
      }
      return { ...parseMeal(data), usedBackup: i > 0 };
    } catch (err) {
      if (err.name === 'AbortError') throw err;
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

export async function testKey(apiKey) {
  try {
    await callModel(GEMINI_MODELS[0], apiKey, { contents: [{ parts: [{ text: 'say ok' }] }] });
  } catch (err) {
    throw readableError(err);
  }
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
