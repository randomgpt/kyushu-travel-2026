export const DAY_TWO_STORAGE_KEY = 'kyushu-2026-12-07:v1';
export const DAY_TWO_CHECKS = ['baggage-chuo', 'pass', 'rain-running', 'train-seats', 'return-plan', 'shuttle-confirmed', 'towel', 'offline'];

const TRAIN_OPTIONS = {
  early: {
    name: '特急雾岛12号 · 普通车指定席', departure: '13:57', arrival: '14:43', duration: '46分钟',
    outboundDeparture: '09:56', shuttleDeparture: '15:15', hotelArrival: '15:35', transferMinutes: 27,
    note: '中央站13:30到、13:57开，27分钟包含取箱和1号到5号站台换乘。雾岛神宫站14:43到，15:15接送需酒店确认。'
  },
  late: {
    name: '普通列车 6946M · 都城行', departure: '15:14', arrival: '16:19', duration: '65分钟',
    outboundDeparture: '11:56', shuttleDeparture: '16:30', hotelArrival: '16:50', transferMinutes: 86,
    note: '中央站13:48到、15:14开，留86分钟取箱休息。普通列车没有指定席；16:19到站后接16:30车辆仅11分钟，集合点与晚点处理须提前确认。'
  }
};
const ROUTE_CHECKS = ['train-seats', 'return-plan', 'shuttle-confirmed'];
const initialState = () => ({ version: 1, train: 'early', checked: [] });

function normalizeState(value) {
  if (!value || value.version !== 1) return null;
  return {
    version: 1,
    train: Object.prototype.hasOwnProperty.call(TRAIN_OPTIONS, value.train) ? value.train : 'early',
    checked: Array.isArray(value.checked)
      ? [...new Set(value.checked.filter(id => DAY_TWO_CHECKS.includes(id)))] : []
  };
}

/** @param {string} [selection] @returns {object} 返回独立副本与所选方案的接送余量。 */
export function getTrainOption(selection) {
  const key = Object.prototype.hasOwnProperty.call(TRAIN_OPTIONS, selection) ? selection : 'early';
  const train = TRAIN_OPTIONS[key];
  const [hours, minutes] = train.arrival.split(':').map(Number);
  const [shuttleHours, shuttleMinutes] = train.shuttleDeparture.split(':').map(Number);
  return { ...train, bufferMinutes: shuttleHours * 60 + shuttleMinutes - hours * 60 - minutes };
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
  if (action.type === 'train') {
    if (!Object.prototype.hasOwnProperty.call(TRAIN_OPTIONS, action.value) || action.value === state.train) return state;
    return { ...state, train: action.value, checked: state.checked.filter(id => !ROUTE_CHECKS.includes(id)) };
  }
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
