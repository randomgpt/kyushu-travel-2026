import { test, expect } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const files = ['overview.html', 'index.html', 'day-two.html'];
const days = [
  { filename: 'index.html', count: 6, destination: /鹿儿岛/ },
  { filename: 'day-two.html', count: 8, destination: /丸尾/ }
];

async function expectMascotImage(mascot, scene) {
  await expect(mascot).toHaveAttribute('data-guide-mascot', scene);
  await expect(mascot).toBeVisible();
  const image = await mascot.evaluate(async element => {
    const background = getComputedStyle(element).backgroundImage;
    const url = background.match(/^url\(["']?(data:image\/webp;base64,[A-Za-z0-9+/=]+)["']?\)$/)?.[1];
    if (!url) throw new Error(`角色背景应使用内嵌 WebP，当前为 ${background.slice(0, 70)}`);
    const decoded = new Image();
    decoded.src = url;
    await decoded.decode();
    return { url, width: decoded.naturalWidth, height: decoded.naturalHeight };
  });
  expect(image.width).toBe(256);
  expect(image.height).toBe(256);
  return image.url;
}

async function openPanel(page, panel) {
  const tab = page.locator(`.bottom-nav[data-guide-nav] a[href="#${panel}"]`);
  await expect(tab).toBeVisible({ timeout: 1800 });
  await tab.click();
  await expect(tab).toHaveAttribute('aria-current', 'location');
}

test('实际下载三页置于同目录，离线往返、换乘与首次举旗均不请求外部资源', async ({ page, browser }, testInfo) => {
  const folder = testInfo.outputPath('downloads');
  await mkdir(folder, { recursive: true });
  for (const filename of files) {
    await page.goto(`/${filename}`);
    const pending = page.waitForEvent('download');
    await page.getByRole('link', { name: '下载离线版 HTML' }).click();
    const download = await pending;
    expect(download.suggestedFilename()).toBe(filename);
    await download.saveAs(join(folder, download.suggestedFilename()));
  }

  const context = await browser.newContext({ offline: true, viewport: { width: 390, height: 844 } });
  try {
    // Exercise the actual clipboard fallback under a deterministic file-origin permission refusal.
    await context.addInitScript(() => {
      if (location.protocol !== 'file:') return;
      Object.defineProperty(navigator, 'clipboard', { get() { throw new DOMException('Permission denied', 'NotAllowedError'); } });
    });
    const requests = [];
    const errors = [];
    context.on('request', request => {
      if (/^https?:\/\//.test(request.url()) || /\/assets\//.test(new URL(request.url()).pathname)) {
        requests.push(request.url());
      }
    });
    const offline = await context.newPage();
    offline.on('pageerror', error => errors.push(error.message));
    await offline.goto(pathToFileURL(join(folder, 'overview.html')).href);
    await expect(offline.locator('[data-day]')).toHaveCount(9);
    for (const { filename, count, destination } of days) {
      await offline.locator(`a.guide-card[href="./${filename}"]`).click();
      await expect(offline).toHaveURL(pathToFileURL(join(folder, filename)).href);
      await expect(offline.locator('#itinerary')).toContainText(destination);
      if (filename === 'index.html') {
        await offline.locator('[data-mode="late"]').click();
        await expect(offline.locator('[data-route="late"]')).toBeVisible();
        await expect(offline.locator('[data-route="normal"]')).toBeHidden();
      }
      await openPanel(offline, 'transport');
      if (filename === 'index.html') {
        const bus = offline.locator('#airport-bus');
        if (!(await bus.evaluate(element => element.open))) await bus.locator('summary').click();
        await expect(bus.locator('.travel-steps')).toBeVisible();
      } else {
        await expect(offline.locator('[data-train-buffer]')).toHaveText('85分钟');
        await offline.locator('[data-train-option="backup"]').click();
        await expect(offline.locator('[data-train-buffer]')).toHaveText('35分钟');
      }
      await openPanel(offline, 'places');
      const card = offline.locator('[data-place]').filter({ has: offline.locator('[data-copy]') }).first();
      const copy = card.locator('[data-copy]');
      const name = await copy.getAttribute('data-copy');
      await expect(card.getByText(name, { exact: true })).toBeVisible();
      await copy.click();
      await expect(card.locator('[data-copy-status]')).toContainText(/长按.*手动复制/);
      await expect(card.locator('[data-copy-status]')).not.toContainText('已复制');
      await expect(copy).toBeFocused();

      await openPanel(offline, 'checklist');
      const mascot = offline.locator('[data-guide-progress] [data-progress-mascot]');
      await expect(offline.locator('[data-progress]')).toHaveText(`0 / ${count}`);
      const initialImage = await expectMascotImage(mascot, 'welcome');
      const checks = offline.locator('[data-check]');
      await expect(checks).toHaveCount(count);
      for (const check of await checks.all()) await check.check();
      await expect(offline.locator('[data-progress]')).toHaveText(`${count} / ${count}`);
      const completedImage = await expectMascotImage(mascot, 'complete');
      expect(completedImage).not.toBe(initialImage);
      await offline.locator('.site-header a[href="./overview.html"]').click();
      await expect(offline).toHaveURL(pathToFileURL(join(folder, 'overview.html')).href);
    }
    expect(requests).toEqual([]);
    expect(errors).toEqual([]);
  } finally {
    await context.close();
  }
});
