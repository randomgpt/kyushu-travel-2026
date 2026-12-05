import { test, expect } from '@playwright/test';

test('机场直达巴士、博多下车与兑换地点可离线往返，清单保持独立', async ({ page }) => {
  await page.context().setOffline(true);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(new URL('../../dist/index.html', import.meta.url).href);
  await page.locator('#stop-airport summary').click();
  await page.locator('#stop-airport a[href="#airport-to-hakata"]').click();
  await expect(page.locator('#airport-to-hakata')).toContainText('¥380');
  await page.locator('#airport-to-hakata a[href="#place-airport-bus"]').click();
  await expect(page.locator('#place-airport-bus')).toBeVisible();
  await expect(page.locator('#place-airport-bus .button-link')).toHaveAttribute('href', 'https://www.fukuoka-airport.jp/assets/access/img/zh/bus_int_all.svg');
  await page.locator('#place-airport-bus a[href="#airport-to-hakata"]').click();
  await page.locator('#airport-to-hakata a[href="#railpass-exchange"]').click();
  await page.locator('#railpass-exchange a[href="#place-hakata-arrival"]').click();
  await expect(page.locator('#place-hakata-arrival')).toContainText('筑紫口');
  await page.locator('#place-hakata-arrival a[href="#railpass-exchange"]').click();
  await expect(page.locator('#hakata-pass-counter')).toContainText('普通JR线中央检票口');
  await page.locator('#hakata-pass-counter a[href="#place-pass-hakata"]').click();
  await expect(page.locator('#place-pass-hakata')).toBeVisible();
  await expect(page.locator('#hakata-counter-map')).toBeVisible();
  await expect(page.locator('#place-pass-hakata .station-directions')).toContainText('左侧');
  await page.locator('#place-pass-hakata a[href="#hakata-to-kagoshima"]').click();
  await expect(page.locator('#hakata-to-kagoshima')).toContainText('实体Pass');
  await page.locator('.bottom-nav a[href="#checklist"]').click();
  await page.locator('[data-check="railpass"]').check();
  await page.locator('[data-check="reservation"]').check();
  await page.reload();
  await expect(page.locator('[data-check="railpass"]')).toBeChecked();
  await expect(page.locator('[data-check="reservation"]')).toBeChecked();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

for (const width of [320, 390]) {
  test(`${width}px 博多窗口地点直接显示中文路线图与三步走法`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/index.html#place-pass-hakata');
    await expect(page.locator('#hakata-counter-map svg')).toBeVisible();
    await expect(page.locator('#place-pass-hakata .station-directions > li')).toHaveCount(3);
    await expect(page.locator('#place-pass-hakata .station-directions')).toContainText('博多口');
    const map = await page.locator('#hakata-counter-map svg').boundingBox();
    const card = await page.locator('#place-pass-hakata').boundingBox();
    expect(map.x).toBeGreaterThanOrEqual(card.x);
    expect(map.x + map.width).toBeLessThanOrEqual(card.x + card.width);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.locator('#place-pass-hakata a[href="#railpass-exchange"]').click();
    await expect(page.locator('#railpass-exchange .travel-steps')).toBeVisible();
  });
}

for (const width of [320, 390]) {
  test(`${width}px 饭后散步可从行程往返三个夜间地点并复制日文`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/#stop-nightwalk');
    await page.locator('#stop-nightwalk a[href="#evening-walk"]').click();
    for (const id of ['place-saigo-statue', 'place-gate', 'place-minato-lights']) {
      await page.locator(`#evening-walk a[href="#${id}"]`).click();
      await expect(page.locator(`#${id}`)).toBeVisible();
      await page.locator(`#${id} [data-copy]`).click();
      await expect(page.locator(`#${id} [data-copy-status]`)).toContainText(/长按|已复制/);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.locator(`#${id} a[href="#evening-walk"]`).click();
    }
    await expect(page.locator('#evening-walk')).toContainText('18:00—22:00');
    await page.locator('.bottom-nav a[href="#itinerary"]').click();
    await page.locator('[data-mode="late"]').click();
    await page.locator('[data-route-summary] a[href="#stop-nightwalk"]').click();
    await expect(page.locator('#stop-nightwalk')).toBeVisible();
    await expect(page.locator('#stop-nightwalk .stop-number')).toHaveText('07');
  });

  test(`${width}px 寄存与JR往返可从行程找到具体地点，并保留晚到选择`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await page.locator('.bottom-nav a[href="#checklist"]').click();
    await page.locator('[data-check="baggage"]').check();
    await page.locator('.bottom-nav a[href="#itinerary"]').click();
    await page.locator('#stop-luggage summary').click();
    await page.locator('#stop-luggage a[href="#station-luggage"]').click();
    await page.locator('#station-luggage a[href="#place-chuo-storage"]').click();
    await expect(page.locator('#place-chuo-storage')).toBeVisible();
    await page.locator('#place-chuo-storage a[href="#station-luggage"]').click();
    await page.locator('.transport-jumps a[href="#chuo-to-senganen"]').click();
    await expect(page.locator('#chuo-to-senganen .travel-steps')).toContainText('15:14');
    await page.locator('#chuo-to-senganen a[href="#place-senganen-station"]').click();
    await expect(page.locator('#place-senganen-station')).toBeVisible();
    await page.locator('#place-senganen-station a[href="#senganen-to-chuo"]').click();
    await expect(page.locator('#senganen-to-chuo')).toContainText('17:30');
    await page.locator('.bottom-nav a[href="#itinerary"]').click();
    await page.locator('[data-mode="late"]').click();
    await expect(page.locator('[data-mode-note]')).toContainText('先回原柜取箱');
    await page.locator('#stop-hotel summary').click();
    await page.locator('#stop-hotel a[href="#chuo-to-tenmonkan"]').click();
    await expect(page.locator('#chuo-to-tenmonkan')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.reload();
    await page.locator('.bottom-nav a[href="#itinerary"]').click();
    await expect(page.locator('[data-mode="late"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-check="baggage"]')).toBeChecked();
    await expect(page.locator('[data-mode-note]')).toContainText('15:14');
  });
}

for (const width of [320, 390]) {
  test(`${width}px 直达巴士为唯一机场走法，地点可复制且页面无横向溢出`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await page.locator('.bottom-nav a[href="#transport"]').click();
    await page.locator('.transport-jumps a[href="#airport-to-hakata"]').click();
    await expect(page.locator('#airport-to-hakata > .travel-steps')).toBeVisible();
    await expect(page.locator('#airport-to-hakata .travel-alternative')).toHaveCount(0);
    await page.locator('#airport-to-hakata a[href="#place-airport-bus"]').click();
    await expect(page.locator('#place-airport-bus [data-copy]')).toBeVisible();
    await expect(page.locator('#place-airport-bus [data-guide-mascot]')).toHaveCSS('background-image', /data:image\/webp/);
    await page.locator('#place-airport-bus a[href="#airport-to-hakata"]').click();
    await page.locator('.transport-jumps a[href="#hakata-to-kagoshima"]').click();
    await expect(page.locator('#hakata-to-kagoshima .travel-steps')).toBeVisible();
    await expect(page.locator('#hakata-to-kagoshima')).toContainText('实体Pass');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test('下载的单文件断网时仍能展开交通步骤，官方外链不承担基础说明', async ({ page }) => {
  await page.context().setOffline(true);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(new URL('../../dist/index.html', import.meta.url).href);
  await page.locator('.bottom-nav a[href="#transport"]').click();
  await expect(page.locator('#airport-to-hakata')).toContainText('¥380');
  await expect(page.locator('#airport-to-hakata .travel-steps')).toBeVisible();
  await expect(page.locator('#railpass-exchange')).toContainText('60—90分钟');
  await expect(page.locator('#hakata-to-kagoshima')).toContainText('站台');
  await expect(page.locator('#before-travel')).toContainText('兑换凭证');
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
    return problems;
  });
  expect(problems).toEqual([]);
  await page.locator('.bottom-nav a[href="#transport"]').click();
  await expect(page.locator('.train-times').first()).toBeVisible();
  const trainProblems = await page.locator('.train-times').evaluateAll(rows => rows.flatMap((row, index) => {
    const parent = row.getBoundingClientRect();
    const children = [...row.children].map(child => {
      const range = document.createRange();
      range.selectNodeContents(child);
      return range.getBoundingClientRect();
    });
    const outside = children.some(rect => rect.left < parent.left - 1 || rect.right > parent.right + 1);
    const overlap = children.some((a, i) => children.slice(i + 1).some(b =>
      a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1));
    return outside || overlap ? [index] : [];
  }));
  expect(trainProblems).toEqual([]);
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
    await page.locator('.bottom-nav a[href="#places"]').click();
    const cards = await page.locator('.place-card').evaluateAll(cards => cards.map(card => {
      const rect = card.getBoundingClientRect();
      return { top: rect.top, left: rect.left, width: rect.width };
    }));
    expect(cards[0].width).toBeGreaterThanOrEqual(width - 52);
    expect(cards[1].top).toBeGreaterThan(cards[0].top);
    expect(cards[1].left).toBe(cards[0].left);
    await page.locator('.bottom-nav a[href="#itinerary"]').click();
    const time = await page.locator('[data-stop="shinkansen"] .time').boundingBox();
    expect(time.height).toBeLessThanOrEqual(28);
    const body = await page.locator('[data-stop="shinkansen"] .stop-body').boundingBox();
    expect(body.width).toBeGreaterThanOrEqual(width - 84);
    await page.locator('.bottom-nav a[href="#transport"]').click();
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
    for (const panel of ['itinerary', 'transport', 'places', 'checklist']) {
      await page.locator(`.bottom-nav a[href="#${panel}"]`).click();
      await page.locator(`#${panel}`).scrollIntoViewIfNeeded();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      const clipped = await page.locator('.place-card, .rail-card, .checklist-card, .budget-list, .sources')
        .filter({ visible: true }).evaluateAll(elements =>
          elements.filter(element => element.scrollWidth > element.clientWidth + 1).map(element => element.className)
        );
      expect(clipped, panel).toEqual([]);
    }
    await expect(page.locator('#budget')).toBeVisible();
    const download = page.getByRole('link', { name: '下载离线版 HTML' });
    await download.scrollIntoViewIfNeeded();
    await expect(download).toBeInViewport();
    await download.click({ trial: true });
  });
}

for (const [url, day, date] of [['/', '01', '12月6日'], ['/day-two.html', '02', '12月7日'], ['/day-three.html', '03', '12月8日']]) {
  for (const width of [320, 390, 430, 1280]) {
    test(`${width}px DAY ${day} 精简标题与旅行笺完整显示、不重叠`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(url);
      await expect(page.locator('#hero-title')).toHaveText(`DAY ${day} · ${date}`);
      await expect(page.locator('.travel-note')).toBeInViewport();
      await expect(page.locator('.travel-note-route svg')).toHaveCount(3);
      const layout = await page.evaluate(() => {
        const title = document.querySelector('#hero-title');
        const card = document.querySelector('.travel-note');
        const captionRange = document.createRange();
        captionRange.selectNodeContents(card.querySelector('.eyebrow'));
        const caption = captionRange.getBoundingClientRect();
        const stamp = card.querySelector('.cover-stamp').getBoundingClientRect();
        return {
          fontSize: parseFloat(getComputedStyle(title).fontSize),
          placeFontSize: parseFloat(getComputedStyle(card.querySelector('.travel-note-route strong')).fontSize),
          titleHeight: title.getBoundingClientRect().height,
          titleLineHeight: parseFloat(getComputedStyle(title).lineHeight),
          titleTopInset: title.getBoundingClientRect().top - card.getBoundingClientRect().top,
          routeGap: card.querySelector('.travel-note-route').getBoundingClientRect().top - title.getBoundingClientRect().bottom,
          overflow: document.documentElement.scrollWidth > innerWidth,
          clipped: [...card.querySelectorAll('strong, small, .cover-signoff')]
            .some(node => node.scrollWidth > node.clientWidth + 1),
          captionOverlap: caption.left < stamp.right && caption.right > stamp.left &&
            caption.top < stamp.bottom && caption.bottom > stamp.top
        };
      });
      expect(layout.fontSize).toBeGreaterThanOrEqual(layout.placeFontSize);
      expect(layout.titleHeight).toBeLessThanOrEqual(layout.titleLineHeight + 1);
      expect(layout.titleTopInset).toBeGreaterThanOrEqual(12);
      expect(layout.titleTopInset).toBeLessThanOrEqual(32);
      expect(layout.routeGap).toBeGreaterThanOrEqual(12);
      expect(layout.routeGap).toBeLessThanOrEqual(28);
      expect(layout.overflow).toBe(false);
      expect(layout.clipped).toBe(false);
      expect(layout.captionOverlap).toBe(false);
    });
  }
}

test('离线打开下载的 HTML 仍能显示旅行笺并切换路线', async ({ page }) => {
  await page.context().setOffline(true);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(new URL('../../dist/index.html', import.meta.url).href);
  await expect(page.locator('.travel-note-route svg')).toHaveCount(3);
  await expect(page.locator('.cover-signoff [data-guide-mascot]')).toBeVisible();
  const icon = page.locator('.travel-note-route use');
  expect(await icon.evaluate(node => Boolean(document.querySelector(node.getAttribute('href'))))).toBe(true);
  await page.locator('[data-mode="late"]').click();
  await expect(page.locator('[data-stop="tenmonkan"] .stop-number')).toHaveText('06');
  await expect(page.locator('[data-route="late"]')).toBeVisible();
});

test('手机正文放大后仍能完整阅读且不横向溢出', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto('/');
  await page.addStyleTag({ content: '.stop-body, .travel-note small, .stop summary p { font-size: 20px; }' });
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
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('#itinerary')).toContainText('福冈');
    await expect(page.locator('#itinerary')).toContainText('鹿儿岛');
    await expect(page.locator('[data-route="normal"]')).toBeVisible();
    await expect(page.locator('.travel-note-route svg')).toHaveCount(3);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    if (width === 390) await page.screenshot({ path: 'test-results/mobile-preview.png', fullPage: true });
    await page.getByRole('button', { name: '晚到备选', exact: true }).click();
    await expect(page.locator('[data-route="late"]')).toBeVisible();
    await expect(page.locator('[data-route="normal"]')).toBeHidden();
    await expect(page.locator('[data-stop="tenmonkan"] .stop-number')).toHaveText('06');
    await page.locator('.bottom-nav a[href="#checklist"]').click();
    await page.locator('[data-check="hotel"]').check();
    await expect(page.locator('[data-progress]')).toHaveText('1 / 6');
    await page.reload();
    await expect(page.locator('[data-check="hotel"]')).toBeChecked();
    await page.locator('.bottom-nav a[href="#itinerary"]').click();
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
  for (const [panel, selector] of [
    ['itinerary', '[data-mode="late"], .bottom-nav a'],
    ['places', '[data-place] a, [data-copy]']
  ]) {
    await page.locator(`.bottom-nav a[href="#${panel}"]`).click();
    const boxes = await page.locator(selector).filter({ visible: true }).evaluateAll(elements => elements.map(element => ({
      width: element.getBoundingClientRect().width,
      height: element.getBoundingClientRect().height
    })));
    for (const box of boxes) { expect(box.width).toBeGreaterThanOrEqual(44); expect(box.height).toBeGreaterThanOrEqual(44); }
  }
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).toBe('auto');
});
