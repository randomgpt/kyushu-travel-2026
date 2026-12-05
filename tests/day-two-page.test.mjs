import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { JSDOM, VirtualConsole } from 'jsdom';
const html = await readFile(new URL('../dist/day-two.html', import.meta.url), 'utf8');
const key = 'kyushu-2026-12-07:v1';
const dayOneKey = 'kyushu-2026-12-06:v1';
const dayOneRecord = '{"version":1,"mode":"late","checked":["maps"]}';
function openPage({ saved, blocked = false, legacyObject = false } = {}) {
  const errors = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', error => errors.push(error.message));
  const dom = new JSDOM(html, {
    url: 'https://example.test/day-two.html', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole,
    beforeParse(window) {
      if (legacyObject) window.Object.hasOwn = undefined;
      if (blocked) Object.defineProperty(window, 'localStorage', { get() { throw new Error('denied'); } });
      else {
        window.localStorage.setItem(dayOneKey, dayOneRecord);
        if (saved) window.localStorage.setItem(key, saved);
      }
    }
  });
  assert.deepEqual(errors, []);
  return { dom, doc: dom.window.document, window: dom.window };
}

test('构建页从鹿儿岛站寄存至JR神宫站接送，四栏目同步选定路线', () => {
  const { dom, doc } = openPage();
  assert.match(doc.querySelector('#stop-baggage').textContent, /07:30/);
  assert.match(doc.querySelector('#ferry-guide').textContent, /鹿児島駅前/);
  assert.match(doc.querySelector('#stop-return').textContent, /14:05/);
  assert.equal(doc.querySelector('[data-train-departure]').textContent, '15:19');
  assert.equal(doc.querySelector('[data-train-arrival]').textContent, '16:19');
  assert.equal(doc.querySelector('[data-train-buffer]').textContent, '11分钟');
  assert.equal(doc.querySelector('[data-train-option]'), null);
  assert.equal(doc.querySelector('a[href^="tel:"], a[href^="mailto:"]'), null);
  assert.match(doc.querySelector('#hotel-arrival').textContent, /订单只保存在自己的手机/);
  assert.match(doc.querySelector('#jr-guide').textContent, /没有指定席/);
  assert.match(doc.querySelector('#maruo-bus').textContent, /16:30.*16:50/s);
  assert.match(doc.querySelector('#maruo-bus').textContent, /前一天.*预约/s);
  assert.match(doc.querySelector('[data-check="shuttle"]').closest('label').textContent, /集合|候车/);
  const body = doc.body.cloneNode(true);
  body.querySelectorAll('script, style').forEach(node => node.remove());
  assert.doesNotMatch(body.textContent, /06:20|13:57|14:31|12:05|15:55|到国分|中央站寄存|酒店未定|酒店尚未定/);
  dom.window.close();
});

test('JR雾岛神宫站的主按钮打开指定PDF，并明确只是其他酒店提供的位置参考', () => {
  const { dom, doc } = openPage();
  const place = doc.getElementById('place-kirishima-jingu');
  assert.ok(place);
  const button = place.querySelector('.button-link');
  assert.equal(button.href, 'https://www.thepulse-kirishima.com/pdf/bus_schedule.pdf');
  assert.equal(button.target, '_blank');
  assert.match(button.rel, /noopener/);
  assert.match(place.textContent, /THE PULSE.*参考/s);
  assert.match(place.textContent, /具体.*集合.*确认/s);
  assert.equal(place.querySelector('[data-copy]').dataset.copy, '霧島神宮駅');
  dom.window.close();
});

test('旧设备的后备记录不会重现旧车次，新接送勾选刷新后保存且第一天不变', () => {
  const first = openPage({ saved: '{"version":1,"train":"backup","checked":["towel","maruo-hotel"]}' });
  assert.equal(first.doc.querySelector('[data-train-departure]').textContent, '15:19');
  assert.equal(first.doc.querySelector('[data-check="shuttle"]').checked, false);
  assert.equal(first.doc.querySelector('[data-check="towel"]').checked, true);
  first.doc.querySelector('[data-check="shuttle"]').click();
  const second = openPage({ saved: first.window.localStorage.getItem(key) });
  assert.equal(second.doc.querySelector('[data-check="shuttle"]').checked, true);
  assert.equal(second.doc.querySelector('[data-progress]').textContent, '2 / 8');
  assert.equal(second.window.localStorage.getItem(dayOneKey), dayOneRecord);
  first.dom.window.close(); second.dom.window.close();
});

test('损坏或受限存储不阻止清单，损坏原记录不会被覆盖，旧Object API也能启动', () => {
  for (const options of [{ saved: '{bad' }, { blocked: true }, { legacyObject: true }]) {
    const { dom, doc, window } = openPage(options);
    doc.querySelector('[data-check="towel"]').click();
    assert.equal(doc.querySelector('[data-progress]').textContent, '1 / 8');
    assert.equal(doc.querySelector('[data-train-buffer]').textContent, '11分钟');
    if (options.saved) assert.equal(window.localStorage.getItem(key), '{bad');
    if (!options.legacyObject) assert.match(doc.querySelector('[data-storage-note]').textContent, /无法保存/);
    dom.window.close();
  }
});

test('无JS仍可读完整行程，所有页内入口有效，接送与PDF不冒充离线可用', () => {
  const dom = new JSDOM(html, { url: 'file:///travel/day-two.html' });
  const doc = dom.window.document;
  for (const link of doc.querySelectorAll('a[href^="#"]')) assert.ok(doc.querySelector(link.getAttribute('href')), link.href);
  assert.match(doc.querySelector('#fallback').textContent, /晚点.*联系/s);
  assert.match(doc.querySelector('#island').textContent, /周一.*休/);
  assert.match(doc.querySelector('.map-note').textContent, /PDF.*联网/);
  assert.equal(doc.querySelector('script[src], link[rel="stylesheet"], iframe'), null);
  assert.equal(doc.querySelector('a[download]').getAttribute('href'), './day-two.html');
  assert.equal(doc.querySelectorAll('.travel-note-route svg').length, 3);
  for (const a of doc.querySelectorAll('a[target="_blank"]')) {
    assert.equal(new URL(a.href).protocol, 'https:');
    assert.match(a.rel, /noopener/);
  }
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
