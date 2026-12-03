import test from 'node:test';
import assert from 'node:assert/strict';
import { CHECKLIST_IDS } from '../src/model.mjs';
import { DAY_TWO_CHECKS } from '../src/day-two-model.mjs';
import { canAnimate, getProgressView, normalizePanel, parseMotionPreference } from '../src/guide-model.mjs';

test('有清单但尚未勾选时显示零进度和欢迎场景', () => {
  const { completed, total, percent, scene } = getProgressView([], ['a', 'b']);
  assert.deepEqual({ completed, total, percent, scene }, { completed: 0, total: 2, percent: 0, scene: 'welcome' });
});

test('进度只计算各个有效勾选项一次，且保持两个输入数组', () => {
  const checkedIds = Object.freeze(['a', 'a', 'unknown']);
  const validIds = Object.freeze(['a', 'b']);
  const { completed, total, percent, scene } = getProgressView(checkedIds, validIds);
  assert.deepEqual({ completed, total, percent, scene }, { completed: 1, total: 2, percent: 50, scene: 'welcome' });
  assert.deepEqual(checkedIds, ['a', 'a', 'unknown']);
  assert.deepEqual(validIds, ['a', 'b']);
});

test('部分勾选时文案显示已确认项数', () => {
  const { message } = getProgressView(['a'], ['a', 'b']);
  assert.match(message, /已(?:经)?确认\s*1\s*项/u);
});

test('六项和八项清单分别按实际总数计算进度', () => {
  const firstDay = getProgressView(['hotel', 'tickets', 'train'], CHECKLIST_IDS);
  assert.equal(firstDay.completed, 3);
  assert.equal(firstDay.total, 6);
  assert.equal(firstDay.percent, 50);

  const secondDay = getProgressView(['baggage', 'pass'], DAY_TWO_CHECKS);
  assert.equal(secondDay.completed, 2);
  assert.equal(secondDay.total, 8);
  assert.equal(secondDay.percent, 25);
});

test('全部勾选时显示百分之百和举旗文案', () => {
  const { completed, total, percent, scene, message } = getProgressView(['a', 'b'], ['a', 'b']);
  assert.deepEqual({ completed, total, percent, scene, message }, {
    completed: 2,
    total: 2,
    percent: 100,
    scene: 'complete',
    message: '都齐啦！本熊挥挥旗，咱们出发吧。'
  });
});

test('取消勾选后回到欢迎场景', () => {
  const validIds = ['a', 'b'];
  assert.equal(getProgressView(['a', 'b'], validIds).scene, 'complete');
  const { percent, scene } = getProgressView(['a'], validIds);
  assert.deepEqual({ percent, scene }, { percent: 50, scene: 'welcome' });
});

test('空清单显示零进度和欢迎场景', () => {
  const { completed, total, percent, scene } = getProgressView([], []);
  assert.deepEqual({ completed, total, percent, scene }, { completed: 0, total: 0, percent: 0, scene: 'welcome' });
});

test('保留四个有效栏目，将未知栏目回退到行程', () => {
  for (const panel of ['itinerary', 'transport', 'places', 'checklist']) {
    assert.equal(normalizePanel(panel), panel);
  }
  assert.equal(normalizePanel('unknown'), 'itinerary');
});

test('读取版本 1 的布尔动效偏好', () => {
  assert.deepEqual(parseMotionPreference('{"version":1,"motion":true}'), { version: 1, motion: true });
  assert.deepEqual(parseMotionPreference('{"version":1,"motion":false}'), { version: 1, motion: false });
});

test('缺失、损坏或不兼容的动效偏好无法恢复', () => {
  for (const raw of [null, '{bad', 'null', '{"version":2,"motion":true}', '{"version":1,"motion":"yes"}']) {
    assert.equal(parseMotionPreference(raw), null, `应拒绝 ${raw}`);
  }
});

test('系统减少动态优先于页面的动效偏好', () => {
  assert.equal(canAnimate(true, { version: 1, motion: true }), false);
  assert.equal(canAnimate(true, null), false);
});

test('系统未要求减少动态时默认开启动效并遵循显式偏好', () => {
  assert.equal(canAnimate(false, null), true);
  assert.equal(canAnimate(false, { version: 1, motion: true }), true);
  assert.equal(canAnimate(false, { version: 1, motion: false }), false);
});
