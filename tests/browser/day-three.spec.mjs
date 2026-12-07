import { test, expect } from '@playwright/test';

test('手机双方案在各栏目都可切换，时间与确认同步且刷新保留', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/day-three.html#checklist');
  await page.locator('[data-check="community-bus"]').check();
  await page.locator('[data-check="afternoon-transfer"]').check();
  await page.locator('[data-check="running"]').check();
  await page.locator('[data-day-three-option="early"]').click();
  await expect(page.locator('[data-check="community-bus"]')).toBeChecked();
  await expect(page.locator('[data-check="afternoon-transfer"]')).not.toBeChecked();
  await expect(page.locator('[data-check="running"]')).not.toBeChecked();
  await expect(page.locator('[data-progress]')).toHaveText('1 / 9');
  for (const [panel, id, text] of [
    ['itinerary', 'stop-jr', '16:08'], ['transport', 'to-miyazaki', '6880M'],
    ['places', 'place-miyazaki', '17:13'], ['checklist', 'checklist', '16:08']
  ]) {
    await page.locator(`.bottom-nav a[href="#${panel}"]`).click();
    await expect(page.locator(`#${id}`)).toContainText(text);
    await expect(page.locator('[data-day-three-option="early"]')).toBeVisible();
  }
  await page.reload();
  await expect(page.locator('[data-day-three-option="early"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-check="community-bus"]')).toBeChecked();
  await page.locator('[data-day-three-option="relaxed"]').click();
  await expect(page.locator('[data-guide-panel="checklist"]')).toBeVisible();
  await expect(page.locator('#checklist')).toContainText('18:24普通6884M');
  await page.reload();
  await expect(page.locator('[data-day-three-option="relaxed"]')).toHaveAttribute('aria-pressed', 'true');
  expect(errors).toEqual([]);
});

test('320px离线HTML切换不溢出，提前方案清楚说明只在入口短停', async ({ page, context }) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await context.setOffline(true);
  await page.goto(new URL('../../dist/day-three.html', import.meta.url).href);
  await expect(page.locator('[data-day-three-option="relaxed"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[data-day-three-option="early"]').click();
  await expect(page.locator('.day-three-route-note')).toContainText('不深入本殿');
  for (const panel of ['itinerary', 'transport', 'places', 'checklist']) {
    await page.locator(`.bottom-nav a[href="#${panel}"]`).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), panel).toBe(true);
    await expect(page.locator(`[data-guide-panel="${panel}"]`)).not.toContainText('18:24');
  }
  for (const button of await page.locator('[data-day-three-option]').all()) {
    const box = await button.boundingBox();
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
  await page.locator('[data-day-three-option="relaxed"]').click();
  await page.locator('.bottom-nav a[href="#transport"]').click();
  await expect(page.locator('#to-miyazaki')).toContainText('68分钟');
});

test('地点按钮弹出导航时保留正确站点ID，原攻略仍停留在地点栏', async ({ page, context }) => {
  await context.route('https://www.google.com/**', route => route.fulfill({ contentType: 'text/html', body: '<title>导航出口检查</title>' }));
  await page.goto('/day-three.html#places');
  for (const [id, placeId] of [
    ['place-shrine-bus', 'ChIJXV2l1PsbPzURFVzqBrJtTP8'],
    ['place-miyazaki', 'ChIJk1CxxVy3ODURccuxu1hoxa8']
  ]) {
    const opened = page.waitForEvent('popup');
    await page.locator(`#${id} .button-link[href*="query_place_id="]`).click();
    const popup = await opened;
    await popup.waitForLoadState('domcontentloaded');
    expect(new URL(popup.url()).searchParams.get('query_place_id')).toBe(placeId);
    await expect(page.locator('[data-guide-panel="places"]')).toBeVisible();
    await popup.close();
  }
});

test('手机返程步骤直达站牌定位卡，断网仍能查看候车方向与时刻', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/day-three.html#farm-return');
  await page.locator('#farm-return a[href="#place-farm-bus"]').click();
  await expect(page.locator('.bottom-nav a[href="#places"]')).toHaveAttribute('aria-current', 'location');
  const card = page.locator('#place-farm-bus');
  await expect(card).toBeVisible();
  await expect(card).toContainText('13:09');
  await expect(card).toContainText('12:55');
  await expect(card.locator('[data-stop-map]')).toHaveAttribute('href', /query=31\.844468,130\.876844/);
  for (const action of await card.locator('.button-link, .copy-button').all()) {
    const box = await action.boundingBox();
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
  await page.context().setOffline(true);
  await page.goto(new URL('../../dist/day-three.html#place-farm-bus', import.meta.url).href);
  await expect(card).toBeVisible();
  await expect(card).toContainText('霧島神宮');
  await expect(card.locator('[lang="ja"]')).toContainText('高千穂牧場');
});

for (const width of [320, 390, 430, 1280]) {
  test(`${width}px 第三天四栏目无横向溢出、详情可展开且清单刷新保留`, async ({ page }) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/day-three.html');
    for (const panel of ['itinerary', 'transport', 'places', 'checklist']) {
      await page.locator(`.bottom-nav a[href="#${panel}"]`).click();
      await expect(page.locator(`[data-guide-panel="${panel}"]`)).toBeVisible();
      await page.locator(`[data-guide-panel="${panel}"] details`).evaluateAll(items => items.forEach(item => { item.open = true; }));
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), panel).toBe(true);
      const clipped = await page.locator(`[data-guide-panel="${panel}"] .travel-panel, [data-guide-panel="${panel}"] .place-card`)
        .evaluateAll(items => items.filter(item => item.scrollWidth > item.clientWidth + 1).map(item => item.id));
      expect(clipped).toEqual([]);
      const small = await page.locator('.bottom-nav a, .site-header a, .button-link, button[data-copy]').filter({ visible: true })
        .evaluateAll(items => items.filter(item => { const box = item.getBoundingClientRect(); return box.width < 44 || box.height < 44; }).map(item => item.textContent));
      expect(small).toEqual([]);
    }
    await page.locator('[data-check="pass"]').check();
    await expect(page.locator('[data-progress]')).toHaveText('1 / 9');
    await page.reload();
    await expect(page.locator('[data-check="pass"]')).toBeChecked();
    expect(errors).toEqual([]);
  });
}

test('第三天可从总览与第二天进入，返回后保留第二天车次和清单', async ({ page }) => {
  await page.goto('/day-two.html#transport');
  await expect(page.locator('[data-train-departure]')).toHaveText('13:57');
  await page.locator('.bottom-nav a[href="#checklist"]').click();
  await page.locator('[data-check="towel"]').check();
  await page.locator('.site-header').getByRole('link', { name: '打开第三天攻略：雾岛至宫崎' }).click();
  await expect(page).toHaveURL(/day-three.html$/);
  await page.locator('.bottom-nav a[href="#checklist"]').click();
  await page.locator('[data-check="pass"]').check();
  await page.getByRole('link', { name: '返回第二天攻略', exact: true }).click();
  await page.locator('.bottom-nav a[href="#transport"]').click();
  await expect(page.locator('[data-train-buffer]')).toHaveText('32分钟');
  await page.locator('.bottom-nav a[href="#checklist"]').click();
  await expect(page.locator('[data-check="towel"]')).toBeChecked();
  await page.locator('.site-header a[href="./overview.html"]').click();
  await page.locator('.guide-card[href="./day-three.html"]').click();
  await page.locator('.bottom-nav a[href="#checklist"]').click();
  await expect(page.locator('[data-check="pass"]')).toBeChecked();
});

test('第三天断网单文件仍能查看交通、跨栏目深链和复制失败提示', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.context().setOffline(true);
  await page.goto(new URL('../../dist/day-three.html', import.meta.url).href);
  await page.locator('#stop-return a[href="#farm-return"]').click();
  await expect(page.locator('#farm-return')).toBeVisible();
  await expect(page.locator('#farm-return')).toContainText('13:09');
  await page.locator('.bottom-nav a[href="#places"]').click();
  await page.locator('[data-copy]').first().click();
  await expect(page.locator('[data-copy-status]').first()).toContainText(/已复制|长按/);
  await page.locator('.bottom-nav a[href="#checklist"]').click();
  await page.locator('[data-check="community-bus"]').check();
  await expect(page.locator('[data-progress]')).toHaveText('1 / 9');
});

test('第三天320px正文放大仍可读五段交通与寄存信息', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto('/day-three.html#transport');
  await page.addStyleTag({ content: '.travel-steps p, .stop-body, .place-card p { font-size: 28px; } .connection-table { font-size: 18px; }' });
  for (const id of ['bus-payment-guide', 'morning-shuttle', 'baggage-guide', 'community-bus-guide', 'farm-return', 'to-miyakonojo', 'to-miyazaki']) {
    await page.locator(`#${id}`).scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), id).toBe(true);
  }
});

test('禁用JS后行程、交通、地点、清单均可阅读且原生折叠可用', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.goto('http://127.0.0.1:4173/day-three.html');
  await page.locator('.bottom-nav a[href="#transport"]').click();
  await expect(page.locator('#baggage-guide .travel-steps')).toBeVisible();
  await expect(page.locator('#to-miyazaki')).toContainText('6884M');
  await page.locator('.bottom-nav a[href="#places"]').click();
  await expect(page.locator('#place-baggage')).toBeVisible();
  await expect(page.locator('[data-copy]').first()).toBeHidden();
  await page.locator('.bottom-nav a[href="#itinerary"]').click();
  const details = page.locator('#stop-shrine details');
  await details.locator('summary').click();
  await expect(details.locator('.stop-body')).toBeHidden();
  await context.close();
});

test('手机09:44候车指引可进入站点地图，离线可继续读都城换乘', async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/day-three.html');
  await page.locator('#stop-community a[href="#community-bus-guide"]').click();
  await expect(page.locator('#community-bus-guide')).toBeVisible();
  await page.locator('#community-bus-guide a[href="#place-shrine-bus"]').click();
  await expect(page.locator('#place-shrine-bus')).toContainText('あかまつ荘');
  await context.route('https://www.google.com/**', route => route.fulfill({ contentType: 'text/html', body: '<title>导航出口检查</title>' }));
  for (const [id, query] of [['place-royal', '31.844507,130.873656'], ['place-miyakonojo', '31.736169,131.074720']]) {
    const opened = page.waitForEvent('popup');
    await page.locator(`#${id} [data-stop-map]`).click();
    const popup = await opened;
    await popup.waitForLoadState('domcontentloaded');
    expect(new URL(popup.url()).searchParams.get('query')).toBe(query);
    await popup.close();
  }
  await page.locator('.bottom-nav a[href="#checklist"]').click();
  await page.locator('[data-check="community-bus"]').check();
  await page.reload();
  await expect(page.locator('[data-check="community-bus"]')).toBeChecked();
  await context.setOffline(true);
  await page.goto(new URL('../../dist/day-three.html#community-bus-guide', import.meta.url).href);
  await expect(page.locator('#community-bus-guide')).toContainText('环形广场');
  await page.locator('#community-bus-guide a[href="#place-shrine-bus"]').click();
  await expect(page.locator('#place-shrine-bus')).toBeVisible();
  await page.goto(new URL('../../dist/day-three.html#to-miyazaki', import.meta.url).href);
  await expect(page.locator('#to-miyazaki')).toContainText('68分钟');
  await expect(page.locator('#to-miyazaki')).toContainText('6884M');
});
