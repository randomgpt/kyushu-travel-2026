import { mountGuide } from './guide-ui.mjs';
import { DAY_TWO_CHECKS, getTrainOption, readDayTwoState, updateDayTwoState, writeDayTwoState } from './day-two-model.mjs';

let storage;
try { storage = window.localStorage; } catch { storage = null; }
let { state, persistent } = readDayTwoState(storage);
if (!persistent) storage = null;

const checks = [...document.querySelectorAll('[data-check]')];

let guide;

function render({ announce = false, save = true } = {}) {
  const train = getTrainOption(state.train);
  document.querySelector('[data-train-name]').textContent = train.name;
  for (const field of ['departure', 'arrival']) {
    const time = document.querySelector(`[data-train-${field}]`);
    time.textContent = train[field];
    time.dateTime = `2026-12-07T${train[field]}:00+09:00`;
  }
  document.querySelector('[data-train-duration]').textContent = train.duration;
  document.querySelector('[data-train-buffer]').textContent = `${train.bufferMinutes}分钟`;
  document.querySelector('[data-train-note]').textContent = '16:19到站后直接出站找已预约接送车。11分钟偏短，须提前确认集合点及列车晚点时的处理方式。';
  checks.forEach(input => { input.checked = state.checked.includes(input.dataset.check); });
  guide?.updateProgress(state.checked, DAY_TWO_CHECKS, { announce });
  if (save) persistent = writeDayTwoState(storage, state);
  document.querySelector('[data-storage-note]').textContent = persistent
    ? '已保存在当前浏览器，与第一天分开记录；同行两人的手机各自保存。'
    : '浏览器无法保存；本页仍可浏览和勾选，刷新或关闭后记录可能丢失。';
}

checks.forEach(input => input.addEventListener('change', () => {
  state = updateDayTwoState(state, { type: 'check', value: input.dataset.check });
  render({ announce: true });
}));

guide = mountGuide(document, {
  onHistoryRestore(persisted) {
    if (persisted && persistent) {
      const latest = readDayTwoState(storage);
      persistent = latest.persistent;
      if (persistent) state = latest.state;
      else storage = null;
    }
    render({ save: false });
  }
});
render();
