// 報告頁：飲食與運動的近 7 天統計
import { getGoals } from '../data/settings.js';
import { getFoodLogs } from '../data/foods.js';
import { getWorkoutLogs, getSessions, getAllGymLogs } from '../data/workouts.js';
import { dowOf, lastNDates, shortDate } from '../logic/date.js';
import { fmt, summarizeDiet } from '../logic/nutrition.js';
import { exerciseProgress, setsByPart, summarizeWorkouts, volumeByDate } from '../logic/workout.js';
import { $, esc } from './dom.js';
import { on } from './events.js';
import { refreshPage } from './nav.js';

let progressId = null;

export async function loadReport() {
  const dates = lastNDates(7);
  const range = [dates[0], dates.at(-1)];
  const [goals, foods, workouts, sessions, gymLogs] = await Promise.all([
    getGoals(), getFoodLogs(...range), getWorkoutLogs(...range), getSessions(...range), getAllGymLogs(),
  ]);
  return () => {
    renderDietReport(summarizeDiet(dates, foods, goals));
    renderWorkoutReport(dates, workouts, sessions);
    renderProgress(gymLogs);
  };
}

function renderDietReport(diet) {
  $('stat-grid').innerHTML = statCards([
    ['平均熱量', diet.avgCalories, 'kcal/天'], ['平均蛋白質', diet.avgProtein, 'g/天'],
    ['蛋白質達標率', diet.proteinRate, '%'], ['熱量達標率', diet.calorieRate, '%'],
  ]);
  $('cal-chart').innerHTML = bars(diet.days.map(d => ({ label: dowOf(d.date), value: Math.round(d.calories) })), 'calories');
  $('prot-chart').innerHTML = bars(diet.days.map(d => ({ label: dowOf(d.date), value: Math.round(d.protein) })), 'protein');
}

function renderWorkoutReport(dates, workouts, sessions) {
  const w = summarizeWorkouts(workouts, sessions);
  $('workout-stat-grid').innerHTML = statCards([
    ['訓練天數', w.trainingDays, '天'], ['總組數', w.setCount, '組'],
    ['總訓練量', fmt(w.volume).toLocaleString(), 'kg'],
    ['估算運動熱量', w.hasCalories ? w.calories.toLocaleString() : '—', w.hasCalories ? 'kcal' : ''],
  ]);
  $('volume-chart').innerHTML = bars(volumeByDate(dates, workouts).map(d => ({ label: dowOf(d.date), value: Math.round(d.volume) })), 'volume');
  renderParts(setsByPart(workouts));
}

function statCards(rows) {
  return rows.map(([label, val, unit]) => `<div class="stat-card"><div class="stat-label">${label}</div>
    <div class="stat-val">${val}<span class="stat-unit"> ${unit}</span></div></div>`).join('');
}

function bars(points, cls) {
  const max = Math.max(...points.map(p => p.value), 1);
  return points.map(p => `<div class="chart-bar-wrap">
      ${p.value > 0 ? `<div class="chart-value">${p.value.toLocaleString()}</div>
      <div class="chart-bar ${cls}" style="height:${Math.max(p.value / max * 80, 4)}px"></div>` : ''}
      <div class="chart-day">${p.label}</div>
    </div>`).join('');
}

function renderParts(parts) {
  const max = Math.max(...parts.map(p => p.count), 1);
  $('part-chart').innerHTML = parts.map(p => `<div class="hbar-row"><span>${p.part}</span>
      <div class="hbar-track"><div class="hbar-fill" style="width:${p.count / max * 100}%"></div></div>
      <span class="hbar-num ${p.count ? '' : 'zero'}">${p.count} 組</span></div>`).join('');
}

function renderProgress(logs) {
  const names = new Map(logs.map(l => [l.exerciseId, l.name]));
  $('progress-select').hidden = !names.size;
  if (!names.size) {
    $('progress-title').textContent = '單一動作進步';
    $('progress-chart').innerHTML = '';
    $('progress-empty').hidden = false;
    return;
  }
  $('progress-empty').hidden = true;
  if (!names.has(progressId)) progressId = logs.at(-1).exerciseId;
  $('progress-select').innerHTML = [...names].map(([id, name]) => `<option value="${esc(id)}">${esc(name)}</option>`).join('');
  $('progress-select').value = progressId;
  const { unit, points } = exerciseProgress(logs.filter(l => l.exerciseId === progressId));
  $('progress-title').textContent = unit === 'kg' ? '單一動作進步（每次最大重量 kg）' : '單一動作進步（每次最多次數）';
  $('progress-chart').innerHTML = bars(points.map(p => ({ label: shortDate(p.date), value: p.value })), 'volume');
}

on({ 'progress-select': (_, el) => { progressId = el.value; return refreshPage(); } });
