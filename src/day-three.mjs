import { mountGuide } from './guide-ui.mjs';
import { DAY_THREE_CHECKS, readDayThreeState, updateDayThreeState, writeDayThreeState } from './day-three-model.mjs';

let storage;
try { storage = window.localStorage; } catch { storage = null; }
let { state, persistent } = readDayThreeState(storage);
if (!persistent) storage = null;
const checks = [...document.querySelectorAll('[data-check]')];
const routeButtons = [...document.querySelectorAll('[data-day-three-option]')];
const routeCopy = [...document.querySelectorAll('[data-day-three-early]')]
  .map(element => ({ element, relaxed: element.textContent, early: element.dataset.dayThreeEarly }));
let guide;

function render({ announce = false, save = true } = {}) {
  routeButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.dayThreeOption === state.route)));
  routeCopy.forEach(({ element, relaxed, early }) => {
    element.textContent = state.route === 'early' ? early : relaxed;
  });
  document.querySelector('[data-day-three-status]').textContent = state.route === 'early'
    ? '当前：提前出发 · 17:13到宫崎。切换后请重新确认下午换乘与实际运行。'
    : '当前：宽裕游玩 · 19:33到宫崎。切换后请重新确认下午换乘与实际运行。';
  checks.forEach(input => { input.checked = state.checked.includes(input.dataset.check); });
  guide?.updateProgress(state.checked, DAY_THREE_CHECKS, { announce });
  if (save) persistent = writeDayThreeState(storage, state);
  document.querySelector('[data-storage-note]').textContent = persistent
    ? '方案与清单已保存在当前浏览器；第三天独立记录，同行两人的手机各自保存。'
    : '浏览器无法保存；仍可切换和勾选，刷新或关闭后本次记录可能丢失。';
}

routeButtons.forEach(button => button.addEventListener('click', () => {
  state = updateDayThreeState(state, { type: 'route', value: button.dataset.dayThreeOption });
  render({ announce: true });
}));

checks.forEach(input => input.addEventListener('change', () => {
  state = updateDayThreeState(state, { type: 'check', value: input.dataset.check });
  render({ announce: true });
}));

guide = mountGuide(document, {
  onHistoryRestore(persisted) {
    if (persisted && persistent) {
      const latest = readDayThreeState(storage);
      persistent = latest.persistent;
      if (persistent) state = latest.state;
      else storage = null;
    }
    render({ save: false });
  }
});
render();
document.querySelector('[data-day-three-controls]').hidden = false;
