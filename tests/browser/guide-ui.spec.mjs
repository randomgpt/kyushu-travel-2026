import { test, expect } from '@playwright/test';

const viewportWidths = [320, 390, 430, 620, 1280];
const panels = ['itinerary', 'transport', 'places', 'checklist'];
const days = [
  { path: '/index.html', check: 'hotel', total: 6, mode: '[data-mode="late"]', fold: '#stop-senganen details' },
  { path: '/day-two.html', check: 'towel', total: 8, mode: '#jr-guide a[href="#maruo-bus"]', fold: '#stop-jr details' }
];

function panelLink(page, panel) {
  return page.locator(`.bottom-nav[data-guide-nav] a[href="#${panel}"]`);
}

async function expectActivePanel(page, active) {
  await expect(panelLink(page, active)).toHaveAttribute('aria-current', 'location', { timeout: 1800 });
  await expect(page.locator('.bottom-nav [aria-current="location"]')).toHaveCount(1);
  for (const panel of panels) {
    const content = page.locator(`[data-guide-panel="${panel}"]`);
    await expect(content).toHaveCount(1);
    if (panel === active) await expect(content).toBeVisible();
    else await expect(content).toBeHidden();
  }
}

async function expectNoHorizontalOverflow(page, label) {
  const viewport = await page.evaluate(() => ({
    actual: document.documentElement.scrollWidth,
    available: document.documentElement.clientWidth
  }));
  expect(viewport.actual, label).toBeLessThanOrEqual(viewport.available + 1);
}

async function expectTouchTargets(locator) {
  const undersized = await locator.evaluateAll(elements => elements.filter(element => {
    const box = element.getBoundingClientRect();
    return box.width < 44 || box.height < 44;
  }).map(element => element.getAttribute('aria-label') || element.textContent.trim() || element.tagName));
  expect(await locator.count()).toBeGreaterThan(0);
  expect(undersized).toEqual([]);
}

test('从玉手箱交通说明可直达列车玩法', async ({ page }) => {
  await page.goto('/day-two.html#island-bus');
  const link = page.locator('#island-bus').getByRole('link', { name: '列车与指宿具体怎么玩' });
  await expect(link).toBeVisible();
  await expectTouchTargets(link);
  await link.click();
  await expect(page).toHaveURL(/#island$/);
  await expectActivePanel(page, 'places');
  await expect(page.getByRole('heading', { name: '玉手箱与指宿怎么玩' })).toBeInViewport();
});

for (const day of days) {
  for (const width of viewportWidths) {
    test(`${day.path} ${width}px 可逐栏浏览，页尾入口不被底栏盖住`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(day.path);
      await expectActivePanel(page, 'itinerary');
      for (const panel of panels) {
        await panelLink(page, panel).click();
        await expect(page).toHaveURL(new RegExp(`#${panel}$`));
        await expectActivePanel(page, panel);
        await expectNoHorizontalOverflow(page, panel);
        const lastContent = page.locator(`#${panel}`);
        await lastContent.evaluate(section => {
          for (const fold of section.querySelectorAll('details')) fold.open = true;
          section.scrollIntoView({ block: 'end' });
        });
        await expectNoHorizontalOverflow(page, `${panel}展开后`);
      }
      const download = page.getByRole('link', { name: '下载离线版 HTML' });
      await download.scrollIntoViewIfNeeded();
      await expect(download).toBeInViewport();
      // A trial click also checks that fixed elements do not intercept the link.
      await download.click({ trial: true });
    });
  }

  test(`${day.path} 320px 各栏目文字放大200%仍能浏览操作`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 844 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(day.path);
    await page.locator('body, body *').evaluateAll(elements => {
      const textElements = elements.filter(element => !element.closest('svg, script, style') &&
        [...element.childNodes].some(node => node.nodeType === Node.TEXT_NODE && node.textContent.trim()));
      const sizes = textElements.map(element => parseFloat(getComputedStyle(element).fontSize));
      textElements.forEach((element, index) => { element.style.fontSize = `${sizes[index] * 2}px`; });
    });
    for (const panel of panels) {
      await panelLink(page, panel).click();
      await expectActivePanel(page, panel);
      await page.locator(`#${panel} details`).evaluateAll(folds => folds.forEach(fold => { fold.open = true; }));
      await expectNoHorizontalOverflow(page, panel);
      const headings = page.locator(`#${panel} :is(h2, h3)`);
      const clipped = await headings.evaluateAll(elements => elements.filter(element =>
        element.clientWidth > 0 && element.scrollWidth > element.clientWidth + 1).map(element => element.textContent));
      expect(clipped, panel).toEqual([]);
    }
    await page.getByRole('link', { name: '下载离线版 HTML' }).click({ trial: true });
  });

  test(`${day.path} 导航、展开、换乘、地点和清单提供至少44px触摸区域`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 844 });
    await page.goto(day.path);
    await expectTouchTargets(page.locator('.bottom-nav[data-guide-nav] a'));
    await expectTouchTargets(page.locator(`${day.fold} > summary`));
    await panelLink(page, day.total === 6 ? 'itinerary' : 'transport').click();
    await expectTouchTargets(page.locator(day.mode));
    await panelLink(page, 'places').click();
    await expectTouchTargets(page.locator('[data-place] a[href^="https://www.google.com/maps/"], [data-copy]').filter({ visible: true }));
    await panelLink(page, 'checklist').click();
    const labels = page.locator('label').filter({ has: page.locator('input[data-check]') });
    await expect(labels).toHaveCount(day.total);
    await expectTouchTargets(labels);
  });

  test(`${day.path} 键盘可展开和收起熊掌纸角`, async ({ page }) => {
    await page.goto(day.path);
    const details = page.locator(day.fold);
    const summary = details.locator(':scope > summary');
    const initiallyOpen = await details.evaluate(element => element.open);
    await summary.focus();
    await expect(summary).toBeFocused();
    await expect(summary).toContainText(initiallyOpen ? '收起' : '展开', { useInnerText: true });
    await page.keyboard.press('Enter');
    await expect(details).toHaveJSProperty('open', !initiallyOpen);
    await expect(summary).toContainText(initiallyOpen ? '展开' : '收起', { useInnerText: true });
    await page.keyboard.press('Space');
    await expect(details).toHaveJSProperty('open', initiallyOpen);
    await expect(summary).toBeFocused();
  });

  test(`${day.path} 准备进度从0到全满、取消及刷新均同步`, async ({ page }) => {
    await page.goto(day.path);
    await panelLink(page, 'checklist').click();
    const inputs = page.locator('input[data-check]');
    const progress = page.locator('[data-guide-progress]');
    const mascot = progress.locator('[data-progress-mascot]');
    const counter = progress.locator('[data-progress]');
    await expect(inputs).toHaveCount(day.total);
    await expect(counter).toHaveText(`0 / ${day.total}`);
    await expect(progress.locator('progress')).toHaveAttribute('max', String(day.total));
    await expect(mascot).toHaveAttribute('data-guide-mascot', 'welcome');
    for (const input of await inputs.all()) await input.check();
    await expect(counter).toHaveText(`${day.total} / ${day.total}`);
    await expect(progress.locator('progress')).toHaveAttribute('value', String(day.total));
    await expect(mascot).toHaveAttribute('data-guide-mascot', 'complete');
    await expect(progress.locator('[data-progress-message]')).toHaveText('都齐啦！本熊挥挥旗，咱们出发吧。');
    const input = page.locator(`[data-check="${day.check}"]`);
    await input.uncheck();
    await expect(counter).toHaveText(`${day.total - 1} / ${day.total}`);
    await expect(mascot).toHaveAttribute('data-guide-mascot', 'welcome');
    await page.reload();
    await expect(panelLink(page, 'checklist')).toHaveAttribute('aria-current', 'location');
    await expect(input).not.toBeChecked();
    await expect(counter).toHaveText(`${day.total - 1} / ${day.total}`);
    await expect(progress.locator('progress')).toHaveAttribute('value', String(day.total - 1));
    await expect(progress).not.toHaveAttribute('data-progress-announce');
  });
}

test.describe('禁用 JavaScript', () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });

  for (const day of days) {
    test(`${day.path} 无JS时四栏目正文均可阅读`, async ({ page }) => {
      await page.goto(day.path);
      await expect(page.locator('#itinerary .stop h3').first()).toBeVisible();
      await expect(page.locator('#transport .travel-steps').first()).toBeVisible();
      await expect(page.locator('#places [data-place] h3').first()).toBeVisible();
      await expect(page.locator('#checklist label').filter({ visible: true })).toHaveCount(day.total);
    });
  }

  test('第一天无JS时正常路线与晚到备选同时可见且各有标题', async ({ page }) => {
    await page.goto('/index.html');
    const normal = page.locator('[data-route="normal"]');
    const late = page.locator('[data-route="late"]');
    await expect(normal.locator('#stop-senganen').getByRole('heading', { name: '仙岩园' })).toBeVisible();
    await expect(late.locator('#stop-shiroyama').getByRole('heading', { name: '城山展望台' })).toBeVisible();
    await expect(normal.getByRole('heading', { name: /正常抵达.*仙岩园/ })).toBeVisible();
    await expect(late.getByRole('heading', { name: /晚到.*(?:备选|替代)/ })).toBeVisible();
    await expect(page.locator('[data-hotel-time-note]')).toContainText('晚到为抵达后');
    await expect(page.locator('[data-dinner-time-note]')).toContainText('晚到从18:00');
  });
});

test('保存晚到后打开仙岩园深链会显示正常路线与内容，同时保留maps勾选', async ({ page }) => {
  const savedKey = 'kyushu-2026-12-06:v1';
  await page.addInitScript(key => {
    localStorage.setItem(key, JSON.stringify({ version: 1, mode: 'late', checked: ['maps'] }));
  }, savedKey);
  await page.goto('/index.html#stop-senganen');
  await expectActivePanel(page, 'itinerary');
  await expect(page.locator('[data-route="normal"]')).toBeVisible();
  await expect(page.locator('[data-route="late"]')).toBeHidden();
  await expect(page.locator('#stop-senganen .stop-body')).toBeVisible();
  await panelLink(page, 'checklist').click();
  await expect(page.locator('[data-check="maps"]')).toBeChecked();
  await expect(page.locator('[data-progress]')).toHaveText('1 / 6');
});

test('第二天寄存和指宿深链在正确栏目展开，前进后退复原目标', async ({ page }) => {
  await page.goto('/day-two.html#baggage-fallback');
  await expectActivePanel(page, 'transport');
  await expect(page.locator('#baggage-fallback p').first()).toBeVisible();
  await panelLink(page, 'itinerary').click();
  const shore = page.locator('#stop-shore');
  const details = shore.locator('details');
  if (!(await details.evaluate(element => element.open))) await details.locator('summary').click();
  await shore.locator('a[href="#shore-guide"]').click();
  await expect(page).toHaveURL(/#shore-guide$/);
  await expectActivePanel(page, 'places');
  await expect(page.locator('#shore-guide p').first()).toBeVisible();

  await page.goBack();
  await expectActivePanel(page, 'itinerary');
  await page.goBack();
  await expect(page).toHaveURL(/#baggage-fallback$/);
  await expectActivePanel(page, 'transport');
  await expect(page.locator('#baggage-fallback p').first()).toBeVisible();

  await page.goForward();
  await page.goForward();
  await expect(page).toHaveURL(/#shore-guide$/);
  await expectActivePanel(page, 'places');
  await expect(page.locator('#shore-guide p').first()).toBeVisible();
  await page.reload();
  await expectActivePanel(page, 'places');
  await expect(page.locator('#shore-guide p').first()).toBeVisible();
});

test('编码片段可直达，畸形或未知片段可回到行程而不出错', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/day-two.html#%73hore-guide');
  await expectActivePanel(page, 'places');
  await expect(page.locator('#shore-guide p').first()).toBeVisible();
  for (const hash of ['#%E0%A4%A', '#missing-stop']) {
    await page.goto(`/day-two.html${hash}`);
    await expectActivePanel(page, 'itinerary');
  }
  expect(errors).toEqual([]);
});

test('三页默认动效忽略旧关闭偏好，系统减少动态优先且不改两天记录', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(() => {
    localStorage.setItem('kyushu-guide-ui:v1', '{"version":1,"motion":false}');
  });
  await page.goto('/index.html');
  await panelLink(page, 'checklist').click();
  await page.locator('[data-check="maps"]').check();
  await page.goto('/day-two.html');
  await panelLink(page, 'checklist').click();
  await page.locator('[data-check="towel"]').check();

  const recordKeys = ['kyushu-2026-12-06:v1', 'kyushu-2026-12-07:v1'];
  const saved = await page.evaluate(keys => keys.map(key => localStorage.getItem(key)), recordKeys);
  expect(saved).toEqual([expect.any(String), expect.any(String)]);
  for (const file of ['overview.html', 'index.html', 'day-two.html']) {
    await page.goto(`/${file}`);
    await expect(page.locator('[data-motion-toggle]')).toHaveCount(0);
    await expect(page.locator('body')).toHaveAttribute('data-motion', 'on');
    await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'smooth');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'auto');
    await expect(page.locator('body')).toHaveAttribute('data-motion', 'off');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(page.locator('body')).toHaveAttribute('data-motion', 'on');
  }
  expect(await page.evaluate(() => localStorage.getItem('kyushu-guide-ui:v1'))).toBe('{"version":1,"motion":false}');
  expect(await page.evaluate(keys => keys.map(key => localStorage.getItem(key)), recordKeys)).toEqual(saved);
});
