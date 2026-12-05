import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';
import { mountPanels } from '../src/guide-navigation.mjs';

const html = await readFile(new URL('../src/index.html', import.meta.url), 'utf8');

for (const id of ['place-airport-bus', 'place-hakata-arrival', 'place-pass-hakata', 'place-chuo-storage', 'place-senganen-station', 'place-chuo-tram', 'place-saigo-statue', 'place-gate', 'place-minato-lights']) {
  test(`首日 ${id} 深链激活地点栏并可返回实际乘车或兑换步骤`, t => {
    const dom = new JSDOM(html, { url: `https://example.test/index.html#${id}` });
    t.after(() => dom.window.close());
    const doc = dom.window.document;
    mountPanels(doc);
    const card = doc.getElementById(id);
    assert.ok(card, '必须能找到具体上车、下车或兑换地点');
    assert.equal(card.closest('[data-guide-panel]').hidden, false);
    assert.equal(doc.querySelector('[data-guide-nav] [aria-current]').hash, '#places');
    if (id === 'place-pass-hakata') {
      const map = card.querySelector('#hakata-counter-map svg[role="img"]');
      assert.ok(map, '兑换窗口必须直接展示中文路线图，不能只依赖外部日文PDF');
      const title = doc.getElementById(map.getAttribute('aria-labelledby').split(' ')[0]);
      assert.match(title.textContent, /筑紫口.*JR九州.*窗口/);
    }
    const link = card.querySelector('a.text-link[href^="#"]');
    assert.ok(link, '地点卡需有返回中文操作步骤的入口');
    link.click();
    assert.equal(doc.querySelector('[data-guide-panel="transport"]').hidden, false);
    const guide = doc.querySelector(link.hash);
    const returnLink = guide.querySelector(`a[href="#${id}"]`);
    assert.ok(returnLink, '交通步骤需有到具体地点的入口');
    returnLink.click();
    assert.equal(card.closest('[data-guide-panel]').hidden, false);
  });
}
