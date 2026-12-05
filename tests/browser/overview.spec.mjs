import { test, expect } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

for (const width of [320, 390, 1280]) {
  test(`${width}px 每日图标在右上角，底部日期说明醒目且卡片空白处可进入攻略`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    for (const [href, icon, label] of [
      ['./index.html', 'shimazu', '第一天-周日'],
      ['./day-two.html', 'sakurajima', '第二天-周一'],
      ['./day-three.html', 'kirishima', '第三天-周二'],
      ['./day-four.html', 'udo', '第四天-周三'],
      ['./day-five.html', 'kagura', '第五天-周四']
    ]) {
      await page.goto('/overview.html');
      const card = page.locator(`.guide-card[href="${href}"]`);
      await card.scrollIntoViewIfNeeded();
      await expect(card.locator('[data-day-icon]')).toHaveAttribute('data-day-icon', icon);
      await expect(card.locator('.guide-bottom')).toHaveText(label);
      const layout = await card.evaluate(card => {
        const box = card.getBoundingClientRect();
        const icon = card.querySelector('[data-day-icon]').getBoundingClientRect();
        const date = card.querySelector('.guide-date').getBoundingClientRect();
        const title = card.querySelector('h3').getBoundingClientRect();
        return {
          iconRight: icon.right - box.left,
          cardWidth: box.width,
          iconTop: icon.top,
          titleBottom: title.bottom,
          dateRight: date.right,
          iconLeft: icon.left,
          footerSize: parseFloat(getComputedStyle(card.querySelector('.guide-bottom')).fontSize),
          clipped: card.scrollWidth > card.clientWidth + 1
        };
      });
      expect(layout.iconRight).toBeGreaterThan(layout.cardWidth / 2);
      expect(layout.iconTop).toBeLessThan(layout.titleBottom);
      expect(layout.dateRight).toBeLessThanOrEqual(layout.iconLeft);
      expect(layout.footerSize).toBeGreaterThanOrEqual(15);
      expect(layout.clipped).toBe(false);
      const box = await card.boundingBox();
      await card.click({ position: { x: box.width - 8, y: box.height - 8 } });
      await expect(page).toHaveURL(new RegExp(href.slice(2).replace('.', '\\.') + '$'));
    }
    await page.goto('/overview.html');
    await page.locator('.guide-card').first().focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/index\.html$/);
  });
}

for (const width of [320, 390, 1280]) {
  test(`${width}px 七县封面完整显示，手机不裁掉两侧景物`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/overview.html');
    const img = page.locator('.overview-photo img');
    await img.evaluate(image => image.decode());
    const picture = await img.evaluate(image => {
      const box = image.getBoundingClientRect();
      return { native: image.naturalWidth / image.naturalHeight, displayed: box.width / box.height };
    });
    expect(picture.native).toBeCloseTo(2, 2);
    expect(picture.displayed).toBeCloseTo(picture.native, 2);
    await expect(img).toHaveAttribute('alt', /熊本熊/);
    await expect(img).toHaveAttribute('alt', /向导/);
    await expect(img).toHaveAttribute('alt', /观光列车/);
    await expect(img).toHaveAttribute('alt', /神宫/);
    await expect(img).not.toHaveAttribute('alt', /蛋糕|芒果/);
    for (const prefecture of ['福冈', '佐贺', '长崎', '熊本', '大分', '宫崎', '鹿儿岛']) {
      await expect(img).toHaveAttribute('alt', new RegExp(prefecture));
    }
    await expect(page.locator('.overview-photo figcaption, .overview-credits, .overview-save')).toHaveCount(0);
  });
}

for (const width of [320, 390, 1280]) {
  test(`${width}px 总览到每日往返，页头不溢出且入口可触摸`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/overview.html');
    await expect(page.locator('[data-day]')).toHaveCount(9);
    await expect(page.locator('.guide-card')).toHaveCount(5);
    for (const href of ['./index.html', './day-two.html', './day-three.html', './day-four.html', './day-five.html']) {
      await page.locator(`.guide-card[href="${href}"]`).click();
      const back = page.locator('.site-header a[href="./overview.html"]');
      await expect(back).toBeVisible();
      const box = await back.boundingBox();
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      const overlap = await page.locator('.site-header a').evaluateAll(items => {
        const boxes = items.map(item => item.getBoundingClientRect()).filter(box => box.width && box.height);
        return boxes.some((a, i) => boxes.some((b, j) => i < j && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom));
      });
      expect(overlap).toBe(false);
      await back.click();
      await expect(page).toHaveURL(/overview\.html$/);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(await page.locator('.overview-photo img').evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
  });
}

test('总览及三天按实际文件名下载后，断网可往返且保留每日清单', async ({ page }, testInfo) => {
  const folder = testInfo.outputPath('downloads');
  await mkdir(folder, { recursive: true });
  for (const route of ['overview.html', 'index.html', 'day-two.html', 'day-three.html']) {
    await page.goto('/' + route);
    const pending = page.waitForEvent('download');
    await page.getByRole('link', { name: '下载离线版 HTML' }).click();
    const download = await pending;
    await download.saveAs(join(folder, download.suggestedFilename()));
  }
  await page.context().setOffline(true);
  await page.goto(pathToFileURL(join(folder, 'overview.html')).href);
  await page.locator('.guide-card[href="./day-two.html"]').click();
  await page.locator('.bottom-nav a[href="#checklist"]').click();
  await page.locator('[data-check="towel"]').check();
  await page.locator('.site-header a[href="./overview.html"]').click();
  await page.locator('.guide-card[href="./index.html"]').click();
  await expect(page.locator('#itinerary')).toContainText('福冈');
  await expect(page.locator('#itinerary')).toContainText('鹿儿岛');
  await page.locator('.site-header a[href="./overview.html"]').click();
  await page.locator('.guide-card[href="./day-two.html"]').click();
  await page.locator('.bottom-nav a[href="#checklist"]').click();
  await expect(page.locator('[data-check="towel"]')).toBeChecked();
  await page.locator('.site-header a[href="./overview.html"]').click();
  await page.locator('.guide-card[href="./day-three.html"]').click();
  await page.locator('.bottom-nav a[href="#checklist"]').click();
  await page.locator('[data-check="pass"]').check();
  await page.reload();
  await expect(page.locator('[data-check="pass"]')).toBeChecked();
});

test('关闭JS时总览仍可进入每日攻略', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.goto('http://127.0.0.1:4173/overview.html');
  await page.locator('.guide-card[href="./day-two.html"]').click();
  await expect(page.locator('#itinerary')).toContainText('丸尾');
  await context.close();
});
