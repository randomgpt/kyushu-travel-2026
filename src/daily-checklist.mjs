/** @typedef {{version: 1, checked: string[]}} ChecklistState */
const initialState = () => ({ version: 1, checked: [] });

/** @param {ChecklistState} state @param {string} id @param {readonly string[]} validIds @returns {ChecklistState} */
export function toggleCheck(state, id, validIds) {
  if (!validIds.includes(id)) return state;
  return { ...state, checked: state.checked.includes(id)
    ? state.checked.filter(value => value !== id) : [...state.checked, id] };
}

/** @param {Storage|null} storage @param {string} key @param {readonly string[]} validIds
 * @returns {{state: ChecklistState, persistent: boolean}}
 */
export function readChecklist(storage, key, validIds) {
  try {
    if (!storage) return { state: initialState(), persistent: false };
    const raw = storage.getItem(key);
    if (raw === null) return { state: initialState(), persistent: true };
    const value = JSON.parse(raw);
    if (!value || value.version !== 1 || !Array.isArray(value.checked)) {
      return { state: initialState(), persistent: false };
    }
    return { state: { version: 1, checked: [...new Set(value.checked.filter(id => validIds.includes(id)))] }, persistent: true };
  } catch {
    return { state: initialState(), persistent: false };
  }
}

/** @param {Storage|null} storage @param {string} key @param {ChecklistState} state @returns {boolean} */
export function writeChecklist(storage, key, state) {
  try {
    if (!storage) return false;
    storage.setItem(key, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}
