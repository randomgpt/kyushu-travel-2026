import { mountGuide } from './guide-ui.mjs';
import { CHECKLIST_IDS, readState, writeState, setMode, toggleCheck } from './model.mjs';
import { getRouteStops } from './route.mjs';

let storage;
try { storage = window.localStorage; } catch { storage = null; }
let { state, persistent } = readState(storage);
// 读取受限时留在内存中，避免首次渲染覆盖未能读出的旧记录。
if (!persistent) storage = null;

const routeButtons = [...document.querySelectorAll('[data-mode]')];
const routeSections = [...document.querySelectorAll('[data-route]')];
const checkboxes = [...document.querySelectorAll('[data-check]')];
const storageNote = document.querySelector('[data-storage-note]');
const notes = {
  normal: '按14:34到中央站参考：15:00前存好箱子，15:14坐JR直达仙岩园站；15:30—17:00游园，17:30坐JR回中央站取箱，再去天文馆入住。',
  late: '未能宽裕接上15:14的普通列车，就改去天文馆；如果已经存箱，先回原柜取箱再离站。若15:30前无法入园，不再赶仙岩园；天气好、有精神再选城山，天黑或累了就直接吃饭。'
};
const DINNER_TRANSFERS = {
  normal: ['入住后 → 天文馆晚餐', 'JR回中央站取箱后，坐市电到天文館通；先按自己的订单入住，约19:00再吃饭。'],
  late: ['城山 → 天文馆', 'CityView环线车程约48分钟，会绕经仙岩园；候车与站台步行另计。晚餐按抵达时间顺延。']
};

function renderDinnerTransfer() {
  const [title, detail] = DINNER_TRANSFERS[state.mode];
  const description = document.createElement('span');
  description.textContent = detail;
  document.querySelector('[data-dinner-transfer]').replaceChildren(document.createTextNode(title), description);
}

let guide;
let renderedMode;

function renderRoute() {
  routeButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.mode === state.mode)));
  routeSections.forEach(section => { section.hidden = section.dataset.route !== state.mode; });
  document.querySelector('[data-mode-note]').textContent = notes[state.mode];
  document.querySelector('[data-hotel-time]').textContent = state.mode === 'late' ? '抵达后' : '18:00';
  document.querySelector('[data-hotel-time-note]').textContent = state.mode === 'late' ? '先安顿 · 随车次顺延' : '起 · 取箱后前往';
  document.querySelector('[data-dinner-time]').textContent = state.mode === 'late' ? '18:00' : '19:00';
  document.querySelector('[data-dinner-time-note]').textContent = '左右 · 按实际抵达顺延';
  renderDinnerTransfer();
  const routeSummary = document.querySelector('[data-route-summary]');
  const stops = getRouteStops(state.mode);
  routeSummary.replaceChildren(...stops.map(stop => {
    document.querySelector(`[data-stop="${stop.id}"] .stop-number`).textContent = stop.number;
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.href = `#stop-${stop.id}`;
    const number = document.createElement('span');
    number.textContent = stop.number;
    link.append(number, document.createTextNode(stop.label));
    item.append(link);
    return item;
  }));
  renderedMode = state.mode;
}

function render({ announce = false, save = true } = {}) {
  if (renderedMode !== state.mode) renderRoute();
  checkboxes.forEach(input => { input.checked = state.checked.includes(input.dataset.check); });
  guide?.updateProgress(state.checked, CHECKLIST_IDS, { announce });
  if (save) persistent = writeState(storage, state);
  storageNote.textContent = persistent
    ? '已自动保存在当前浏览器；两个人的设备各自记录，不会互相同步。'
    : '浏览器无法保存，当前页面仍可勾选与切换；关闭或刷新后可能丢失。';
}

routeButtons.forEach(button => button.addEventListener('click', () => {
  state = setMode(state, button.dataset.mode);
  render();
}));

checkboxes.forEach(input => input.addEventListener('change', () => {
  state = toggleCheck(state, input.dataset.check);
  render({ announce: true });
}));

guide = mountGuide(document, {
  onHistoryRestore(persisted) {
    if (persisted && persistent) {
      const latest = readState(storage);
      persistent = latest.persistent;
      if (persistent) {
        const linkedMode = document.querySelector(':target')?.closest('[data-route]')?.dataset.route;
        state = setMode(latest.state, linkedMode);
      } else storage = null;
    }
    render({ save: false });
  },
  beforeReveal(target) {
    const mode = target.closest('[data-route]')?.dataset.route;
    if (mode && state.mode !== mode) {
      state = setMode(state, mode);
      render();
    }
    const details = target.closest('.stop')?.querySelector('details');
    if (details) details.open = true;
  }
});
render();
document.querySelector('[data-route-controls]').hidden = false;
