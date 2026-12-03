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

  test('跨页后退到总览时依据当前系统设置恢复默认动效', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/overview.html');
    await expect(page.locator('body')).toHaveAttribute('data-motion', 'on');
    await page.locator('[data-day="1"] a').click();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('body')).toHaveAttribute('data-motion', 'off');
    await page.goBack({ waitUntil: 'commit' });
    await expect(page).toHaveURL(/\/overview\.html$/);
    await expect(page.locator('body')).toHaveAttribute('data-motion', 'off');
    await expect(page.locator('[data-motion-toggle]')).toHaveCount(0);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(page.locator('body')).toHaveAttribute('data-motion', 'on');
  });
}
