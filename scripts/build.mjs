import { build } from 'esbuild';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { renderOverviewDays } from '../src/overview.mjs';

const root = new URL('../', import.meta.url);
const css = await readFile(new URL('src/styles.css', root), 'utf8');
await mkdir(new URL('dist/', root), { recursive: true });
for (const page of [
  { name: 'index', script: 'app', style: '' },
  { name: 'day-two', script: 'day-two', style: 'day-two.css' },
  { name: 'overview', script: null, style: 'overview.css' }
]) {
  const [template, pageCss, bundle] = await Promise.all([
    readFile(new URL(`src/${page.name}.html`, root), 'utf8'),
    page.style ? readFile(new URL(`src/${page.style}`, root), 'utf8') : '',
    page.script ? build({ entryPoints: [new URL(`src/${page.script}.mjs`, root).pathname], bundle: true, write: false, format: 'iife', target: 'es2020', minify: true }) : null
  ]);
  let html = template
    .replace('/* INLINE_STYLES */', () => `${css}\n${pageCss}`)
    .replace('/* INLINE_SCRIPT */', () => bundle?.outputFiles[0].text.replace(/<\/script/gi, '<\\/script') ?? '');
  if (page.name === 'overview') {
    const overview = renderOverviewDays();
    html = html.replace('<!-- DAY_CARDS -->', () => overview.html)
      .replace('<!-- READY_COUNT -->', String(overview.readyCount))
      .replace('<!-- TOTAL_COUNT -->', String(overview.totalCount));
  }
  const images = new Set([...html.matchAll(/src="assets\/([\w-]+\.webp)"/g)].map(match => match[1]));
  for (const name of images) {
    const bytes = await readFile(new URL(`src/assets/${name}`, root));
    html = html.replaceAll(`src="assets/${name}"`, `src="data:image/webp;base64,${bytes.toString('base64')}"`);
  }
  await writeFile(new URL(`dist/${page.name}.html`, root), html);
  process.stdout.write(`已生成 dist/${page.name}.html（${Math.round(Buffer.byteLength(html) / 1024)} KB，单文件）\n`);
}
await writeFile(new URL('dist/.nojekyll', root), '');
