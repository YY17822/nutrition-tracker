// 日期列（飲食頁與運動頁共用）
import { state, selectDate } from '../state.js';
import { monthDates, todayStr, dowOf } from '../logic/date.js';
import { $ } from './dom.js';
import { on } from './events.js';
import { icon } from './icons.js';
import { refreshPage } from './nav.js';

export function browsedMonthRange() {
  const dates = monthDates(state.browseYear, state.browseMonth);
  return [dates[0], dates.at(-1)];
}

export function renderDateNav(containerId, datesWithData) {
  const today = todayStr();
  const chips = monthDates(state.browseYear, state.browseMonth).map(date => {
    const selected = date === state.selectedDate;
    const cls = ['date-chip', selected && 'active', date === today && !selected && 'today', datesWithData.has(date) && 'has-data'];
    return `<div class="${cls.filter(Boolean).join(' ')}" data-action="pick-date" data-date="${date}"><span class="date-dow">${dowOf(date)}</span><span class="date-num">${Number(date.slice(8))}</span></div>`;
  }).join('');

  $(containerId).innerHTML = `
    <div class="date-nav">
      <button class="date-nav-arrow" data-action="change-month" data-dir="-1" aria-label="上個月">${icon('left')}</button>
      <span class="date-nav-title" data-action="go-today">${state.browseYear}年 ${state.browseMonth + 1}月</span>
      <button class="date-nav-arrow" data-action="change-month" data-dir="1" aria-label="下個月">${icon('right')}</button>
    </div>
    <div class="date-scroller"><div class="date-row">${chips}</div></div>`;

  const scroller = $(containerId).querySelector('.date-scroller');
  const active = scroller.querySelector('.active');
  if (active) {
    const a = active.getBoundingClientRect(), s = scroller.getBoundingClientRect();
    scroller.scrollLeft += a.left - s.left - (s.width - a.width) / 2;
  }
}

on({
  'pick-date': ({ date }) => { selectDate(date); return refreshPage(); },
  'go-today': () => { selectDate(todayStr()); return refreshPage(); },
  'change-month': ({ dir }) => {
    const d = new Date(state.browseYear, state.browseMonth + Number(dir), 1);
    state.browseYear = d.getFullYear();
    state.browseMonth = d.getMonth();
    return refreshPage();
  },
});
