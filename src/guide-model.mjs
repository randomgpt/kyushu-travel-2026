export const GUIDE_PANELS = Object.freeze(/** @type {const} */ (['itinerary', 'transport', 'places', 'checklist']));
export const GUIDE_UI_STORAGE_KEY = 'kyushu-guide-ui:v1';

/** @typedef {(typeof GUIDE_PANELS)[number]} GuidePanel */
/** @typedef {{version: 1, motion: boolean}} MotionPreference */
/** @typedef {{completed: number, total: number, percent: number, scene: 'welcome'|'complete', message: string}} ProgressView */

/**
 * @param {string} candidate
 * @returns {GuidePanel}
 */
export function normalizePanel(candidate) {
  return GUIDE_PANELS.find(panel => panel === candidate) ?? GUIDE_PANELS[0];
}

/**
 * @param {readonly string[]} checkedIds
 * @param {readonly string[]} validIds
 * @returns {ProgressView}
 */
export function getProgressView(checkedIds, validIds) {
  const valid = new Set(validIds);
  const checked = new Set(checkedIds);
  let completed = 0;
  for (const id of checked) {
    if (valid.has(id)) completed += 1;
  }

  const total = valid.size;
  const isComplete = total > 0 && completed === total;
  return {
    completed,
    total,
    percent: total > 0 ? completed / total * 100 : 0,
    scene: isComplete ? 'complete' : 'welcome',
    message: isComplete
      ? '都齐啦！本熊挥挥旗，咱们出发吧。'
      : `已确认 ${completed} 项，共 ${total} 项。`
  };
}

/**
 * @param {string|null} raw
 * @returns {MotionPreference|null}
 */
export function parseMotionPreference(raw) {
  if (raw === null) return null;
  try {
    const value = /** @type {unknown} */ (JSON.parse(raw));
    if (!value || typeof value !== 'object') return null;
    if (!('version' in value) || value.version !== 1) return null;
    if (!('motion' in value) || typeof value.motion !== 'boolean') return null;
    return { version: 1, motion: value.motion };
  } catch {
    return null;
  }
}

/**
 * @param {boolean} reducedMotion
 * @param {MotionPreference|null} preference
 * @returns {boolean}
 */
export function canAnimate(reducedMotion, preference) {
  return !reducedMotion && (preference?.motion ?? true);
}
