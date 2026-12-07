export const DAY_THREE_STORAGE_KEY = 'kyushu-2026-12-08:v1';
export const DAY_THREE_CHECKS = Object.freeze(['shuttle', 'baggage', 'pass', 'return-bus', 'afternoon-transfer', 'bus-cash', 'community-bus', 'farm', 'running']);

const ROUTES = ['relaxed', 'early'];
const ROUTE_CHECKS = ['afternoon-transfer', 'running'];

/** @typedef {{version: 1, route: 'relaxed'|'early', checked: string[]}} DayThreeState */
/** @returns {DayThreeState} */
const initialState = () => ({ version: 1, route: 'relaxed', checked: [] });

/** @param {unknown} value @returns {DayThreeState|null} */
function normalizeState(value) {
  if (!value || typeof value !== 'object' || value.version !== 1 || !Array.isArray(value.checked)) return null;
  const knownRoute = ROUTES.includes(value.route);
  const resetAfternoon = value.route !== undefined && !knownRoute;
  return {
    version: 1,
    route: knownRoute ? value.route : 'relaxed',
    checked: [...new Set(value.checked.filter(id => DAY_THREE_CHECKS.includes(id)
      && (!resetAfternoon || !ROUTE_CHECKS.includes(id))))]
  };
}

/** @param {DayThreeState} state @param {{type: string, value: string}} action @returns {DayThreeState} */
export function updateDayThreeState(state, action) {
  if (action.type === 'route') {
    if (!ROUTES.includes(action.value) || action.value === state.route) return state;
    return { ...state, route: action.value, checked: state.checked.filter(id => !ROUTE_CHECKS.includes(id)) };
  }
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
    const parsed = JSON.parse(raw);
    const state = normalizeState(parsed);
    if (!state) return { state: initialState(), persistent: false };
    const persistent = parsed.route === undefined || ROUTES.includes(parsed.route);
    return { state, persistent };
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
