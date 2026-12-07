import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { JSDOM, VirtualConsole } from 'jsdom';

test('登机箱寄存按尺寸核价，不默认大件收费，更新为都城普通JR', async () => {
  const page = await readFile(new URL('../dist/day-three.html', import.meta.url), 'utf8');
  const dom = new JSDOM(page);
  const doc = dom.window.document;
  assert.doesNotMatch(doc.body.textContent, /大箱子|按一只大|准备1,100日元/);
  const guide = doc.getElementById('baggage-guide').textContent;
  assert.match(guide, /115.*550/s);
  assert.match(guide, /116.*1,100/s);
  assert.match(guide, /登机箱.*不.*自动/s);
  assert.match(doc.querySelector('#stop-jr').textContent, /18:24/);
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
  doc.querySelector('[data-check="community-bus"]').click();
  assert.equal(doc.querySelector('[data-progress]').textContent, '2 / 9');
  assert.deepEqual(JSON.parse(window.localStorage.getItem(key)).checked, ['pass', 'community-bus']);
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

test('新路线用社区巴士与都城普通JR，交通表、地点和行程一致', t => {
  const { doc } = openPage(t, { scripts: false });
  const rows = [...doc.querySelectorAll('#transport .connection-table tbody tr')].map(row => [...row.cells].map(cell => cell.textContent.trim()));
  assert.deepEqual(rows, [
    ['08:30 → 约09:00', '酒店 → 霧島神宮', '酒店送车'],
    ['09:44 → 09:50', '霧島神宮前 → ロイヤルホテル前', '社区巴士'],
    ['13:09 → 13:16', '高千穂牧場 → 霧島神宮', '高崎观光巴士'],
    ['16:00 → 17:16', '霧島神宮 → 都城駅', '高崎观光巴士'],
    ['18:24 → 19:33', '都城 → 宮崎', 'JR普通6884M']
  ]);
  assert.match(doc.querySelector('#to-miyazaki').textContent, /68分钟/);
  assert.match(doc.querySelector('#to-miyazaki').textContent, /无指定席/);
  assert.match(doc.querySelector('#to-miyazaki').textContent, /无需.*预约/);
  assert.match(doc.querySelector('#running-reminder').textContent, /恢复尚未确认|尚未确认.*恢复/s);
  assert.doesNotMatch(doc.body.textContent, /17:08|18:42|08:58|15:15|提前买好.*一日券|60—75分钟/);
  const stops = [...doc.querySelectorAll('.timeline > article')].map(stop => stop.id);
  assert.deepEqual(stops, ['stop-baggage', 'stop-community', 'stop-farm', 'stop-return', 'stop-shrine', 'stop-miyakonojo', 'stop-jr', 'stop-evening']);
  assert.match(doc.querySelector('#farm-guide').textContent, /11:30.*12:25/s);
  assert.match(doc.querySelector('#farm-guide').textContent, /牛舍.*关闭/);
  assert.equal(doc.querySelector('[data-train-option]'), null);
});

test('无脚本四栏和日文地名可读，社区下车站导航与案内所步行导航区分', t => {
  const { doc } = openPage(t, { scripts: false });
  assert.equal(doc.querySelectorAll('[data-guide-panel]:not([hidden])').length, 4);
  assert.equal(doc.querySelectorAll('[data-place]').length, 8);
  for (const card of doc.querySelectorAll('[data-place]')) {
    assert.ok(card.querySelector('[lang="ja"]').textContent.trim());
    assert.ok(card.querySelector('[data-copy]').hidden);
    assert.ok(card.querySelector('a[href^="https://www.google.com/maps/"]'));
  }
  const walk = new URL(doc.querySelector('#community-bus-guide a[data-walk-map]').href);
  assert.equal(walk.searchParams.get('travelmode'), 'walking');
  assert.equal(walk.searchParams.get('origin'), '霧島市観光案内所 霧島田口2459-6');
  assert.equal(walk.searchParams.get('destination'), '霧島神宮 バス停 あかまつ荘前');
  assert.equal(walk.searchParams.get('destination_place_id'), 'ChIJXV2l1PsbPzURFVzqBrJtTP8');
});

test('09:44候车步骤直达地点，旧清单不误勾新项且刷新可恢复', t => {
  const { doc, window } = openPage(t, { saved: '{"version":1,"checked":["pass","bus-ticket","walking"]}' });
  doc.querySelector('#stop-community a[href="#community-bus-guide"]').click();
  assert.equal(doc.querySelector('[data-guide-panel="transport"]').hidden, false);
  const guide = doc.querySelector('#community-bus-guide');
  assert.match(guide.textContent, /大鸟居.*环形广场.*あかまつ荘/s);
  assert.match(guide.textContent, /09:44/);
  assert.match(guide.textContent, /200/);
  guide.querySelector('a[href="#place-shrine-bus"]').click();
  assert.equal(doc.querySelector('[data-guide-panel="places"]').hidden, false);
  const place = doc.getElementById('place-shrine-bus');
  assert.match(place.textContent, /あかまつ荘/);
  assert.match(place.textContent, /16:00/);
  const checkbox = doc.querySelector('[data-check="community-bus"]');
  assert.equal(checkbox.checked, false);
  doc.querySelector('.bottom-nav a[href="#checklist"]').click();
  checkbox.click();
  assert.deepEqual(JSON.parse(window.localStorage.getItem(key)).checked, ['pass', 'community-bus']);
  assert.equal(doc.querySelector('[data-progress]').textContent, '2 / 9');
  doc.querySelector('#checklist a[href="#community-bus-guide"]').click();
  assert.equal(doc.querySelector('[data-guide-panel="transport"]').hidden, false);
});

test('新路线巴士地点有明确定位，未实测站位明确范围而不伪装精确', t => {
  const { doc } = openPage(t, { scripts: false });
  const shrine = new URL(doc.querySelector('#place-shrine-bus [data-stop-map]').href);
  assert.equal(shrine.searchParams.get('query_place_id'), 'ChIJXV2l1PsbPzURFVzqBrJtTP8');
  for (const [id, query] of [
    ['place-royal', '31.844507,130.873656'],
    ['place-farm-bus', '31.844468,130.876844'],
    ['place-miyakonojo', '31.736169,131.074720']
  ]) {
    const card = doc.getElementById(id);
    const url = new URL(card.querySelector('[data-stop-map]').href);
    assert.equal(url.searchParams.get('query'), query, id);
    assert.match(card.textContent, /附近|范围/);
  }
  assert.match(doc.querySelector('#place-miyakonojo').textContent, /泊位.*未.*核实/);
  assert.match(doc.querySelector('#to-miyakonojo').textContent, /都城駅/);
  assert.ok(doc.querySelector('#to-miyakonojo a[href="#place-shrine-bus"]'));
  assert.ok(doc.querySelector('#to-miyakonojo a[href="#place-miyakonojo"]'));
  assert.ok(doc.querySelector('#to-miyazaki a[href="#place-miyakonojo"]'));
  assert.ok(doc.querySelector('#farm-return a[href="#place-shrine-bus"]'), '返回神宫的下车区域也应能定位');
  assert.match(doc.querySelector('#place-shrine-bus').textContent, /13:16/);
  assert.match(doc.querySelector('#place-shrine-bus').textContent, /下车.*未.*核实/);
  const miyazaki = new URL(doc.querySelector('#place-miyazaki .button-link').href);
  assert.equal(miyazaki.searchParams.get('query_place_id'), 'ChIJk1CxxVy3ODURccuxu1hoxa8');
});

test('旧购票、丸尾和JR神宫站收藏可直接打开现行路线相应栏目', t => {
  for (const [hash, panel, heading] of [
    ['#ticket-reminder', 'itinerary', '本熊先确认运行'],
    ['#place-maruo', 'transport', '08:30酒店送车'],
    ['#place-jingu-station', 'places', '都城巴士下车与JR换乘']
  ]) {
    const { doc } = openPage(t, { hash });
    assert.ok(doc.getElementById(hash.slice(1)), hash);
    assert.equal(doc.querySelector(`[data-guide-panel="${panel}"]`).hidden, false, hash);
    assert.match(doc.getElementById(hash.slice(1)).parentElement.textContent, new RegExp(heading));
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

test('双方案默认宽裕，切换后四栏目、日文和换乘提示同时更新', t => {
  const { doc } = openPage(t);
  const early = doc.querySelector('[data-day-three-option="early"]');
  const relaxed = doc.querySelector('[data-day-three-option="relaxed"]');
  assert.ok(early, '必须可以切换提前出发');
  assert.equal(relaxed.getAttribute('aria-pressed'), 'true');
  const maps = [...doc.querySelectorAll('#places a[href^="https://www.google.com/maps/"]')].map(a => a.href);
  early.click();
  assert.equal(early.getAttribute('aria-pressed'), 'true');
  assert.match(doc.querySelector('[data-day-three-status]').textContent, /提前出发.*17:13/);
  for (const id of ['stop-miyakonojo', 'to-miyakonojo', 'place-shrine-bus']) assert.match(doc.getElementById(id).textContent, /14:00/, id);
  for (const id of ['stop-jr', 'to-miyazaki', 'place-miyakonojo', 'checklist', 'running-reminder']) assert.match(doc.getElementById(id).textContent, /16:08.*6880M|6880M.*16:08/s, id);
  assert.match(doc.querySelector('#stop-jr').textContent, /52分钟/);
  assert.match(doc.querySelector('#to-miyazaki [lang="ja"]').textContent, /16時08分.*6880M/);
  assert.match(doc.querySelector('#baggage-guide [lang="ja"]').textContent, /13時40分/);
  assert.match(doc.querySelector('#stop-shrine').textContent, /13:30.*结束/s);
  assert.doesNotMatch(doc.querySelector('#stop-shrine').textContent, /90分钟|慢慢走/);
  assert.match(doc.querySelector('#farm-return').textContent, /15:39.*已.*14:00/s);
  for (const panel of doc.querySelectorAll('[data-guide-panel]')) {
    assert.doesNotMatch(panel.textContent, /16:00|17:16|18:24|19:33|6884M|68分钟|15:45|15:00—15:20/, panel.dataset.guidePanel);
  }
  const rows = [...doc.querySelectorAll('.connection-table tbody tr')].map(row => row.textContent);
  assert.match(rows[3], /14:00 → 15:16/);
  assert.match(rows[4], /16:08 → 17:13.*6880M/);
  assert.deepEqual([...doc.querySelectorAll('#places a[href^="https://www.google.com/maps/"]')].map(a => a.href), maps);
  relaxed.click();
  assert.match(doc.querySelector('#stop-shrine').textContent, /参拜90分钟/);
  assert.match(doc.querySelector('#to-miyazaki [lang="ja"]').textContent, /18時24分.*6884M/);
  assert.match(doc.querySelector('#place-miyazaki').textContent, /19:33/);
});

test('方案与共用准备保存，切换清除旧换乘确认，刷新和历史恢复一致', async t => {
  const { doc, window } = openPage(t, { saved: '{"version":1,"checked":["pass","community-bus","afternoon-transfer","running"]}', hash: '#to-miyazaki' });
  assert.ok(doc.querySelector('[data-day-three-option="early"]'));
  doc.querySelector('[data-day-three-option="early"]').click();
  const saved = window.localStorage.getItem(key);
  assert.deepEqual(JSON.parse(saved), { version: 1, route: 'early', checked: ['pass', 'community-bus'] });
  assert.equal(doc.querySelector('[data-progress]').textContent, '2 / 9');
  const restored = openPage(t, { saved, hash: '#place-miyakonojo' });
  assert.equal(restored.doc.querySelector('[data-day-three-option="early"]').getAttribute('aria-pressed'), 'true');
  assert.match(restored.doc.querySelector('#place-miyakonojo').textContent, /15:16.*16:08/s);
  window.localStorage.setItem(key, '{"version":1,"route":"relaxed","checked":["baggage"]}');
  window.dispatchEvent(new window.PageTransitionEvent('pageshow', { persisted: true }));
  await new Promise(resolve => window.setTimeout(resolve, 10));
  assert.match(doc.querySelector('#to-miyazaki').textContent, /18:24/);
  assert.equal(doc.querySelector('[data-progress]').textContent, '1 / 9');
});

test('无存储仍能切换且不覆盖坏记录，无脚本也有提前方案对照', t => {
  for (const options of [{ saved: '{bad' }, { saved: '{"version":1,"route":null,"checked":["pass","running"]}' }, { blocked: true }]) {
    const { doc, window } = openPage(t, options);
    assert.ok(doc.querySelector('[data-day-three-option="early"]'));
    doc.querySelector('[data-day-three-option="early"]').click();
    assert.match(doc.querySelector('#to-miyazaki').textContent, /16:08/);
    assert.match(doc.querySelector('[data-storage-note]').textContent, /无法保存/);
    if (options.saved) assert.equal(window.localStorage.getItem(key), options.saved);
  }
  const { doc } = openPage(t, { scripts: false });
  const fallback = doc.querySelector('noscript');
  assert.ok(fallback);
  assert.match(fallback.textContent, /14:00.*15:16.*16:08.*17:13/s);
  assert.match(fallback.textContent, /13:30.*结束/s);
});
