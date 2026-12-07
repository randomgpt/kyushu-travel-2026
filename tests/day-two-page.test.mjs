import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { JSDOM, VirtualConsole } from 'jsdom';
const html = await readFile(new URL('../dist/day-two.html', import.meta.url), 'utf8');
const key = 'kyushu-2026-12-07:v1';
const dayOneKey = 'kyushu-2026-12-06:v1';
const dayOneRecord = '{"version":1,"mode":"late","checked":["maps"]}';
function openPage({ saved, blocked = false, legacyObject = false, hash = '' } = {}) {
  const errors = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', error => errors.push(error.message));
  const dom = new JSDOM(html, {
    url: `https://example.test/day-two.html${hash}`, runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole,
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

test('默认早方案贯穿四栏目，取箱与指定席换乘有27分钟', () => {
  const { dom, doc } = openPage();
  assert.match(doc.querySelector('#stop-baggage').textContent, /中央站/);
  assert.equal(doc.querySelector('[data-train-departure]').textContent, '13:57');
  assert.equal(doc.querySelector('[data-train-arrival]').textContent, '14:43');
  assert.equal(doc.querySelector('[data-train-buffer]').textContent, '32分钟');
  assert.equal(doc.querySelectorAll('[data-train-option]').length, 2);
  assert.equal(doc.querySelector('[data-day-two-route="late"]').hidden, true);
  assert.match(doc.querySelector('#stop-return').textContent, /12:06.*13:30/s);
  assert.match(doc.querySelector('#jr-guide').textContent, /27分钟|27 分钟/);
  assert.match(doc.querySelector('#jr-guide').textContent, /取箱/);
  assert.match(doc.querySelector('#jr-guide').textContent, /指定席/);
  assert.equal(doc.querySelector('a[href^="tel:"], a[href^="mailto:"]'), null);
  assert.match(doc.querySelector('#hotel-arrival').textContent, /订单只保存在自己的手机/);
  const body = doc.body.cloneNode(true);
  body.querySelectorAll('script, style').forEach(node => node.remove());
  assert.doesNotMatch(body.textContent, /15:19|14:05渡轮|汤之平展望所|在鹿儿岛站寄存登机箱/);
  dom.window.close();
});

test('切换晚方案同步时间线、交通、地点接送说明并在刷新后恢复', () => {
  const first = openPage();
  first.doc.querySelector('[data-check="shuttle-confirmed"]').click();
  first.doc.querySelector('[data-check="towel"]').click();
  first.doc.querySelector('[data-train-option="late"]').click();
  assert.equal(first.doc.querySelector('[data-train-departure]').textContent, '15:14');
  assert.equal(first.doc.querySelector('[data-train-arrival]').textContent, '16:19');
  assert.equal(first.doc.querySelector('[data-train-buffer]').textContent, '11分钟');
  assert.equal(first.doc.querySelector('[data-day-two-route="early"]').hidden, true);
  assert.match(first.doc.querySelector('#stop-late-return').textContent, /12:57.*13:48/s);
  assert.match(first.doc.querySelector('#place-kirishima-jingu [data-shuttle-note]').textContent, /16:19.*16:30/s);
  assert.equal(first.doc.querySelector('[data-check="shuttle-confirmed"]').checked, false);
  const second = openPage({ saved: first.window.localStorage.getItem(key) });
  assert.equal(second.doc.querySelector('[data-train-departure]').textContent, '15:14');
  assert.equal(second.doc.querySelector('[data-check="towel"]').checked, true);
  assert.equal(second.window.localStorage.getItem(dayOneKey), dayOneRecord);
  first.dom.window.close(); second.dom.window.close();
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

test('旧樱岛存储不恢复过时车次与接送确认，只有通用勾选保留', () => {
  const { dom, doc } = openPage({ saved: '{"version":1,"train":"recommended","checked":["baggage","shuttle","towel"]}' });
  assert.equal(doc.querySelector('[data-train-departure]').textContent, '13:57');
  assert.equal(doc.querySelector('[data-check="shuttle-confirmed"]').checked, false);
  assert.equal(doc.querySelector('[data-check="baggage-chuo"]').checked, false);
  assert.equal(doc.querySelector('[data-check="towel"]').checked, true);
  doc.querySelector('[data-check="shuttle-confirmed"]').click();
  assert.equal(doc.querySelector('[data-progress]').textContent, '2 / 8');
  dom.window.close();
});

test('损坏或受限存储不阻止清单，损坏原记录不会被覆盖，旧Object API也能启动', () => {
  for (const options of [{ saved: '{bad' }, { blocked: true }, { legacyObject: true }]) {
    const { dom, doc, window } = openPage(options);
    doc.querySelector('[data-check="towel"]').click();
    assert.equal(doc.querySelector('[data-progress]').textContent, '1 / 8');
    assert.equal(doc.querySelector('[data-train-buffer]').textContent, '32分钟');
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
  assert.match(doc.querySelector('#island').textContent, /指宿/);
  for (const route of ['early', 'late']) {
    for (const block of doc.querySelectorAll(`[data-day-two-route="${route}"]`)) assert.equal(block.hidden, false);
  }
  assert.match(doc.querySelector('#route-comparison').textContent, /09:56.*11:56/s);
  assert.match(doc.querySelector('#maruo-bus').textContent, /15:15.*16:30/s);
  assert.match(doc.querySelector('#maruo-bus').textContent, /确认/);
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

test('晚方案深链会自动切换路线，地图仅定位公共车站与站前参考', () => {
  const { dom, doc, window } = openPage();
  doc.querySelector('a[href="#stop-late-return"]').click();
  assert.equal(doc.querySelector('[data-train-departure]').textContent, '15:14');
  assert.equal(doc.querySelector('[data-day-two-route="late"]').hidden, false);
  const chuo = doc.querySelector('#place-chuo-storage');
  assert.match(chuo.textContent, /鹿児島中央駅/);
  assert.match(chuo.querySelector('.button-link').href, /kagoshimacyuuoueki_kounaizu/);
  const ibusuki = doc.querySelector('#place-ibusuki');
  assert.equal(new URL(ibusuki.querySelector('.button-link').href).searchParams.get('query'), '指宿駅 鹿児島');
  assert.equal(window.localStorage.getItem(dayOneKey), dayOneRecord);
  dom.window.close();
});

test('从晚方案深链手动切到早方案后，刷新不恢复旧锚点或清除新确认', () => {
  const first = openPage({ hash: '#stop-late-jr' });
  assert.equal(first.doc.querySelector('[data-train-departure]').textContent, '15:14');
  first.doc.querySelector('[data-train-option="early"]').click();
  first.doc.querySelector('[data-check="shuttle-confirmed"]').click();
  const second = openPage({ saved: first.window.localStorage.getItem(key), hash: first.window.location.hash });
  assert.equal(second.doc.querySelector('[data-train-departure]').textContent, '13:57');
  assert.equal(second.doc.querySelector('[data-check="shuttle-confirmed"]').checked, true);
  first.dom.window.close(); second.dom.window.close();
});
