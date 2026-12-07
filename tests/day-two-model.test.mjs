import test from 'node:test';
import assert from 'node:assert/strict';
import * as model from '../src/day-two-model.mjs';

test('早方案保留指定席并留27分钟取箱换乘、32分钟接送余量', () => {
  const train = model.getTrainOption('early');
  assert.equal(train.departure, '13:57');
  assert.equal(train.arrival, '14:43');
  assert.equal(train.bufferMinutes, 32);
  assert.equal(train.transferMinutes, 27);
  assert.equal(train.shuttleDeparture, '15:15');
  assert.deepEqual(model.getTrainOption('backup'), train);
  assert.deepEqual(model.getTrainOption('__proto__'), train);
  train.arrival = '00:00';
  assert.equal(model.getTrainOption().arrival, '14:43');
});

test('晚方案接普通JR且保留86分钟取箱、11分钟接送余量', () => {
  const train = model.getTrainOption('late');
  assert.equal(train.departure, '15:14');
  assert.equal(train.arrival, '16:19');
  assert.equal(train.bufferMinutes, 11);
  assert.equal(train.transferMinutes, 86);
  assert.equal(train.shuttleDeparture, '16:30');
});

test('旧后备记录恢复固定主线，保留随身物品勾选但不误认新接送已预约', () => {
  assert.deepEqual(model.restoreDayTwoState('{"version":1,"train":"backup","checked":["towel","maruo-hotel","towel","secret"]}'), {
    version: 1, train: 'early', checked: ['towel']
  });
  assert.ok(model.DAY_TWO_CHECKS.includes('shuttle-confirmed'));
  assert.deepEqual(model.restoreDayTwoState('{"version":1,"train":"recommended","checked":["baggage","shuttle","ferry","island-bus","pass","towel","offline"]}').checked, ['pass', 'towel', 'offline']);
  for (const raw of ['{bad', 'null', '42', '{"version":2}']) {
    assert.deepEqual(model.restoreDayTwoState(raw), { version: 1, train: 'early', checked: [] });
  }
});

test('接送确认和随身清单独立更新，不修改原状态或接受陌生项目', () => {
  const old = Object.freeze({ version: 1, train: 'early', checked: Object.freeze(['towel']) });
  const next = model.updateDayTwoState(old, { type: 'check', value: 'shuttle-confirmed' });
  assert.deepEqual(next.checked, ['towel', 'shuttle-confirmed']);
  assert.deepEqual(model.updateDayTwoState(next, { type: 'check', value: 'towel' }).checked, ['shuttle-confirmed']);
  assert.deepEqual(old.checked, ['towel']);
  assert.equal(model.updateDayTwoState(old, { type: 'check', value: 'unknown' }), old);
  assert.equal(model.updateDayTwoState(old, { type: 'train', value: 'backup' }), old);
});

test('切换路线只清除需重新确认的座位、返程和接送，选择与清单可恢复', () => {
  const old = Object.freeze({ version: 1, train: 'early', checked: Object.freeze(['baggage-chuo', 'pass', 'rain-running', 'train-seats', 'return-plan', 'shuttle-confirmed', 'towel', 'offline']) });
  assert.equal(model.updateDayTwoState(old, { type: 'train', value: 'early' }), old);
  const next = model.updateDayTwoState(old, { type: 'train', value: 'late' });
  assert.equal(next.train, 'late');
  assert.deepEqual(next.checked, ['baggage-chuo', 'pass', 'rain-running', 'towel', 'offline']);
  assert.equal(old.checked.length, 8);
  assert.deepEqual(model.restoreDayTwoState(JSON.stringify(next)), next);
});

test('安全存储只修改第二天记录，损坏记录和读取被拒时不覆盖原值', () => {
  const first = '{"version":1,"mode":"late","checked":["maps"]}';
  const records = new Map([['kyushu-2026-12-06:v1', first]]);
  const storage = { getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value) };
  const { state, persistent } = model.readDayTwoState(storage);
  assert.equal(persistent, true);
  assert.equal(model.writeDayTwoState(storage, model.updateDayTwoState(state, { type: 'check', value: 'shuttle-confirmed' })), true);
  assert.equal(records.get('kyushu-2026-12-06:v1'), first);
  assert.deepEqual(JSON.parse(records.get(model.DAY_TWO_STORAGE_KEY)).checked, ['shuttle-confirmed']);
  for (const raw of ['{bad', 'null', '42', '{"version":2}']) {
    assert.equal(model.readDayTwoState({ getItem: () => raw }).persistent, false);
  }
  const denied = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
  assert.equal(model.readDayTwoState(denied).persistent, false);
  assert.equal(model.writeDayTwoState(denied, state), false);
  assert.equal(model.readDayTwoState(null).persistent, false);
});
