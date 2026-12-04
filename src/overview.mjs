export const TRIP_DAYS = [
  { day: 1, date: '2026-12-06', weekday: '日', status: 'ready', href: './index.html', title: '福冈 → 鹿儿岛', summary: '上午抵达福冈，搭新干线南下。先放行李，下午按抵达时间选仙岩园或城山，晚上天文馆。', icon: 'shimazu' },
  { day: 2, date: '2026-12-07', weekday: '一', status: 'ready', href: './day-two.html', title: '樱岛 → 丸尾温泉', summary: '坐船看火山、走海岸。下午搭JR和巴士，晚上泡温泉。', icon: 'sakurajima' },
  { day: 3, date: '2026-12-08', weekday: '二', status: 'ready', href: './day-three.html', title: '雾岛神宫 → 宫崎', summary: '寄箱后先步行去高千穗牧场，巴士返回再参拜神宫。搭Access到JR站，雾岛14号直达宫崎。', icon: 'kirishima' },
  ...['三', '四', '五', '六'].map((weekday, index) => ({
    day: index + 4, date: `2026-12-${String(index + 9).padStart(2, '0')}`, weekday, status: 'planned'
  })),
  { day: 8, date: '2026-12-13', weekday: '日', status: 'planned', title: '到福冈看球' },
  { day: 9, date: '2026-12-14', weekday: '一', status: 'planned', title: '18:15 返程' }
];

const DAY_NAMES = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
const DAY_ICONS = {
  shimazu: '<circle cx="32" cy="32" r="23" stroke-width="4"/><path d="M9 32h46M32 9v46" stroke-width="4"/>',
  sakurajima: '<path d="m6 43 18-23 8 6 9-6 17 23M20 27l7 7 6-4 8 5 7-7" stroke="#758568" stroke-linejoin="round"/><path d="M7 50q8-5 16 0t16 0 18 0M7 57q8-5 16 0t16 0 18 0" stroke="#9e7752" stroke-linecap="round"/><path d="M31 18c-7-7 7-7 0-14m9 12c-5-5 5-6 2-11" stroke="#ac4b37" stroke-linecap="round"/>',
  kirishima: '<path d="M7 13q25 6 50 0M10 18h44M13 28h38M21 18v37m22-37v37M17 55h9m12 0h9M29 20v7m6-7v7" stroke="#ac4b37" stroke-linecap="round"/><path d="M8 59h48M25 45h14v14M20 43l12-8 12 8" stroke-linejoin="round"/>'
};

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

function renderDayIcon(icon) {
  if (!Object.hasOwn(DAY_ICONS, icon)) return '';
  return `<span class="guide-day-icon" data-day-icon="${icon}" aria-hidden="true"><svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2">${DAY_ICONS[icon]}</svg></span>`;
}

/** 构建时生成静态卡片；未完成及异常链接不能成为可点击入口。 */
export function renderOverviewDays(days = TRIP_DAYS) {
  const cards = days.map(day => {
    const ready = day.status === 'ready' && /^\.\/[a-z][a-z0-9-]*\.html$/.test(day.href ?? '');
    const date = escapeHtml(day.date);
    const displayDate = escapeHtml(String(day.date ?? '').replace(/^\d{4}-(\d{2})-(\d{2})$/, '$1月$2日'));
    const dayName = Number.isInteger(day.day) && day.day > 0 && day.day < DAY_NAMES.length ? DAY_NAMES[day.day] : day.day;
    const meta = `<div class="guide-date"><time datetime="${date}">${displayDate}</time></div>`;
    const bottom = `<div class="guide-bottom"><span>${escapeHtml(`第${dayName}天-周${day.weekday}`)}</span></div>`;
    const html = ready
      ? `<li data-day="${escapeHtml(day.day)}" data-status="ready"><a class="guide-card" href="${escapeHtml(day.href)}">${meta}${renderDayIcon(day.icon)}<h3>${escapeHtml(day.title)}</h3><p class="guide-description">${escapeHtml(day.summary)}</p>${bottom}</a></li>`
      : `<li data-day="${escapeHtml(day.day)}" data-status="planned"><article class="planned-card">${meta}<span class="guide-status">待规划</span><h3>${escapeHtml(day.title ?? '行程待规划')}</h3>${bottom}</article></li>`;
    return { html, ready };
  });
  return { html: cards.map(card => card.html).join('\n'), readyCount: cards.filter(card => card.ready).length, totalCount: days.length };
}
