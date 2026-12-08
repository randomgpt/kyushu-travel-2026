import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { JSDOM, VirtualConsole } from 'jsdom';

const files = ['day-four', 'day-five'];

async function openPage(t, name, { hash = '', saved, blocked = false, scripts = true } = {}) {
  const html = await readFile(new URL(`../dist/${name}.html`, import.meta.url), 'utf8').catch(() => '');
  assert.ok(html.length, `构建器应生成${name}.html`);
  const errors = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', error => errors.push(error.message));
  const date = name === 'day-four' ? '09' : '10';
  const key = `kyushu-2026-12-${date}:v1`;
  const dom = new JSDOM(html, {
    url: `https://example.test/travel/${name}.html${hash}`,
    runScripts: scripts ? 'dangerously' : undefined, pretendToBeVisual: true, virtualConsole,
    beforeParse(window) {
      if (blocked) Object.defineProperty(window, 'localStorage', { get() { throw Error('denied'); } });
      else {
        window.localStorage.setItem('kyushu-2026-12-08:v1', 'prior-day');
        if (saved) window.localStorage.setItem(key, saved);
      }
    }
  });
  t.after(() => dom.window.close());
  assert.deepEqual(errors, []);
  return { html, doc: dom.window.document, window: dom.window, key };
}

for (const file of files) {
  test(`${file} 构建为完整离线攻略，所有地点及页内和跨日链接可达`, async t => {
    const { html, doc } = await openPage(t, file, { scripts: false });
    assert.ok(Buffer.byteLength(html) < 200 * 1024, '保持轻量单文件');
    assert.equal(doc.querySelector('script[src],link[rel="stylesheet"],iframe'), null);
    for (const [, url] of doc.querySelector('style').textContent.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) assert.match(url, /^(data:|#)/);
    const ids = [...doc.querySelectorAll('[id]')].map(element => element.id);
    assert.equal(new Set(ids).size, ids.length);
    for (const link of doc.querySelectorAll('a[href^="#"]')) assert.ok(doc.getElementById(decodeURIComponent(link.hash.slice(1))), link.hash);
    for (const link of doc.querySelectorAll('a[href^="./"]')) await access(new URL('../dist/' + link.getAttribute('href').slice(2), import.meta.url));
    assert.deepEqual([...doc.querySelectorAll('[data-guide-panel]')].map(panel => panel.dataset.guidePanel), ['itinerary', 'transport', 'places', 'checklist']);
    for (const place of doc.querySelectorAll('[data-place]')) {
      assert.ok(place.querySelector('[lang="ja"]')?.textContent);
      const map = place.querySelector('[data-map]');
      assert.ok(map, place.id);
      assert.equal(new URL(map.href).hostname, 'www.google.com');
      assert.ok(new URL(map.href).searchParams.get('query'), place.id);
      assert.equal(map.target, '_blank');
      assert.ok(map.relList.contains('noopener'));
    }
    assert.equal(doc.querySelector('a[download]').download, `${file}.html`);
  });

  test(`${file} 清单真实运行可保存，异常存储仅在内存勾选，旧日期不受影响`, async t => {
    const { doc, window, key } = await openPage(t, file);
    const input = doc.querySelector('[data-check]');
    input.click();
    assert.deepEqual(JSON.parse(window.localStorage.getItem(key)).checked, [input.dataset.check]);
    assert.match(doc.querySelector('[data-progress]').textContent, /^1 \/ /);
    assert.equal(window.localStorage.getItem('kyushu-2026-12-08:v1'), 'prior-day');
    const restored = await openPage(t, file, { saved: window.localStorage.getItem(key) });
    assert.equal(restored.doc.querySelector('[data-check]').checked, true);
    for (const options of [{ saved: '{bad' }, { blocked: true }]) {
      const limited = await openPage(t, file, options);
      limited.doc.querySelector('[data-check]').click();
      assert.match(limited.doc.querySelector('[data-progress]').textContent, /^1 \/ /);
      assert.match(limited.doc.querySelector('[data-storage-note]').textContent, /无法保存/);
      if (options.saved) assert.equal(limited.window.localStorage.getItem(limited.key), '{bad');
    }
  });

  test(`${file} 交通到地点深链切换正确栏目，日文复制按钮逐站对应`, async t => {
    const { doc } = await openPage(t, file, { hash: '#transport' });
    assert.equal(doc.querySelector('[data-guide-panel="transport"]').hidden, false);
    const link = doc.querySelector('#transport a[href^="#place-"]');
    link.click();
    assert.equal(doc.querySelector('[data-guide-panel="places"]').hidden, false);
    for (const place of doc.querySelectorAll('[data-place]')) assert.equal(place.querySelector('[data-copy]').hidden, false);
  });
}

test('第四天预约提醒可从行程进入，站名方向、车次及跨日导航不遗漏', async t => {
  const { doc } = await openPage(t, 'day-four');
  doc.querySelector('a[href="#seat-reservation"]').click();
  assert.equal(doc.querySelector('[data-guide-panel="transport"]').hidden, false);
  assert.match(doc.querySelector('#seat-reservation').textContent, /有效.*Pass.*窗口/s);
  assert.match(doc.querySelector('#seat-reservation').textContent, /普通车指定席.*免费/s);
  assert.match(doc.querySelector('#seat-reservation [lang="ja"]').textContent, /ひゅうが10号/);
  assert.match(doc.querySelector('#aoshima-jr').textContent, /1936D.*没有指定席/s);
  assert.match(doc.querySelector('#udo-return').textContent, /15:05.*15:27.*宮崎駅/s);
  assert.equal(doc.querySelector('[rel="prev"]').getAttribute('href'), './day-three.html');
  assert.equal(doc.querySelector('[rel="next"]').getAttribute('href'), './day-five.html');
});

test('第五天保留08:45巴士、13:30船及夜神乐，并明确寄存与受付位置', async t => {
  const { doc } = await openPage(t, 'day-five');
  assert.match(doc.querySelector('#nobeoka-bus').textContent, /08:15.*2号.*08:45.*10:14/s);
  assert.match(doc.querySelector('#baggage-guide').textContent, /789-7.*500.*17:00/s);
  assert.match(doc.querySelector('#boat-guide').textContent, /第1御盐井.*受付.*13:30/s);
  assert.match(doc.querySelector('#boat-guide').textContent, /预约邮件/);
  assert.match(doc.querySelector('#kagura-guide').textContent, /19:00.*20:00.*21:00/s);
  assert.match(doc.querySelector('#kagura-guide').textContent, /另行预约/);
  for (const id of ['place-nobeoka-bus', 'place-takachiho-bc', 'place-baggage', 'place-boat', 'place-shrine', 'place-kagura']) assert.ok(doc.getElementById(id), id);
  assert.equal(doc.querySelector('[rel="prev"]').getAttribute('href'), './day-four.html');
  assert.equal(doc.querySelector('[rel="next"]'), null);
});

test('第五天各栏统一08:15候车，交通与地点含JR出站走法且第四天提醒同步', async t => {
  const { doc } = await openPage(t, 'day-five');
  for (const panel of doc.querySelectorAll('[data-guide-panel]')) {
    assert.match(panel.textContent, /08:15/, panel.dataset.guidePanel);
    assert.doesNotMatch(panel.textContent, /08:25|提前20分钟候车/, panel.dataset.guidePanel);
  }
  for (const id of ['nobeoka-bus', 'place-nobeoka-bus']) {
    const section = doc.getElementById(id);
    assert.match(section.textContent, /西口.*Encross.*北侧.*2号/s, id);
    assert.match(section.textContent, /2—3分钟.*5分钟/s, id);
    assert.ok(section.querySelector('a[href="https://www.miyakoh.co.jp/rosen/noriba/nobeoka.html"]'), id);
  }
  assert.match(doc.querySelector('#stop-bus').textContent, /07:30.*08:00.*08:10.*08:15/s);
  const dayFour = await openPage(t, 'day-four');
  assert.match(dayFour.doc.querySelector('#to-nobeoka').textContent, /明早08:15/);
  assert.doesNotMatch(dayFour.doc.body.textContent, /08:25/);
});

test('第四天海岸两站按北返顺序可逐段导航，并保留JR取箱与指定席衔接', async t => {
  const { doc } = await openPage(t, 'day-four');
  const stops = [...doc.querySelectorAll('.timeline > .stop')].map(stop => stop.id);
  assert.deepEqual(stops, ['stop-morning', 'stop-aoshima', 'stop-udo-bus', 'stop-udo', 'stop-return', 'stop-coast', 'stop-coast-bus', 'stop-jr', 'stop-nobeoka']);
  for (const id of ['place-phoenix-bus', 'place-phoenix', 'place-horikiri', 'place-horikiri-bus']) {
    assert.ok(doc.querySelector(`.map-index a[href="#${id}"]`), id);
    const card = doc.getElementById(id);
    assert.equal(card.querySelector('[data-copy]').dataset.copy, card.querySelector('[lang="ja"]').textContent);
  }
  doc.querySelector('#stop-return a[href="#udo-return"]').click();
  assert.equal(doc.querySelector('[data-guide-panel="transport"]').hidden, false);
  assert.match(doc.querySelector('#udo-return').textContent, /15:27.*15:54.*宮崎駅/s);
  doc.querySelector('#udo-return a[href="#place-phoenix-bus"]').click();
  assert.equal(doc.querySelector('[data-guide-panel="places"]').hidden, false);
  const walk = new URL(doc.querySelector('#coast-walk [data-walk-map]').href);
  assert.equal(walk.searchParams.get('travelmode'), 'walking');
  assert.equal(walk.searchParams.get('origin'), '31.768999,131.478447');
  assert.equal(walk.searchParams.get('destination'), '31.7766722,131.482375');
  assert.match(doc.querySelector('#horikiri-aoshima').textContent, /16:45.*17:00.*17:06/s);
  assert.match(doc.querySelector('#stop-morning').textContent, /便当/);
  assert.match(doc.querySelector('#coast-walk').textContent, /餐厅.*休业/s);
  assert.match(doc.querySelector('#aoshima-walk').textContent, /10:08.*11:45/s);
  assert.match(doc.querySelector('#aoshima-jr').textContent, /17:41.*18:13/s);
  assert.match(doc.querySelector('#seat-reservation').textContent, /19:30.*20:45/s);
});

test('第四天8点起床、上午JR到青岛，四栏不混入旧巴士时刻', async t => {
  const { doc } = await openPage(t, 'day-four');
  assert.match(doc.querySelector('#stop-morning').textContent, /08:00.*09:13.*09:16.*09:38.*10:08/s);
  assert.match(doc.querySelector('#morning-jr').textContent, /735M.*22分钟.*5923D/s);
  assert.match(doc.querySelector('#aoshima-udo').textContent, /11:45.*日南.*飫肥.*12:03.*12:37/s);
  assert.match(doc.querySelector('#place-aoshima-bus').textContent, /12:03.*17:06/s);
  assert.match(doc.querySelector('#place-minami-miyazaki-station').textContent, /09:16.*09:38/s);
  assert.match(doc.querySelector('#place-aoshima-station').textContent, /10:08.*17:41/s);
  assert.match(doc.querySelector('#place-miyazaki-station').textContent, /09:13.*18:13.*19:30/s);
  assert.match(doc.querySelector('#checklist').textContent, /09:13.*09:38.*15:27.*16:10.*16:45/s);
  assert.match(doc.querySelector('#horikiri-aoshima').textContent, /不再.*游览/s);
  assert.match(doc.querySelector('#aoshima-jr').textContent, /77分钟.*取箱/s);
  for (const panel of doc.querySelectorAll('[data-guide-panel]')) {
    assert.doesNotMatch(panel.textContent, /09:40|11:07|12:40|13:02|13:29|14:45|15:35|15:55|16:01|17:10|19:47|日向8号/, panel.dataset.guidePanel);
  }
  assert.match(doc.querySelector('#udo-walk').textContent, /午餐/);
  assert.match(doc.querySelector('#reservation-reminder').textContent, /复运|恢复/);
  assert.ok(doc.getElementById('miyazaki-udo'), '旧去程收藏应保留可访问锚点');
  assert.ok(doc.getElementById('place-miyazaki-bus'), '旧宫崎巴士站收藏应导向当前JR出发地点');
});

test('第四天交通步骤编号与阅读顺序一致，不重复或缺号', async t => {
  const { doc } = await openPage(t, 'day-four', { scripts: false });
  const steps = [...doc.querySelectorAll('#transport .travel-panel > .travel-heading > p')]
    .map(p => Number(p.textContent.match(/^\d+/)?.[0]));
  assert.deepEqual(steps, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
});
