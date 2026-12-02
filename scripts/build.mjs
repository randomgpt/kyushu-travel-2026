import { build } from 'esbuild';
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const [template, css, bundle] = await Promise.all([
  readFile(new URL('src/index.html', root), 'utf8'),
  readFile(new URL('src/styles.css', root), 'utf8'),
  build({ entryPoints: [new URL('src/app.mjs', root).pathname], bundle: true, write: false, format: 'iife', target: 'es2020', minify: true })
]);
let html = template
  .replace('/* INLINE_STYLES */', () => css)
  .replace('/* INLINE_SCRIPT */', () => bundle.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'));
const images = new Set([...html.matchAll(/src="assets\/([\w-]+\.webp)"/g)].map(match => match[1]));
for (const name of images) {
  const bytes = await readFile(new URL(`src/assets/${name}`, root));
  html = html.replaceAll(`src="assets/${name}"`, `src="data:image/webp;base64,${bytes.toString('base64')}"`);
}
await mkdir(new URL('dist/', root), { recursive: true });
await writeFile(new URL('dist/index.html', root), html);
await writeFile(new URL('dist/.nojekyll', root), '');
process.stdout.write(`已生成 dist/index.html（${Math.round(Buffer.byteLength(html) / 1024)} KB，单文件）\n`);
