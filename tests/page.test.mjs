import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { JSDOM, VirtualConsole } from 'jsdom';

const html = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8');
const key = 'kyushu-2026-12-06:v1';

test('无托运行李的首日不安排机场取箱，登机箱无需预约特大行李空间', () => {
  const dom = new JSDOM(html);
  const doc = dom.window.document;
  assert.match(doc.querySelector('#stop-airport').textContent, /无托运行李/);
  assert.equal(doc.querySelector('#railpass-exchange .travel-steps strong').textContent.includes('取好箱子'), false, '兑换步骤也不能要求先提取托运行李');
  const airportSteps = ['#stop-airport', '#railpass-exchange', '#airport-to-hakata'].map(id => doc.querySelector(id).textContent).join(' ');
  assert.equal(/取(?:好)?行李|取(?:好)?箱子/.test(airportSteps), false, '机场及接驳步骤均不安排托运行李提取');
  assert.doesNotMatch(doc.body.textContent, /取行李|取箱与海关|大箱子/);
  assert.match(doc.querySelector('#hakata-to-kagoshima').textContent, /160cm.*无需预约特大行李/);
  assert.match(doc.querySelector('.day-summary').textContent, /13:01/);
  dom.window.close();
});

test('直达巴士上下车与博多兑换在地点栏独立定位，并可往返中文步骤', () => {
  const dom = new JSDOM(html);
  const doc = dom.window.document;
  for (const [id, guideId, location, map] of [
    ['place-airport-bus', 'airport-to-hakata', '6、7号', 'https://www.fukuoka-airport.jp/assets/access/img/zh/bus_int_all.svg'],
    ['place-hakata-arrival', 'railpass-exchange', '筑紫口', 'https://www.nishitetsu.jp/userfiles/page_contents/9b96270acebe6530637a2ed7ce3c9c74.png'],
    ['place-pass-hakata', 'hakata-pass-counter', '中央改札口', 'https://www.jrkyushu.co.jp/railway/station/__icsFiles/afieldfile/2024/09/30/hakataeki_kounaizu20241001.pdf']
  ]) {
    const card = doc.getElementById(id);
    assert.ok(card, id);
    assert.equal(card.closest('[data-guide-panel]').dataset.guidePanel, 'places');
    assert.equal(card.closest('[hidden], details:not([open])'), null);
    assert.ok(card.textContent.includes(location));
    assert.equal(card.querySelector('a[target="_blank"]').href, map);
    assert.ok(card.querySelector(`a[href="#${guideId}"]`));
    assert.ok(doc.getElementById(guideId).querySelector(`a[href="#${id}"]`));
    assert.ok(doc.querySelector(`.map-index a[href="#${id}"]`));
  }
  dom.window.close();
});

test('首日只保留直达巴士与博多兑换，材料和有效期无需JS也能阅读', () => {
  const dom = new JSDOM(html);
  const doc = dom.window.document;
  const counter = doc.getElementById('railpass-exchange');
  assert.ok(counter);
  assert.equal(counter.closest('[hidden], details:not([open])'), null);
  assert.ok(doc.querySelector('#stop-airport a[href="#airport-to-hakata"]'));
  assert.ok(doc.querySelector('.transport-jumps a[href="#railpass-exchange"]'));
  for (const word of ['筑紫口', '中央改札口', '护照原件', 'Klook', '12月6—12日', '13、14日', '7:00—22:00', 'JR九州', '60—90分钟']) assert.ok(counter.textContent.includes(word), word);
  assert.doesNotMatch(doc.body.textContent, /接驳|国内線連絡|K13|K11|机场兑换|机场柜台|机场排队|博多后备/);
  assert.match(doc.querySelector('#stop-shinkansen').textContent, /博多.*兑换/);
  assert.match(doc.querySelector('[data-check="railpass"]').closest('label').textContent, /博多/);
  assert.doesNotMatch(doc.body.textContent, /赠票|优惠码|QR-Ticket/);
  dom.window.close();
});

test('博多兑换地点无需打开外站，即可读中文简图、进站方向和窗口辨认步骤', () => {
  const dom = new JSDOM(html);
  const doc = dom.window.document;
  const card = doc.getElementById('place-pass-hakata');
  const map = card.querySelector('#hakata-counter-map');
  assert.ok(map, '地点卡内应直接呈现中文路线');
  assert.equal(map.closest('details:not([open]), [hidden]'), null);
  assert.ok(map.querySelector('svg[role="img"] title'));
  const steps = card.querySelectorAll('.station-directions > li');
  assert.equal(steps.length, 3);
  for (const word of ['筑紫口', '1层', '博多口', '中央通路', '普通JR线', '左侧', 'JR KYUSHU']) assert.ok(card.textContent.includes(word), word);
  assert.match(doc.querySelector('#railpass-exchange .travel-steps > li').textContent, /博多口.*中央通路/);
  assert.ok(card.querySelector('a[href*="hakataeki_kounaizu"]'), '官方原图保留为依据');
  dom.window.close();
});

test('旧赠票勾选不会把Pass兑换和指定席标为完成，其他准备保留', () => {
  const { dom, doc } = openPage({ saved: '{"version":1,"mode":"late","checked":["tickets","train","baggage","maps"]}' });
  assert.ok(doc.querySelector('[data-check="railpass"]'), '应显示Pass兑换项目');
  assert.equal(doc.querySelector('[data-check="railpass"]').checked, false);
  assert.equal(doc.querySelector('[data-check="reservation"]').checked, false);
  assert.equal(doc.querySelector('[data-check="baggage"]').checked, true);
  assert.equal(doc.querySelector('[data-check="maps"]').checked, true);
  assert.equal(doc.querySelector('[data-progress]').textContent, '2 / 6');
  assert.equal(doc.querySelector('[data-mode="late"]').getAttribute('aria-pressed'), 'true');
  dom.window.close();
});

test('中央站存箱、JR往返和取箱后电车入住无需JS即可阅读', () => {
  const dom = new JSDOM(html);
  const doc = dom.window.document;
  for (const [id, stop, words] of [
    ['station-luggage', 'luggage', ['2层', '闸机外', '700', '800', '柜号', '15:00']],
    ['chuo-to-senganen', 'senganen', ['6946M', '15:14', '15:21', '4号', '实体Pass', '仙巌園駅', '15:30']],
    ['senganen-to-chuo', 'chuo-return', ['17:00', '17:30', '17:38', '6955M', '取箱', '鹿児島中央']],
    ['chuo-to-tenmonkan', 'hotel', ['取箱', '东口', '鹿児島中央駅前', '2系統', '鹿児島駅前', '天文館通', '30—45分钟']]
  ]) {
    const guide = doc.getElementById(id);
    assert.ok(guide, id);
    assert.equal(guide.closest('[hidden], details:not([open])'), null);
    assert.ok(guide.querySelectorAll('.travel-steps > li').length >= 4);
    for (const word of words) assert.ok(guide.textContent.includes(word), word);
    assert.ok(doc.querySelector(`[data-stop="${stop}"] a[href="#${id}"]`));
    assert.ok(doc.querySelector(`.transport-jumps a[href="#${id}"]`));
  }
  dom.window.close();
});

test('三处新增公共交通地点支持找柜、坐JR和取箱后换电车', () => {
  const { dom, doc } = openPage();
  for (const [id, guideId] of [
    ['place-chuo-storage', 'station-luggage'],
    ['place-senganen-station', 'chuo-to-senganen'],
    ['place-chuo-tram', 'chuo-to-tenmonkan']
  ]) {
    doc.querySelector(`.map-index a[href="#${id}"]`).click();
    const card = doc.getElementById(id);
    assert.equal(card.closest('[data-guide-panel]').hidden, false);
    card.querySelector(`a[href="#${guideId}"]`).click();
    const guide = doc.getElementById(guideId);
    assert.equal(guide.closest('[data-guide-panel]').hidden, false);
    guide.querySelector(`a[href="#${id}"]`).click();
    assert.equal(card.closest('[data-guide-panel]').hidden, false);
  }
  assert.match(doc.getElementById('place-chuo-storage').textContent, /2层.*闸机外/);
  assert.match(doc.getElementById('place-senganen-station').textContent, /17:30.*17:38/);
  dom.window.close();
});

test('住宿相关导航止于公共站点，地图不增加私人住宿目的地', () => {
  const dom = new JSDOM(html);
  const doc = dom.window.document;
  const guide = doc.querySelector('#chuo-to-tenmonkan');
  assert.ok(guide);
  assert.match(guide.textContent, /自己的订单/);
  const publicDestinations = new Set(['仙巌園 鹿児島', '鶴丸城 御楼門', '城山展望台 鹿児島', '天文館通 鹿児島', '仙巌園駅 鹿児島', '鹿児島中央駅前 電停', '西郷隆盛銅像 鹿児島市城山町', 'みなと大通り公園 鹿児島市']);
  for (const link of doc.querySelectorAll('a[href*="google.com/maps"]')) {
    const url = new URL(link.href);
    assert.ok(publicDestinations.has(url.searchParams.get('query')), '地图仅使用已审查的公共地点');
  }
  assert.equal(doc.querySelectorAll('#stop-hotel a[href^="http"], #chuo-to-tenmonkan a[href^="http"]').length, 0);
  dom.window.close();
});

test('12:00到博多仍需取票时明确改看后续车，站内准备时间前后一致', () => {
  const dom = new JSDOM(html);
  const doc = dom.window.document;
  const guide = doc.querySelector('#hakata-to-kagoshima');
  assert.ok(guide);
  assert.match(guide.querySelector('.travel-summary').textContent, /12:00.*取票.*13:01/);
  assert.match(doc.querySelector('[data-stop="hakata"] .stop-body').textContent, /60—90分钟/);
  assert.match(doc.querySelector('[data-stop="shinkansen"] .transfer-note').textContent, /60—90分钟/);
  assert.doesNotMatch(doc.querySelector('#itinerary').textContent, /20—40分钟/);
  dom.window.close();
});

test('直达巴士无需JS即可读完候车、付款、下车和博多兑换顺序', () => {
  const dom = new JSDOM(html);
  const doc = dom.window.document;
  const airport = doc.querySelector('#airport-to-hakata');
  assert.ok(airport, '机场至博多应有站内中文指南');
  assert.equal(airport.closest('[hidden], details:not([open])'), null);
  assert.ok(airport.querySelectorAll('.travel-steps > li').length >= 5);
  for (const word of ['国际航站楼', '6、7', '筑紫口', '无现金', '前门', '¥380', '¥760', '15分钟', '30—45分钟']) assert.ok(airport.textContent.includes(word), word);
  assert.equal(airport.querySelectorAll('.travel-alternative').length, 0);
  assert.ok(airport.querySelector('a[href="#railpass-exchange"]'));
  assert.match(doc.getElementById('budget').textContent, /760/);
  assert.equal(doc.querySelectorAll('#transport iframe, #transport script[src]').length, 0);
  dom.window.close();
});

test('Pass准备与新干线乘车分开，兑换凭证不能代替实体Pass过闸', () => {
  const dom = new JSDOM(html);
  const doc = dom.window.document;
  const booking = doc.querySelector('#before-travel');
  const train = doc.querySelector('#hakata-to-kagoshima');
  assert.ok(booking && train, '预订准备与当天操作应各有入口');
  for (const word of ['2名成人', '护照原件', '兑换凭证', '12月6日']) assert.ok(booking.textContent.includes(word), word);
  assert.ok(train.querySelectorAll('.travel-steps > li').length >= 6);
  for (const word of ['实体Pass', '兑换凭证', 'JR九州', '指定席券', '站台', '号車', '鹿儿岛中央', '出站']) assert.ok(train.textContent.includes(word), word);
  for (const link of doc.querySelectorAll('.transport-jumps a')) assert.ok(doc.querySelector(link.getAttribute('href')), link.href);
  dom.window.close();
});

test('车次卡按出发、耗时、到达组织，保留三班参考信息', () => {
  const dom = new JSDOM(html);
  const rows = [...dom.window.document.querySelectorAll('.train-row')];
  assert.equal(rows.length, 3);
  const reference = [
    ['SAKURA 749', '12:01', '13:43', '1 小时 42 分', '早一班'],
    ['MIZUHO 607', '12:24', '13:50', '1 小时 26 分', '较早办完时'],
    ['SAKURA 751', '13:01', '14:34', '1 小时 33 分', '宽裕参考']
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
  assert.match(doc.querySelector('[data-mode-note]').textContent, /15:14/);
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
  assert.equal(second.doc.querySelector('[data-check="railpass"]').checked, true);
  second.doc.querySelector('[data-check="railpass"]').click();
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
  const button = doc.querySelector('#place-garden [data-copy]');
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
  const icons = [...doc.querySelectorAll('.travel-note-route svg')];
  assert.equal(icons.length, 3, '离线版应包含旅行笺的三个路线图标');
  for (const use of doc.querySelectorAll('.travel-note-route use')) {
    assert.ok(doc.querySelector(use.getAttribute('href')));
  }
  assert.equal(doc.querySelectorAll('[data-check]').length, 6);
  for (const link of doc.querySelectorAll('a[href^="#"]')) {
    assert.ok(doc.querySelector(link.getAttribute('href')), `缺失目标 ${link.href}`);
  }
  for (const link of doc.querySelectorAll('a[target="_blank"]')) {
    assert.equal(new URL(link.href).protocol, 'https:');
    assert.match(link.rel, /noopener/);
  }
  assert.match(doc.body.textContent, /Pass有效期内已包含/);
  assert.match(doc.body.textContent, /日本时间/);
  assert.match(doc.querySelector('#budget').textContent, /3,200/);
  dom.window.close();
});

test('站点编号、路线索引与晚到切换保持一致，交通注释紧贴行程', () => {
  const { dom, doc } = openPage();
  const numbers = () => [...doc.querySelectorAll('.stop')]
    .filter(stop => !stop.closest('[hidden]'))
    .map(stop => stop.querySelector('.stop-number').textContent);
  assert.deepEqual(numbers(), ['01', '02', '03', '04', '05', '06', '07', '08', '09']);
  assert.equal(doc.querySelectorAll('[data-route-summary] a').length, 9);
  assert.match(doc.querySelector('[data-stop="hakata"] .transfer-note').textContent, /机场.*博多/);
  doc.querySelector('[data-mode="late"]').click();
  assert.deepEqual(numbers(), ['01', '02', '03', '04', '05', '06', '07']);
  assert.equal(doc.querySelectorAll('[data-route-summary] a').length, 7);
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

test('正常路线回站取箱后入住，切换晚到不会把寄存节点带进酒店先行路线', () => {
  const { dom, doc } = openPage();
  const dinner = () => doc.querySelector('[data-dinner-transfer]').textContent;
  const visibleIds = () => [...doc.querySelectorAll('.stop')].filter(stop => !stop.closest('[hidden]')).map(stop => stop.dataset.stop);
  assert.deepEqual(visibleIds(), ['airport', 'hakata', 'shinkansen', 'luggage', 'senganen', 'chuo-return', 'hotel', 'tenmonkan', 'nightwalk']);
  assert.match(dinner(), /入住后.*天文馆/);
  assert.match(doc.querySelector('[data-stop="chuo-return"] .transfer-note').textContent, /17:30.*17:38/);
  doc.querySelector('[data-mode="late"]').click();
  assert.deepEqual(visibleIds(), ['airport', 'hakata', 'shinkansen', 'hotel', 'shiroyama', 'tenmonkan', 'nightwalk']);
  assert.match(dinner(), /城山.*天文馆/);
  assert.match(dinner(), /CityView.*约48分钟/);
  assert.doesNotMatch(dinner(), /打车|出租车|包车|给司机看/);
  assert.doesNotMatch(dinner(), /御楼门/);
  assert.match(doc.querySelector('[data-stop="shiroyama"] .transfer-note').textContent, /天文馆.*约15分钟/);
  doc.querySelector('[data-mode="normal"]').click();
  assert.equal(doc.querySelectorAll('#stop-hotel').length, 1);
  assert.ok(visibleIds().indexOf('chuo-return') < visibleIds().indexOf('hotel'));
  dom.window.close();
});

test('存箱后错过列车切到晚到，仍提醒先取箱并可找回原寄存位置', () => {
  const { dom, doc } = openPage();
  doc.querySelector('[data-mode="late"]').click();
  assert.match(doc.querySelector('[data-mode-note]').textContent, /已(?:经)?存箱.*先.*取箱/);
  const link = doc.querySelector('#stop-hotel a[href="#place-chuo-storage"]');
  assert.ok(link, '晚到时隐藏了回站节点，酒店节点仍需提供原柜位置入口');
  link.click();
  assert.equal(doc.getElementById('place-chuo-storage').closest('[data-guide-panel]').hidden, false);
  assert.equal(doc.querySelector('[data-mode="late"]').getAttribute('aria-pressed'), 'true');
  dom.window.close();
});

test('无JS时共用入住与晚餐卡明确区分正常和晚到时间', () => {
  const dom = new JSDOM(html);
  const doc = dom.window.document;
  assert.match(doc.querySelector('[data-hotel-time-note]').textContent, /正常.*晚到.*抵达后/);
  assert.match(doc.querySelector('[data-dinner-time-note]').textContent, /正常.*晚到.*18:00/);
  dom.window.close();
});

test('晚到模式的晚餐时间和展开说明不会分别要求18点与19点', () => {
  const { dom, doc } = openPage();
  doc.querySelector('[data-mode="late"]').click();
  assert.equal(doc.querySelector('[data-dinner-time]').textContent, '18:00');
  assert.doesNotMatch(doc.querySelector('#stop-tenmonkan .stop-body').textContent, /19:00/);
  dom.window.close();
});

test('两种下午路线切换后，晚餐后的同一张散步卡仍可导航到三处地点', () => {
  const { dom, doc } = openPage();
  for (const mode of ['normal', 'late', 'normal']) {
    doc.querySelector(`[data-mode="${mode}"]`).click();
    const link = doc.querySelector('[data-route-summary] li:last-child a');
    assert.equal(link.hash, '#stop-nightwalk');
    link.click();
    const stop = doc.getElementById('stop-nightwalk');
    assert.equal(doc.querySelectorAll('#stop-nightwalk').length, 1);
    assert.equal(stop.closest('[hidden]'), null);
    assert.equal(stop.querySelector('details').open, true);
    stop.querySelector('a[href="#evening-walk"]').click();
    for (const id of ['place-saigo-statue', 'place-gate', 'place-minato-lights']) {
      const guide = doc.getElementById('evening-walk');
      guide.querySelector(`a[href="#${id}"]`).click();
      const card = doc.getElementById(id);
      assert.equal(card.closest('[data-guide-panel]').hidden, false);
      card.querySelector('a[href="#evening-walk"]').click();
      assert.equal(guide.closest('[data-guide-panel]').hidden, false);
    }
  }
  dom.window.close();
});

test('夜间步行指南无JS可读，铜像城门赏灯顺序及亮灯截止写在本页', () => {
  const dom = new JSDOM(html);
  const doc = dom.window.document;
  const guide = doc.getElementById('evening-walk');
  assert.ok(guide);
  assert.equal(guide.closest('[hidden], details:not([open])'), null);
  const steps = [...guide.querySelectorAll('.travel-steps > li')];
  assert.equal(steps.length, 5);
  assert.match(steps[1].textContent, /西乡隆盛铜像/);
  assert.match(steps[2].textContent, /御楼门/);
  assert.match(steps[3].textContent, /港大通公园.*18:00—22:00/);
  assert.match(steps[4].textContent, /天文館通.*自己/);
  assert.match(guide.textContent, /22:00/);
  assert.doesNotMatch(guide.textContent, /步行上城山|市电.*上山|坐JR回/);
  dom.window.close();
});
