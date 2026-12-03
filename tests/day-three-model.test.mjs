import test from 'node:test';
import assert from 'node:assert/strict';

const model = await import('../src/day-three-model.mjs').catch(() => ({}));
const fresh = { version: 1, checked: [] };

test('提前购票独立勾选并保存，旧清单恢复不会把新提醒当作已完成', () => {
  const records = new Map([['kyushu-2026-12-08:v1', '{"version":1,"checked":["pass","walking"]}']]);
  const storage = { getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value) };
  const restored = model.readDayThreeState(storage).state;
  assert.deepEqual(restored.checked, ['pass', 'walking']);
  const next = model.updateDayThreeState(restored, { type: 'check', value: 'bus-ticket' });
  assert.deepEqual(next.checked, ['pass', 'walking', 'bus-ticket']);
  assert.equal(model.writeDayThreeState(storage, next), true);
  assert.deepEqual(model.readDayThreeState(storage).state.checked, ['pass', 'walking', 'bus-ticket']);
  assert.deepEqual(model.updateDayThreeState(next, { type: 'check', value: 'bus-ticket' }).checked, ['pass', 'walking']);
});

test('第三天恢复时过滤重复与陌生清单项，拒绝不兼容记录', () => {
  assert.equal(typeof model.readDayThreeState, 'function', '第三天清单model尚未实现');
  const result = model.readDayThreeState({ getItem: () => '{"version":1,"checked":["pass","pass","unknown",3,"walking"]}' });
  assert.deepEqual(result, { state: { version: 1, checked: ['pass', 'walking'] }, persistent: true });
  for (const raw of ['{bad', 'null', '42', '{"version":2}', '{"version":1,"checked":"pass"}']) {
    assert.deepEqual(model.readDayThreeState({ getItem: () => raw }), { state: fresh, persistent: false });
  }
});

test('第三天清单可来回勾选且不修改旧状态，未知操作不产生项目', () => {
  assert.equal(typeof model.updateDayThreeState, 'function', '第三天清单更新尚未实现');
  const old = Object.freeze({ version: 1, checked: Object.freeze(['pass']) });
  const next = model.updateDayThreeState(old, { type: 'check', value: 'walking' });
  assert.deepEqual(next, { version: 1, checked: ['pass', 'walking'] });
  assert.deepEqual(old, { version: 1, checked: ['pass'] });
  assert.deepEqual(model.updateDayThreeState(next, { type: 'check', value: 'pass' }).checked, ['walking']);
  for (const action of [{ type: 'check', value: '__proto__' }, { type: 'train', value: 'walking' }]) {
    assert.equal(model.updateDayThreeState(old, action), old);
  }
});

test('第三天只保存自己的日期，不覆盖前两天且首次访问允许写入', () => {
  assert.equal(typeof model.writeDayThreeState, 'function', '第三天存储尚未实现');
  const records = new Map([
    ['kyushu-2026-12-06:v1', 'day-one'], ['kyushu-2026-12-07:v1', 'day-two']
  ]);
  const storage = { getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value) };
  assert.deepEqual(model.readDayThreeState(storage), { state: fresh, persistent: true });
  assert.equal(model.writeDayThreeState(storage, { version: 1, checked: ['pass'] }), true);
  assert.deepEqual(JSON.parse(records.get('kyushu-2026-12-08:v1')), { version: 1, checked: ['pass'] });
  assert.equal(records.get('kyushu-2026-12-06:v1'), 'day-one');
  assert.equal(records.get('kyushu-2026-12-07:v1'), 'day-two');
});

test('读取或写入存储失败时可以继续使用内存清单', () => {
  assert.equal(typeof model.readDayThreeState, 'function');
  const blocked = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
  assert.deepEqual(model.readDayThreeState(blocked), { state: fresh, persistent: false });
  assert.deepEqual(model.readDayThreeState(null), { state: fresh, persistent: false });
  assert.equal(model.writeDayThreeState(blocked, fresh), false);
  assert.equal(model.writeDayThreeState(null, fresh), false);
  assert.deepEqual(model.updateDayThreeState(fresh, { type: 'check', value: 'baggage' }).checked, ['baggage']);
});
