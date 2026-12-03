import { mountGuide } from './guide-ui.mjs';
import { DAY_THREE_CHECKS, readDayThreeState, updateDayThreeState, writeDayThreeState } from './day-three-model.mjs';

let storage;
try { storage = window.localStorage; } catch { storage = null; }
let { state, persistent } = readDayThreeState(storage);
if (!persistent) storage = null;
const checks = [...document.querySelectorAll('[data-check]')];
let guide;

function render({ announce = false, save = true } = {}) {
  checks.forEach(input => { input.checked = state.checked.includes(input.dataset.check); });
  guide?.updateProgress(state.checked, DAY_THREE_CHECKS, { announce });
  if (save) persistent = writeDayThreeState(storage, state);
  document.querySelector('[data-storage-note]').textContent = persistent
    ? '已保存在当前浏览器；第三天独立记录，同行两人的手机各自保存。'
    : '浏览器无法保存；仍可勾选，刷新或关闭后本次记录可能丢失。';
}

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
