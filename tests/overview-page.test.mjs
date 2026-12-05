import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { JSDOM } from 'jsdom';

const html = await readFile(new URL('../dist/overview.html', import.meta.url), 'utf8').catch(() => '');

test('成品卡片呈现指定图标和简洁日期，整卡保留原生攻略链接', () => {
  const dom = new JSDOM(html);
  const cards = [...dom.window.document.querySelectorAll('.guide-card')];
  assert.deepEqual(cards.map(card => card.querySelector('time')?.textContent), ['12月06日', '12月07日', '12月08日', '12月09日', '12月10日']);
  assert.deepEqual(cards.map(card => card.querySelector('.guide-bottom')?.textContent.trim()), ['第一天-周日', '第二天-周一', '第三天-周二', '第四天-周三', '第五天-周四']);
  assert.deepEqual(cards.map(card => card.querySelector('[data-day-icon]')?.dataset.dayIcon), ['shimazu', 'sakurajima', 'kirishima', 'udo', 'kagura']);
  for (const card of cards) {
    assert.equal(card.tagName, 'A');
    assert.equal(card.querySelector('a, button, .guide-status'), null);
    assert.doesNotMatch(card.textContent, /攻略已整理|打开攻略/);
    assert.equal(card.querySelector('[data-day-icon]')?.getAttribute('aria-hidden'), 'true');
  }
  dom.window.close();
});

test('实际总览列出九天，已完成的五天可打开，保留原首页', async () => {
  assert.ok(html.length, '应生成overview.html');
  const dom = new JSDOM(html);
  const doc = dom.window.document;
  assert.equal(doc.querySelectorAll('[data-day]').length, 9);
  assert.equal(doc.querySelectorAll('[data-status="planned"] a').length, 0);
  const links = [...doc.querySelectorAll('.guide-card')];
  assert.deepEqual(links.map(a => a.getAttribute('href')), ['./index.html', './day-two.html', './day-three.html', './day-four.html', './day-five.html']);
  assert.equal(doc.querySelector('[data-ready-count]').textContent, '5');
  assert.equal(doc.querySelector('script[src],link[rel="stylesheet"],iframe'), null);
  assert.match(doc.querySelector('.overview-photo img').src, /^data:image\/webp;base64,/);
  assert.equal(doc.querySelector('.overview-photo figcaption'), null, '封面下方不再显示图注');
  assert.equal(doc.querySelector('.overview-credits'), null, '移除插画与使用说明区');
  assert.equal(doc.querySelector('.overview-save'), null, '移除收藏与离线使用提示块');
  for (const a of doc.querySelectorAll('a[href^="./"]')) await access(new URL('../dist/' + a.getAttribute('href').slice(2), import.meta.url));
  for (const file of ['index', 'day-two', 'day-three', 'day-four', 'day-five']) {
    const daily = new JSDOM(await readFile(new URL(`../dist/${file}.html`, import.meta.url), 'utf8'));
    const back = daily.window.document.querySelectorAll('a[href="./overview.html"]');
    assert.ok(back.length >= 2, `${file}页头页尾均应有总览入口`);
    assert.equal(daily.window.document.querySelector('a[download]').download, file + '.html');
    daily.window.close();
  }
  dom.window.close();
});

test('总览日期卡保留福冈看球和18:15返程，未规划日期仍无入口', () => {
  const dom = new JSDOM(html);
  const doc = dom.window.document;
  const dates = [...doc.querySelectorAll('[data-day] time')];
  assert.deepEqual(dates.map(date => date.dateTime), [
    '2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10',
    '2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14'
  ]);
  const watchGame = dates[7].closest('[data-day]');
  const returnTrip = dates[8].closest('[data-day]');
  assert.match(watchGame.textContent, /福冈/);
  assert.match(watchGame.textContent, /看球/);
  assert.match(returnTrip.textContent, /18:15/);
  assert.match(returnTrip.textContent, /返程/);
  assert.equal(watchGame.querySelector('a[href]'), null);
  assert.equal(returnTrip.querySelector('a[href]'), null);
  dom.window.close();
});
