// 深色／亮色切換。顏色本身在 css/theme.css
import { getTheme, saveTheme } from '../data/settings.js';
import { $ } from './dom.js';
import { on } from './events.js';

const OPTIONS = [['dark', '深色'], ['light', '亮色'], ['system', '跟隨系統']];
const systemLight = matchMedia('(prefers-color-scheme: light)');

function applyTheme(theme) {
  const light = theme === 'light' || (theme === 'system' && systemLight.matches);
  if (light) document.documentElement.dataset.theme = 'light';
  else delete document.documentElement.dataset.theme;
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
  document.querySelector('meta[name="theme-color"]').content = bg;
}

export async function renderThemeSelect() {
  const theme = await getTheme();
  $('theme-select').innerHTML = OPTIONS.map(([value, label]) =>
    `<button type="button" class="${value === theme ? 'active' : ''}" aria-pressed="${value === theme}" data-action="pick-theme" data-value="${value}">${label}</button>`).join('');
}

on({
  'pick-theme': async ({ value }) => {
    await saveTheme(value);
    applyTheme(value);
    await renderThemeSelect();
  },
});
// 手機切換深淺色時，「跟隨系統」立即更新
systemLight.addEventListener('change', async () => applyTheme(await getTheme()));
