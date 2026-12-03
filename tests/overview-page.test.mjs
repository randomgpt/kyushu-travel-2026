import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { JSDOM } from 'jsdom';

const html = await readFile(new URL('../dist/overview.html', import.meta.url), 'utf8').catch(() => '');

test('实际总览列出九天，仅已完成的两天可打开，保留原首页', async () => {
  assert.ok(html.length, '应生成overview.html');
  const dom = new JSDOM(html);
  const doc = dom.window.document;
  assert.equal(doc.querySelectorAll('[data-day]').length, 9);
  assert.equal(doc.querySelectorAll('[data-status="planned"] a').length, 0);
  const links = [...doc.querySelectorAll('.guide-card')];
  assert.deepEqual(links.map(a => a.getAttribute('href')), ['./index.html', './day-two.html']);
  assert.equal(doc.querySelector('[data-ready-count]').textContent, '2');
  assert.equal(doc.querySelector('script,link[rel="stylesheet"],iframe'), null);
  assert.match(doc.querySelector('img').src, /^data:image\/webp;base64,/);
  assert.ok(Buffer.byteLength(html) < 200_000, '总览应保持轻量');
  for (const a of doc.querySelectorAll('a[href^="./"]')) await access(new URL('../dist/' + a.getAttribute('href').slice(2), import.meta.url));
  for (const file of ['index', 'day-two']) {
    const daily = new JSDOM(await readFile(new URL(`../dist/${file}.html`, import.meta.url), 'utf8'));
    const back = daily.window.document.querySelectorAll('a[href="./overview.html"]');
    assert.ok(back.length >= 2, `${file}页头页尾均应有总览入口`);
    assert.equal(daily.window.document.querySelector('a[download]').download, file + '.html');
    daily.window.close();
  }
  const firstDay = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8');
  assert.match(firstDay, /福冈抵达/);
  dom.window.close();
});
