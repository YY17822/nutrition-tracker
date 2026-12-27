// 運動頁的月曆：有運動的日子，日期外圈顯示該類別的顏色（多種運動就平分一圈）
import { state } from '../state.js';
import { DOWS, monthDates, todayStr } from '../logic/date.js';
import { $, themed } from './dom.js';
import { icon } from './icons.js';

// 一種顏色是完整一圈；多種顏色平分，中間留小縫
function ringStyle(colors) {
  if (!colors.length) return '';
  if (colors.length === 1) return `background:${colors[0]}`;
  const step = 360 / colors.length;
  const gap = 10;
  return `background:conic-gradient(${colors.map((c, i) =>
    `${c} ${i * step}deg ${(i + 1) * step - gap}deg, transparent ${(i + 1) * step - gap}deg ${(i + 1) * step}deg`).join(', ')})`;
}

// done：{ 日期: Set(類別 id) }；點日期與換月的動作登記在 date-nav.js
export function renderCalendar(containerId, done, categories) {
  const today = todayStr();
  const blanks = '<span></span>'.repeat(new Date(state.browseYear, state.browseMonth, 1).getDay());
  const days = monthDates(state.browseYear, state.browseMonth).map(date => {
    const did = categories.filter(c => done[date]?.has(c.id));
    const cls = ['cal-day', date === state.selectedDate && 'active', date === today && 'today'].filter(Boolean).join(' ');
    const label = `${Number(date.slice(8))} 日${did.length ? '，' + did.map(c => c.label).join('、') : ''}`;
    return `<button type="button" class="${cls}" data-action="pick-date" data-date="${date}" aria-label="${label}">
      <span class="cal-ring" style="${ringStyle(did.map(c => themed(c.color)))}"><span class="cal-num">${Number(date.slice(8))}</span></span></button>`;
  }).join('');
  $(containerId).innerHTML = `
    <div class="date-nav">
      <button class="date-nav-arrow" data-action="change-month" data-dir="-1" aria-label="上個月">${icon('left')}</button>
      <span class="date-nav-title" data-action="go-today">${state.browseYear}年 ${state.browseMonth + 1}月</span>
      <button class="date-nav-arrow" data-action="change-month" data-dir="1" aria-label="下個月">${icon('right')}</button>
    </div>
    <div class="cal-grid">${DOWS.map(d => `<span class="cal-dow">${d}</span>`).join('')}${blanks}${days}</div>`;
}
