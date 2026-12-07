export const DAY_THREE_STORAGE_KEY = 'kyushu-2026-12-08:v1';
export const DAY_THREE_CHECKS = Object.freeze(['shuttle', 'baggage', 'pass', 'return-bus', 'afternoon-transfer', 'bus-cash', 'community-bus', 'farm', 'running']);

/** @typedef {{version: 1, checked: string[]}} DayThreeState */
/** @returns {DayThreeState} */
const initialState = () => ({ version: 1, checked: [] });

/** @param {unknown} value @returns {DayThreeState|null} */
function normalizeState(value) {
  if (!value || typeof value !== 'object' || value.version !== 1 || !Array.isArray(value.checked)) return null;
  return { version: 1, checked: [...new Set(value.checked.filter(id => DAY_THREE_CHECKS.includes(id)))] };
}

/** @param {DayThreeState} state @param {{type: string, value: string}} action @returns {DayThreeState} */
export function updateDayThreeState(state, action) {
  if (action.type !== 'check' || !DAY_THREE_CHECKS.includes(action.value)) return state;
  return {
    ...state,
    checked: state.checked.includes(action.value)
      ? state.checked.filter(id => id !== action.value) : [...state.checked, action.value]
  };
}

/** 损坏的已有记录仅在内存降级，避免首次渲染覆盖原值。
 * @param {Storage|null} storage @returns {{state: DayThreeState, persistent: boolean}}
 */
export function readDayThreeState(storage) {
  try {
    if (!storage) return { state: initialState(), persistent: false };
    const raw = storage.getItem(DAY_THREE_STORAGE_KEY);
    if (raw === null) return { state: initialState(), persistent: true };
    const state = normalizeState(JSON.parse(raw));
    return state ? { state, persistent: true } : { state: initialState(), persistent: false };
  } catch {
    return { state: initialState(), persistent: false };
  }
}

/** @param {Storage|null} storage @param {DayThreeState} state @returns {boolean} */
export function writeDayThreeState(storage, state) {
  try {
    if (!storage) return false;
    storage.setItem(DAY_THREE_STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}
