import { DAY_TWO_CHECKS, getTrainOption, readDayTwoState, updateDayTwoState, writeDayTwoState } from './day-two-model.mjs';

let storage;
try { storage = window.localStorage; } catch { storage = null; }
let { state, persistent } = readDayTwoState(storage);
if (!persistent) storage = null;

const trainButtons = [...document.querySelectorAll('[data-train-option]')];
const checks = [...document.querySelectorAll('[data-check]')];

function render() {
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
  document.querySelector('[data-progress]').textContent = `${state.checked.length} / ${DAY_TWO_CHECKS.length}`;
  document.querySelector('progress').value = state.checked.length;
  document.querySelector('[data-storage-note]').textContent = writeDayTwoState(storage, state)
    ? '已保存在当前浏览器，与第一天分开记录；同行两人的手机各自保存。'
    : '浏览器无法保存；本页仍可切换和勾选，刷新或关闭后记录可能丢失。';
}

trainButtons.forEach(button => button.addEventListener('click', () => {
  state = updateDayTwoState(state, { type: 'train', value: button.dataset.trainOption });
  render();
}));
checks.forEach(input => input.addEventListener('change', () => {
  state = updateDayTwoState(state, { type: 'check', value: input.dataset.check });
  render();
}));

document.querySelectorAll('[data-copy]').forEach(button => {
  button.hidden = false;
  button.addEventListener('click', async () => {
    const status = button.closest('[data-place]').querySelector('[data-copy-status]');
    try {
      await navigator.clipboard.writeText(button.dataset.copy);
      status.textContent = `已复制「${button.dataset.copy}」，可粘贴到地图搜索。`;
    } catch {
      status.textContent = '未能自动复制，请长按上方日文名称复制，或点击地图导航。';
    }
  });
});

const navLinks = [...document.querySelectorAll('.bottom-nav a')];
function markActive(id) {
  navLinks.forEach(link => {
    if (link.hash === `#${id}`) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
}
navLinks.forEach(link => link.addEventListener('click', () => markActive(link.hash.slice(1))));
if ('IntersectionObserver' in window) {
  const visibleSections = new Set();
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) visibleSections.add(entry.target);
      else visibleSections.delete(entry.target);
    });
    const visible = [...visibleSections].sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
    // 桌面两栏可同时进入观察区，优先保留当前锚点对应的可见栏目。
    const selected = visible.find(section => `#${section.id}` === window.location.hash) ?? visible[0];
    if (selected) markActive(selected.id);
  }, { rootMargin: '-10% 0px -60% 0px' });
  navLinks.forEach(link => observer.observe(document.querySelector(link.hash)));
}

render();
document.querySelector('[data-train-controls]').hidden = false;
