import test from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate } from 'node:timers/promises';
import { JSDOM, VirtualConsole } from 'jsdom';
import { mountGuide } from '../src/guide-ui.mjs';

const DAY_ONE_IDS = ['hotel', 'tickets', 'train', 'baggage', 'documents', 'maps'];
const DAY_TWO_IDS = ['baggage', 'pass', 'island-bus', 'ferry', 'maruo-hotel', 'dinner', 'towel', 'offline'];
const DAY_ONE_KEY = 'kyushu-2026-12-06:v1';
const DAY_TWO_KEY = 'kyushu-2026-12-07:v1';
const UI_KEY = 'kyushu-guide-ui:v1';
const DAY_ONE_RECORD = '{"version":1,"mode":"late","checked":["maps"]}';
const DAY_TWO_RECORD = '{"version":1,"train":"backup","checked":["towel"]}';
const MOTION_ON = '{"version":1,"motion":true}';
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';
const COMPLETION_MESSAGE = '都齐啦！本熊挥挥旗，咱们出发吧。';
const COPY_LABEL = '复制日文';
const COPIED_LABEL = '本熊收好啦';

function fixture(checkIds) {
  return `
    <main>
      <div data-guide-panel="itinerary"><section id="itinerary"></section></div>
      <div data-guide-panel="transport"><section id="transport"></section></div>
      <div data-guide-panel="places">
        <section id="places">
          <article data-place>
            <p lang="ja">仙巌園</p>
            <button type="button" data-copy="仙巌園" hidden>${COPY_LABEL}</button>
            <p data-copy-status role="status"></p>
          </article>
          <article data-place>
            <p lang="ja">湯之平展望所</p>
            <button type="button" data-copy="湯之平展望所" hidden>${COPY_LABEL}</button>
            <p data-copy-status role="status"></p>
          </article>
        </section>
      </div>
      <div data-guide-panel="checklist">
        <section id="checklist">
          <div data-guide-progress>
            <div data-progress-mascot data-guide-mascot="welcome" aria-hidden="true"></div>
            <p data-progress-message></p>
            <progress max="${checkIds.length}" value="0" aria-label="出发清单完成进度"></progress>
            <span data-progress>0 / ${checkIds.length}</span>
          </div>
          ${checkIds.map(id => `<label><input type="checkbox" data-check="${id}">${id}</label>`).join('')}
        </section>
      </div>
    </main>
    <nav class="bottom-nav" data-guide-nav>
      <a href="#itinerary">行程</a>
      <a href="#transport">交通</a>
      <a href="#places">地点</a>
      <a href="#checklist">清单</a>
    </nav>
    <footer><label><input type="checkbox" data-motion-toggle>轻微动效</label></footer>
  `;
}

function openPage(t, { checkIds = DAY_ONE_IDS, preference = null, hash = '' } = {}) {
  const errors = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', error => errors.push(error.message));
  const dom = new JSDOM(fixture(checkIds), {
    url: `https://example.test/index.html${hash}`,
    pretendToBeVisual: true,
    virtualConsole
  });
  t.after(() => dom.window.close());
  const { window } = dom;
  window.addEventListener('error', event => errors.push(event.message));

  const storage = window.localStorage;
  storage.setItem(DAY_ONE_KEY, DAY_ONE_RECORD);
  storage.setItem(DAY_TWO_KEY, DAY_TWO_RECORD);
  if (preference !== null) storage.setItem(UI_KEY, preference);
  const readStored = storage.getItem.bind(storage);
  return { window, doc: window.document, errors, readStored };
}

function assertProgress(doc, { completed, total, percent, scene }) {
  const container = doc.querySelector('[data-guide-progress]');
  const progress = container.querySelector('progress');
  assert.equal(progress.value, completed);
  assert.equal(progress.max, total);
  assert.equal(container.style.getPropertyValue('--guide-progress-percent').trim(), percent);
  assert.equal(container.querySelector('[data-progress]').textContent, `${completed} / ${total}`);
  assert.equal(container.querySelector('[data-progress-mascot]').dataset.guideMascot, scene);
}

function liveText(doc) {
  const liveRegions = doc.querySelectorAll(
    '[aria-live="polite"], [aria-live="assertive"], [role="status"]:not([aria-live="off"]), [role="alert"]:not([aria-live="off"])'
  );
  return [...liveRegions]
    .filter(region => !region.closest('[hidden], [aria-hidden="true"]'))
    .map(region => region.textContent)
    .join(' ');
}

function assertDailyRecords(readStored) {
  assert.equal(readStored(DAY_ONE_KEY), DAY_ONE_RECORD);
  assert.equal(readStored(DAY_TWO_KEY), DAY_TWO_RECORD);
}

function installReducedMotion(window) {
  let matches = false;
  const media = new window.EventTarget();
  Object.defineProperties(media, {
    matches: { get: () => matches },
    media: { value: REDUCED_MOTION_QUERY }
  });
  media.addListener = listener => media.addEventListener('change', listener);
  media.removeListener = listener => media.removeEventListener('change', listener);
  window.matchMedia = query => {
    assert.equal(query.replace(/\s/g, ''), REDUCED_MOTION_QUERY.replace(/\s/g, ''));
    return media;
  };
  return reduced => {
    matches = reduced;
    const event = new window.Event('change');
    Object.defineProperties(event, {
      matches: { value: reduced },
      media: { value: REDUCED_MOTION_QUERY }
    });
    media.dispatchEvent(event);
  };
}

function captureScroll(window) {
  const requests = [];
  window.Element.prototype.scrollIntoView = options => requests.push(options);
  window.scrollTo = (...args) => requests.push(args[0]);
  return requests;
}

async function navigate(doc, panel) {
  doc.querySelector(`[data-guide-nav] a[href="#${panel}"]`).click();
  for (let turn = 0; turn < 2; turn += 1) {
    await new Promise(resolve => doc.defaultView.setTimeout(resolve, 0));
  }
  assert.equal(doc.querySelector(`[data-guide-panel="${panel}"]`).hidden, false);
}

function requestedSmoothScroll(doc, requests) {
  const { scrollBehavior } = doc.defaultView.getComputedStyle(doc.documentElement);
  return scrollBehavior === 'smooth' || requests.some(options => options?.behavior === 'smooth');
}

function installClipboard(window, writeText) {
  Object.defineProperty(window.navigator, 'clipboard', { value: { writeText } });
}

function copyText(doc) {
  return [...doc.querySelectorAll('[data-copy-status]')].map(status => status.textContent).join(' ');
}

test('六项清单部分确认时同步原生进度、百分比、计数与角色', t => {
  const { doc } = openPage(t, { hash: '#checklist' });
  const { updateProgress } = mountGuide(doc);
  updateProgress(['hotel', 'tickets', 'train'], DAY_ONE_IDS);

  assertProgress(doc, { completed: 3, total: 6, percent: '50%', scene: 'welcome' });
  assert.match(doc.querySelector('[data-progress-message]').textContent, /已确认\s*3\s*项，\s*共\s*6\s*项/);
});

test('八项清单以八为分母并能切换到完成角色', t => {
  const { doc } = openPage(t, { checkIds: DAY_TWO_IDS, hash: '#checklist' });
  const { updateProgress } = mountGuide(doc);
  updateProgress(['baggage', 'pass'], DAY_TWO_IDS);
  assertProgress(doc, { completed: 2, total: 8, percent: '25%', scene: 'welcome' });

  updateProgress(DAY_TWO_IDS, DAY_TWO_IDS, { announce: true });
  assertProgress(doc, { completed: 8, total: 8, percent: '100%', scene: 'complete' });
  assert.equal(doc.querySelector('[data-guide-progress]').hasAttribute('data-progress-announce'), true);
  assert.ok(liveText(doc).includes(COMPLETION_MESSAGE), '刚完成清单时应播报');
});

test('静默恢复满格时仍显示完成状态，取消一项后退回欢迎角色', t => {
  const { doc } = openPage(t, { hash: '#checklist' });
  const { updateProgress } = mountGuide(doc);
  updateProgress(DAY_ONE_IDS, DAY_ONE_IDS, { announce: false });

  assertProgress(doc, { completed: 6, total: 6, percent: '100%', scene: 'complete' });
  assert.equal(doc.querySelector('[data-guide-progress]').hasAttribute('data-progress-announce'), false);
  assert.equal(doc.querySelector('[data-progress-message]').textContent, COMPLETION_MESSAGE);
  assert.equal(liveText(doc).includes(COMPLETION_MESSAGE), false, '恢复满格时应保持完成播报静默');

  updateProgress(['hotel', 'tickets', 'train', 'baggage', 'documents'], DAY_ONE_IDS, { announce: true });
  const container = doc.querySelector('[data-guide-progress]');
  const percent = container.style.getPropertyValue('--guide-progress-percent').trim();
  assert.match(percent, /^\d+(?:\.\d+)?%$/);
  assert.equal(Math.round(Number.parseFloat(percent)), 83, '六项中的五项应显示约 83%');
  assert.equal(container.querySelector('progress').value, 5);
  assert.equal(container.querySelector('[data-progress]').textContent, '5 / 6');
  assert.equal(container.querySelector('[data-progress-mascot]').dataset.guideMascot, 'welcome');
  assert.equal(liveText(doc).includes(COMPLETION_MESSAGE), false);
});

test('缺少 matchMedia 时仍可挂载并操作动效开关', t => {
  const { window, doc, errors, readStored } = openPage(t);
  assert.equal(window.matchMedia, undefined);
  mountGuide(doc);

  const toggle = doc.querySelector('[data-motion-toggle]');
  assert.equal(toggle.checked, true);
  toggle.click();
  assert.equal(toggle.checked, false);
  assert.deepEqual(JSON.parse(readStored(UI_KEY)), { version: 1, motion: false });
  assertDailyRecords(readStored);
  assert.deepEqual(errors, []);
});

const storageCases = [
  ['偏好不可读', MOTION_ON, 'getItem'],
  ['偏好不可写', MOTION_ON, 'setItem'],
  ['偏好 JSON 损坏', '{bad'],
  ['偏好版本不兼容', '{"version":2,"motion":true}']
];

for (const [label, originalPreference, blockedMethod] of storageCases) {
  test(`${label}时保留原记录，动效开关仍在当前页生效`, async t => {
    const { window, doc, errors, readStored } = openPage(t, { preference: originalPreference });
    const scrolls = captureScroll(window);
    if (blockedMethod) {
      Object.defineProperty(window.Storage.prototype, blockedMethod, {
        value() { throw new window.DOMException('Storage denied', 'SecurityError'); }
      });
    }
    mountGuide(doc);
    assert.equal(readStored(UI_KEY), originalPreference);

    const toggle = doc.querySelector('[data-motion-toggle]');
    assert.equal(toggle.checked, true);
    toggle.click();
    await navigate(doc, 'transport');

    assert.equal(toggle.checked, false);
    assert.equal(requestedSmoothScroll(doc, scrolls), false);
    assert.equal(readStored(UI_KEY), originalPreference);
    assertDailyRecords(readStored);
    assert.deepEqual(errors, []);
  });
}

test('恢复已关闭的动效偏好时，同页导航不请求平滑滚动', async t => {
  const { window, doc, readStored } = openPage(t, { preference: '{"version":1,"motion":false}' });
  installReducedMotion(window);
  const scrolls = captureScroll(window);
  mountGuide(doc);

  assert.equal(doc.querySelector('[data-motion-toggle]').checked, false);
  await navigate(doc, 'transport');
  assert.equal(requestedSmoothScroll(doc, scrolls), false);
  assertDailyRecords(readStored);
});

test('用户开关与系统动态变化都能关闭导航平滑滚动', async t => {
  const { window, doc, errors, readStored } = openPage(t, { preference: MOTION_ON });
  const changeReducedMotion = installReducedMotion(window);
  const scrolls = captureScroll(window);
  mountGuide(doc);
  const toggle = doc.querySelector('[data-motion-toggle]');

  await navigate(doc, 'transport');
  assert.equal(doc.body.dataset.motion, 'on');
  assert.equal(requestedSmoothScroll(doc, scrolls), true);

  scrolls.length = 0;
  toggle.click();
  await navigate(doc, 'places');
  assert.equal(doc.body.dataset.motion, 'off');
  assert.equal(requestedSmoothScroll(doc, scrolls), false);
  assert.deepEqual(JSON.parse(readStored(UI_KEY)), { version: 1, motion: false });

  scrolls.length = 0;
  toggle.click();
  changeReducedMotion(true);
  await navigate(doc, 'checklist');
  assert.equal(doc.body.dataset.motion, 'off');
  assert.equal(requestedSmoothScroll(doc, scrolls), false);
  assert.deepEqual(JSON.parse(readStored(UI_KEY)), { version: 1, motion: true });

  scrolls.length = 0;
  changeReducedMotion(false);
  await navigate(doc, 'itinerary');
  assert.equal(doc.body.dataset.motion, 'on');
  assert.equal(requestedSmoothScroll(doc, scrolls), true);
  assertDailyRecords(readStored);
  assert.deepEqual(errors, []);
});

for (const earlierOutcome of ['成功', '拒绝']) {
  test(`较早复制请求晚${earlierOutcome}时，最终只保留最后请求的日文反馈`, async t => {
    const { window, doc } = openPage(t, { hash: '#places' });
    const pending = [];
    installClipboard(window, text => new Promise((resolve, reject) => pending.push({ text, resolve, reject })));
    mountGuide(doc);
    const [first, second] = doc.querySelectorAll('[data-copy]');
    assert.equal(first.hidden, false);
    assert.equal(second.hidden, false);

    first.click();
    second.click();
    assert.deepEqual(pending.map(request => request.text), ['仙巌園', '湯之平展望所']);

    pending[1].resolve();
    await setImmediate();
    assert.match(copyText(doc), /已复制.*湯之平展望所/);

    if (earlierOutcome === '成功') pending[0].resolve();
    else pending[0].reject(new window.DOMException('Clipboard denied', 'NotAllowedError'));
    await setImmediate();

    assert.match(copyText(doc), /已复制.*湯之平展望所/);
    assert.doesNotMatch(copyText(doc), /仙巌園|长按/);
    assert.equal(first.textContent, COPY_LABEL);
    assert.equal(second.textContent, COPIED_LABEL);
  });
}

for (const clipboard of ['拒绝', '缺失']) {
  test(`Clipboard API ${clipboard}时给出长按方法并保留原焦点`, async t => {
    const { window, doc, errors } = openPage(t, { hash: '#places' });
    if (clipboard === '拒绝') {
      installClipboard(window, () => Promise.reject(new window.DOMException('Clipboard denied', 'NotAllowedError')));
    }
    mountGuide(doc);
    const button = doc.querySelector('[data-copy]');
    button.focus();
    assert.equal(doc.activeElement, button);

    button.click();
    await setImmediate();

    assert.match(copyText(doc), /长按/);
    assert.doesNotMatch(copyText(doc), /已复制/);
    assert.equal(button.textContent, COPY_LABEL);
    assert.equal(doc.activeElement, button);
    assert.deepEqual(errors, []);
  });
}

test('重复复制后，旧定时器不会提前恢复按钮文案', async t => {
  const { window, doc } = openPage(t, { hash: '#places' });
  installClipboard(window, async () => {});
  mountGuide(doc);
  const button = doc.querySelector('[data-copy]');
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const maxVisibleTime = 10_000;

  button.click();
  await setImmediate();
  assert.equal(button.textContent, COPIED_LABEL);

  let feedbackDuration = 0;
  while (button.textContent === COPIED_LABEL && feedbackDuration < maxVisibleTime) {
    t.mock.timers.tick(1);
    feedbackDuration += 1;
  }
  assert.equal(button.textContent, COPY_LABEL);

  button.click();
  await setImmediate();
  assert.equal(button.textContent, COPIED_LABEL);
  const restartAt = Math.ceil(feedbackDuration / 2);
  t.mock.timers.tick(restartAt);
  button.click();
  await setImmediate();
  assert.equal(button.textContent, COPIED_LABEL);

  t.mock.timers.tick(feedbackDuration - restartAt);
  assert.equal(button.textContent, COPIED_LABEL, '旧请求到期时新反馈仍应显示');
  t.mock.timers.tick(restartAt);
  assert.equal(button.textContent, COPY_LABEL, '新请求到期时恢复原文案');
});
