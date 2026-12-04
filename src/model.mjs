export const STORAGE_KEY = 'kyushu-2026-12-06:v1';
export const CHECKLIST_IDS = ['hotel', 'railpass', 'reservation', 'baggage', 'documents', 'maps'];

const initialState = () => ({ version: 1, mode: 'normal', checked: [] });

function parseState(raw) {
  try {
    const value = JSON.parse(raw);
    if (!value || value.version !== 1) return null;
    return {
      version: 1,
      mode: value.mode === 'late' ? 'late' : 'normal',
      checked: Array.isArray(value.checked)
        ? [...new Set(value.checked.filter(id => CHECKLIST_IDS.includes(id)))]
        : []
    };
  } catch {
    return null;
  }
}

/** 验证浏览器中的不可信数据，不恢复未知字段。 */
export function restoreState(raw) {
  return parseState(raw) ?? initialState();
}

export function setMode(state, mode) {
  return ['normal', 'late'].includes(mode) ? { ...state, mode } : state;
}

export function toggleCheck(state, id) {
  if (!CHECKLIST_IDS.includes(id)) return state;
  return {
    ...state,
    checked: state.checked.includes(id)
      ? state.checked.filter(item => item !== id)
      : [...state.checked, id]
  };
}

export function readState(storage) {
  try {
    if (!storage) return { state: initialState(), persistent: false };
    const raw = storage.getItem(STORAGE_KEY);
    if (raw === null) return { state: initialState(), persistent: true };
    const state = parseState(raw);
    return { state: state ?? initialState(), persistent: state !== null };
  } catch {
    return { state: initialState(), persistent: false };
  }
}

export function writeState(storage, state) {
  try {
    if (!storage) return false;
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}
