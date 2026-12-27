// 運動相關計算（純函式，不碰畫面也不碰資料）
import { BODY_PARTS, GYM } from '../config.js';

export function metCalories(met, weightKg, minutes) {
  return Math.round(met * weightKg * minutes / 60);
}
export function setsVolume(sets) {
  return sets.reduce((s, x) => s + x.weight * x.reps, 0);
}
export function formatSets(sets) {
  return sets.map(s => s.weight > 0 ? `${s.weight}kg×${s.reps}` : `${s.reps} 下`).join('、');
}

const isGym = e => e.category === GYM;
const sum = (arr, fn) => arr.reduce((s, x) => s + fn(x), 0);

// entries：運動紀錄；sessions：每天的健身時間
export function summarizeWorkouts(entries, sessions) {
  const gym = entries.filter(isGym);
  const timed = sessions.filter(s => s.minutes > 0);
  const others = entries.filter(e => !isGym(e));
  return {
    entryCount: entries.length,
    setCount: sum(gym, e => e.sets.length),
    volume: sum(gym, e => setsVolume(e.sets)),
    calories: sum(timed, s => s.calories) + sum(others, e => e.calories),
    hasCalories: timed.length + others.length > 0,
    trainingDays: new Set([...entries, ...timed].map(x => x.date)).size,
  };
}

// 月曆用：{ 日期: Set(當天做過的類別) }，只填健身時間也算有健身
export function categoriesByDate(entries, sessions) {
  const map = {};
  const mark = (date, category) => (map[date] ||= new Set()).add(category);
  entries.forEach(e => mark(e.date, e.category));
  sessions.filter(s => s.minutes > 0).forEach(s => mark(s.date, GYM));
  return map;
}

export function volumeByDate(dates, entries) {
  return dates.map(date => ({
    date,
    volume: sum(entries.filter(e => isGym(e) && e.date === date), e => setsVolume(e.sets)),
  }));
}

export function setsByPart(entries) {
  return BODY_PARTS.map(part => ({
    part,
    count: sum(entries.filter(e => isGym(e) && e.part === part), e => e.sets.length),
  }));
}

// 單一動作最近幾次的最佳表現；全程徒手的動作改看次數
export function exerciseProgress(entries, limit = 7) {
  const byDate = {};
  entries.forEach(e => { (byDate[e.date] ||= []).push(...e.sets); });
  const recent = Object.keys(byDate).sort().slice(-limit);
  const useWeight = recent.some(d => byDate[d].some(s => s.weight > 0));
  return {
    unit: useWeight ? 'kg' : '下',
    points: recent.map(date => ({
      date, value: Math.max(...byDate[date].map(s => useWeight ? s.weight : s.reps)),
    })),
  };
}

// 整理輸入中的組別：空白列略過，填了重量卻沒有次數則回報錯誤
export function parseDraftSets(draft) {
  const sets = [];
  for (const [i, row] of draft.entries()) {
    const blankWeight = String(row.weight).trim() === '';
    const blankReps = String(row.reps).trim() === '';
    if (blankWeight && blankReps) continue;
    const weight = blankWeight ? 0 : Number(row.weight);
    const reps = Number(row.reps);
    if (!Number.isInteger(reps) || reps <= 0) return { error: `第 ${i + 1} 組請填入次數` };
    if (!(weight >= 0)) return { error: `第 ${i + 1} 組的重量不正確` };
    sets.push({ weight, reps });
  }
  return sets.length ? { sets } : { error: '請至少填一組' };
}

// 新增與編輯共用：檢查輸入並整理成要存的欄位，回傳 { fields } 或 { error }
// input 的值都是輸入框的原始文字；健身動作、日期與熱量由呼叫的地方補上
export function buildWorkoutFields(category, input) {
  const note = input.note.trim();
  if (category.id === GYM) {
    const { sets, error } = parseDraftSets(input.sets);
    return error ? { error } : { fields: { sets, note } };
  }
  const fields = { name: category.label, note };
  if (category.id === 'swim') {
    if (!input.strokes.length) return { error: '請至少選一種泳式' };
    fields.strokes = input.strokes;
    fields.name = input.strokes.join('、');
  } else if (category.nameLabel) {
    fields.name = input.name.trim();
    if (!fields.name) return { error: `請輸入${category.nameLabel}` };
  }
  const positive = text => { const n = parseFloat(text); return n > 0 ? n : null; };
  fields.minutes = positive(input.minutes);
  if (!fields.minutes) return { error: '請輸入運動時間' };
  fields.distance = category.distanceUnit ? positive(input.distance) : null;
  fields.elevation = category.elevation ? positive(input.elevation) : null;
  return { fields };
}

// 指定日期之前，最近一次做這個動作的紀錄（含備註）；沒有就回傳 null
export function findLastRecord(gymLogs, exerciseId, beforeDate) {
  const past = gymLogs.filter(l => l.exerciseId === exerciseId && l.date < beforeDate);
  if (!past.length) return null;
  const date = past.map(l => l.date).sort().at(-1);
  const sameDay = past.filter(l => l.date === date);
  return {
    date,
    sets: sameDay.flatMap(l => l.sets),
    note: sameDay.map(l => l.note).filter(Boolean).join('；'),
  };
}
