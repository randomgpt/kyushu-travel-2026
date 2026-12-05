import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';

const baseline = JSON.parse(await readFile(new URL('./fixtures/guide-content.json', import.meta.url), 'utf8'));
const panelLabels = { itinerary: '行程', transport: '交通', places: '地点', checklist: '清单' };
const panels = Object.keys(panelLabels);
const checkIds = {
  'index.html': ['hotel', 'railpass', 'reservation', 'baggage', 'documents', 'maps'],
  'day-two.html': ['baggage', 'pass', 'island-bus', 'ferry', 'shuttle', 'dinner', 'towel', 'offline']
};
const pageBudgets = { 'index.html': 475045, 'day-two.html': 333548, 'overview.html': 306697 };
const scenes = ['welcome', 'direction', 'warning', 'complete'];

for (const [filename, previous, next] of [
  ['index.html', null, './day-two.html'],
  ['day-two.html', './index.html', './day-three.html'],
  ['day-three.html', './day-two.html', './day-four.html'],
  ['day-four.html', './day-three.html', './day-five.html'],
  ['day-five.html', './day-four.html', null]
]) {
  test(`${filename} 页头品牌整体返回总览，前后日入口只指向已完成攻略`, async t => {
    const html = await readFile(new URL(`../dist/${filename}`, import.meta.url), 'utf8');
    const doc = openPage(t, html, filename);
    const header = doc.querySelector('.site-header');
    const brand = header.querySelector('.brand');
    assert.equal(brand.getAttribute('href'), './overview.html');
    assert.ok(brand.querySelector('.brand-mark svg'));
    assert.match(brand.textContent, /熊本熊带你游九州/);
    assert.ok(brand.querySelector('small'));
    assert.equal(header.querySelectorAll('a[href="./overview.html"]').length, 1);
    const navigation = header.querySelector('nav');
    assert.ok(navigation, '前后日导航应有独立区域');
    assert.equal(navigation.querySelector('[rel="prev"]')?.getAttribute('href') ?? null, previous);
    assert.equal(navigation.querySelector('[rel="next"]')?.getAttribute('href') ?? null, next);
    assert.equal(navigation.querySelectorAll('a').length, Number(Boolean(previous)) + Number(Boolean(next)));
    for (const date of navigation.querySelectorAll('.day-link small')) {
      assert.match(date.textContent, /^12月(?:[6-9]|10)日$/, '链接下方仅显示月日');
    }
  });
}

for (const [filename, day, date, stops] of [
  ['index.html', '01', '12月6日', ['福冈 → 鹿儿岛', '仙岩园', '天文馆']],
  ['day-two.html', '02', '12月7日', ['樱岛', '雾岛神宫站', '丸尾温泉']],
  ['day-three.html', '03', '12月8日', ['雾岛神宫', '高千穗牧场', '宫崎']],
  ['day-four.html', '04', '12月9日', ['鹈户神宫', '青岛', '延冈']],
  ['day-five.html', '05', '12月10日', ['高千穗峡', '高千穗神社', '高千穗神乐']]
]) {
  test(`${filename} DAY编号与月日作为旅行笺内唯一主标题，路线及离线图标完整`, async t => {
    const html = await readFile(new URL(`../dist/${filename}`, import.meta.url), 'utf8');
    const doc = openPage(t, html, filename);
    const hero = doc.querySelector('.hero');
    assert.equal(hero.querySelector('h1')?.textContent.trim(), `DAY ${day} · ${date}`);
    const card = hero.querySelector('.travel-note');
    assert.ok(card, '每天都应有旅行笺');
    assert.equal(hero.children.length, 1, '卡片上方不再有独立DAY标题');
    assert.equal(hero.firstElementChild, card);
    assert.equal(card.firstElementChild, hero.querySelector('h1'), '主标题直接替换原旅行笺标题');
    assert.equal(hero.querySelectorAll('h1').length, 1);
    assert.deepEqual([...card.querySelectorAll('.travel-note-route strong')].map(node => node.textContent), stops);
    assert.ok(card.querySelector('.cover-signoff [data-guide-mascot]'));
    for (const use of card.querySelectorAll('use')) {
      assert.ok(doc.querySelector(use.getAttribute('href')), '旅行笺图标应可离线读取');
    }
  });
}

function routeHasHeading(route, name) {
  return [...route.querySelectorAll('h2, h3, h4, h5, h6')].some(heading =>
    !heading.closest('[hidden]') && name.test(heading.textContent.trim()));
}

function openPage(t, html, filename, runScripts) {
  const dom = new JSDOM(html, { url: `https://example.test/travel/${filename}`, runScripts, pretendToBeVisual: true });
  t.after(() => dom.window.close());
  return dom.window.document;
}

for (const [filename, expected] of Object.entries(baseline)) {
  const html = await readFile(new URL(`../dist/${filename}`, import.meta.url), 'utf8');

  test(`${filename} 保留旧深链且页内链接均有目标`, t => {
    const doc = openPage(t, html, filename);
    const ids = [...doc.querySelectorAll('[id]')].map(element => element.id);
    assert.equal(new Set(ids).size, ids.length, '片段 ID 应唯一');
    for (const id of expected.fragmentIds) assert.ok(doc.getElementById(id), `缺失旧深链 #${id}`);
    for (const link of doc.querySelectorAll('a[href^="#"]')) {
      assert.ok(doc.getElementById(decodeURIComponent(link.hash.slice(1))), `缺失目标 ${link.hash}`);
    }
  });

  test(`${filename} 三页下载入口使用原文件名且首屏可离线加载`, t => {
    const doc = openPage(t, html, filename);
    const download = doc.querySelector('a[download]');
    assert.equal(download?.download, filename);
    assert.equal(download.getAttribute('href'), `./${filename}`);
    assert.ok(Buffer.byteLength(html) <= pageBudgets[filename],
      `${filename} 为 ${Buffer.byteLength(html)} 字节，上限 ${pageBudgets[filename]} 字节`);
    assert.equal(doc.querySelector('script[src], link[rel="stylesheet"], iframe'), null);
    for (const element of doc.querySelectorAll('img[src], input[src], source[src], video[poster], svg use[href], link[href]')) {
      const url = element.getAttribute('src') ?? element.getAttribute('poster') ?? element.getAttribute('href');
      if (url) assert.match(url, /^(?:data:|#)/, `未内嵌资源 ${url}`);
    }
    for (const image of doc.querySelectorAll('img')) {
      assert.ok(image.hasAttribute('alt') || image.closest('[aria-hidden="true"]') ||
        image.matches('[role="presentation"], [role="none"]'), '图片缺少文字替代或装饰语义');
    }
  });

  test(`${filename} 四种角色背景各内嵌一次且兼容离线切换`, t => {
    const doc = openPage(t, html, filename);
    const css = [...doc.querySelectorAll('style')].map(style => style.textContent).join('\n');
    const sceneImages = scenes.map(scene => {
      const declarations = [...css.matchAll(new RegExp(`--scene-${scene}\\s*:`, 'g'))];
      assert.equal(declarations.length, 1, `--scene-${scene} 应只声明一次`);
      const image = css.match(new RegExp(`--scene-${scene}\\s*:\\s*url\\(\\s*["']?data:image/webp;base64,([A-Za-z0-9+/=]+)["']?\\s*\\)`));
      assert.ok(image, `--scene-${scene} 应为内嵌 WebP`);
      const bytes = Buffer.from(image[1], 'base64');
      assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
      assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
      return bytes;
    });
    assert.ok(sceneImages.reduce((budget, image) => budget + image.length, 0) <= 40 * 1024);
    assert.equal(new Set(sceneImages.map(image => image.toString('base64'))).size, scenes.length,
      '四个场景应使用各自的图');
    for (const [, url] of css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) {
      assert.match(url, /^(?:data:|#)/, `CSS 未内嵌资源 ${url}`);
    }
    const mascots = [...doc.querySelectorAll('[data-guide-mascot]')];
    assert.ok(mascots.length, '需有实际角色容器引用场景背景');
    for (const mascot of mascots) {
      assert.ok(mascot.closest('[aria-hidden="true"]'), '装饰角色不应重复朗读');
    }
  });

  test(`${filename} 禁用脚本仍隐藏失效按钮`, t => {
    const doc = openPage(t, html, filename);
    assert.equal(doc.querySelector('[data-motion-toggle]'), null, '不应再提供动效开关');
    for (const control of doc.querySelectorAll('[data-mode], [data-train-option], [data-copy]')) {
      assert.ok(control.closest('[hidden]'), `无 JS 时露出失效操作 ${control.outerHTML}`);
    }
  });

  if (!checkIds[filename]) continue;

  test(`${filename} 完整交通步骤、时刻表、官方来源及照片许可可达`, t => {
    const doc = openPage(t, html, filename);
    const guideSelector = Object.keys(expected.travelSteps).map(id => `#${id}`).join(', ');
    for (const [id, count] of Object.entries(expected.travelSteps)) {
      const guide = doc.getElementById(id);
      assert.ok(guide && !guide.closest('[hidden]'), `交通指南 #${id} 应可阅读或展开`);
      const steps = [...guide.querySelectorAll('.travel-steps > li')]
        .filter(step => step.closest(guideSelector) === guide);
      assert.equal(steps.length, count, id);
    }
    for (const [id, rows] of Object.entries(expected.timetables ?? {})) {
      const table = doc.querySelector(`#${id} table`);
      assert.ok(table, `#${id} 缺少时刻表`);
      const actual = [...table.rows].map(row => [...row.cells].map(cell => cell.textContent.trim()));
      assert.deepEqual(actual, rows);
    }
    const links = [...doc.querySelectorAll('a[href]')].filter(link => !link.closest('[hidden]'));
    for (const url of [...expected.sources, ...expected.photoCredits]) {
      const link = links.find(candidate => candidate.href === new URL(url).href);
      assert.ok(link && link.textContent.trim(), `缺失可读来源或许可 ${url}`);
    }
  });

  test(`${filename} 地点卡保留日文名和逐站真实地图`, t => {
    const doc = openPage(t, html, filename);
    const places = [...doc.querySelectorAll('#places [data-place]')];
    assert.equal(places.length, Object.keys(expected.mapUrls).length);
    for (const [name, url] of Object.entries(expected.mapUrls)) {
      const place = places.find(card => card.querySelector('[data-copy]')?.dataset.copy === name);
      assert.ok(place?.textContent.includes(name), `缺失可手动复制的地点 ${name}`);
      const map = [...place.querySelectorAll('a[href]')].find(link => link.href === new URL(url).href);
      assert.equal(map?.href, new URL(url).href, name);
      assert.equal(map.target, '_blank');
      assert.ok(map.relList.contains('noopener'), name);
    }
    if (filename === 'day-two.html') {
      const headings = places.map(card => card.querySelector('h3')?.textContent.trim());
      const positions = ['游客中心', '汤之平', '足汤'].map(text => headings.findIndex(heading => heading?.includes(text)));
      assert.ok(positions[0] >= 0 && positions[0] < positions[1] && positions[1] < positions[2],
        '主要玩法按游客中心、汤之平、足汤排列');
      assert.match(doc.getElementById('island').textContent, /溶岩|熔岩/);
      assert.match(doc.getElementById('island').textContent, /游客中心/);
      assert.match(doc.getElementById('island').textContent, /足汤/);
    }
  });

  test(`${filename} 无JS时四栏目按阅读顺序展示且保留原生入口`, t => {
    const doc = openPage(t, html, filename);
    const wrappers = [...doc.querySelectorAll('[data-guide-panel]')];
    assert.deepEqual(wrappers.map(wrapper => wrapper.dataset.guidePanel), panels);
    for (const wrapper of wrappers) {
      assert.equal(wrapper.closest('[hidden]'), null);
      assert.ok(wrapper.querySelector(`#${wrapper.dataset.guidePanel}`));
    }
    const links = [...doc.querySelectorAll('nav.bottom-nav[data-guide-nav] a[href]')];
    assert.deepEqual(links.map(link => [link.getAttribute('href'), link.textContent.trim()]),
      Object.entries(panelLabels).map(([panel, label]) => [`#${panel}`, label]));
    assert.ok(links.every(link => !link.closest('[role="tablist"], [role="tab"]')));
    assert.equal(doc.querySelector('#island')?.closest('[data-guide-panel]')?.dataset.guidePanel,
      filename === 'day-two.html' ? 'places' : undefined);
  });

  test(`${filename} 启动后默认只展示行程栏目`, t => {
    const doc = openPage(t, html, filename, 'dangerously');
    const wrappers = [...doc.querySelectorAll('[data-guide-panel]')];
    assert.deepEqual(wrappers.filter(wrapper => !wrapper.hidden).map(wrapper => wrapper.dataset.guidePanel), ['itinerary']);
    assert.equal(wrappers.filter(wrapper => wrapper.hidden).length, 3);
    assert.deepEqual([...doc.querySelectorAll('[data-guide-nav] a[aria-current="location"]')].map(link => link.hash),
      ['#itinerary']);
  });

  test(`${filename} 清单项目和行程站点齐全`, t => {
    const doc = openPage(t, html, filename);
    const inputs = [...doc.querySelectorAll('#checklist input[type="checkbox"][data-check]')];
    assert.deepEqual(inputs.map(input => input.dataset.check).sort(), [...checkIds[filename]].sort());
    for (const [route, stopIds] of Object.entries(expected.stops)) {
      const stops = [...doc.querySelectorAll('#itinerary .stop[id]')]
        .filter(stop => !stop.closest('[data-route]') || stop.closest('[data-route]').dataset.route === route);
      assert.deepEqual(stops.map(stop => stop.id), stopIds, route);
    }
  });

  test(`${filename} 正文保留正式阅读内容`, t => {
    const doc = openPage(t, html, filename);
    const placeholderOrTaxi = /打车|出租车|包车|予約司机|给司机看|试玩|正式版将|占位地图/;
    const body = doc.body.cloneNode(true);
    for (const element of body.querySelectorAll('script, style')) element.remove();
    assert.equal(body.textContent.match(placeholderOrTaxi)?.[0], undefined, '正文含打车建议或试玩文案');
  });
}

test('第一天无JS仍可读正常路线和晚到备选，标题说明两者关系', async t => {
  const html = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8');
  const doc = openPage(t, html, 'index.html');
  const normal = doc.querySelector('[data-route="normal"]');
  const late = doc.querySelector('[data-route="late"]');
  assert.equal(normal.closest('[hidden], details:not([open])'), null);
  assert.equal(late.closest('[hidden], details:not([open])'), null);
  assert.ok(routeHasHeading(normal, /正常抵达.*仙岩园/), '庭园路线标题应标明正常抵达方案');
  assert.ok(routeHasHeading(late, /晚到.*(?:备选|替代)/), '晚到路线标题应明确标记备选关系');
});

for (const [filename, cities] of [['index.html', ['福冈', '鹿儿岛']], ['day-two.html', ['樱岛', '丸尾']]]) {
  test(`${filename} 行程仍包含当天出发地与目的地`, async t => {
    const html = await readFile(new URL(`../dist/${filename}`, import.meta.url), 'utf8');
    const doc = openPage(t, html, filename);
    const itinerary = doc.getElementById('itinerary');
    for (const city of cities) assert.ok(itinerary.textContent.includes(city), city);
  });
}
