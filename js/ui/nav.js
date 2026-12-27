// 分頁切換、底部導覽列、側邊選單
import { state } from '../state.js';
import { $ } from './dom.js';
import { on } from './events.js';
import { icon } from './icons.js';

const PAGES = [
  { id: 'diet', label: '飲食', title: '飲食紀錄' },
  { id: 'common', label: '常用食物', title: '常用食物設定' },
  { id: 'workout', label: '運動', title: '運動紀錄' },
  { id: 'exercises', label: '運動種類', title: '運動種類設定' },
  { id: 'report', label: '報告', title: '紀錄報告' },
  { id: 'settings', label: '設定', title: '設定' },
];
let loaders = {};
let latest = 0;

// pageLoaders：{ 頁面 id: async 函式 }，函式載入資料後回傳「畫出來」的函式
export function initNav(pageLoaders) {
  loaders = pageLoaders;
  $('bottom-nav').innerHTML = PAGES.map(p =>
    `<button class="nav-item" id="nav-${p.id}" data-action="go" data-page="${p.id}">${icon(p.id)}<span>${p.label}</span></button>`
  ).join('');
  $('drawer-nav').innerHTML = PAGES.map(p =>
    `<button class="drawer-item" id="di-${p.id}" data-action="drawer-go" data-page="${p.id}">${icon(p.id)}${p.title}</button>`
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

// 重新載入並畫出目前頁面。連續觸發時，較早但較慢回來的結果會被丟棄，
// 畫面不會顯示到別天的資料
export async function refreshPage() {
  const mine = ++latest;
  const draw = await loaders[state.currentPage]();
  if (mine === latest) draw();
}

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
