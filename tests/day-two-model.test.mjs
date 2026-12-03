import test from 'node:test';
import assert from 'node:assert/strict';

const model = await import('../src/day-two-model.mjs').catch(() => ({}));

test('选择后备JR时重新计算到固定上山巴士的35分钟余量，非法选择回退主线', () => {
  assert.equal(typeof model.getTrainOption, 'function', '第二天车次选择尚未实现');
  const main = model.getTrainOption('recommended');
  assert.equal(main.departure, '13:57');
  assert.equal(main.arrival, '14:30');
  assert.equal(main.bufferMinutes, 85);
  const backup = model.getTrainOption('backup');
  assert.equal(backup.departure, '14:31');
  assert.equal(backup.arrival, '15:20');
  assert.equal(backup.bufferMinutes, 35);
  assert.deepEqual(model.getTrainOption('unknown'), main);
});

test('损坏存储恢复主线，过滤陌生和重复准备项且不采用第一天的路线字段', () => {
  assert.equal(typeof model.restoreDayTwoState, 'function', '第二天状态恢复尚未实现');
  const fresh = { version: 1, train: 'recommended', checked: [] };
  for (const value of ['{bad', 'null', '42', '{"version":2}', '{"version":1,"mode":"late"}']) {
    assert.deepEqual(model.restoreDayTwoState(value), fresh);
  }
  assert.deepEqual(model.restoreDayTwoState('{"version":1,"train":"backup","checked":["towel","towel","secret",1]}'), {
    version: 1, train: 'backup', checked: ['towel']
  });
});

test('切换车次和勾选互不覆盖，更新不修改旧状态且拒绝未知项目', () => {
  assert.equal(typeof model.updateDayTwoState, 'function', '第二天状态更新尚未实现');
  const old = Object.freeze({ version: 1, train: 'recommended', checked: Object.freeze(['towel']) });
  const switched = model.updateDayTwoState(old, { type: 'train', value: 'backup' });
  assert.deepEqual(switched, { version: 1, train: 'backup', checked: ['towel'] });
  const checked = model.updateDayTwoState(switched, { type: 'check', value: 'baggage' });
  assert.deepEqual(checked.checked, ['towel', 'baggage']);
  assert.deepEqual(model.updateDayTwoState(checked, { type: 'check', value: 'towel' }).checked, ['baggage']);
  assert.deepEqual(old.checked, ['towel']);
  assert.deepEqual(model.updateDayTwoState(old, { type: 'check', value: 'unknown' }), old);
  assert.deepEqual(model.updateDayTwoState(old, { type: 'train', value: 'unknown' }), old);
});

test('安全存储只读写第二天键，受限时返回内存状态而非抛错', () => {
  assert.equal(typeof model.readDayTwoState, 'function', '第二天存储尚未实现');
  const records = new Map([['kyushu-2026-12-06:v1', '{"version":1,"mode":"late","checked":["maps"]}']]);
  const storage = { getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value) };
  const { state, persistent } = model.readDayTwoState(storage);
  assert.equal(persistent, true);
  assert.equal(model.writeDayTwoState(storage, { ...state, train: 'backup' }), true);
  assert.equal(records.get('kyushu-2026-12-06:v1'), '{"version":1,"mode":"late","checked":["maps"]}');
  assert.equal(JSON.parse(records.get('kyushu-2026-12-07:v1')).train, 'backup');
  const denied = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
  assert.equal(model.readDayTwoState(denied).persistent, false);
  assert.equal(model.writeDayTwoState(denied, state), false);
  assert.equal(model.readDayTwoState(null).persistent, false);
});

test('没有Object.hasOwn的浏览器仍可选择车次并更新清单', () => {
  const native = Object.hasOwn;
  try {
    Object.hasOwn = undefined;
    assert.equal(model.getTrainOption('backup').bufferMinutes, 35);
    const old = { version: 1, train: 'recommended', checked: [] };
    assert.equal(model.updateDayTwoState(old, { type: 'train', value: 'backup' }).train, 'backup');
    assert.deepEqual(model.updateDayTwoState(old, { type: 'check', value: 'towel' }).checked, ['towel']);
    assert.equal(model.getTrainOption('__proto__').departure, '13:57');
  } finally {
    Object.hasOwn = native;
  }
});

test('损坏的已有记录应仅在内存恢复，不允许首次渲染覆盖原值', () => {
  assert.equal(typeof model.readDayTwoState, 'function');
  for (const raw of ['{bad', 'null', '42', '{"version":2}']) {
    const storage = { getItem: () => raw };
    const result = model.readDayTwoState(storage);
    assert.equal(result.persistent, false, `应保留不可恢复的记录 ${raw}`);
    assert.deepEqual(result.state, { version: 1, train: 'recommended', checked: [] });
  }
  assert.equal(model.readDayTwoState({ getItem: () => null }).persistent, true, '首次访问应允许保存');
});
