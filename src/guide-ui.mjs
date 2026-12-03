import { canAnimate, getProgressView, GUIDE_UI_STORAGE_KEY, parseMotionPreference } from './guide-model.mjs';
import { mountPanels } from './guide-navigation.mjs';

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';
const COPY_FEEDBACK_MS = 1500;

/** @typedef {(checkedIds: readonly string[], validIds: readonly string[], options?: {announce?: boolean}) => void} UpdateProgress */

function readMotion(win) {
  try {
    const storage = win.localStorage;
    const raw = storage.getItem(GUIDE_UI_STORAGE_KEY);
    const preference = parseMotionPreference(raw);
    return { preference, storage: raw === null || preference ? storage : null };
  } catch {
    return { preference: null, storage: null };
  }
}

function mountMotion(doc, win) {
  if (!doc.body) return;
  const toggle = doc.querySelector('input[data-motion-toggle]');
  const reducedMotion = win.matchMedia?.(REDUCED_MOTION);
  let { preference, storage } = readMotion(win);

  const apply = () => {
    if (toggle) toggle.checked = preference?.motion ?? true;
    const shouldAnimate = canAnimate(reducedMotion?.matches ?? false, preference);
    doc.body.dataset.motion = shouldAnimate ? 'on' : 'off';
    doc.documentElement.style.scrollBehavior = shouldAnimate ? 'smooth' : 'auto';
  };

  if (toggle) {
    toggle.addEventListener('change', () => {
      preference = { version: 1, motion: toggle.checked };
      apply();
      try {
        storage?.setItem(GUIDE_UI_STORAGE_KEY, JSON.stringify(preference));
      } catch {
        storage = null;
      }
    });
  }
  if (reducedMotion?.addEventListener) reducedMotion.addEventListener('change', apply);
  else reducedMotion?.addListener?.(apply);
  apply();
  return persisted => {
    if (persisted && storage) {
      const latest = readMotion(win);
      storage = latest.storage;
      if (storage) preference = latest.preference;
    }
    apply();
  };
}

function mountProgress(doc) {
  const container = doc.querySelector('[data-guide-progress]');
  if (!container) return () => {};

  const bar = container.querySelector('progress');
  const count = container.querySelector('[data-progress]');
  const mascot = container.querySelector('[data-progress-mascot]');
  const message = container.querySelector('[data-progress-message]');
  const live = doc.createElement('span');
  live.setAttribute('role', 'status');
  // Keep progress announcements accessible without duplicating the visible message.
  live.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap';
  container.append(live);

  /** @type {UpdateProgress} */
  const updateProgress = (checkedIds, validIds, { announce = false } = {}) => {
    const { completed, total, percent, scene, message: text } = getProgressView(checkedIds, validIds);
    container.toggleAttribute('data-progress-announce', announce);
    container.style.setProperty('--guide-progress-percent', `${percent}%`);
    if (bar) {
      bar.max = total || 1;
      bar.value = completed;
    }
    if (count) count.textContent = `${completed} / ${total}`;
    if (mascot) mascot.setAttribute('data-guide-mascot', scene);
    if (message) message.textContent = text;
    if (announce) live.textContent = text;
  };
  return updateProgress;
}

function mountCopy(doc, win) {
  let latestRequest = 0;
  let clearFeedback;

  for (const button of doc.querySelectorAll('button[data-copy]')) {
    const status = button.closest('[data-place]')?.querySelector('[data-copy-status]');
    const text = button.dataset.copy;
    if (!status || !text) continue;

    const originalLabel = button.textContent;
    button.hidden = false;
    button.addEventListener('click', async () => {
      const request = ++latestRequest;
      clearFeedback?.();
      clearFeedback = undefined;

      let copied = false;
      try {
        await win.navigator.clipboard.writeText(text);
        copied = true;
      } catch {
        // Clipboard access can be absent or denied for an offline page.
      }
      if (request !== latestRequest) return;

      if (!copied) {
        status.textContent = '未能自动复制，请长按上方日文名称手动复制。';
        clearFeedback = () => { status.textContent = ''; };
        return;
      }

      status.textContent = `已复制「${text}」，可以粘贴到地图搜索。`;
      button.textContent = '本熊收好啦';
      const resetLabel = () => { button.textContent = originalLabel; };
      const timer = win.setTimeout(resetLabel, COPY_FEEDBACK_MS);
      clearFeedback = () => {
        win.clearTimeout(timer);
        resetLabel();
        status.textContent = '';
      };
    });
  }
}

/**
 * @param {Document} doc
 * @param {import('./guide-navigation.mjs').PanelOptions & {onHistoryRestore?: (persisted: boolean) => void}} [options]
 * @returns {{updateProgress: UpdateProgress}}
 */
export function mountGuide(doc, options) {
  const win = doc.defaultView;
  if (win) {
    const restoreMotion = mountMotion(doc, win);
    mountPanels(doc, options);
    mountCopy(doc, win);
    win.addEventListener('pageshow', ({ persisted }) => {
      if (!persisted && win.performance?.getEntriesByType?.('navigation')[0]?.type !== 'back_forward') return;
      // 历史遍历结束后，浏览器才完成原生表单值的恢复。
      win.setTimeout(() => {
        restoreMotion?.(persisted);
        options?.onHistoryRestore?.(persisted);
      }, 0);
    });
  }
  return { updateProgress: mountProgress(doc) };
}
