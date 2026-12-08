import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';
import { mountPanels } from '../src/guide-navigation.mjs';

const html = await readFile(new URL('../src/day-five.html', import.meta.url), 'utf8');

test('第五天可从候车步骤进入延冈②号地点卡，再返回中文交通说明', t => {
  const dom = new JSDOM(html, { url: 'https://example.test/day-five.html#nobeoka-bus' });
  t.after(() => dom.window.close());
  const doc = dom.window.document;
  mountPanels(doc);
  doc.querySelector('#nobeoka-bus a[href="#place-nobeoka-bus"]').click();
  const card = doc.getElementById('place-nobeoka-bus');
  assert.equal(card.closest('[data-guide-panel]').hidden, false);
  const back = card.querySelector('a[href="#nobeoka-bus"]');
  assert.ok(back, '单张地点卡应能返回中文出站与候车步骤');
  back.click();
  assert.equal(doc.querySelector('[data-guide-panel="transport"]').hidden, false);
  assert.equal(doc.querySelector('[data-guide-nav] [aria-current]').hash, '#transport');
});
