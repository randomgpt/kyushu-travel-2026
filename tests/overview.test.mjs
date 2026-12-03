import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const model = await import('../src/overview.mjs').catch(() => ({}));
const ready = { day: 1, date: '2026-12-06', weekday: '日', status: 'ready', href: './index.html', title: '福冈 → 鹿儿岛', summary: '抵达与庭园' };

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
