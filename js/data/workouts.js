// 運動類別顏色、健身動作、泳式、運動紀錄、每日健身時間
// gym_moves（健身動作）：{ id, name, part }
// swim_strokes：{ id, name }
// workout_logs（健身）：{ id, date, category: 'gym', exerciseId, name, part, sets: [{ weight, reps }], note }
// workout_logs（其他）：{ id, date, category, name, minutes, distance, elevation, calories, note }
// 游泳另有 strokes: ['自由式', '蛙式']，name 是把泳式串起來的顯示文字
// workout_sessions（健身時間）：{ date, minutes, calories }，一天一筆
import { CATEGORIES, GYM } from '../config.js';
import { newId } from './storage.js';
import { gymMovesTable, settingsTable, swimStrokesTable, workoutLogsTable, workoutSessionsTable } from './tables.js';

const inRange = (from, to) => x => x.date >= from && x.date <= to;

export async function getCategories() {
  const colors = settingsTable.all()[0].category_colors;
  return CATEGORIES.map(c => ({ ...c, color: colors[c.id] || c.color }));
}
// colors：{ 類別 id: 色碼 }，可一次改多個
export async function saveCategoryColors(colors) {
  settingsTable.put({ id: 'me', category_colors: { ...settingsTable.all()[0].category_colors, ...colors } });
}

// 刪掉後又加回同名項目時，恢復原本那一列，「上次成績」和進步圖才接得上
function addOrRestore(table, item) {
  const deleted = table.findDeleted(r => r.name === item.name);
  table.put({ id: deleted?.id || newId(), ...item, created_at: new Date().toISOString() });
}
export async function getGymMoves() { return gymMovesTable.all(); }
export async function addGymMove(move) { addOrRestore(gymMovesTable, move); }
export async function deleteGymMove(id) { gymMovesTable.remove(id); }

export async function getSwimStrokes() { return swimStrokesTable.all(); }
export async function addSwimStroke(stroke) { addOrRestore(swimStrokesTable, stroke); }
export async function deleteSwimStroke(id) { swimStrokesTable.remove(id); }

export async function getWorkoutLogs(from, to = from) { return workoutLogsTable.all().filter(inRange(from, to)); }
export async function getAllGymLogs() { return workoutLogsTable.all().filter(l => l.category === GYM); }
export async function getWorkoutLog(id) { return workoutLogsTable.all().find(l => l.id === id); }
export async function addWorkoutLog(log) { workoutLogsTable.put({ id: newId(), ...log }); }
export async function updateWorkoutLog(id, changes) { workoutLogsTable.put({ id, ...changes }); }
export async function deleteWorkoutLog(id) { workoutLogsTable.remove(id); }

export async function getSessions(from, to = from) { return workoutSessionsTable.all().filter(inRange(from, to)); }
export async function saveSession(session) {
  if (session.minutes > 0) workoutSessionsTable.put(session); else workoutSessionsTable.remove(session.date);
}
