import { mountGuide } from './guide-ui.mjs';
import { DAY_TWO_CHECKS, getTrainOption, readDayTwoState, updateDayTwoState, writeDayTwoState } from './day-two-model.mjs';

let storage;
try { storage = window.localStorage; } catch { storage = null; }
let { state, persistent } = readDayTwoState(storage);
if (!persistent) storage = null;

const trainButtons = [...document.querySelectorAll('[data-train-option]')];
const checks = [...document.querySelectorAll('[data-check]')];

let guide;

function render({ announce = false, save = true } = {}) {
  const train = getTrainOption(state.train);
  trainButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.trainOption === state.train)));
  document.querySelector('[data-train-name]').textContent = train.name;
  for (const field of ['departure', 'arrival']) {
    const time = document.querySelector(`[data-train-${field}]`);
    time.textContent = train[field];
    time.dateTime = `2026-12-07T${train[field]}:00+09:00`;
  }
  document.querySelector('[data-train-duration]').textContent = train.duration;
  document.querySelector('[data-train-buffer]').textContent = `${train.bufferMinutes}分钟`;
  document.querySelector('[data-train-note]').textContent = state.train === 'backup'
    ? '后备方案：15:20到国分，先找①号站牌并候车；不再安排购物或坐下吃饭。15:55巴士不变。'
    : '推荐方案：14:30到国分，有时间找站牌、休息和补充食物。15:35回到①号站牌候车。';
  checks.forEach(input => { input.checked = state.checked.includes(input.dataset.check); });
  guide?.updateProgress(state.checked, DAY_TWO_CHECKS, { announce });
  if (save) persistent = writeDayTwoState(storage, state);
  document.querySelector('[data-storage-note]').textContent = persistent
    ? '已保存在当前浏览器，与第一天分开记录；同行两人的手机各自保存。'
    : '浏览器无法保存；本页仍可切换和勾选，刷新或关闭后记录可能丢失。';
}

trainButtons.forEach(button => button.addEventListener('click', () => {
  state = updateDayTwoState(state, { type: 'train', value: button.dataset.trainOption });
  render();
}));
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
document.querySelector('[data-motion-toggle]').closest('label').hidden = false;
document.querySelector('[data-train-controls]').hidden = false;
