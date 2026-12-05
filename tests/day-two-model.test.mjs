import test from 'node:test';
import assert from 'node:assert/strict';
import * as model from '../src/day-two-model.mjs';

test('固定普通列车计算到16:30接送车的11分钟余量，旧后备选择不能改变路线', () => {
  const train = model.getTrainOption('recommended');
  assert.equal(train.departure, '15:19');
  assert.equal(train.arrival, '16:19');
  assert.equal(train.bufferMinutes, 11);
  assert.deepEqual(model.getTrainOption('backup'), train);
  assert.deepEqual(model.getTrainOption('__proto__'), train);
  train.arrival = '00:00';
  assert.equal(model.getTrainOption().arrival, '16:19');
});

test('旧后备记录恢复固定主线，保留随身物品勾选但不误认新接送已预约', () => {
  assert.deepEqual(model.restoreDayTwoState('{"version":1,"train":"backup","checked":["towel","maruo-hotel","towel","secret"]}'), {
    version: 1, train: 'recommended', checked: ['towel']
  });
  assert.ok(model.DAY_TWO_CHECKS.includes('shuttle'));
  for (const raw of ['{bad', 'null', '42', '{"version":2}']) {
    assert.deepEqual(model.restoreDayTwoState(raw), { version: 1, train: 'recommended', checked: [] });
  }
});

test('接送确认和随身清单独立更新，不修改原状态或接受陌生项目', () => {
  const old = Object.freeze({ version: 1, train: 'recommended', checked: Object.freeze(['towel']) });
  const next = model.updateDayTwoState(old, { type: 'check', value: 'shuttle' });
  assert.deepEqual(next.checked, ['towel', 'shuttle']);
  assert.deepEqual(model.updateDayTwoState(next, { type: 'check', value: 'towel' }).checked, ['shuttle']);
  assert.deepEqual(old.checked, ['towel']);
  assert.equal(model.updateDayTwoState(old, { type: 'check', value: 'unknown' }), old);
  assert.equal(model.updateDayTwoState(old, { type: 'train', value: 'backup' }), old);
});

test('安全存储只修改第二天记录，损坏记录和读取被拒时不覆盖原值', () => {
  const first = '{"version":1,"mode":"late","checked":["maps"]}';
  const records = new Map([['kyushu-2026-12-06:v1', first]]);
  const storage = { getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value) };
  const { state, persistent } = model.readDayTwoState(storage);
  assert.equal(persistent, true);
  assert.equal(model.writeDayTwoState(storage, model.updateDayTwoState(state, { type: 'check', value: 'shuttle' })), true);
  assert.equal(records.get('kyushu-2026-12-06:v1'), first);
  assert.deepEqual(JSON.parse(records.get(model.DAY_TWO_STORAGE_KEY)).checked, ['shuttle']);
  for (const raw of ['{bad', 'null', '42', '{"version":2}']) {
    assert.equal(model.readDayTwoState({ getItem: () => raw }).persistent, false);
  }
  const denied = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
  assert.equal(model.readDayTwoState(denied).persistent, false);
  assert.equal(model.writeDayTwoState(denied, state), false);
  assert.equal(model.readDayTwoState(null).persistent, false);
});
