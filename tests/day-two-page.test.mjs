import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { JSDOM, VirtualConsole } from 'jsdom';

const html = await readFile(new URL('../dist/day-two.html', import.meta.url), 'utf8').catch(() => '');
const key = 'kyushu-2026-12-07:v1';
const dayOneKey = 'kyushu-2026-12-06:v1';
const dayOneRecord = '{"version":1,"mode":"late","checked":["maps"]}';

test('天文馆住宿出发先往中央站寄存，再反方向去码头，晚船有港口上车后备', () => {
  const dom = new JSDOM(html);
  const doc = dom.window.document;
  assert.match(doc.querySelector('.day-two-assumption').textContent, /天文馆附近/);
  assert.doesNotMatch(doc.querySelector('.day-two-assumption').textContent, /第一晚酒店还未定|中央站附近住宿/);
  const route = doc.querySelector('#ferry-guide').textContent;
  assert.match(route, /天文館通.*郡元.*鹿児島中央駅前/s);
  assert.match(route, /鹿児島駅前.*水族館口/s);
  assert.match(route, /08:20/);
  const backup = doc.getElementById('morning-ferry-backup');
  assert.ok(backup);
  assert.match(backup.textContent, /08:40.*取消.*游客中心.*09:30.*B线/s);
  assert.match(doc.querySelector('#stop-jr').textContent, /13:57/);
  dom.window.close();
});

function openPage({ saved, blocked = false, readBlocked = false, legacyObject = false, url = 'https://randomgpt.github.io/kyushu-travel-2026/day-two.html' } = {}) {
  assert.ok(html.length, '构建器应生成第二天HTML');
  const errors = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', error => errors.push(error.message));
  const dom = new JSDOM(html, {
    url, runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole,
    beforeParse(window) {
      if (legacyObject) window.Object.hasOwn = undefined;
      if (blocked) Object.defineProperty(window, 'localStorage', { get() { throw new Error('denied'); } });
      else {
        window.localStorage.setItem(dayOneKey, dayOneRecord);
        if (saved) window.localStorage.setItem(key, saved);
        if (readBlocked) window.Storage.prototype.getItem = () => { throw new Error('read denied'); };
      }
    }
  });
  assert.deepEqual(errors, [], '第二天页面不应有启动错误');
  return { dom, doc: dom.window.document, window: dom.window };
}

test('实际构建页的后备切换同步车次、85/35分钟余量，保留上山巴士和已勾清单', () => {
  const { dom, doc } = openPage();
  assert.equal(doc.querySelector('[data-train-departure]').textContent, '13:57');
  assert.equal(doc.querySelector('[data-train-buffer]').textContent, '85分钟');
  doc.querySelector('[data-check="towel"]').click();
  doc.querySelector('[data-train-option="backup"]').click();
  assert.equal(doc.querySelector('[data-train-departure]').textContent, '14:31');
  assert.equal(doc.querySelector('[data-train-arrival]').textContent, '15:20');
  assert.equal(doc.querySelector('[data-train-buffer]').textContent, '35分钟');
  assert.equal(doc.querySelector('[data-train-option="backup"]').getAttribute('aria-pressed'), 'true');
  assert.equal(doc.querySelector('[data-check="towel"]').checked, true);
  assert.match(doc.querySelector('#maruo-bus').textContent, /15:55/);
  doc.querySelector('.bottom-nav a[href="#transport"]').click();
  assert.equal(doc.querySelector('#maruo-bus').closest('[hidden]'), null);
  dom.window.close();
});

test('第二天清单和车次刷新后恢复，第一天记录不变', () => {
  const first = openPage();
  first.doc.querySelector('[data-check="baggage"]').click();
  first.doc.querySelector('[data-train-option="backup"]').click();
  const saved = first.window.localStorage.getItem(key);
  const second = openPage({ saved });
  assert.equal(second.doc.querySelector('[data-check="baggage"]').checked, true);
  assert.equal(second.doc.querySelector('[data-progress]').textContent, '1 / 8');
  assert.equal(second.doc.querySelector('[data-train-departure]').textContent, '14:31');
  assert.equal(second.window.localStorage.getItem(dayOneKey), dayOneRecord);
  second.doc.querySelector('[data-check="baggage"]').click();
  assert.equal(second.doc.querySelector('[data-progress]').textContent, '0 / 8');
  first.window.close(); second.window.close();
});

test('损坏或受限存储仍可操作，读取被拒时不覆盖旧记录', () => {
  const corrupt = openPage({ saved: '{bad' });
  assert.equal(corrupt.doc.querySelector('[data-train-departure]').textContent, '13:57');
  assert.equal(corrupt.window.localStorage.getItem(key), '{bad', '首次渲染不可覆盖损坏的原记录');
  assert.match(corrupt.doc.querySelector('[data-storage-note]').textContent, /无法保存/);
  corrupt.doc.querySelector('[data-check="towel"]').click();
  corrupt.doc.querySelector('[data-train-option="backup"]').click();
  assert.equal(corrupt.doc.querySelector('[data-train-buffer]').textContent, '35分钟');
  assert.equal(corrupt.doc.querySelector('[data-progress]').textContent, '1 / 8');
  assert.equal(corrupt.window.localStorage.getItem(key), '{bad');
  corrupt.dom.window.close();
  const blocked = openPage({ blocked: true });
  blocked.doc.querySelector('[data-check="towel"]').click();
  assert.equal(blocked.doc.querySelector('[data-progress]').textContent, '1 / 8');
  assert.match(blocked.doc.querySelector('[data-storage-note]').textContent, /无法保存/);
  blocked.dom.window.close();
  const saved = '{"version":1,"train":"backup","checked":["towel"]}';
  const readBlocked = openPage({ saved, readBlocked: true });
  readBlocked.doc.querySelector('[data-train-option="backup"]').click();
  assert.equal(readBlocked.window.localStorage[key], saved);
  readBlocked.dom.window.close();
});

test('无JS也可读完整岛上玩法与中文交通，锚点地图和离线下载均有效', async () => {
  assert.ok(html.length, '第二天HTML尚未生成');
  const dom = new JSDOM(html, { url: 'file:///travel/day-two.html' });
  const doc = dom.window.document;
  for (const id of ['itinerary', 'island', 'transport', 'places', 'checklist', 'ferry-guide', 'island-bus', 'jr-guide', 'maruo-bus', 'hotel-arrival', 'fallback']) {
    assert.ok(doc.getElementById(id), id);
  }
  for (const anchor of doc.querySelectorAll('a[href^="#"]')) assert.ok(doc.querySelector(anchor.getAttribute('href')), anchor.href);
  for (const id of ['ferry-guide', 'island-bus', 'jr-guide', 'maruo-bus']) {
    const panel = doc.getElementById(id);
    assert.ok(panel.querySelectorAll('.travel-steps > li').length >= 3, `${id}应有页内中文步骤`);
    assert.equal(panel.closest('[hidden], details:not([open])'), null);
  }
  assert.match(doc.querySelector('#fallback').textContent, /14:31/);
  assert.match(doc.querySelector('#island').textContent, /周一.*休/);
  assert.match(doc.querySelector('#hotel-arrival').textContent, /未定|未订/);
  assert.doesNotMatch(doc.body.textContent, /打车|出租车|包车|予約司机/);
  assert.equal(doc.querySelectorAll('script[src], link[rel="stylesheet"], iframe').length, 0);
  assert.equal(doc.querySelectorAll('.travel-note-route svg').length, 3);
  assert.match(doc.querySelector('.travel-note').textContent, /樱岛.*国分.*丸尾温泉/s);
  for (const link of doc.querySelectorAll('a[target="_blank"]')) {
    assert.equal(new URL(link.href).protocol, 'https:');
    assert.match(link.rel, /noopener/);
  }
  assert.equal(doc.querySelector('a[download]').getAttribute('href'), './day-two.html');
  const dayOne = new JSDOM(await readFile(new URL('../dist/index.html', import.meta.url), 'utf8'));
  assert.ok(dayOne.window.document.querySelector('a[href="./day-two.html"]'));
  assert.ok(doc.querySelector('a[href="./index.html"]'));
  dayOne.window.close(); dom.window.close();
});

test('缺少新版Object API仍可启动实际HTML、切换车次与勾选', () => {
  const { dom, doc } = openPage({ legacyObject: true });
  doc.querySelector('[data-train-option="backup"]').click();
  doc.querySelector('[data-check="towel"]').click();
  assert.equal(doc.querySelector('[data-train-buffer]').textContent, '35分钟');
  assert.equal(doc.querySelector('[data-progress]').textContent, '1 / 8');
  dom.window.close();
});

test('寄存后备写明开门与延后上岛，足汤往返保留候船余量', () => {
  const dom = new JSDOM(html);
  const doc = dom.window.document;
  const fallback = doc.querySelector('#baggage-fallback').textContent;
  assert.match(fallback, /东口站前广场观光案内所/);
  assert.match(fallback, /08:00—18:00/);
  assert.match(fallback, /09:00.*09:20/);
  assert.match(fallback, /09:50.*10:00 A线/);
  assert.match(fallback, /不再绕去游客中心/);
  assert.match(fallback, /取消.*足汤.*堂食/);
  const footbath = doc.querySelector('#stop-footbath').textContent;
  assert.match(footbath, /11:35.*11:50/);
  assert.match(footbath, /堂食.*替代足汤/);
  assert.doesNotMatch(doc.body.textContent, /11:45|11:55|大柜满了就找站内有人寄存处/);
  assert.equal(doc.querySelector('a[download]').download, 'day-two.html');
  dom.window.close();
});

test('地点复制失败可手动复制，成功反馈对应日文名称', async () => {
  const { dom, doc, window } = openPage();
  const button = doc.querySelector('[data-copy]');
  button.click();
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.match(button.closest('[data-place]').querySelector('[data-copy-status]').textContent, /长按/);
  let copied;
  Object.defineProperty(window.navigator, 'clipboard', { value: { writeText: async text => { copied = text; } } });
  button.click();
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(copied, button.dataset.copy);
  assert.match(button.closest('[data-place]').querySelector('[data-copy-status]').textContent, /已复制/);
  dom.window.close();
});
