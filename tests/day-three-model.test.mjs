import test from 'node:test';
import assert from 'node:assert/strict';

const model = await import('../src/day-three-model.mjs').catch(() => ({}));
const fresh = { version: 1, route: 'relaxed', checked: [] };

test('新社区巴士可独立勾选保存，旧购票和长步行记录不会误完成新路线', () => {
  const records = new Map([['kyushu-2026-12-08:v1', '{"version":1,"checked":["pass","walking","bus-ticket","hotel","luggage-receipt","cash"]}']]);
  const storage = { getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value) };
  const restored = model.readDayThreeState(storage).state;
  assert.deepEqual(restored.checked, ['pass']);
  const next = model.updateDayThreeState(restored, { type: 'check', value: 'community-bus' });
  assert.deepEqual(next.checked, ['pass', 'community-bus']);
  assert.equal(model.writeDayThreeState(storage, next), true);
  assert.deepEqual(model.readDayThreeState(storage).state.checked, ['pass', 'community-bus']);
  assert.deepEqual(model.updateDayThreeState(next, { type: 'check', value: 'community-bus' }).checked, ['pass']);
  assert.equal(restored.checked.includes('running'), false);
  const prepared = model.updateDayThreeState(
    model.updateDayThreeState(restored, { type: 'check', value: 'afternoon-transfer' }),
    { type: 'check', value: 'bus-cash' }
  );
  assert.deepEqual(prepared.checked, ['pass', 'afternoon-transfer', 'bus-cash']);
});

test('第三天恢复时过滤重复与陌生清单项，拒绝不兼容记录', () => {
  assert.equal(typeof model.readDayThreeState, 'function', '第三天清单model尚未实现');
  const result = model.readDayThreeState({ getItem: () => '{"version":1,"checked":["pass","pass","unknown",3,"walking"]}' });
  assert.deepEqual(result, { state: { version: 1, route: 'relaxed', checked: ['pass'] }, persistent: true });
  for (const raw of ['{bad', 'null', '42', '{"version":2}', '{"version":1,"checked":"pass"}']) {
    assert.deepEqual(model.readDayThreeState({ getItem: () => raw }), { state: fresh, persistent: false });
  }
});

test('第三天清单可来回勾选且不修改旧状态，未知操作不产生项目', () => {
  assert.equal(typeof model.updateDayThreeState, 'function', '第三天清单更新尚未实现');
  const old = Object.freeze({ version: 1, checked: Object.freeze(['pass']) });
  const next = model.updateDayThreeState(old, { type: 'check', value: 'community-bus' });
  assert.deepEqual(next, { version: 1, checked: ['pass', 'community-bus'] });
  assert.deepEqual(old, { version: 1, checked: ['pass'] });
  assert.deepEqual(model.updateDayThreeState(next, { type: 'check', value: 'pass' }).checked, ['community-bus']);
  for (const action of [{ type: 'check', value: '__proto__' }, { type: 'train', value: 'community-bus' }]) {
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

test('默认宽裕游玩，旧记录迁移时保留共用清单', () => {
  const storage = { getItem: () => '{"version":1,"checked":["community-bus","afternoon-transfer"]}' };
  assert.deepEqual(model.readDayThreeState(storage).state, {
    version: 1, route: 'relaxed', checked: ['community-bus', 'afternoon-transfer']
  });
});

test('切换方案只清除下午换乘和运行确认，不修改旧状态', () => {
  const old = Object.freeze({ version: 1, route: 'relaxed', checked: Object.freeze(['pass', 'community-bus', 'afternoon-transfer', 'running']) });
  const early = model.updateDayThreeState(old, { type: 'route', value: 'early' });
  assert.deepEqual(early, { version: 1, route: 'early', checked: ['pass', 'community-bus'] });
  assert.deepEqual(old.checked, ['pass', 'community-bus', 'afternoon-transfer', 'running']);
  assert.equal(model.updateDayThreeState(early, { type: 'route', value: 'early' }), early);
  for (const value of ['unknown', '__proto__', 'constructor', undefined]) {
    assert.equal(model.updateDayThreeState(early, { type: 'route', value }), early);
  }
  assert.equal(model.updateDayThreeState(early, { type: 'route', value: 'relaxed' }).route, 'relaxed');
});

test('提前方案可保存恢复；不认识的方案退回默认并要求重确认下午', () => {
  let raw = null;
  const storage = { getItem: () => raw, setItem: (_key, value) => { raw = value; } };
  const early = model.updateDayThreeState(fresh, { type: 'route', value: 'early' });
  assert.equal(model.writeDayThreeState(storage, early), true);
  assert.deepEqual(model.readDayThreeState(storage).state, early);
  raw = '{"version":1,"route":"unknown","checked":["pass","running","afternoon-transfer"]}';
  assert.deepEqual(model.readDayThreeState(storage).state, { version: 1, route: 'relaxed', checked: ['pass'] });
});

test('显式非法方案降级内存，不允许自动覆盖损坏记录', () => {
  for (const route of [null, 'unknown', '__proto__', 3]) {
    const raw = JSON.stringify({ version: 1, route, checked: ['pass', 'running'] });
    const { state, persistent } = model.readDayThreeState({ getItem: () => raw });
    assert.deepEqual(state, { version: 1, route: 'relaxed', checked: ['pass'] });
    assert.equal(persistent, false);
  }
});
