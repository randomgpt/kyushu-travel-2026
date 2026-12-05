import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { JSDOM, VirtualConsole } from 'jsdom';

test('登机箱寄存按尺寸核价，不默认大件收费，原车次保持', async () => {
  const page = await readFile(new URL('../dist/day-three.html', import.meta.url), 'utf8');
  const dom = new JSDOM(page);
  const doc = dom.window.document;
  assert.doesNotMatch(doc.body.textContent, /大箱子|按一只大|准备1,100日元/);
  const guide = doc.getElementById('baggage-guide').textContent;
  assert.match(guide, /115.*550/s);
  assert.match(guide, /116.*1,100/s);
  assert.match(guide, /登机箱.*不.*自动/s);
  assert.match(doc.querySelector('#stop-jr').textContent, /17:08/);
  dom.window.close();
});

const html = await readFile(new URL('../dist/day-three.html', import.meta.url), 'utf8').catch(() => '');
const key = 'kyushu-2026-12-08:v1';

function openPage(t, { saved, blocked = false, hash = '', scripts = true } = {}) {
  assert.ok(html.length, '构建器应生成第三天HTML');
  const errors = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', error => errors.push(error.message));
  const dom = new JSDOM(html, {
    url: 'https://example.test/travel/day-three.html' + hash,
    runScripts: scripts ? 'dangerously' : undefined, pretendToBeVisual: true, virtualConsole,
    beforeParse(window) {
      if (blocked) Object.defineProperty(window, 'localStorage', { get() { throw new Error('denied'); } });
      else {
        window.localStorage.setItem('kyushu-2026-12-07:v1', '{"version":1,"train":"backup","checked":["towel"]}');
        if (saved) window.localStorage.setItem(key, saved);
      }
    }
  });
  t.after(() => dom.window.close());
  assert.deepEqual(errors, []);
  return { doc: dom.window.document, window: dom.window };
}

test('第三天清单恢复、切换和进度同步，存储与第二天隔离', t => {
  const { doc, window } = openPage(t, { saved: '{"version":1,"checked":["pass"]}' });
  assert.equal(doc.querySelector('[data-check="pass"]').checked, true);
  assert.equal(doc.querySelector('[data-progress]').textContent, '1 / 9');
  doc.querySelector('[data-check="walking"]').click();
  assert.equal(doc.querySelector('[data-progress]').textContent, '2 / 9');
  assert.deepEqual(JSON.parse(window.localStorage.getItem(key)).checked, ['pass', 'walking']);
  assert.equal(JSON.parse(window.localStorage.getItem('kyushu-2026-12-07:v1')).train, 'backup');
  assert.match(doc.querySelector('[data-storage-note]').textContent, /保存/);
});

test('坏记录不覆盖，受限存储仍支持清单与四栏目', t => {
  for (const options of [{ saved: '{bad' }, { blocked: true }]) {
    const { doc, window } = openPage(t, options);
    doc.querySelector('[data-check="pass"]').click();
    assert.equal(doc.querySelector('[data-progress]').textContent, '1 / 9');
    doc.querySelector('.bottom-nav a[href="#transport"]').click();
    assert.equal(doc.querySelector('[data-guide-panel="transport"]').hidden, false);
    assert.match(doc.querySelector('[data-storage-note]').textContent, /无法保存/);
    if (options.saved) assert.equal(window.localStorage.getItem(key), '{bad');
  }
});

test('行程内跨栏目锚点可打开交通，深链可直接进入寄存和地点', t => {
  const { doc } = openPage(t);
  doc.querySelector('#stop-return a[href="#farm-return"]').click();
  assert.equal(doc.querySelector('[data-guide-panel="transport"]').hidden, false);
  assert.equal(doc.querySelector('[data-guide-panel="itinerary"]').hidden, true);
  const deep = openPage(t, { hash: '#place-baggage' }).doc;
  assert.equal(deep.querySelector('[data-guide-panel="places"]').hidden, false);
  assert.equal(deep.querySelector('.bottom-nav a[href="#places"]').getAttribute('aria-current'), 'location');
});

test('实际成品所有锚点与文件存在，离线资源自包含且无重复ID', async t => {
  const { doc } = openPage(t, { scripts: false });
  const ids = [...doc.querySelectorAll('[id]')].map(element => element.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const a of doc.querySelectorAll('a[href^="#"]')) assert.ok(doc.getElementById(a.hash.slice(1)), a.hash);
  for (const a of doc.querySelectorAll('a[href^="./"]')) await access(new URL('../dist/' + a.getAttribute('href').slice(2), import.meta.url));
  assert.equal(doc.querySelector('a[download]').download, 'day-three.html');
  assert.equal(doc.querySelector('script[src],link[rel="stylesheet"],iframe'), null);
  assert.ok(Buffer.byteLength(html) < 200 * 1024, '第三天应保持轻量单文件');
  for (const [, url] of doc.querySelector('style').textContent.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) assert.match(url, /^(data:|#)/);
  for (const a of doc.querySelectorAll('a[target="_blank"]')) assert.ok(a.relList.contains('noopener'));
});

test('成品交通表与行程采用先牧场后参拜、Access及雾岛14号，留100分钟换乘', t => {
  const { doc } = openPage(t, { scripts: false });
  const rows = [...doc.querySelectorAll('#transport .connection-table tbody tr')].map(row => [...row.cells].map(cell => cell.textContent.trim()));
  assert.deepEqual(rows, [
    ['08:58 → 09:13', '丸尾③ → 霧島神宮', '鹿儿岛交通'],
    ['13:09 → 13:16', '高千穂牧場 → 霧島神宮', '高崎观光巴士'],
    ['15:15 → 15:28', '霧島神宮 → JR霧島神宮駅', 'Access巴士'],
    ['17:08 → 18:42', '霧島神宮 → 宮崎', '特急雾岛14号']
  ]);
  assert.match(doc.querySelector('#baggage-guide').textContent, /1,100/);
  assert.match(doc.querySelector('#baggage-guide').textContent, /16:30/);
  assert.match(doc.querySelector('#to-miyazaki').textContent, /100分钟/);
  assert.match(doc.querySelector('#to-miyazaki').textContent, /指定席/);
  const stops = [...doc.querySelectorAll('.timeline > article')].map(stop => stop.id);
  assert.deepEqual(stops, ['stop-baggage', 'stop-walk', 'stop-farm', 'stop-return', 'stop-shrine', 'stop-access', 'stop-jr', 'stop-evening']);
  assert.match(doc.querySelector('#walk-guide').textContent, /09:30/);
  assert.match(doc.querySelector('#stop-shrine').textContent, /13:25/);
  assert.equal(doc.querySelector('a[href*="query=都城駅"]'), null);
  assert.match(doc.querySelector('#farm-guide').textContent, /牛舍.*关闭/);
  assert.match(doc.querySelector('#farm-guide').textContent, /12月13日/);
  assert.match(doc.querySelector('#walk-guide').textContent, /路况.*未.*核实/);
  assert.equal(doc.querySelector('[data-train-option]'), null);
});

test('无脚本四栏正文仍可读，复制按钮隐藏，地点提供手动日文名称与步行导航', t => {
  const { doc } = openPage(t, { scripts: false });
  assert.equal(doc.querySelectorAll('[data-guide-panel]:not([hidden])').length, 4);
  assert.equal(doc.querySelectorAll('[data-place]').length, 8);
  for (const card of doc.querySelectorAll('[data-place]')) {
    assert.ok(card.querySelector('[lang="ja"]').textContent.trim());
    assert.ok(card.querySelector('[data-copy]').hidden);
    assert.match(card.querySelector('a[href^="https://www.google.com/maps/"]').href, /query=/);
  }
  const walk = new URL(doc.querySelector('#walk-guide a[data-walk-map]').href);
  assert.equal(walk.searchParams.get('travelmode'), 'walking');
  assert.equal(walk.searchParams.get('origin'), '霧島市観光案内所 霧島田口2459-6');
  assert.equal(walk.searchParams.get('destination'), '高千穂牧場');
});

test('提前购票从首页及清单进入交通说明，电子渠道可访问且旧记录不误勾新项', t => {
  const { doc, window } = openPage(t, { saved: '{"version":1,"checked":["pass"]}' });
  const reminder = doc.querySelector('#ticket-reminder a[href="#bus-ticket-guide"]');
  assert.ok(reminder, '首页提醒应可直接打开购票操作');
  reminder.click();
  assert.equal(doc.querySelector('[data-guide-panel="transport"]').hidden, false);
  const guide = doc.querySelector('#bus-ticket-guide');
  assert.match(guide.textContent, /12月8日/);
  assert.match(guide.textContent, /08:58.*不.*售/);
  assert.match(guide.textContent, /火曜日|周二|星期二/);
  assert.match(guide.textContent, /1,500/);
  const buy = new URL(guide.querySelector('[data-ticket-buy]').href);
  assert.equal(buy.hostname, 'app.tabi-wester.westjr.co.jp');
  assert.equal(buy.searchParams.get('ticket_id'), 'N8001200');
  const checkbox = doc.querySelector('[data-check="bus-ticket"]');
  assert.ok(checkbox);
  assert.equal(checkbox.checked, false);
  doc.querySelector('.bottom-nav a[href="#checklist"]').click();
  checkbox.click();
  assert.deepEqual(JSON.parse(window.localStorage.getItem(key)).checked, ['pass', 'bus-ticket']);
  assert.equal(doc.querySelector('[data-progress]').textContent, '2 / 9');
  doc.querySelector('#checklist a[href="#bus-ticket-guide"]').click();
  assert.equal(doc.querySelector('[data-guide-panel="transport"]').hidden, false);
  const place = doc.getElementById('place-access');
  assert.match(place.textContent, /あかまつ荘/);
  assert.ok(doc.querySelector('#to-jr-station a[href="#place-access"]'));
  const station = doc.getElementById('place-jingu-station');
  assert.match(station.textContent, /17:08/);
  assert.equal(station.querySelector('[data-copy]').dataset.copy, '霧島神宮駅');
});

test('易混淆的站点导航直接绑定已核实Google地点，不依赖多候选搜索', t => {
  const { doc } = openPage(t, { scripts: false });
  for (const [id, placeId] of [
    ['place-maruo', 'ChIJg2XecbAbPzURbEAKwV4kbhs'],
    ['place-access', 'ChIJXV2l1PsbPzURFVzqBrJtTP8'],
    ['place-miyazaki', 'ChIJk1CxxVy3ODURccuxu1hoxa8']
  ]) {
    const url = new URL(doc.querySelector(`#${id} .button-link`).href);
    assert.equal(url.hostname, 'www.google.com');
    assert.equal(url.searchParams.get('api'), '1');
    assert.equal(url.searchParams.get('query_place_id'), placeId, id);
    assert.ok(url.searchParams.get('query'));
  }
});

test('返程巴士从交通进入独立地点卡，定位站点而非园区且提供步行导航', t => {
  const { doc } = openPage(t);
  const entry = doc.querySelector('#farm-return a[href="#place-farm-bus"]');
  assert.ok(entry, '返程步骤应直接链接到地点栏的站牌卡');
  entry.click();
  assert.equal(doc.querySelector('[data-guide-panel="places"]').hidden, false);
  const card = doc.getElementById('place-farm-bus');
  assert.ok(card?.matches('[data-place]'));
  const location = new URL(card.querySelector('[data-stop-map]').href);
  assert.equal(location.searchParams.get('query'), '31.844468,130.876844');
  const walk = new URL(card.querySelector('[data-stop-walk]').href);
  assert.equal(walk.searchParams.get('origin'), '高千穂牧場');
  assert.equal(walk.searchParams.get('destination'), '31.844468,130.876844');
  assert.equal(walk.searchParams.get('travelmode'), 'walking');
  assert.match(card.textContent, /霧島神宮/);
  assert.match(card.textContent, /12:55/);
  assert.match(card.textContent, /13:09/);
  assert.match(card.textContent, /道路两侧.*未.*核实/);
  assert.equal(card.querySelector('[data-copy]').dataset.copy, '高千穂牧場 バス停 高崎観光バス');
  assert.ok(doc.querySelector('.map-index a[href="#place-farm-bus"]'));
  assert.ok(doc.querySelector('#place-farm a[href="#place-farm-bus"]'));
  assert.notEqual(new URL(doc.querySelector('#place-farm .button-link').href).searchParams.get('query'), location.searchParams.get('query'));
});
