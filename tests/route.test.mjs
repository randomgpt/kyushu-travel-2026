import test from 'node:test';
import assert from 'node:assert/strict';
import { getRouteStops } from '../src/route.mjs';

test('正常路线先存箱游园，回中央站取箱后才去酒店和晚餐', () => {
  assert.deepEqual(getRouteStops('normal').map(stop => stop.id), [
    'airport', 'hakata', 'shinkansen', 'luggage', 'senganen', 'chuo-return', 'hotel', 'tenmonkan', 'nightwalk'
  ]);
  assert.deepEqual(getRouteStops('normal').map(stop => stop.number), ['01', '02', '03', '04', '05', '06', '07', '08', '09']);
});

test('晚到路线只保留城山备选站，编号不会留下空档', () => {
  assert.deepEqual(getRouteStops('late').map(stop => stop.id), [
    'airport', 'hakata', 'shinkansen', 'hotel', 'shiroyama', 'tenmonkan', 'nightwalk'
  ]);
  assert.deepEqual(getRouteStops('late').map(stop => stop.number), ['01', '02', '03', '04', '05', '06', '07']);
});

test('未知路线回退正常路线，各次返回的结果互不影响', () => {
  const first = getRouteStops('unknown');
  first.pop();
  assert.equal(getRouteStops('unknown').length, 9);
  assert.equal(getRouteStops('normal')[4].label, '仙岩园');
});
