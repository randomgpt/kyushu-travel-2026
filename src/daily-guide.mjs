import { mountGuide } from './guide-ui.mjs';
import { readChecklist, toggleCheck, writeChecklist } from './daily-checklist.mjs';

const checks = [...document.querySelectorAll('[data-check]')];
const validIds = checks.map(input => input.dataset.check);
const key = `kyushu-${document.body.dataset.guideDate}:v1`;
let storage;
try { storage = window.localStorage; } catch { storage = null; }
let { state, persistent } = readChecklist(storage, key, validIds);
if (!persistent) storage = null;
let guide;

function render({ announce = false, save = true } = {}) {
  checks.forEach(input => { input.checked = state.checked.includes(input.dataset.check); });
  guide?.updateProgress(state.checked, validIds, { announce });
  if (save) persistent = writeChecklist(storage, key, state);
  document.querySelector('[data-storage-note]').textContent = persistent
    ? '已保存在当前浏览器；每天独立记录，同行两人的手机各自保存。'
    : '浏览器无法保存；仍可勾选，刷新或关闭后本次记录可能丢失。';
}

checks.forEach(input => input.addEventListener('change', () => {
  state = toggleCheck(state, input.dataset.check, validIds);
  render({ announce: true });
}));

guide = mountGuide(document, {
  onHistoryRestore(persisted) {
    if (persisted && persistent) {
      const latest = readChecklist(storage, key, validIds);
      persistent = latest.persistent;
      if (persistent) state = latest.state;
      else storage = null;
    }
    render({ save: false });
  }
});
render();
