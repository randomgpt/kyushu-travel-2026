import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { JSDOM, VirtualConsole } from 'jsdom';

const html = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8');
const key = 'kyushu-2026-12-06:v1';

test('12:00到博多仍需取票时明确改看后续车，站内准备时间前后一致', () => {
  const dom = new JSDOM(html);
  const doc = dom.window.document;
  const guide = doc.querySelector('#hakata-to-kagoshima');
  assert.ok(guide);
  assert.match(guide.querySelector('.travel-summary').textContent, /12:00.*取票.*13:01/);
  assert.match(doc.querySelector('[data-stop="hakata"] .stop-body').textContent, /45—60分钟/);
  assert.match(doc.querySelector('[data-stop="shinkansen"] .transfer-note').textContent, /45—60分钟/);
  assert.doesNotMatch(doc.querySelector('#itinerary').textContent, /20—40分钟/);
  dom.window.close();
});

test('机场交通在无JS时也提供中文操作、付款和换乘步骤', () => {
  const dom = new JSDOM(html);
  const doc = dom.window.document;
  const airport = doc.querySelector('#airport-to-hakata');
  assert.ok(airport, '机场至博多应有站内中文指南');
  assert.equal(airport.closest('[hidden], details:not([open])'), null);
  assert.ok(airport.querySelectorAll('.travel-steps > li').length >= 5);
  for (const word of ['国际航站楼', '5号', '国内航站楼', 'K13', 'K12', 'K11', '¥260', '¥520', '出闸']) assert.ok(airport.textContent.includes(word), word);
  const bus = doc.querySelector('#airport-bus');
  assert.ok(bus);
  for (const word of ['6、7', '筑紫口', '无现金', '前门', '¥380']) assert.ok(bus.textContent.includes(word), word);
  assert.equal(doc.querySelectorAll('#transport iframe, #transport script[src]').length, 0);
  dom.window.close();
});

test('尚未预订的赠票准备与新干线取票乘车分开，QR票不能和兑换码混用', () => {
  const dom = new JSDOM(html);
  const doc = dom.window.document;
  const booking = doc.querySelector('#before-travel');
  const train = doc.querySelector('#hakata-to-kagoshima');
  assert.ok(booking && train, '预订准备与当天操作应各有入口');
  for (const word of ['2名成人', '优惠码', '两张', '未核实']) assert.ok(booking.textContent.includes(word), word);
  assert.ok(train.querySelectorAll('.travel-steps > li').length >= 6);
  for (const word of ['QR-Ticket', '兑换凭证', 'JR九州', 'JR西日本', '站台', '号車', '鹿儿岛中央', '出站']) assert.ok(train.textContent.includes(word), word);
  for (const link of doc.querySelectorAll('.transport-jumps a')) assert.ok(doc.querySelector(link.getAttribute('href')), link.href);
  dom.window.close();
});

test('车次卡按出发、耗时、到达组织，保留三班参考信息', () => {
  const dom = new JSDOM(html);
  const rows = [...dom.window.document.querySelectorAll('.train-row')];
  assert.equal(rows.length, 3);
  const reference = [
    ['SAKURA 749', '12:01', '13:43', '1 小时 42 分', '早一班'],
    ['MIZUHO 607', '12:24', '13:50', '1 小时 26 分', '参考目标'],
    ['SAKURA 751', '13:01', '14:34', '1 小时 33 分', '备用']
  ];
  rows.forEach((row, index) => {
    const times = [...row.querySelectorAll('time')];
    assert.equal(times.length, 2, '每班车需分别标出出发与到达时间');
    const [name, departure, arrival, duration, tag] = reference[index];
    assert.equal(times[0].textContent, departure);
    assert.equal(times[1].textContent, arrival);
    assert.equal(times[0].dateTime, `2026-12-06T${departure}:00+09:00`);
    assert.equal(times[1].dateTime, `2026-12-06T${arrival}:00+09:00`);
    assert.ok(row.textContent.includes(name));
    assert.ok(row.textContent.includes(duration));
    assert.equal(row.querySelector('.train-tag').textContent, tag);
  });
  dom.window.close();
});

test('手机攻略保留三张内嵌 WebP 实景照片', () => {
  const dom = new JSDOM(html);
  const photos = [...dom.window.document.querySelectorAll('.photo-collage img')];
  assert.equal(photos.length, 3);
  for (const photo of photos) {
    assert.ok(photo.src.startsWith('data:image/webp;base64,'), '照片应使用 WebP 编码');
    const bytes = Buffer.from(photo.src.split(',')[1], 'base64');
    assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
    assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
  }
  dom.window.close();
});

function openPage({ saved, blocked = false, readBlocked = false, url = 'https://randomgpt.github.io/kyushu-travel-2026/' } = {}) {
  const errors = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', error => errors.push(error));
  const dom = new JSDOM(html, {
    url, runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole,
    beforeParse(window) {
      if (blocked) Object.defineProperty(window, 'localStorage', { get() { throw new Error('denied'); } });
      else {
        if (saved) window.localStorage.setItem(key, saved);
        if (readBlocked) window.Storage.prototype.getItem = () => { throw new Error('read denied'); };
      }
    }
  });
  assert.deepEqual(errors, [], '页面不应出现 JavaScript 运行错误');
  return { dom, doc: dom.window.document, window: dom.window };
}

test('晚到切换替换下午路线，保留上午与清单，切回不重复', () => {
  const { dom, doc } = openPage();
  doc.querySelector('[data-check="hotel"]').click();
  doc.querySelector('[data-mode="late"]').click();
  assert.equal(doc.querySelector('[data-mode="late"]').getAttribute('aria-pressed'), 'true');
  assert.equal(doc.querySelector('[data-route="normal"]').hidden, true);
  assert.equal(doc.querySelector('[data-route="late"]').hidden, false);
  assert.match(doc.querySelector('[data-mode-note]').textContent, /15:30/);
  assert.equal(doc.querySelector('[data-check="hotel"]').checked, true);
  doc.querySelector('[data-mode="normal"]').click();
  assert.equal(doc.querySelector('[data-route="normal"]').hidden, false);
  assert.equal(doc.querySelectorAll('#senganen-stop').length, 1);
  dom.window.close();
});

test('路线与六项清单刷新后恢复，进度会随取消更新', () => {
  const first = openPage();
  first.doc.querySelector('[data-mode="late"]').click();
  first.doc.querySelectorAll('[data-check]').forEach(input => input.click());
  assert.equal(first.doc.querySelector('[data-progress]').textContent, '6 / 6');
  const second = openPage({ saved: first.window.localStorage.getItem(key) });
  assert.equal(second.doc.querySelector('[data-route="late"]').hidden, false);
  assert.equal(second.doc.querySelector('[data-check="tickets"]').checked, true);
  second.doc.querySelector('[data-check="tickets"]').click();
  assert.equal(second.doc.querySelector('[data-progress]').textContent, '5 / 6');
  first.window.close(); second.window.close();
});

test('存储损坏会恢复，存储受限仍能切换勾选并如实提示', () => {
  const corrupt = openPage({ saved: '{oops' });
  assert.equal(corrupt.doc.querySelector('[data-progress]').textContent, '0 / 6');
  corrupt.window.close();
  const { dom, doc } = openPage({ blocked: true });
  doc.querySelector('[data-check="maps"]').click();
  doc.querySelector('[data-mode="late"]').click();
  assert.equal(doc.querySelector('[data-progress]').textContent, '1 / 6');
  assert.match(doc.querySelector('[data-storage-note]').textContent, /无法保存/);
  assert.equal(doc.querySelector('[data-route="late"]').hidden, false);
  dom.window.close();
});

test('复制失败提供可手动复制的日文名称，成功给出反馈', async () => {
  const { dom, doc, window } = openPage();
  const button = doc.querySelector('[data-copy]');
  button.click();
  await new Promise(resolve => setTimeout(resolve, 0));
  const card = button.closest('[data-place]');
  assert.match(card.querySelector('[data-copy-status]').textContent, /长按/);
  let copied;
  Object.defineProperty(window.navigator, 'clipboard', { value: { writeText: async text => { copied = text; } } });
  button.click();
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(copied, '仙巌園');
  assert.match(card.querySelector('[data-copy-status]').textContent, /已复制/);
  dom.window.close();
});

test('读取失败但写入可用时不覆盖已有记录，切换只在内存中进行', () => {
  const saved = '{"version":1,"mode":"late","checked":["hotel"]}';
  const { dom, doc, window } = openPage({ saved, readBlocked: true });
  assert.equal(window.localStorage[key], saved);
  assert.match(doc.querySelector('[data-storage-note]').textContent, /无法保存/);
  doc.querySelector('[data-check="maps"]').click();
  doc.querySelector('[data-mode="late"]').click();
  assert.equal(window.localStorage[key], saved);
  assert.equal(doc.querySelector('[data-progress]').textContent, '1 / 6');
  dom.window.close();
});

for (const saved of ['{bad', '{"version":2,"mode":"late","checked":["maps"]}']) {
  test(`第一天首次打开和操作后均保留不兼容记录：${saved}`, t => {
    const { dom, doc, window } = openPage({ saved });
    t.after(() => dom.window.close());
    assert.equal(window.localStorage.getItem(key), saved);
    assert.equal(doc.querySelector('[data-progress]').textContent, '0 / 6');
    assert.match(doc.querySelector('[data-storage-note]').textContent, /无法保存/);
    doc.querySelector('[data-mode="late"]').click();
    doc.querySelector('[data-check="maps"]').click();
    assert.equal(doc.querySelector('[data-route="late"]').hidden, false);
    assert.equal(doc.querySelector('[data-check="maps"]').checked, true);
    assert.equal(doc.querySelector('[data-progress]').textContent, '1 / 6');
    assert.equal(window.localStorage.getItem(key), saved);
  });
}

test('单文件在 file 和 Pages 子路径可启动，不依赖外部样式脚本图片', () => {
  const { dom, doc } = openPage({ url: 'file:///travel/index.html' });
  assert.equal(doc.querySelectorAll('script[src], link[rel="stylesheet"]').length, 0);
  const photos = [...doc.querySelectorAll('.photo-collage img')];
  assert.ok(photos.length >= 3, '观光手册应包含鹿儿岛实景照片');
  for (const photo of photos) {
    assert.match(photo.src, /^data:image\/(jpeg|webp);base64,/);
    assert.ok(photo.alt.length > 3);
  }
  assert.equal(doc.querySelectorAll('[data-check]').length, 6);
  for (const link of doc.querySelectorAll('a[href^="#"]')) {
    assert.ok(doc.querySelector(link.getAttribute('href')), `缺失目标 ${link.href}`);
  }
  for (const link of doc.querySelectorAll('a[target="_blank"]')) {
    assert.equal(new URL(link.href).protocol, 'https:');
    assert.match(link.rel, /noopener/);
  }
  assert.match(doc.body.textContent, /赠票兑换成功/);
  assert.match(doc.body.textContent, /日本时间/);
  assert.match(doc.querySelector('#budget').textContent, /3,200/);
  dom.window.close();
});

test('站点编号、路线索引与晚到切换保持一致，交通注释紧贴行程', () => {
  const { dom, doc } = openPage();
  const numbers = () => [...doc.querySelectorAll('.stop')]
    .filter(stop => !stop.closest('[hidden]'))
    .map(stop => stop.querySelector('.stop-number').textContent);
  assert.deepEqual(numbers(), ['01', '02', '03', '04', '05', '06', '07']);
  assert.equal(doc.querySelectorAll('[data-route-summary] a').length, 7);
  assert.match(doc.querySelector('[data-stop="hakata"] .transfer-note').textContent, /机场.*博多/);
  doc.querySelector('[data-mode="late"]').click();
  assert.deepEqual(numbers(), ['01', '02', '03', '04', '05', '06']);
  assert.equal(doc.querySelectorAll('[data-route-summary] a').length, 6);
  assert.match(doc.querySelector('[data-route-summary]').textContent, /城山/);
  assert.doesNotMatch(doc.querySelector('[data-route-summary]').textContent, /仙岩园/);
  dom.window.close();
});

test('无 JavaScript 时两条路线均可阅读，交互切换不会露出失效控件', () => {
  const dom = new JSDOM(html);
  const doc = dom.window.document;
  assert.equal(doc.querySelector('[data-route="normal"]').hidden, false);
  assert.equal(doc.querySelector('[data-route="late"]').hidden, false);
  assert.equal(doc.querySelector('[data-route-controls]').hidden, true);
  assert.match(doc.querySelector('[data-route="normal"]').textContent, /仙岩园/);
  assert.match(doc.querySelector('[data-route="late"]').textContent, /城山/);
  assert.match(doc.querySelector('#transport').textContent, /12:24/);
  dom.window.close();
});

test('晚餐前的交通方式与参考耗时随路线切换，已知路段有可执行说明', () => {
  const { dom, doc } = openPage();
  const dinner = () => doc.querySelector('[data-dinner-transfer]').textContent;
  assert.match(dinner(), /御楼门.*天文馆/);
  assert.match(dinner(), /步行约10—15分钟/);
  assert.match(doc.querySelector('[data-stop="goromon"] .transfer-note').textContent, /JR.*步行/);
  doc.querySelector('[data-mode="late"]').click();
  assert.match(dinner(), /城山.*天文馆/);
  assert.match(dinner(), /CityView.*约48分钟/);
  assert.doesNotMatch(dinner(), /打车|出租车|包车|给司机看/);
  assert.doesNotMatch(dinner(), /御楼门/);
  assert.match(doc.querySelector('[data-stop="shiroyama"] .transfer-note').textContent, /天文馆.*约15分钟/);
  dom.window.close();
});
