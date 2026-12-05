import { test, expect } from '@playwright/test';

for (const file of ['day-four', 'day-five']) {
  for (const width of [320, 390, 430, 1280]) {
    test(`${file} ${width}px 四栏可操作、无溢出、清单刷新保留`, async ({ page }) => {
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.setViewportSize({ width, height: 844 });
      await page.goto(`/${file}.html`);
      for (const panel of ['itinerary', 'transport', 'places', 'checklist']) {
        await page.locator(`.bottom-nav a[href="#${panel}"]`).click();
        await expect(page.locator(`[data-guide-panel="${panel}"]`)).toBeVisible();
        await page.locator(`[data-guide-panel="${panel}"] details`).evaluateAll(items => items.forEach(item => { item.open = true; }));
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), panel).toBe(true);
        const clipped = await page.locator(`[data-guide-panel="${panel}"] .travel-panel, [data-guide-panel="${panel}"] .place-card`)
          .evaluateAll(items => items.filter(item => item.scrollWidth > item.clientWidth + 1).map(item => item.id));
        expect(clipped).toEqual([]);
      }
      await page.locator('[data-check]').first().check();
      await expect(page.locator('[data-progress]')).toHaveText(/^1 \/ /);
      await page.reload();
      await expect(page.locator('[data-check]').first()).toBeChecked();
      expect(errors).toEqual([]);
    });
  }

  test(`${file} 离线单文件仍可切换深链、复制日文和勾选`, async ({ page }) => {
    await page.context().setOffline(true);
    await page.goto(new URL(`../../dist/${file}.html#transport`, import.meta.url).href);
    await page.locator('#transport a[href^="#place-"]').first().click();
    await expect(page.locator('[data-guide-panel="places"]')).toBeVisible();
    await page.locator('[data-copy]').first().click();
    await expect(page.locator('[data-copy-status]').first()).toContainText(/已复制|长按/);
    await page.locator('.bottom-nav a[href="#checklist"]').click();
    await page.locator('[data-check]').first().check();
    await expect(page.locator('[data-progress]')).toHaveText(/^1 \/ /);
  });

  test(`${file} 无JS仍能读交通、导航与预约提醒`, async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    await page.goto(`http://127.0.0.1:4173/${file}.html`);
    await page.locator('.bottom-nav a[href="#transport"]').click();
    await expect(page.locator('#transport .travel-steps').first()).toBeVisible();
    await page.locator('.bottom-nav a[href="#places"]').click();
    await expect(page.locator('[data-place]').first()).toBeVisible();
    await expect(page.locator('[data-copy]').first()).toBeHidden();
    await page.locator('.bottom-nav a[href="#checklist"]').click();
    await expect(page.locator('[data-guide-progress]')).toBeHidden();
    await expect(page.locator('[data-storage-note]')).toContainText('未启用时不保存');
    await page.locator('[data-check]').first().check();
    await expect(page.locator('[data-check]').first()).toBeChecked();
    await context.close();
  });
}

test('总览到第四第五天，再返回第三天，清单互不污染', async ({ page }) => {
  await page.goto('/overview.html');
  await page.locator('.guide-card[href="./day-four.html"]').click();
  await page.locator('a[href="#seat-reservation"]').first().click();
  await expect(page.locator('#seat-reservation')).toBeVisible();
  await page.locator('.bottom-nav a[href="#checklist"]').click();
  await page.locator('[data-check="reservation"]').check();
  await page.locator('.day-navigation [rel="next"]').click();
  await expect(page).toHaveURL(/day-five.html$/);
  await page.locator('.bottom-nav a[href="#checklist"]').click();
  await expect(page.locator('[data-progress]')).toHaveText(/^0 \/ /);
  await page.locator('[data-check="boat"]').check();
  await page.locator('.day-navigation [rel="prev"]').click();
  await page.locator('.bottom-nav a[href="#checklist"]').click();
  await expect(page.locator('[data-check="reservation"]')).toBeChecked();
  await page.locator('.day-navigation [rel="prev"]').click();
  await expect(page).toHaveURL(/day-three.html$/);
});

test('第四天海岸步骤、四个地点入口及步行导航在手机上可用', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/day-four.html#coast-walk');
  await expect(page.locator('[data-guide-panel="transport"]')).toBeVisible();
  const walk = new URL(await page.locator('[data-walk-map]').getAttribute('href'));
  expect(walk.searchParams.get('travelmode')).toBe('walking');
  for (const id of ['place-phoenix', 'place-horikiri']) {
    await page.locator(`#coast-walk a[href="#${id}"]`).click();
    await expect(page.locator(`#${id}`)).toBeVisible();
    await expect(page.locator(`#${id} [data-copy]`)).toBeVisible();
    await page.locator(`#${id} a[href="#coast-walk"]`).click();
  }
  await page.goto('/day-four.html#place-phoenix-bus');
  await expect(page.locator('#place-phoenix-bus')).toBeVisible();
  await page.locator('#place-phoenix-bus a[href="#udo-return"]').click();
  await expect(page.locator('#udo-return')).toBeVisible();
  await page.goto('/day-four.html#place-horikiri-bus');
  await page.locator('#place-horikiri-bus a[href="#horikiri-aoshima"]').click();
  await expect(page.locator('#horikiri-aoshima')).toBeVisible();
  await expect(page.locator('#horikiri-aoshima')).toContainText('15:55');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
