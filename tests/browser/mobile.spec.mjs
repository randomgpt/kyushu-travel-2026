import { test, expect } from '@playwright/test';

for (const width of [375, 390, 430]) {
  test(`${width}px 手机首屏标题紧凑，照片不被松散文字推离首屏`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/');
    const layout = await page.evaluate(() => {
      const title = document.querySelector('#hero-title');
      const style = getComputedStyle(title);
      return {
        titleHeight: title.getBoundingClientRect().height,
        fontSize: parseFloat(style.fontSize),
        letterSpacing: parseFloat(style.letterSpacing) || 0,
        photoTop: document.querySelector('.photo-collage').getBoundingClientRect().top
      };
    });
    expect(layout.titleHeight / layout.fontSize).toBeLessThanOrEqual(2.85);
    expect(layout.letterSpacing / layout.fontSize).toBeLessThanOrEqual(.03);
    expect(layout.photoTop).toBeLessThanOrEqual(320);
  });
}

test('离线打开下载的 HTML 仍能显示所有照片并切换路线', async ({ page }) => {
  await page.context().setOffline(true);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(new URL('../../dist/index.html', import.meta.url).href);
  await expect(page.locator('.photo-collage img')).toHaveCount(3);
  expect(await page.locator('.photo-collage img').evaluateAll(images => images.every(image => image.complete && image.naturalWidth > 0))).toBe(true);
  expect(await page.locator('.photo-collage img').evaluateAll(images => images.every(image =>
    Number(image.getAttribute('width')) === image.naturalWidth && Number(image.getAttribute('height')) === image.naturalHeight
  ))).toBe(true);
  await page.locator('[data-mode="late"]').click();
  await expect(page.locator('[data-stop="tenmonkan"] .stop-number')).toHaveText('06');
  await expect(page.locator('[data-route="late"]')).toBeVisible();
});

test('手机正文放大后仍能完整阅读且不横向溢出', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto('/');
  await page.addStyleTag({ content: '.stop-body, .hero-description, .stop summary p { font-size: 20px; }' });
  await page.locator('#stop-senganen').scrollIntoViewIfNeeded();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await expect(page.locator('#stop-senganen .stop-body')).toBeVisible();
});

for (const width of [320, 390, 620, 1280]) {
  test(`${width}px 宽度无横向溢出，路线切换与清单持久化可用`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('/');
    await expect(page.locator('#hero-title')).toHaveText('福冈抵达，鹿儿岛见。');
    await expect(page.locator('[data-route="normal"]')).toBeVisible();
    expect(await page.locator('.photo-collage img').evaluateAll(images => images.every(image => image.complete && image.naturalWidth > 0))).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    if (width === 390) await page.screenshot({ path: 'test-results/mobile-preview.png', fullPage: true });
    await page.getByRole('button', { name: '晚到备选', exact: true }).click();
    await expect(page.locator('[data-route="late"]')).toBeVisible();
    await expect(page.locator('[data-route="normal"]')).toBeHidden();
    await expect(page.locator('[data-stop="tenmonkan"] .stop-number')).toHaveText('06');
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
