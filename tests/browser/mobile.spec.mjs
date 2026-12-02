import { test, expect } from '@playwright/test';

for (const width of [320, 390, 620, 1280]) {
  test(`${width}px 宽度无横向溢出，路线切换与清单持久化可用`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('/');
    await expect(page.getByRole('heading', { name: '一路向南， 去鹿儿岛。' })).toBeVisible();
    await expect(page.locator('[data-route="normal"]')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    if (width === 390) await page.screenshot({ path: 'test-results/mobile-preview.png', fullPage: true });
    await page.getByRole('button', { name: '晚到备选', exact: true }).click();
    await expect(page.locator('[data-route="late"]')).toBeVisible();
    await expect(page.locator('[data-route="normal"]')).toBeHidden();
    await page.locator('[data-check="hotel"]').check();
    await expect(page.locator('[data-progress]')).toHaveText('1 / 6');
    await page.reload();
    await expect(page.locator('[data-check="hotel"]')).toBeChecked();
    await expect(page.locator('[data-route="late"]')).toBeVisible();
    await page.locator('[data-mode="normal"]').focus();
    await page.keyboard.press('Space');
    await expect(page.locator('[data-route="normal"]')).toBeVisible();
    await page.locator('.bottom-nav a[href="#places"]').click();
    await expect(page).toHaveURL(/#places$/);
    await expect(page.locator('#places h2')).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    expect(errors).toEqual([]);
  });
}

test('320px 下主要控件保持可触摸，reduced motion 不使用平滑滚动', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  for (const selector of ['[data-mode="late"]', '.bottom-nav a', '.button-link', '.copy-button']) {
    const boxes = await page.locator(selector).evaluateAll(elements => elements.map(element => ({
      width: element.getBoundingClientRect().width,
      height: element.getBoundingClientRect().height
    })));
    for (const box of boxes) { expect(box.width).toBeGreaterThanOrEqual(44); expect(box.height).toBeGreaterThanOrEqual(44); }
  }
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).toBe('auto');
});
