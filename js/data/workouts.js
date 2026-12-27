// 運動類別顏色、健身動作、泳式、運動紀錄、每日健身時間
// exercises（健身動作）：{ id, name, part }
// swim_strokes：{ id, name }
// category_colors：{ 類別 id: 色碼 }，只存使用者改過的
// workout_logs（健身）：{ id, date, category: 'gym', exerciseId, name, part, sets: [{ weight, reps }], note }
// workout_logs（其他）：{ id, date, category, name, minutes, distance, elevation, calories, note }
// 游泳另有 strokes: ['自由式', '蛙式']，name 是把泳式串起來的顯示文字
// workout_sessions（健身時間）：{ date, minutes, calories }，一天一筆
import { CATEGORIES, DEFAULT_GYM_MOVES, DEFAULT_SWIM_STROKES, GYM } from '../config.js';
import { read, write, newId } from './storage.js';

const MOVES = 'exercises';
const STROKES = 'swim_strokes';
const COLORS = 'category_colors';
const LOGS = 'workout_logs';
const SESSIONS = 'workout_sessions';
const inRange = (from, to) => x => x.date >= from && x.date <= to;

export async function getCategories() {
  const colors = read(COLORS, {});
  return CATEGORIES.map(c => ({ ...c, color: colors[c.id] || c.color }));
}
// colors：{ 類別 id: 色碼 }，可一次改多個
export async function saveCategoryColors(colors) {
  write(COLORS, { ...read(COLORS, {}), ...colors });
}

export async function getGymMoves() { return read(MOVES, DEFAULT_GYM_MOVES); }
// 刪掉後又加回同名動作時，沿用舊紀錄的 id，「上次成績」和進步圖才接得上
export async function addGymMove(move) {
  const moves = read(MOVES, DEFAULT_GYM_MOVES);
  const past = read(LOGS, []).filter(l => l.category === GYM && l.name === move.name
    && !moves.some(m => m.id === l.exerciseId)).at(-1);
  write(MOVES, [...moves, { id: past?.exerciseId || newId(), ...move }]);
}
export async function deleteGymMove(id) {
  write(MOVES, read(MOVES, DEFAULT_GYM_MOVES).filter(m => m.id !== id));
}

export async function getSwimStrokes() { return read(STROKES, DEFAULT_SWIM_STROKES); }
export async function addSwimStroke(stroke) {
  write(STROKES, [...read(STROKES, DEFAULT_SWIM_STROKES), { id: newId(), ...stroke }]);
}
export async function deleteSwimStroke(id) {
  write(STROKES, read(STROKES, DEFAULT_SWIM_STROKES).filter(s => s.id !== id));
}

export async function getWorkoutLogs(from, to = from) {
  return read(LOGS, []).filter(inRange(from, to));
}
export async function getAllGymLogs() {
  return read(LOGS, []).filter(l => l.category === GYM);
}
// 指定日期之前，最近一次做這個動作的紀錄（含備註）
export async function getLastRecord(exerciseId, beforeDate) {
  const past = read(LOGS, []).filter(l => l.category === GYM && l.exerciseId === exerciseId && l.date < beforeDate);
  if (!past.length) return null;
  const date = past.map(l => l.date).sort().at(-1);
  const sameDay = past.filter(l => l.date === date);
  return {
    date,
    sets: sameDay.flatMap(l => l.sets || []),
    note: sameDay.map(l => l.note).filter(Boolean).join('；'),
  };
}
export async function addWorkoutLog(log) {
  write(LOGS, [...read(LOGS, []), { id: newId(), ...log }]);
}
export async function getWorkoutLog(id) { return read(LOGS, []).find(l => l.id === id); }
export async function updateWorkoutLog(id, changes) {
  write(LOGS, read(LOGS, []).map(l => (l.id === id ? { ...l, ...changes } : l)));
}
export async function deleteWorkoutLog(id) {
  write(LOGS, read(LOGS, []).filter(l => l.id !== id));
}

export async function getSessions(from, to = from) {
  return read(SESSIONS, []).filter(inRange(from, to));
}
export async function saveSession(session) {
  const others = read(SESSIONS, []).filter(s => s.date !== session.date);
  write(SESSIONS, session.minutes > 0 ? [...others, session] : others);
}
