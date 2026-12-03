import { readFile } from 'node:fs/promises';

const ASSET_PATH = /^assets\/([\w-][\w.-]*\.webp)$/;
// 将注释和原始文本元素作为整体，保留它们内部看似 HTML 的字面量。
const HTML_PARTS = /<!--[\s\S]*?-->|(<(style|script|textarea|title)(?=[\s/>])(?:[^"'<>]|"[^"]*"|'[^']*')*>)([\s\S]*?)(<\/\2\s*>)|(<[a-z][\w:-]*(?:[^"'<>]|"[^"]*"|'[^']*')*>)/gi;
const HTML_ATTRIBUTES = /(\s+([^\s"'<>/=]+)\s*=\s*)(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;
const CSS_PARTS = /\/\*[\s\S]*?\*\/|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|(?<![\w-])url\(\s*(?:"([^"]*)"|'([^']*)'|([^"'()\s]+))\s*\)/gi;

/** @param {string} html @param {(filename: string) => string|undefined} lookup */
function rewriteAssetReferences(html, lookup) {
  function rewritePath(path) {
    const asset = ASSET_PATH.exec(path);
    return asset ? (lookup(asset[1]) ?? path) : path;
  }

  function rewriteCss(css) {
    return css.replace(CSS_PARTS, (part, doubleQuoted, singleQuoted, bare) => {
      const path = doubleQuoted ?? singleQuoted ?? bare;
      return path ? part.replace(path, () => rewritePath(path)) : part;
    });
  }

  function rewriteTag(tag) {
    return tag.replace(HTML_ATTRIBUTES, (attribute, prefix, name, doubleQuoted, singleQuoted, bare) => {
      const value = doubleQuoted ?? singleQuoted ?? bare;
      const attributeName = name.toLowerCase();
      let rewritten = value;
      if (attributeName === 'src') rewritten = rewritePath(value);
      if (attributeName === 'style') rewritten = rewriteCss(value);
      if (rewritten === value) return attribute;
      const quote = singleQuoted === undefined ? '"' : "'";
      return `${prefix}${quote}${rewritten}${quote}`;
    });
  }

  return html.replace(HTML_PARTS, (part, openingTag, rawTagName, content, closingTag, tag) => {
    if (tag) return rewriteTag(tag);
    if (!openingTag) return part;
    const body = rawTagName.toLowerCase() === 'style' ? rewriteCss(content) : content;
    return `${rewriteTag(openingTag)}${body}${closingTag}`;
  });
}

/**
 * @param {string} html
 * @param {URL} assetDirectory
 * @returns {Promise<string>}
 */
export async function inlineAssets(html, assetDirectory) {
  const filenames = new Set();
  rewriteAssetReferences(html, filename => {
    filenames.add(filename);
    return undefined;
  });
  if (filenames.size === 0) return html;

  const assets = new Map(await Promise.all(Array.from(filenames, async filename => {
    const bytes = await readFile(new URL(filename, assetDirectory));
    return [filename, `data:image/webp;base64,${bytes.toString('base64')}`];
  })));
  return rewriteAssetReferences(html, filename => assets.get(filename));
}
