import { test, expect } from '@playwright/test';
import { buildSync } from 'esbuild';
import { fileURLToPath } from 'node:url';

const fixture = `
  <main>
    <section id="itinerary" data-guide-panel="itinerary">
      <a href="#transport">查看换乘步骤</a>
    </section>
    <section id="transport" data-guide-panel="transport">
      <a href="#station">车站说明</a>
      <p id="station">站内换乘</p>
    </section>
  </main>
  <nav data-guide-nav>
    <a href="#itinerary">行程</a>
    <a href="#transport">交通</a>
    <a href="#places">地点</a>
  </nav>
`;

const bundle = buildSync({
  stdin: {
    contents: "import { mountPanels } from './src/guide-navigation.mjs'; mountPanels(document);",
    resolveDir: fileURLToPath(new URL('../../', import.meta.url))
  },
  bundle: true,
  write: false
}).outputFiles[0].text;

for (const [source, tabCount] of [['查看换乘步骤', 1], ['交通', 3]]) {
  test(`从“${source}”按 Enter 后，Tab 进入目标栏目`, async ({ page }) => {
    await page.route('**/guide-navigation-fixture.html', route => route.fulfill({
      contentType: 'text/html; charset=utf-8',
      body: fixture
    }));
    await page.goto('/guide-navigation-fixture.html');
    await page.addScriptTag({ content: bundle });

    for (let tab = 0; tab < tabCount; tab += 1) await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: source, exact: true })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#transport$/);
    await expect(page.locator('#itinerary')).toBeHidden();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: '车站说明' })).toBeFocused({ timeout: 1500 });
  });
}
