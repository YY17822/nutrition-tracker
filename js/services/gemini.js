// Gemini 食物照片辨識
import { GEMINI_MODELS } from '../config.js';

const PROMPT = '你是營養師。分析這張食物照片，把所有食物加總成一份的總營養。只能回傳這個格式的純JSON，絕對不能有其他文字、換行說明、或巢狀物件：{"found":true,"name":"食物總稱","protein":數字,"carbs":數字,"fat":數字,"calories":數字,"note":"份量說明"} 數值全部是整數。若不是食物回傳：{"found":false,"message":"說明"}';
const RETRYABLE = ['high demand', 'overloaded', 'not found', 'quota', 'RESOURCE_EXHAUSTED', '503', '429', 'not supported'];

async function callModel(model, apiKey, body) {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
  );
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || 'HTTP ' + res.status);
  }
  return res.json();
}

// 回傳 { found: true, name, protein, carbs, fat, calories, note } 或 { found: false, message }
export async function analyzeFood({ apiKey, base64, mime }) {
  const body = {
    contents: [{ parts: [{ text: PROMPT }, { inline_data: { mime_type: mime, data: base64 } }] }],
    generationConfig: { temperature: 0.3, maxOutputTokens: 512 },
  };
  let lastError = null;
  for (const model of GEMINI_MODELS) {
    try {
      const data = await callModel(model, apiKey, body);
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const parsed = extractJSON(text);
      if (!parsed) throw new Error('AI回傳內容無法解析');
      if (!parsed.found) return { found: false, message: parsed.message || '圖片中沒有食物' };
      return {
        found: true,
        name: String(parsed.name || '未知食物'),
        protein: Number(parsed.protein) || 0,
        carbs: Number(parsed.carbs) || 0,
        fat: Number(parsed.fat) || 0,
        calories: Number(parsed.calories) || 0,
        note: String(parsed.note || ''),
      };
    } catch (err) {
      lastError = err;
      if (!RETRYABLE.some(k => (err.message || '').includes(k))) break;
      await new Promise(r => setTimeout(r, 800));
    }
  }
  throw lastError;
}

export async function testKey(apiKey) {
  await callModel(GEMINI_MODELS[0], apiKey, {
    contents: [{ parts: [{ text: 'say ok' }] }],
    generationConfig: { maxOutputTokens: 10 },
  });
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
