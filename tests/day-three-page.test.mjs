import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { JSDOM, VirtualConsole } from 'jsdom';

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
  assert.equal(doc.querySelector('[data-progress]').textContent, '1 / 8');
  doc.querySelector('[data-check="walking"]').click();
  assert.equal(doc.querySelector('[data-progress]').textContent, '2 / 8');
  assert.deepEqual(JSON.parse(window.localStorage.getItem(key)).checked, ['pass', 'walking']);
  assert.equal(JSON.parse(window.localStorage.getItem('kyushu-2026-12-07:v1')).train, 'backup');
  assert.match(doc.querySelector('[data-storage-note]').textContent, /保存/);
});

test('坏记录不覆盖，受限存储仍支持清单与四栏目', t => {
  for (const options of [{ saved: '{bad' }, { blocked: true }]) {
    const { doc, window } = openPage(t, options);
    doc.querySelector('[data-check="pass"]').click();
    assert.equal(doc.querySelector('[data-progress]').textContent, '1 / 8');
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

test('交通卡呈现四段上下车站与JST时间、行李取回和52分钟换乘', t => {
  const { doc } = openPage(t, { scripts: false });
  const rows = [...doc.querySelectorAll('#transport .connection-table tbody tr')].map(row => [...row.cells].map(cell => cell.textContent.trim()));
  assert.deepEqual(rows, [
    ['08:58 → 09:13', '丸尾③ → 霧島神宮', '鹿儿岛交通'],
    ['13:09 → 13:16', '高千穂牧場 → 霧島神宮', '高崎观光巴士'],
    ['14:00 → 15:16', '霧島神宮 → 都城駅', '高崎观光巴士'],
    ['16:08 → 17:13', '都城 → 宮崎', 'JR普通6880M']
  ]);
  assert.match(doc.querySelector('#baggage-guide').textContent, /1,100/);
  assert.match(doc.querySelector('#baggage-guide').textContent, /16:30/);
  assert.match(doc.querySelector('#to-miyazaki').textContent, /52分钟/);
  assert.match(doc.querySelector('#farm-guide').textContent, /牛舍.*关闭/);
  assert.match(doc.querySelector('#farm-guide').textContent, /12月13日/);
  assert.match(doc.querySelector('#walk-guide').textContent, /路况.*未.*核实/);
  assert.equal(doc.querySelector('[data-train-option]'), null);
});

test('无脚本四栏正文仍可读，复制按钮隐藏，地点提供手动日文名称与步行导航', t => {
  const { doc } = openPage(t, { scripts: false });
  assert.equal(doc.querySelectorAll('[data-guide-panel]:not([hidden])').length, 4);
  assert.equal(doc.querySelectorAll('[data-place]').length, 6);
  for (const card of doc.querySelectorAll('[data-place]')) {
    assert.ok(card.querySelector('[lang="ja"]').textContent.trim());
    assert.ok(card.querySelector('[data-copy]').hidden);
    assert.match(card.querySelector('a[href^="https://www.google.com/maps/"]').href, /query=/);
  }
  const walk = new URL(doc.querySelector('#walk-guide a[data-walk-map]').href);
  assert.equal(walk.searchParams.get('travelmode'), 'walking');
  assert.equal(walk.searchParams.get('origin'), '霧島神宮');
  assert.equal(walk.searchParams.get('destination'), '高千穂牧場');
});
