import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { inlineAssets } from '../scripts/inline-assets.mjs';

async function createAssetDirectory(t) {
  const directory = await mkdtemp(join(tmpdir(), 'kyushu-inline-assets-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  return pathToFileURL(`${directory}${sep}`);
}

test('将 HTML 图片的 WebP 资源编码为 data URI', async t => {
  const assets = await createAssetDirectory(t);
  await writeFile(new URL('a.webp', assets), Buffer.from([0x00, 0x01, 0x02, 0xff]));
  const html = await inlineAssets('<img src="assets/a.webp" alt="">', assets);
  assert.equal(html, '<img src="data:image/webp;base64,AAEC/w==" alt="">');
});

test('将 CSS url 的 WebP 资源编码为 data URI', async t => {
  const assets = await createAssetDirectory(t);
  await writeFile(new URL('b.webp', assets), Buffer.from([0x61, 0x62, 0x63]));
  const html = await inlineAssets('<style>.mascot { background: url("assets/b.webp"); }</style>', assets);
  assert.equal(html, '<style>.mascot { background: url("data:image/webp;base64,YWJj"); }</style>');
});

test('将 CSS 变量及行内样式中的 WebP 资源编码为 data URI', async t => {
  const assets = await createAssetDirectory(t);
  await writeFile(new URL('flag.webp', assets), Buffer.from([0x61, 0x62, 0x63]));
  const input = '<style>:root{--scene-complete:url( assets/flag.webp )}</style>\n'
    + `<div style="background: url('assets/flag.webp')"></div>`;
  const html = await inlineAssets(input, assets);
  assert.equal(html, '<style>:root{--scene-complete:url( data:image/webp;base64,YWJj )}</style>\n'
    + `<div style="background: url('data:image/webp;base64,YWJj')"></div>`);
});

test('保留绝对 HTTPS 资料链接', async t => {
  const assets = await createAssetDirectory(t);
  const html = '<a href="https://example.org/assets/a.webp?lang=ja#source">资料</a>';
  assert.equal(await inlineAssets(html, assets), html);
});

test('本地 WebP 文件缺失时拒绝内嵌', async t => {
  const assets = await createAssetDirectory(t);
  await assert.rejects(() => inlineAssets('<img src="assets/missing.webp" alt="">', assets));
});

test('已有 data URI 在 HTML 和 CSS 中保持原样', async t => {
  const assets = await createAssetDirectory(t);
  const html = '<img src="data:image/webp;base64,AAEC/w==" alt="">\n'
    + '<style>.mascot { background: url("data:image/webp;base64,YWJj"); }</style>';
  assert.equal(await inlineAssets(html, assets), html);
});

test('局部路径只能指向素材目录下的 WebP 文件名', async t => {
  const assets = await createAssetDirectory(t);
  const html = '<img src="assets/../outside.webp"><img src="assets/nested/a.webp">\n'
    + '<img src="assets/a.png"><style>.test{background:url(assets/%2e%2e/a.webp)}</style>';
  assert.equal(await inlineAssets(html, assets), html);
});

test('保留正文、脚本和非 src 属性里的素材字面量', async t => {
  const assets = await createAssetDirectory(t);
  const html = '<p>url(assets/a.webp)</p><img data-src="assets/a.webp">\n'
    + '<script>const src="assets/a.webp";const style="url(assets/a.webp)";</script>';
  assert.equal(await inlineAssets(html, assets), html);
});
