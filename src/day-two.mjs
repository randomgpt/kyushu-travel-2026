import { mountGuide } from './guide-ui.mjs';
import { DAY_TWO_CHECKS, getTrainOption, readDayTwoState, updateDayTwoState, writeDayTwoState } from './day-two-model.mjs';

let storage;
try { storage = window.localStorage; } catch { storage = null; }
let { state, persistent } = readDayTwoState(storage);
if (!persistent) storage = null;

const checks = [...document.querySelectorAll('[data-check]')];
const routeButtons = [...document.querySelectorAll('[data-train-option]')];
const routeSections = [...document.querySelectorAll('[data-day-two-route]')];

let guide;

function render({ announce = false, save = true } = {}) {
  const train = getTrainOption(state.train);
  routeButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.trainOption === state.train)));
  routeSections.forEach(section => { section.hidden = section.dataset.dayTwoRoute !== state.train; });
  document.querySelector('[data-train-name]').textContent = train.name;
  for (const field of ['departure', 'arrival']) {
    const time = document.querySelector(`[data-train-${field}]`);
    time.textContent = train[field];
    time.dateTime = `2026-12-07T${train[field]}:00+09:00`;
  }
  document.querySelector('[data-train-duration]').textContent = train.duration;
  document.querySelector('[data-train-buffer]').textContent = `${train.bufferMinutes}分钟`;
  document.querySelector('[data-train-note]').textContent = train.note;
  document.querySelector('[data-summary-departure]').textContent = train.outboundDeparture;
  document.querySelector('[data-summary-jr]').textContent = train.departure;
  document.querySelector('[data-summary-shuttle]').textContent = train.shuttleDeparture;
  document.querySelector('[data-shuttle-time]').textContent = train.shuttleDeparture;
  document.querySelector('[data-transfer-minutes]').textContent = `${train.transferMinutes}分钟`;
  document.querySelectorAll('[data-shuttle-note]').forEach(note => {
    note.textContent = `${train.arrival}到雾岛神宫站 → ${train.shuttleDeparture}预约接送 → 约${train.hotelArrival}到酒店。接送尚需酒店确认。`;
  });
  document.querySelector('[data-check-route-note]').textContent = state.train === 'early'
    ? '早方案：玉手箱1号与雾岛12号分别划指定席；12:06返程普通列车无需预约。接送确认15:15。'
    : '晚方案：玉手箱3号、4号分别划指定席；15:14去雾岛的普通列车没有指定席。接送确认16:30。';
  checks.forEach(input => { input.checked = state.checked.includes(input.dataset.check); });
  guide?.updateProgress(state.checked, DAY_TWO_CHECKS, { announce });
  if (save) persistent = writeDayTwoState(storage, state);
  document.querySelector('[data-storage-note]').textContent = persistent
    ? '已保存在当前浏览器，与第一天分开记录；同行两人的手机各自保存。'
    : '浏览器无法保存；本页仍可浏览和勾选，刷新或关闭后记录可能丢失。';
}

routeButtons.forEach(button => button.addEventListener('click', () => {
  state = updateDayTwoState(state, { type: 'train', value: button.dataset.trainOption });
  const linkedRoute = document.querySelector(':target')?.closest('[data-day-two-route]')?.dataset.dayTwoRoute;
  if (linkedRoute && linkedRoute !== state.train) {
    window.history.replaceState(window.history.state, '', '#itinerary');
  }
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
      if (persistent) {
        const linkedRoute = document.querySelector(':target')?.closest('[data-day-two-route]')?.dataset.dayTwoRoute;
        state = updateDayTwoState(latest.state, { type: 'train', value: linkedRoute });
      }
      else storage = null;
    }
    render({ save: false });
  },
  beforeReveal(target) {
    const route = target.closest('[data-day-two-route]')?.dataset.dayTwoRoute;
    if (route && route !== state.train) {
      state = updateDayTwoState(state, { type: 'train', value: route });
      render();
    }
    const details = target.closest('.stop')?.querySelector('details');
    if (details) details.open = true;
  }
});
render();
document.querySelector('[data-day-two-controls]').hidden = false;
