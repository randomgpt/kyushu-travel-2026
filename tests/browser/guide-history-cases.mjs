import { test, expect } from '@playwright/test';

export function checkHistoryRestoration() {
  for (const [file, other, item, key, count] of [
    ['index.html', 'day-two.html', 'maps', 'kyushu-2026-12-06:v1', '1 / 6'],
    ['day-two.html', 'index.html', 'towel', 'kyushu-2026-12-07:v1', '1 / 8']
  ]) {
    test(`${file} 跨页后退到最初的清单时静默显示最新勾选`, async ({ page }) => {
      await page.goto(`/${file}#checklist`);
      const checkbox = page.locator(`[data-check="${item}"]`);
      await expect(checkbox).not.toBeChecked();
      await page.locator(`a[href="./${other}"]`).first().click();
      await page.locator(`a[href="./${file}"]`).first().click();
      await page.locator('.bottom-nav a[href="#checklist"]').click();
      await checkbox.check();

      await page.goBack({ waitUntil: 'commit' });
      await expect(page).toHaveURL(`/${file}`);
      await page.goBack({ waitUntil: 'commit' });
      await expect(page).toHaveURL(`/${other}`);
      await page.goBack({ waitUntil: 'commit' });
      await expect(page).toHaveURL(`/${file}#checklist`);
      expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)).checked, key)).toEqual([item]);
      await expect(page.locator('[data-progress]')).toHaveText(count);
      await expect(checkbox).toBeChecked();
      const progress = page.locator('[data-guide-progress]');
      await expect(progress).not.toHaveAttribute('data-progress-announce');
      await expect(progress.getByRole('status')).toBeEmpty();
    });
  }

  test('跨页后退到总览时动效开关与最新偏好一致', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/overview.html');
    const toggle = page.locator('input[data-motion-toggle]');
    await expect(toggle).toBeChecked();
    await page.locator('[data-day="1"] a').click();
    await toggle.uncheck();
    await page.goBack({ waitUntil: 'commit' });
    await expect(page).toHaveURL(/\/overview\.html$/);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('kyushu-guide-ui:v1')).motion)).toBe(false);
    await expect(page.locator('body')).toHaveAttribute('data-motion', 'off');
    await expect(toggle).not.toBeChecked();
  });
}
