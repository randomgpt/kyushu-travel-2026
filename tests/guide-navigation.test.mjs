import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM, VirtualConsole } from 'jsdom';
import { mountPanels } from '../src/guide-navigation.mjs';

const html = `
  <main>
    <div data-guide-panel="itinerary">
      <section id="itinerary"><a href="#deep-step">查看换乘步骤</a></section>
    </div>
    <div data-guide-panel="transport">
      <section id="transport">
        <a href="#deep-step">再次查看换乘步骤</a>
        <details id="outer">
          <summary>换乘</summary>
          <details id="inner">
            <summary>查看详情</summary>
            <p id="deep-step">站内换乘步骤</p>
            <p id="鹿儿岛中央站">站内地图</p>
          </details>
        </details>
      </section>
    </div>
    <div data-guide-panel="places"><section id="places"></section></div>
    <div data-guide-panel="checklist"><section id="checklist"></section></div>
  </main>
  <nav class="bottom-nav" data-guide-nav>
    <a href="#itinerary">行程</a>
    <a href="#transport">交通</a>
    <a href="#places">地点</a>
    <a href="#checklist">清单</a>
  </nav>
`;

function openPage(t, hash = '') {
  const errors = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', error => errors.push(error.message));
  const dom = new JSDOM(html, {
    url: `https://example.test/index.html${hash}`,
    pretendToBeVisual: true,
    virtualConsole
  });
  t.after(() => dom.window.close());
  const { window } = dom;
  window.addEventListener('error', event => errors.push(event.message));
  return { window, doc: window.document, errors };
}

function assertPanel(doc, visible) {
  const openPanels = [...doc.querySelectorAll('[data-guide-panel]:not([hidden])')];
  assert.deepEqual(openPanels.map(panel => panel.dataset.guidePanel), [visible]);

  const currentLinks = [...doc.querySelectorAll('[data-guide-nav] a[aria-current]')];
  assert.equal(currentLinks.length, 1);
  assert.equal(currentLinks[0].getAttribute('href'), `#${visible}`);
  assert.equal(currentLinks[0].getAttribute('aria-current'), 'location');
}

function assertDeepTargetOpen(doc, id) {
  assert.equal(doc.getElementById(id).closest('details').open, true);
  assert.equal(doc.getElementById('outer').open, true);
}

async function allowDefaultNavigation(window) {
  for (let turn = 0; turn < 2; turn += 1) {
    await new Promise(resolve => window.setTimeout(resolve, 0));
  }
}

function nextHashChange(window) {
  return new Promise(resolve => window.addEventListener('hashchange', resolve, { once: true }));
}

test('默认显示行程，点击底部交通链接后只显示交通', async t => {
  const { window, doc, errors } = openPage(t);
  mountPanels(doc);

  assertPanel(doc, 'itinerary');
  doc.querySelector('[data-guide-nav] a[href="#transport"]').click();
  await allowDefaultNavigation(window);

  assertPanel(doc, 'transport');
  assert.equal(window.location.hash, '#transport');
  assert.deepEqual(errors, []);
});

test('首开带交通栏目片段时直接激活交通', t => {
  const { doc, errors } = openPage(t, '#transport');
  mountPanels(doc);

  assertPanel(doc, 'transport');
  assert.deepEqual(errors, []);
});

test('首开编码后的中文深链时显示交通并展开两层详情', t => {
  const { doc, errors } = openPage(t, `#${encodeURIComponent('鹿儿岛中央站')}`);
  mountPanels(doc);

  assertPanel(doc, 'transport');
  assertDeepTargetOpen(doc, '鹿儿岛中央站');
  assert.deepEqual(errors, []);
});

for (const hash of ['#%', '#unknown']) {
  test(`无法定位 ${hash} 时回退行程而且无启动错误`, t => {
    const { doc, errors } = openPage(t, hash);
    mountPanels(doc);

    assertPanel(doc, 'itinerary');
    assert.deepEqual(errors, []);
  });
}

test('点击行程内的同页深链时，回调先于栏目显示和祖先展开', async t => {
  const { window, doc, errors } = openPage(t);
  const calls = [];
  const target = doc.getElementById('deep-step');
  mountPanels(doc, {
    beforeReveal(element) {
      if (element === target) {
        calls.push({
          hidden: element.closest('[data-guide-panel]').hidden,
          innerOpen: element.closest('details').open,
          outerOpen: doc.getElementById('outer').open
        });
      }
    }
  });

  let defaultPrevented;
  window.addEventListener('click', event => {
    defaultPrevented = event.defaultPrevented;
    assertPanel(doc, 'transport');
    assertDeepTargetOpen(doc, 'deep-step');
  }, { once: true });
  doc.querySelector('a[href="#deep-step"]').click();
  await allowDefaultNavigation(window);

  assert.equal(defaultPrevented, false, '深链应保留浏览器的原生片段导航');
  assert.equal(window.location.hash, '#deep-step');
  assert.deepEqual(calls, [{ hidden: true, innerOpen: false, outerOpen: false }]);
  assertPanel(doc, 'transport');
  assertDeepTargetOpen(doc, 'deep-step');
  assert.deepEqual(errors, []);
});

test('片段不变时再次点击深链，重新展开手动收起的详情', t => {
  const { window, doc, errors } = openPage(t, '#deep-step');
  mountPanels(doc);
  assertDeepTargetOpen(doc, 'deep-step');

  const link = doc.querySelector('#transport a[href="#deep-step"]');
  doc.getElementById('outer').open = false;
  doc.getElementById('inner').open = false;
  link.click();

  assert.equal(window.location.hash, '#deep-step');
  assertPanel(doc, 'transport');
  assertDeepTargetOpen(doc, 'deep-step');
  assert.deepEqual(errors, []);
});

test('浏览器 hashchange 切换栏目，返回深链时展开原来的目标', { timeout: 1500 }, async t => {
  const { window, doc, errors } = openPage(t, '#deep-step');
  mountPanels(doc);
  assertPanel(doc, 'transport');

  const placesChanged = nextHashChange(window);
  window.location.hash = '#places';
  await placesChanged;
  assertPanel(doc, 'places');

  doc.getElementById('outer').open = false;
  doc.getElementById('inner').open = false;
  const returned = nextHashChange(window);
  window.history.back();
  await returned;
  assert.equal(window.location.hash, '#deep-step');
  assertPanel(doc, 'transport');
  assertDeepTargetOpen(doc, 'deep-step');
  assert.deepEqual(errors, []);
});

test('底部四个链接保留原生链接语义与键盘焦点', t => {
  const { window, doc } = openPage(t);
  mountPanels(doc);

  const nav = doc.querySelector('[data-guide-nav]');
  const links = [...nav.children];
  assert.deepEqual(links.map(link => link.hash), ['#itinerary', '#transport', '#places', '#checklist']);
  assert.equal(nav.querySelectorAll('[role="tab"]').length, 0);
  assert.notEqual(nav.getAttribute('role'), 'tablist');
  for (const link of links) {
    assert.ok(link instanceof window.HTMLAnchorElement);
    assert.equal(link.tabIndex, 0);
    link.focus();
    assert.equal(doc.activeElement, link);
  }
});
