import { test, expect } from '@playwright/test';
import { checkHistoryRestoration } from './guide-history-cases.mjs';

test.use({ channel: 'chromium', launchOptions: { ignoreDefaultArgs: ['--disable-back-forward-cache'] }, reducedMotion: 'reduce' });
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    addEventListener('pageshow', event => { window.restoredFromCache = event.persisted; });
  });
});
test.afterEach(async ({ page }) => {
  await expect.poll(() => page.evaluate(() => window.restoredFromCache)).toBe(true);
});
test.describe('BFCache 恢复', checkHistoryRestoration);
