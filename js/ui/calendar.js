// 運動頁的月曆：有運動的日子顯示該類別顏色的圓點
import { state } from '../state.js';
import { DOWS, monthDates, todayStr } from '../logic/date.js';
import { $ } from './dom.js';

// done：{ 日期: Set(類別 id) }；點日期與換月的動作登記在 date-nav.js
export function renderCalendar(containerId, done, categories) {
  const today = todayStr();
  const blanks = '<span></span>'.repeat(new Date(state.browseYear, state.browseMonth, 1).getDay());
  const days = monthDates(state.browseYear, state.browseMonth).map(date => {
    const did = categories.filter(c => done[date]?.has(c.id));
    const cls = ['cal-day', date === state.selectedDate && 'active', date === today && 'today'].filter(Boolean).join(' ');
    const label = `${Number(date.slice(8))} 日${did.length ? '，' + did.map(c => c.label).join('、') : ''}`;
    return `<button type="button" class="${cls}" data-action="pick-date" data-date="${date}" aria-label="${label}">
      <span class="cal-num">${Number(date.slice(8))}</span>
      <span class="cal-dots">${did.map(c => `<i class="cal-dot" style="background:${c.color}"></i>`).join('')}</span></button>`;
  }).join('');
  $(containerId).innerHTML = `
    <div class="date-nav">
      <button class="date-nav-arrow" data-action="change-month" data-dir="-1" aria-label="上個月">‹</button>
      <span class="date-nav-title" data-action="go-today">${state.browseYear}年 ${state.browseMonth + 1}月</span>
      <button class="date-nav-arrow" data-action="change-month" data-dir="1" aria-label="下個月">›</button>
    </div>
    <div class="cal-grid">${DOWS.map(d => `<span class="cal-dow">${d}</span>`).join('')}${blanks}${days}</div>`;
}
