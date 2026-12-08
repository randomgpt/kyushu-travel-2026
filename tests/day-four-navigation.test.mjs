import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';
import { mountPanels } from '../src/guide-navigation.mjs';
import { readChecklist } from '../src/daily-checklist.mjs';

const html = await readFile(new URL('../src/day-four.html', import.meta.url), 'utf8');
const destinations = [
  ['place-phoenix-bus', 'udo-return', /道の駅フェニックス.*バス停.*宮崎市/],
  ['place-phoenix', 'coast-walk', /^31\.768999,131\.478447$/],
  ['place-horikiri', 'coast-walk', /^31\.7766722,131\.482375$/],
  ['place-horikiri-bus', 'horikiri-aoshima', /堀切峠.*バス停.*宮崎市/]
];

for (const [placeId, guideId, query] of destinations) {
  test(`第四天 ${placeId} 深链打开地点栏并能往返对应中文步骤`, t => {
    const dom = new JSDOM(html, { url: `https://example.test/day-four.html#${placeId}` });
    t.after(() => dom.window.close());
    const doc = dom.window.document;
    mountPanels(doc);
    const card = doc.getElementById(placeId);
    assert.ok(card, '具体景点与巴士站均应有独立入口');
    assert.equal(card.closest('[data-guide-panel]').hidden, false);
    assert.equal(doc.querySelector('[data-guide-nav] [aria-current]').hash, '#places');
    const map = new URL(card.querySelector('[data-map]').href);
    assert.equal(map.hostname, 'www.google.com');
    assert.match(map.searchParams.get('query'), query);
    card.querySelector(`a[href="#${guideId}"]`).click();
    assert.equal(doc.querySelector('[data-guide-panel="transport"]').hidden, false);
    doc.querySelector(`#${guideId} a[href="#${placeId}"]`).click();
    assert.equal(card.closest('[data-guide-panel]').hidden, false);
  });
}

test('堀切峠景点卡可直接进入17:00巴士的候车卡，不依赖卡片排列位置', async t => {
  const dom = new JSDOM(html, { url: 'https://example.test/day-four.html#place-horikiri' });
  t.after(() => dom.window.close());
  const doc = dom.window.document;
  mountPanels(doc);
  const link = doc.querySelector('#place-horikiri a[href="#place-horikiri-bus"]');
  assert.ok(link, '从单张景点卡也能找到正确候车点');
  const navigated = new Promise(resolve => dom.window.addEventListener('hashchange', resolve, { once: true }));
  link.click();
  await navigated;
  assert.equal(dom.window.location.hash, '#place-horikiri-bus');
  assert.equal(doc.getElementById('place-horikiri-bus').closest('[data-guide-panel]').hidden, false);
});

test('上午JR换乘站与青岛去神宫的巴士站可往返导航', t => {
  const dom = new JSDOM(html, { url: 'https://example.test/day-four.html#transport' });
  t.after(() => dom.window.close());
  const doc = dom.window.document;
  mountPanels(doc);
  for (const [guide, place, query] of [
    ['morning-jr', 'place-minami-miyazaki-station', /南宮崎駅/],
    ['aoshima-udo', 'place-aoshima-bus', /青島.*バス停/]
  ]) {
    const link = doc.querySelector(`#${guide} a[href="#${place}"]`);
    assert.ok(link, `${guide}必须能找到乘车地点`);
    link.click();
    const card = doc.getElementById(place);
    assert.equal(card.closest('[data-guide-panel]').hidden, false);
    assert.match(new URL(card.querySelector('[data-map]').href).searchParams.get('query'), query);
    card.querySelector(`a[href="#${guide}"]`).click();
    assert.equal(doc.getElementById(guide).closest('[data-guide-panel]').hidden, false);
  }
});

test('旧路线候车与步行勾选不误完成新路线，未变准备项保留', t => {
  const dom = new JSDOM(html);
  t.after(() => dom.window.close());
  const valid = [...dom.window.document.querySelectorAll('[data-check]')].map(x => x.dataset.check);
  const storage = { getItem: () => '{"version":1,"checked":["pass","return-bus","walking","reservation","baggage"]}' };
  const result = readChecklist(storage, 'kyushu-2026-12-09:v1', valid);
  assert.deepEqual(result.state.checked, ['reservation', 'baggage']);
  assert.ok(valid.includes('jr-route'));
  assert.ok(valid.includes('return-bus-afternoon'));
  assert.ok(valid.includes('walking-afternoon'));
});
