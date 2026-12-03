import { normalizePanel } from './guide-model.mjs';

const PANEL_SELECTOR = '[data-guide-panel]';

/** @typedef {{beforeReveal?: (target: Element) => void}} PanelOptions */

function findTarget(doc, hash) {
  if (!hash) return null;
  try {
    return doc.getElementById(decodeURIComponent(hash.slice(1)));
  } catch {
    return null;
  }
}

function openDetails(target) {
  let ancestor = target.parentElement?.closest('details');
  while (ancestor) {
    ancestor.open = true;
    ancestor = ancestor.parentElement?.closest('details');
  }
}

function getFragmentLink(event, window) {
  if (event.defaultPrevented || event.button !== 0 || event.altKey ||
      event.ctrlKey || event.metaKey || event.shiftKey) return null;
  if (!(event.target instanceof window.Element)) return null;

  const link = event.target.closest('a[href]');
  if (!(link instanceof window.HTMLAnchorElement) || !link.hash ||
      link.hasAttribute('download') || (link.target && link.target.toLowerCase() !== '_self')) return null;
  return link.href.split('#')[0] === window.location.href.split('#')[0] ? link : null;
}

/**
 * @param {Document} doc
 * @param {PanelOptions} [options]
 * @returns {void}
 */
export function mountPanels(doc, { beforeReveal } = {}) {
  const window = doc.defaultView;
  const panels = doc.querySelectorAll(PANEL_SELECTOR);
  if (!window || !panels.length) return;

  const navLinks = doc.querySelectorAll('[data-guide-nav] a[href]');
  let preparedHref;

  function reveal(target) {
    if (target) beforeReveal?.(target);
    const active = normalizePanel(target?.closest(PANEL_SELECTOR)?.getAttribute('data-guide-panel') ?? '');
    for (const panel of panels) panel.hidden = panel.dataset.guidePanel !== active;
    for (const link of navLinks) {
      if (link.hash === `#${active}`) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
    if (target) openDetails(target);
  }

  function revealFromLocation() {
    const target = findTarget(doc, window.location.hash);
    reveal(target);
    target?.scrollIntoView?.();
  }

  doc.addEventListener('click', event => {
    const link = getFragmentLink(event, window);
    if (!link) return;
    const target = findTarget(doc, link.hash);
    if (!target) return;

    // Let native fragment navigation set the keyboard focus starting point.
    reveal(target);
    preparedHref = link.href;
  });

  window.addEventListener('hashchange', event => {
    if (event.newURL !== window.location.href) return;
    const alreadyRevealed = event.newURL === preparedHref;
    preparedHref = undefined;
    if (!alreadyRevealed) revealFromLocation();
  });
  revealFromLocation();
}
