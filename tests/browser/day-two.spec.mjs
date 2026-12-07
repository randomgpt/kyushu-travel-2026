import { test, expect } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

test('两方案切换同步三段时间、接送和清单，刷新保留选择', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/day-two.html');
  await expect(page.locator('[data-summary-departure]')).toHaveText('09:56');
  await page.locator('.bottom-nav a[href="#checklist"]').click();
  await page.locator('[data-check="shuttle-confirmed"]').check();
  await page.locator('[data-check="towel"]').check();
  await page.locator('.bottom-nav a[href="#itinerary"]').click();
  await page.locator('[data-train-option="late"]').click();
  await expect(page.locator('[data-summary-departure]')).toHaveText('11:56');
  await expect(page.locator('[data-summary-jr]')).toHaveText('15:14');
  await expect(page.locator('[data-summary-shuttle]')).toHaveText('16:30');
  await expect(page.locator('[data-day-two-route="early"]')).toBeHidden();
  await expect(page.locator('#stop-late-return')).toContainText('12:57');
  await expect(page.locator('#stop-late-return')).toContainText('9分钟');
  await page.locator('.bottom-nav a[href="#transport"]').click();
  await expect(page.locator('[data-train-departure]')).toHaveText('15:14');
  await expect(page.locator('[data-train-buffer]')).toHaveText('11分钟');
  await expect(page.locator('[data-transfer-minutes]')).toHaveText('86分钟');
  await page.reload();
  await expect(page.locator('[data-train-departure]')).toHaveText('15:14');
  await page.locator('.bottom-nav a[href="#places"]').click();
  await expect(page.locator('#place-kirishima-jingu [data-shuttle-note]')).toContainText('16:30');
  await page.locator('.bottom-nav a[href="#checklist"]').click();
  await expect(page.locator('[data-check="shuttle-confirmed"]')).not.toBeChecked();
  await expect(page.locator('[data-check="towel"]')).toBeChecked();
});

test('晚方案深链在旧保存选择下也能打开，前进后退重新选择对应路线', async ({ page }) => {
  await page.goto('/day-two.html#stop-late-return');
  await expect(page.locator('#stop-late-return')).toBeVisible();
  await expect(page.locator('[data-train-option="late"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('a[href="#stop-early-outbound"]').click();
  await expect(page.locator('#stop-early-outbound')).toBeVisible();
  await page.goBack();
  await expect(page.locator('#stop-late-return')).toBeVisible();
  await expect(page.locator('[data-train-option="late"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('.bottom-nav a[href="#transport"]').click();
  await expect(page.locator('[data-train-departure]')).toHaveText('15:14');
});

test('深链进入后手动改方案，刷新和跨页后退保留新方案与接送确认', async ({ page }) => {
  await page.goto('/day-two.html#stop-late-jr');
  await page.locator('[data-train-option="early"]').click();
  await expect(page).toHaveURL(/#itinerary$/);
  await page.reload();
  await expect(page.locator('[data-train-option="early"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('.bottom-nav a[href="#checklist"]').click();
  await page.locator('[data-check="shuttle-confirmed"]').check();
  await page.reload();
  await expect(page.locator('[data-check="shuttle-confirmed"]')).toBeChecked();
  await page.locator('.bottom-nav a[href="#itinerary"]').click();
  await expect(page.locator('[data-train-option="early"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('.site-header a[rel="next"]').click();
  await page.goBack();
  await expect(page.locator('[data-train-option="early"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('.bottom-nav a[href="#checklist"]').click();
  await expect(page.locator('[data-check="shuttle-confirmed"]')).toBeChecked();
});

for (const width of [320, 390]) {
  test(`${width}px 天文馆出发的寄存地点与接车参考图可在页面内往返`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/day-two.html');
    await page.locator('#stop-baggage a[href="#morning-ferry-backup"]').click();
    await expect(page.locator('#morning-ferry-backup')).toBeVisible();
    await expect(page.locator('#morning-ferry-backup')).toContainText('11:56');
    await page.locator('#ferry-guide a[href="#place-tenmonkan"]').click();
    await expect(page.locator('#place-tenmonkan')).toBeVisible();
    await page.locator('#place-tenmonkan a[href="#ferry-guide"]').click();
    await page.locator('#ferry-guide a[href="#place-chuo-storage"]').click();
    await expect(page.locator('#place-chuo-storage')).toBeVisible();
    await page.goto('/day-two.html#place-kirishima-jingu');
    await expect(page.locator('#place-kirishima-jingu .button-link')).toHaveAttribute('href', 'https://www.thepulse-kirishima.com/pdf/bus_schedule.pdf');
    await expect(page.locator('[data-train-buffer]')).toHaveText('32分钟');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test('桌面点击交通后，当前导航保持在交通栏目', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/day-two.html');
  const link = page.locator('.bottom-nav a[href="#transport"]');
  await link.click();
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await expect(page).toHaveURL(/#transport$/);
  await expect(link).toHaveAttribute('aria-current', 'location', { timeout: 1000 });
});

test('真实下载的两天HTML按下载文件名保存后，可以断网往返', async ({ page }, testInfo) => {
  const folder = testInfo.outputPath('downloads');
  await mkdir(folder, { recursive: true });
  const saved = [];
  for (const route of ['/', '/day-two.html']) {
    await page.goto(route);
    const pending = page.waitForEvent('download');
    await page.getByRole('link', { name: '下载离线版 HTML' }).click();
    const download = await pending;
    const path = join(folder, download.suggestedFilename());
    await download.saveAs(path);
    saved.push(path);
  }
  await page.context().setOffline(true);
  await page.goto(pathToFileURL(saved[1]).href);
  await page.getByRole('link', { name: '返回第一天攻略', exact: true }).click();
  await expect(page.locator('#itinerary')).toContainText('福冈', { timeout: 1000 });
  await expect(page.locator('#itinerary')).toContainText('鹿儿岛');
  await page.getByRole('link', { name: '打开第二天攻略：指宿玉手箱至丸尾温泉' }).click();
  await expect(page.locator('#itinerary')).toContainText('丸尾', { timeout: 1000 });
  await page.locator('.bottom-nav a[href="#transport"]').click();
  await expect(page.locator('[data-train-buffer]')).toHaveText('32分钟');
});

for (const width of [320, 390, 430, 1280]) {
  test(`${width}px 第二天全页可读，两方案切换同步余量并保存独立清单`, async ({ page }) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/day-two.html');
    await page.locator('details').evaluateAll(items => items.forEach(item => { item.open = true; }));
    for (const [panel, ids] of [
      ['itinerary', ['itinerary']],
      ['places', ['island', 'places']],
      ['transport', ['transport', 'island-bus', 'jr-guide', 'maruo-bus', 'hotel-arrival', 'fallback']],
      ['checklist', ['checklist']]
    ]) {
      await page.locator(`.bottom-nav a[href="#${panel}"]`).click();
      for (const id of ids) {
        await page.locator(`#${id}`).scrollIntoViewIfNeeded();
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), id).toBe(true);
      }
      if (panel === 'transport') {
        const timetable = page.locator('#route-comparison');
        await expect(timetable).toBeVisible();
        const overhang = await timetable.evaluate(element => element.scrollWidth - element.clientWidth);
        expect(overhang, '两方案时刻表超出阅读区域').toBeLessThanOrEqual(1);
      }
      const clipped = await page.locator('.place-card, .rail-card, .checklist-card, .sources, .island-guide, .day-two-assumption')
        .filter({ visible: true }).evaluateAll(items =>
          items.filter(item => item.scrollWidth > item.clientWidth + 1).map(item => item.className)
        );
      expect(clipped, panel).toEqual([]);
    }
    await page.locator('[data-check="towel"]').check();
    await page.locator('.bottom-nav a[href="#transport"]').click();
    await expect(page.locator('[data-train-departure]')).toHaveText('13:57');
    await expect(page.locator('[data-train-arrival]')).toHaveText('14:43');
    await expect(page.locator('[data-train-buffer]')).toHaveText('32分钟');
    await expect(page.locator('#maruo-bus')).toContainText('15:15');
    await page.reload();
    await expect(page.locator('[data-train-buffer]')).toHaveText('32分钟');
    await page.locator('.bottom-nav a[href="#checklist"]').click();
    await expect(page.locator('[data-check="towel"]')).toBeChecked();
    await expect(page.locator('[data-progress]')).toHaveText('1 / 8');
    expect(errors).toEqual([]);
  });
}

test('手机可在两天之间往返，状态互不覆盖，第二天入口有完整触摸范围', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.locator('[data-mode="late"]').click();
  await page.locator('.bottom-nav a[href="#checklist"]').click();
  await page.locator('[data-check="maps"]').check();
  const dayLink = page.getByRole('link', { name: '打开第二天攻略：指宿玉手箱至丸尾温泉' });
  const box = await dayLink.boundingBox();
  expect(box.width).toBeGreaterThanOrEqual(44);
  expect(box.height).toBeGreaterThanOrEqual(44);
  await dayLink.click();
  await expect(page).toHaveURL(/day-two\.html$/);
  await page.locator('.bottom-nav a[href="#checklist"]').click();
  await page.locator('[data-check="towel"]').check();
  await page.locator('.bottom-nav a[href="#transport"]').click();
  await page.getByRole('link', { name: '返回第一天攻略', exact: true }).click();
  await expect(page.locator('[data-mode="late"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('.bottom-nav a[href="#checklist"]').click();
  await expect(page.locator('[data-check="maps"]')).toBeChecked();
  await dayLink.click();
  await page.locator('.bottom-nav a[href="#checklist"]').click();
  await expect(page.locator('[data-check="towel"]')).toBeChecked();
  await page.locator('.bottom-nav a[href="#transport"]').click();
  await expect(page.locator('[data-train-buffer]')).toHaveText('32分钟');
});

test('第二天单文件断网可看旅行笺、展开玩法、读取固定车次与接送步骤', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.context().setOffline(true);
  await page.goto(new URL('../../dist/day-two.html', import.meta.url).href);
  await expect(page.locator('.travel-note-route svg')).toHaveCount(3);
  await expect(page.locator('.travel-note')).toContainText('丸尾温泉');
  await page.locator('.bottom-nav a[href="#places"]').click();
  await page.locator('.island-options summary').click();
  await expect(page.locator('.island-options dl')).toBeVisible();
  await page.locator('.bottom-nav a[href="#transport"]').click();
  await expect(page.locator('[data-train-buffer]')).toHaveText('32分钟');
  await expect(page.locator('#island-bus')).toContainText('09:56');
  await expect(page.locator('#maruo-bus')).toContainText('预约');
  await page.locator('.bottom-nav a[href="#places"]').click();
  await page.locator('[data-copy]').first().click();
  await expect(page.locator('[data-copy-status]').first()).toContainText(/已复制|长按/);
});

test('320px 放大正文到200%仍可阅读车次与表格，链接保持可触摸', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/day-two.html');
  await page.locator('details').evaluateAll(items => items.forEach(item => { item.open = true; }));
  await page.addStyleTag({ content: '.stop-body, .travel-steps p, .island-guide > p, .section-intro { font-size: 26px; } .day-two-table { font-size: 18px; }' });
  for (const [panel, ids] of [
    ['itinerary', ['itinerary']],
    ['places', ['island']],
    ['transport', ['island-bus', 'jr-guide']],
    ['checklist', ['checklist']]
  ]) {
    await page.locator(`.bottom-nav a[href="#${panel}"]`).click();
    for (const id of ids) {
      await page.locator(`#${id}`).scrollIntoViewIfNeeded();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), id).toBe(true);
    }
    const controls = page.locator('.bottom-nav a, [data-train-option], [data-copy], .button-link, .day-link')
      .filter({ visible: true });
    const undersized = await controls.evaluateAll(elements => elements.filter(element => {
      const { width, height } = element.getBoundingClientRect();
      return width < 44 || height < 44;
    }).map(element => element.getAttribute('aria-label') || element.textContent.trim()));
    expect(undersized, panel).toEqual([]);
    if (panel === 'places') {
      await expect(page.locator('#places .button-link').filter({ visible: true })).not.toHaveCount(0);
    }
    await expect(page.locator('.day-link').filter({ visible: true })).not.toHaveCount(0);
  }
  const download = page.getByRole('link', { name: '下载离线版 HTML' });
  await download.click({ trial: true });
});

test('JS关闭时交通正文和备用方案可见，原生导航与展开仍可用', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.goto('http://127.0.0.1:4173/day-two.html');
  await page.locator('.bottom-nav a[href="#transport"]').click();
  await expect(page.locator('#maruo-bus .travel-steps')).toBeVisible();
  await expect(page.locator('#fallback')).toContainText('13:57');
  await expect(page.locator('[data-train-option]')).toHaveCount(2);
  await page.locator('.bottom-nav a[href="#places"]').click();
  await page.locator('.island-options summary').click();
  await expect(page.locator('.island-options dl')).toBeVisible();
  await context.close();
});

test('键盘可展开交通、读取主线，从地点栏可阅读保留原锚点的列车体验', async ({ page }) => {
  await page.goto('/day-two.html');
  await page.locator('.bottom-nav a[href="#transport"]').click();
  await page.locator('.bottom-nav a[href="#transport"]').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-train-buffer]')).toHaveText('32分钟');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-train-buffer]')).toHaveText('32分钟');
  await page.locator('.bottom-nav a[href="#places"]').click();
  await expect(page).toHaveURL(/#places$/);
  await expect(page.locator('.bottom-nav a[href="#places"]')).toHaveAttribute('aria-current', 'location');
  await expect(page.locator('#island')).toBeVisible();
});

 test('点击JR神宫站主按钮确实打开指定PDF新页，并标明参考用途', async ({ page, context }) => {
  const pdf = 'https://www.thepulse-kirishima.com/pdf/bus_schedule.pdf';
  await context.route(pdf, route => route.fulfill({ contentType: 'text/html', body: '<p>PDF reference target</p>' }));
  await page.goto('/day-two.html#place-kirishima-jingu');
  await expect(page.locator('#place-kirishima-jingu')).toContainText('另一家酒店');
  const popupPromise = page.waitForEvent('popup');
  await page.locator('#place-kirishima-jingu .button-link').click();
  const popup = await popupPromise;
  await expect(popup).toHaveURL(pdf);
  await popup.close();
});
