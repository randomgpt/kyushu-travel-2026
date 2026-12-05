import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const model = await import('../src/overview.mjs').catch(() => ({}));
const ready = { day: 1, date: '2026-12-06', weekday: '日', status: 'ready', href: './index.html', title: '福冈 → 鹿儿岛', summary: '抵达与庭园' };

test('九天卡片以月日显示日期，星期只放在底部的第几天说明中', () => {
  const dom = new JSDOM(model.renderOverviewDays().html);
  const cards = [...dom.window.document.querySelectorAll('[data-day]')];
  assert.deepEqual(cards.map(card => card.querySelector('time').textContent), [
    '12月06日', '12月07日', '12月08日', '12月09日', '12月10日', '12月11日', '12月12日', '12月13日', '12月14日'
  ]);
  assert.deepEqual(cards.map(card => card.querySelector('.guide-bottom')?.textContent.trim()), [
    '第一天-周日', '第二天-周一', '第三天-周二', '第四天-周三', '第五天-周四', '第六天-周五', '第七天-周六', '第八天-周日', '第九天-周一'
  ]);
  assert.equal(dom.window.document.querySelector('.guide-date span'), null);
  for (const card of dom.window.document.querySelectorAll('.guide-card')) {
    assert.doesNotMatch(card.textContent, /攻略已整理|打开攻略|机场换乘|岛上周游|提前购票/);
    assert.equal(card.querySelector('a, button'), null, '整卡应只有一个链接');
  }
  dom.window.close();
});

test('前五天图标采用用户指定图案，待规划日期不擅自配图', () => {
  const dom = new JSDOM(model.renderOverviewDays().html);
  const doc = dom.window.document;
  assert.deepEqual([...doc.querySelectorAll('[data-day-icon]')].map(icon => icon.dataset.dayIcon), ['shimazu', 'sakurajima', 'kirishima', 'udo', 'kagura']);
  assert.equal(doc.querySelectorAll('[data-day-icon] svg').length, 5);
  assert.equal(doc.querySelector('[data-status="planned"] [data-day-icon]'), null);
  assert.equal(doc.querySelector('[data-day-icon] img, [data-day-icon] use'), null, '图标应可独立离线显示');
  dom.window.close();
});

test('未知或恶意图标键不会插入任意HTML，也不影响整卡链接', () => {
  for (const icon of ['__proto__', '<svg onload="alert(1)">', 'unknown']) {
    const dom = new JSDOM(model.renderOverviewDays([{ ...ready, icon }]).html);
    assert.equal(dom.window.document.querySelector('[data-day-icon], [onload], script'), null);
    assert.equal(dom.window.document.querySelector('a')?.getAttribute('href'), './index.html');
    dom.window.close();
  }
});

test('已完成攻略生成可访问入口，待规划即使误填URL也不生成死链接', () => {
  assert.equal(typeof model.renderOverviewDays, 'function');
  const result = model.renderOverviewDays([ready, { ...ready, day: 2, status: 'planned', href: './missing.html' }]);
  const dom = new JSDOM(result.html);
  assert.equal(dom.window.document.querySelectorAll('a').length, 1);
  assert.equal(dom.window.document.querySelector('a').getAttribute('href'), './index.html');
  assert.equal(dom.window.document.querySelectorAll('[data-status="planned"]').length, 1);
  assert.deepEqual([result.readyCount, result.totalCount], [1, 2]);
  dom.window.close();
});

test('卡片文字按文本输出，异常链接降为待规划', () => {
  assert.equal(typeof model.renderOverviewDays, 'function');
  const result = model.renderOverviewDays([{ ...ready, title: '<img src=x onerror=alert(1)>', summary: 'A & B' }, { ...ready, href: 'javascript:alert(1)' }]);
  const dom = new JSDOM(result.html);
  assert.equal(dom.window.document.querySelector('img,script'), null);
  assert.match(dom.window.document.querySelector('h3').textContent, /<img/);
  assert.match(dom.window.document.body.textContent, /A & B/);
  assert.equal(dom.window.document.querySelectorAll('a').length, 1);
  assert.equal(result.readyCount, 1);
  assert.equal(model.renderOverviewDays([]).html, '');
  dom.window.close();
});
