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
  normal: '争取 15:30 前进入仙岩园，留出至少 1.5 小时慢慢逛。',
  late: '若 15:30 前无法进入仙岩园，就改去城山展望台。日落约 17:15，争取 16:00—16:30 到达。'
};
const DINNER_TRANSFERS = {
  normal: ['御楼门 → 天文馆', '步行约10—15分钟；若直接从仙岩园出发，CityView车程约23分钟，候车另计'],
  late: ['城山 → 天文馆', 'CityView环线车程约48分钟，会绕经仙岩园；候车与站台步行另计。也可现场打车，向司机确认耗时，晚餐按抵达时间顺延。']
};

function renderDinnerTransfer() {
  const [title, detail] = DINNER_TRANSFERS[state.mode];
  const description = document.createElement('span');
  description.textContent = detail;
  document.querySelector('[data-dinner-transfer]').replaceChildren(document.createTextNode(title), description);
}

function render() {
  routeButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.mode === state.mode)));
  routeSections.forEach(section => { section.hidden = section.dataset.route !== state.mode; });
  checkboxes.forEach(input => { input.checked = state.checked.includes(input.dataset.check); });
  document.querySelector('[data-mode-note]').textContent = notes[state.mode];
  renderDinnerTransfer();
  document.querySelector('[data-progress]').textContent = `${state.checked.length} / ${CHECKLIST_IDS.length}`;
  document.querySelector('progress').value = state.checked.length;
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
  const saved = writeState(storage, state);
  storageNote.textContent = saved
    ? '已自动保存在当前浏览器；两个人的设备各自记录，不会互相同步。'
    : '浏览器无法保存，当前页面仍可勾选与切换；关闭或刷新后可能丢失。';
}

routeButtons.forEach(button => button.addEventListener('click', () => {
  state = setMode(state, button.dataset.mode);
  render();
}));

checkboxes.forEach(input => input.addEventListener('change', () => {
  state = toggleCheck(state, input.dataset.check);
  render();
}));

document.querySelectorAll('[data-copy]').forEach(button => {
  button.hidden = false;
  button.addEventListener('click', async () => {
    const status = button.closest('[data-place]').querySelector('[data-copy-status]');
    try {
      await navigator.clipboard.writeText(button.dataset.copy);
      status.textContent = `已复制「${button.dataset.copy}」，可以粘贴到地图或给司机看。`;
    } catch {
      status.textContent = '未能自动复制，请长按上方日文名称手动复制，或直接点“地图导航”。';
    }
  });
});

const navLinks = [...document.querySelectorAll('.bottom-nav a')];
function markActive(id) {
  navLinks.forEach(link => {
    const active = link.getAttribute('href') === `#${id}`;
    if (active) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
}
navLinks.forEach(link => link.addEventListener('click', () => markActive(link.hash.slice(1))));
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    const visible = entries.filter(entry => entry.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
    if (visible[0]) markActive(visible[0].target.id);
  }, { rootMargin: '-10% 0px -60% 0px' });
  navLinks.forEach(link => observer.observe(document.querySelector(link.hash)));
}

render();
document.querySelector('[data-route-controls]').hidden = false;
