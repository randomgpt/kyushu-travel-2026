import test from 'node:test';
import assert from 'node:assert/strict';
import { getRouteStops } from '../src/route.mjs';

test('正常路线按当天先后顺序编号，晚餐排在可选城门之后', () => {
  assert.deepEqual(getRouteStops('normal').map(stop => stop.id), [
    'airport', 'hakata', 'shinkansen', 'hotel', 'senganen', 'goromon', 'tenmonkan'
  ]);
});

test('晚到路线只保留城山备选站，编号不会留下空档', () => {
  assert.deepEqual(getRouteStops('late').map(stop => stop.id), [
    'airport', 'hakata', 'shinkansen', 'hotel', 'shiroyama', 'tenmonkan'
  ]);
  assert.deepEqual(getRouteStops('late').map(stop => stop.number), ['01', '02', '03', '04', '05', '06']);
});

test('未知路线回退正常路线，各次返回的结果互不影响', () => {
  const first = getRouteStops('unknown');
  first.pop();
  assert.equal(getRouteStops('unknown').length, 7);
  assert.equal(getRouteStops('normal')[4].label, '仙岩园');
});
