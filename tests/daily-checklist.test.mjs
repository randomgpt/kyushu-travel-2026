import test from 'node:test';
import assert from 'node:assert/strict';

const model = await import('../src/daily-checklist.mjs').catch(() => ({}));
const ids = ['pass', 'reservation', 'cash'];
const key = 'kyushu-2026-12-09:v1';

function storageWith(entries = []) {
  const values = new Map(entries);
  return { getItem: name => values.get(name) ?? null, setItem: (name, value) => values.set(name, value) };
}

test('新每日清单只恢复有效项目并去重，不污染另一天', () => {
  assert.equal(typeof model.readChecklist, 'function');
  const storage = storageWith([[key, JSON.stringify({ version: 1, checked: ['pass', 'pass', 'unknown'] })]]);
  assert.deepEqual(model.readChecklist(storage, key, ids), { state: { version: 1, checked: ['pass'] }, persistent: true });
  assert.deepEqual(model.readChecklist(storage, 'kyushu-2026-12-10:v1', ids).state.checked, []);
});

test('勾选与取消不修改旧状态，陌生项目不会进入清单', () => {
  assert.equal(typeof model.toggleCheck, 'function');
  const state = { version: 1, checked: ['pass'] };
  const next = model.toggleCheck(state, 'cash', ids);
  assert.deepEqual(next.checked, ['pass', 'cash']);
  assert.deepEqual(state.checked, ['pass']);
  assert.deepEqual(model.toggleCheck(next, 'pass', ids).checked, ['cash']);
  assert.deepEqual(model.toggleCheck(next, 'unknown', ids), next);
});

test('保存只触及本日日期键，空白首次访问允许持久化', () => {
  assert.equal(typeof model.writeChecklist, 'function');
  const storage = storageWith([['kyushu-2026-12-08:v1', 'keep']]);
  assert.equal(model.readChecklist(storage, key, ids).persistent, true);
  assert.equal(model.writeChecklist(storage, key, { version: 1, checked: ['reservation'] }), true);
  assert.equal(storage.getItem('kyushu-2026-12-08:v1'), 'keep');
  assert.deepEqual(JSON.parse(storage.getItem(key)).checked, ['reservation']);
});

test('损坏或不兼容记录降级为内存，不覆盖原值；受限存储可安全返回', () => {
  assert.equal(typeof model.readChecklist, 'function');
  for (const raw of ['{bad', 'null', '{"version":2,"checked":[]}', '{"version":1,"checked":false}']) {
    const storage = storageWith([[key, raw]]);
    assert.deepEqual(model.readChecklist(storage, key, ids), { state: { version: 1, checked: [] }, persistent: false });
    assert.equal(storage.getItem(key), raw);
  }
  const blocked = { getItem() { throw Error('denied'); }, setItem() { throw Error('quota'); } };
  assert.equal(model.readChecklist(blocked, key, ids).persistent, false);
  assert.equal(model.writeChecklist(blocked, key, { version: 1, checked: [] }), false);
  assert.equal(model.writeChecklist(null, key, { version: 1, checked: [] }), false);
});
