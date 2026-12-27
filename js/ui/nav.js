// 分頁切換、底部導覽列、側邊選單
import { state } from '../state.js';
import { $ } from './dom.js';
import { on } from './events.js';

const PAGES = [
  { id: 'diet', icon: '🍚', label: '飲食', title: '飲食紀錄' },
  { id: 'common', icon: '⭐', label: '常用食物', title: '常用食物設定' },
  { id: 'workout', icon: '🏋️', label: '運動', title: '運動紀錄' },
  { id: 'exercises', icon: '📋', label: '運動種類', title: '運動種類設定' },
  { id: 'report', icon: '📊', label: '報告', title: '紀錄報告' },
  { id: 'settings', icon: '⚙️', label: '設定', title: '設定' },
];
let renderers = {};

export function initNav(pageRenderers) {
  renderers = pageRenderers;
  $('bottom-nav').innerHTML = PAGES.map(p =>
    `<button class="nav-item" id="nav-${p.id}" data-action="go" data-page="${p.id}"><span class="nav-icon">${p.icon}</span><span>${p.label}</span></button>`
  ).join('');
  $('drawer-nav').innerHTML = PAGES.map(p =>
    `<button class="drawer-item" id="di-${p.id}" data-action="drawer-go" data-page="${p.id}"><span class="drawer-item-icon">${p.icon}</span>${p.title}</button>`
  ).join('');
}

export async function switchPage(id) {
  state.currentPage = id;
  $('page-title').textContent = PAGES.find(p => p.id === id).title;
  PAGES.forEach(p => {
    $('page-' + p.id).classList.toggle('hidden', p.id !== id);
    $('nav-' + p.id).classList.toggle('active', p.id === id);
    $('di-' + p.id).classList.toggle('active', p.id === id);
  });
  centerNavItem($('nav-' + id));
  await refreshPage();
}

export async function refreshPage() { await renderers[state.currentPage](); }

// 只捲動導覽列本身，讓選中的按鈕盡量置中
function centerNavItem(item) {
  const bar = $('bottom-nav');
  bar.scrollTo({ left: item.offsetLeft - bar.offsetLeft - (bar.clientWidth - item.offsetWidth) / 2, behavior: 'smooth' });
}

function toggleDrawer() {
  $('drawer').classList.toggle('open');
  $('drawer-overlay').classList.toggle('open');
}

on({
  'go': ({ page }) => switchPage(page),
  'drawer-go': ({ page }) => { toggleDrawer(); return switchPage(page); },
  'toggle-drawer': toggleDrawer,
});
