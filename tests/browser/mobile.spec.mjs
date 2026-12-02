import { test, expect } from '@playwright/test';

for (const width of [320, 390]) {
  test(`${width}px 交通导航可在页面内读完两段中文操作并展开巴士备选`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await page.locator('.bottom-nav a[href="#transport"]').click();
    await page.locator('.transport-jumps a[href="#airport-to-hakata"]').click();
    await expect(page.locator('#airport-to-hakata > .travel-steps')).toBeVisible();
    await page.locator('#airport-bus summary').click();
    await expect(page.locator('#airport-bus .travel-steps')).toBeVisible();
    await page.locator('.transport-jumps a[href="#hakata-to-kagoshima"]').click();
    await expect(page.locator('#hakata-to-kagoshima .travel-steps')).toBeVisible();
    await expect(page.locator('#hakata-to-kagoshima')).toContainText('QR-Ticket');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test('下载的单文件断网时仍能展开交通步骤，官方外链不承担基础说明', async ({ page }) => {
  await page.context().setOffline(true);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(new URL('../../dist/index.html', import.meta.url).href);
  await expect(page.locator('#airport-to-hakata')).toContainText('¥260');
  await page.locator('#airport-bus summary').click();
  await expect(page.locator('#airport-bus .travel-steps')).toBeVisible();
  await expect(page.locator('#hakata-to-kagoshima')).toContainText('站台');
  await expect(page.locator('#before-travel')).toContainText('优惠码');
});

test('320px 将行程标签和车次文字放大至200%后仍不相交或越界', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto('/');
  await page.locator('.time, .time > span:not(.stop-number), .stop-category, .train-times time, .train-duration').evaluateAll(elements => {
    const sizes = elements.map(element => parseFloat(getComputedStyle(element).fontSize));
    elements.forEach((element, index) => { element.style.fontSize = `${sizes[index] * 2}px`; });
  });
  const problems = await page.evaluate(() => {
    const intersects = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
    const problems = [];
    document.querySelectorAll('.stop').forEach(stop => {
      if (!stop.offsetWidth) return;
      if (intersects(stop.querySelector('.time').getBoundingClientRect(), stop.querySelector('.stop-category').getBoundingClientRect())) problems.push(stop.id);
    });
    document.querySelectorAll('.train-times').forEach((row, index) => {
      const parent = row.getBoundingClientRect();
      const children = [...row.children].map(child => {
        const range = document.createRange();
        range.selectNodeContents(child);
        return range.getBoundingClientRect();
      });
      if (children.some(rect => rect.left < parent.left - 1 || rect.right > parent.right + 1)) problems.push(`train-${index}-bounds`);
      if (children.some((a, i) => children.some((b, j) => j > i && intersects(a, b)))) problems.push(`train-${index}-overlap`);
    });
    return problems;
  });
  expect(problems).toEqual([]);
});

test('手机资料链接、页头和下载入口有完整触摸区域', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.locator('.sources').evaluate(element => { element.open = true; });
  for (const selector of ['.brand', '.sources a', '.site-footer a']) {
    const boxes = await page.locator(selector).evaluateAll(elements => elements.map(element => ({ width: element.getBoundingClientRect().width, height: element.getBoundingClientRect().height })));
    for (const box of boxes) { expect(box.width, selector).toBeGreaterThanOrEqual(44); expect(box.height, selector).toBeGreaterThanOrEqual(44); }
  }
});

for (const width of [375, 390, 430]) {
  test(`${width}px 下方地点卡单列、行程时间横排，正文获得完整阅读宽度`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/');
    const cards = await page.locator('.place-card').evaluateAll(cards => cards.map(card => {
      const rect = card.getBoundingClientRect();
      return { top: rect.top, left: rect.left, width: rect.width };
    }));
    expect(cards[0].width).toBeGreaterThanOrEqual(width - 52);
    expect(cards[1].top).toBeGreaterThan(cards[0].top);
    expect(cards[1].left).toBe(cards[0].left);
    const time = await page.locator('[data-stop="shinkansen"] .time').boundingBox();
    expect(time.height).toBeLessThanOrEqual(28);
    const body = await page.locator('[data-stop="shinkansen"] .stop-body').boundingBox();
    expect(body.width).toBeGreaterThanOrEqual(width - 84);
    const offsets = await page.locator('.train-times').evaluateAll(rows => rows.map(row => {
      const parent = row.getBoundingClientRect();
      const duration = row.querySelector('.train-duration').getBoundingClientRect();
      return Math.abs(duration.left + duration.width / 2 - parent.left - parent.width / 2);
    }));
    for (const offset of offsets) expect(offset).toBeLessThanOrEqual(1);
  });
}

for (const width of [320, 390]) {
  test(`${width}px 全页展开后各区内容和页尾可读可操作`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await page.locator('details').evaluateAll(details => details.forEach(detail => { detail.open = true; }));
    for (const id of ['itinerary', 'places', 'transport', 'checklist', 'budget']) {
      await page.locator(`#${id}`).scrollIntoViewIfNeeded();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
    const clipped = await page.locator('.place-card, .rail-card, .checklist-card, .budget-list, .sources').evaluateAll(elements =>
      elements.filter(element => element.scrollWidth > element.clientWidth + 1).map(element => element.className)
    );
    expect(clipped).toEqual([]);
    const download = page.getByRole('link', { name: '下载离线版 HTML' });
    await download.scrollIntoViewIfNeeded();
    await expect(download).toBeInViewport();
    const box = await download.boundingBox();
    const nav = await page.locator('.bottom-nav').boundingBox();
    expect(box.y + box.height).toBeLessThanOrEqual(nav.y);
  });
}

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
