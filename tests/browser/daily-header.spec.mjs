import { test, expect } from '@playwright/test';

async function expectHeaderGroupRightAligned(page) {
  const edges = await page.locator('.site-header').evaluate(header => {
    const navigation = header.querySelector('.day-navigation');
    const lastLink = navigation.lastElementChild;
    return {
      headerRight: header.getBoundingClientRect().right,
      groupRight: navigation.getBoundingClientRect().right,
      linkRight: lastLink.getBoundingClientRect().right
    };
  });
  expect(Math.abs(edges.headerRight - edges.groupRight)).toBeLessThanOrEqual(1);
  expect(Math.abs(edges.headerRight - edges.linkRight)).toBeLessThanOrEqual(1);
}

for (const width of [320, 390, 1280]) {
  test(`${width}px 日期沿前后日文字对齐，箭头位于文字外侧`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    for (const filename of ['index.html', 'day-two.html', 'day-three.html', 'day-four.html', 'day-five.html']) {
      await page.goto(`/${filename}`);
      const offsets = await page.locator('.day-navigation a').evaluateAll(links => links.map(link => {
        const label = link.textContent.match(/第[一二三四五]天/)[0];
        const walker = document.createTreeWalker(link, NodeFilter.SHOW_TEXT);
        let node;
        while ((node = walker.nextNode()) && !node.textContent.includes(label)) {}
        const start = node.textContent.indexOf(label);
        const range = document.createRange();
        range.setStart(node, start);
        range.setEnd(node, start + label.length);
        const text = range.getBoundingClientRect();
        const date = link.querySelector('small').getBoundingClientRect();
        return link.rel === 'prev' ? date.left - text.left : date.right - text.right;
      }));
      for (const offset of offsets) expect(Math.abs(offset), filename).toBeLessThanOrEqual(1);
    }
  });

  test(`${width}px 顶部按前后顺序跳转，上一天在左、下一天在右`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/index.html');
    await expect(page.locator('.day-navigation [rel="prev"]')).toHaveCount(0);
    await expectHeaderGroupRightAligned(page);
    await page.locator('.day-navigation [rel="next"]').click();
    await expect(page).toHaveURL(/day-two\.html$/);
    const previous = page.locator('.day-navigation [rel="prev"]');
    const next = page.locator('.day-navigation [rel="next"]');
    const previousBox = await previous.boundingBox();
    const nextBox = await next.boundingBox();
    expect(previousBox.x + previousBox.width).toBeLessThanOrEqual(nextBox.x);
    const gap = nextBox.x - previousBox.x - previousBox.width;
    expect(gap).toBeGreaterThanOrEqual(16);
    expect(gap).toBeLessThanOrEqual(24);
    const emptyWidths = await page.locator('.day-navigation a').evaluateAll(links => links.map(link => {
      const range = document.createRange();
      range.selectNodeContents(link);
      return link.getBoundingClientRect().width - range.getBoundingClientRect().width;
    }));
    for (const emptyWidth of emptyWidths) expect(emptyWidth).toBeLessThanOrEqual(8);
    await expectHeaderGroupRightAligned(page);
    for (const box of [previousBox, nextBox]) expect(box.height).toBeGreaterThanOrEqual(44);
    await next.click();
    await expect(page).toHaveURL(/day-three\.html$/);
    await expect(page.locator('.day-navigation [rel="next"]')).toHaveAttribute('href', './day-four.html');
    await expectHeaderGroupRightAligned(page);
    await page.locator('.day-navigation [rel="prev"]').click();
    await expect(page).toHaveURL(/day-two\.html$/);
    await page.locator('.day-navigation [rel="prev"]').click();
    await expect(page).toHaveURL(/index\.html$/);
  });

  test(`${width}px 熊掌、标题和小字均可点击回总览，页头无重叠`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    for (const target of ['.brand-mark', '.brand > span:last-child', '.brand small']) {
      await page.goto('/day-two.html');
      expect(await page.locator('.site-header a[href="./overview.html"]').count()).toBe(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      const overlap = await page.locator('.site-header a').evaluateAll(items => {
        const boxes = items.map(item => item.getBoundingClientRect());
        return boxes.some((a, i) => boxes.some((b, j) => i < j &&
          a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom));
      });
      expect(overlap).toBe(false);
      const locator = page.locator(target);
      await locator.click(target === '.brand > span:last-child' ? { position: { x: 10, y: 8 } } : {});
      await expect(page).toHaveURL(/overview\.html$/);
    }
  });
}
