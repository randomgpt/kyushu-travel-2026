export const TRIP_DAYS = [
  { day: 1, date: '2026-12-06', weekday: '日', status: 'ready', href: './index.html', title: '福冈 → 鹿儿岛', summary: '上午抵达福冈，搭新干线南下。下午仙岩园，晚上天文馆。', tags: '机场换乘 · 新干线 · 庭园' },
  { day: 2, date: '2026-12-07', weekday: '一', status: 'ready', href: './day-two.html', title: '樱岛 → 丸尾温泉', summary: '坐船看火山、走海岸。下午搭JR和巴士，晚上泡温泉。', tags: '岛上周游 · 公共交通 · 温泉' },
  { day: 3, date: '2026-12-08', weekday: '二', status: 'ready', href: './day-three.html', title: '雾岛神宫 → 宫崎', summary: '寄箱后先步行去高千穗牧场，巴士返回再参拜神宫。搭Access到JR站，雾岛14号直达宫崎。', tags: '提前购票 · 牧场散步 · 特急直达' },
  ...['三', '四', '五', '六'].map((weekday, index) => ({
    day: index + 4, date: `2026-12-${String(index + 9).padStart(2, '0')}`, weekday, status: 'planned'
  })),
  { day: 8, date: '2026-12-13', weekday: '日', status: 'planned', title: '到福冈看球' },
  { day: 9, date: '2026-12-14', weekday: '一', status: 'planned', title: '18:15 返程' }
];

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

/** 构建时生成静态卡片；未完成及异常链接不能成为可点击入口。 */
export function renderOverviewDays(days = TRIP_DAYS) {
  const cards = days.map(day => {
    const ready = day.status === 'ready' && /^\.\/[a-z][a-z0-9-]*\.html$/.test(day.href ?? '');
    const date = escapeHtml(day.date);
    const meta = `<div class="guide-date"><time datetime="${date}">${date.slice(-2)}</time><span>12月 · 周${escapeHtml(day.weekday)}</span></div>`;
    const html = ready
      ? `<li data-day="${escapeHtml(day.day)}" data-status="ready"><a class="guide-card" href="${escapeHtml(day.href)}">${meta}<span class="guide-status">攻略已整理</span><h3>${escapeHtml(day.title)}</h3><p class="guide-description">${escapeHtml(day.summary)}</p><div class="guide-bottom"><span>${escapeHtml(day.tags)}</span><strong>打开攻略 <span aria-hidden="true">↗</span></strong></div></a></li>`
      : `<li data-day="${escapeHtml(day.day)}" data-status="planned"><article class="planned-card">${meta}<span class="guide-status">待规划</span><h3>${escapeHtml(day.title ?? '行程待规划')}</h3></article></li>`;
    return { html, ready };
  });
  return { html: cards.map(card => card.html).join('\n'), readyCount: cards.filter(card => card.ready).length, totalCount: days.length };
}
