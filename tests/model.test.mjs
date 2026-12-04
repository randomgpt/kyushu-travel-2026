import test from 'node:test';
import assert from 'node:assert/strict';
import { restoreState, setMode, toggleCheck, readState, writeState, STORAGE_KEY } from '../src/model.mjs';

test('改用Pass后不继承旧赠票确认，新兑换和指定席项目独立保存', () => {
  const restored = restoreState('{"version":1,"mode":"late","checked":["hotel","tickets","train","baggage","maps"]}');
  assert.deepEqual(restored, { version: 1, mode: 'late', checked: ['hotel', 'baggage', 'maps'] });
  const next = toggleCheck(toggleCheck(restored, 'railpass'), 'reservation');
  assert.deepEqual(next.checked, ['hotel', 'baggage', 'maps', 'railpass', 'reservation']);
  assert.deepEqual(restoreState(JSON.stringify(next)), next);
});

test('损坏或不兼容的存储不会阻止使用默认路线', () => {
  for (const value of [null, '', '{bad', 'null', '[]', '{"version":9,"mode":"late"}']) {
    assert.deepEqual(restoreState(value), { version: 1, mode: 'normal', checked: [] });
  }
});

test('恢复合法选择并剔除非法路线、未知项及重复清单项', () => {
  assert.deepEqual(restoreState('{"version":1,"mode":"late","checked":["hotel","railpass","hotel","unknown",12]}'), {
    version: 1, mode: 'late', checked: ['hotel', 'railpass']
  });
  assert.deepEqual(restoreState('{"version":1,"mode":"injected","checked":"railpass"}'), {
    version: 1, mode: 'normal', checked: []
  });
});

test('切换路线保留清单且不改变旧状态，非法路线不生效', () => {
  const before = { version: 1, mode: 'normal', checked: ['hotel'] };
  assert.deepEqual(setMode(before, 'late'), { version: 1, mode: 'late', checked: ['hotel'] });
  assert.equal(before.mode, 'normal');
  assert.deepEqual(setMode(before, 'wrong'), before);
});

test('勾选可取消且不会写入未知项，不修改原清单', () => {
  const before = { version: 1, mode: 'late', checked: [] };
  const checked = toggleCheck(before, 'railpass');
  assert.deepEqual(checked.checked, ['railpass']);
  assert.deepEqual(before.checked, []);
  assert.deepEqual(toggleCheck(checked, 'railpass').checked, []);
  assert.deepEqual(toggleCheck(before, '__proto__'), before);
});

test('存储成功可读回路线和清单，键名隔离到本次旅行', () => {
  const entries = new Map();
  const storage = { getItem: key => entries.get(key) ?? null, setItem: (key, value) => entries.set(key, value) };
  const state = { version: 1, mode: 'late', checked: ['maps'] };
  assert.deepEqual(readState(storage), { state: { version: 1, mode: 'normal', checked: [] }, persistent: true });
  assert.equal(writeState(storage, state), true);
  assert.equal(entries.has(STORAGE_KEY), true);
  assert.deepEqual(readState(storage), { state, persistent: true });
});

for (const saved of ['{bad', '{"version":2,"mode":"late","checked":["maps"]}']) {
  test(`读取不兼容记录后只使用内存：${saved}`, () => {
    assert.deepEqual(readState({ getItem: () => saved }), {
      state: { version: 1, mode: 'normal', checked: [] }, persistent: false
    });
  });
}

test('隐私模式或额度不足时返回无法保存，状态操作仍能进行', () => {
  const storage = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('quota'); } };
  assert.equal(readState(storage).persistent, false);
  assert.equal(writeState(storage, { version: 1, mode: 'normal', checked: [] }), false);
  assert.equal(readState(null).state.mode, 'normal');
  assert.equal(writeState(null, {}), false);
});
