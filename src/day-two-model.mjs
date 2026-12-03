export const DAY_TWO_STORAGE_KEY = 'kyushu-2026-12-07:v1';
export const DAY_TWO_CHECKS = ['baggage', 'pass', 'island-bus', 'ferry', 'maruo-hotel', 'dinner', 'towel', 'offline'];

const BUS_DEPARTURE_MINUTES = 15 * 60 + 55;
const TRAIN_OPTIONS = {
  recommended: { name: '特急 きりしま12号', departure: '13:57', arrival: '14:30', duration: '33分钟' },
  backup: { name: '普通列车 · 国分行', departure: '14:31', arrival: '15:20', duration: '49分钟' }
};
const initialState = () => ({ version: 1, train: 'recommended', checked: [] });

function normalizeState(value) {
  if (!value || value.version !== 1) return null;
  return {
    version: 1,
    train: value.train === 'backup' ? 'backup' : 'recommended',
    checked: Array.isArray(value.checked)
      ? [...new Set(value.checked.filter(id => DAY_TWO_CHECKS.includes(id)))] : []
  };
}

/** @param {string} selection 返回独立副本及到固定15:55巴士的换乘余量。 */
export function getTrainOption(selection) {
  const key = Object.prototype.hasOwnProperty.call(TRAIN_OPTIONS, selection) ? selection : 'recommended';
  const train = TRAIN_OPTIONS[key];
  const [hours, minutes] = train.arrival.split(':').map(Number);
  return { ...train, bufferMinutes: BUS_DEPARTURE_MINUTES - hours * 60 - minutes };
}

/** @param {string|null} raw 仅恢复本页认可的状态和清单项。 */
export function restoreDayTwoState(raw) {
  try {
    return normalizeState(JSON.parse(raw)) ?? initialState();
  } catch {
    return initialState();
  }
}

/** @param {{version:number,train:string,checked:string[]}} state @param {{type:string,value:string}} action */
export function updateDayTwoState(state, action) {
  if (action.type === 'train' && Object.prototype.hasOwnProperty.call(TRAIN_OPTIONS, action.value)) return { ...state, train: action.value };
  if (action.type !== 'check' || !DAY_TWO_CHECKS.includes(action.value)) return state;
  return {
    ...state,
    checked: state.checked.includes(action.value)
      ? state.checked.filter(id => id !== action.value) : [...state.checked, action.value]
  };
}

/** @param {Storage|null} storage 读取失败时禁止随后写入，以保护旧记录。 */
export function readDayTwoState(storage) {
  try {
    if (!storage) return { state: initialState(), persistent: false };
    const raw = storage.getItem(DAY_TWO_STORAGE_KEY);
    if (raw === null) return { state: initialState(), persistent: true };
    const state = normalizeState(JSON.parse(raw));
    return state ? { state, persistent: true } : { state: initialState(), persistent: false };
  } catch {
    return { state: initialState(), persistent: false };
  }
}

/** @param {Storage|null} storage @param {{version:number,train:string,checked:string[]}} state */
export function writeDayTwoState(storage, state) {
  try {
    if (!storage) return false;
    storage.setItem(DAY_TWO_STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}
