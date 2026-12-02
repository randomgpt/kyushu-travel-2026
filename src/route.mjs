const COMMON_STOPS = [
  { id: 'airport', label: '福冈机场' },
  { id: 'hakata', label: '博多站' },
  { id: 'shinkansen', label: '新干线' },
  { id: 'hotel', label: '酒店寄存' }
];

/** 返回当前路线的连续编号；未知选择使用正常路线。 */
export function getRouteStops(mode) {
  const afternoon = mode === 'late'
    ? [{ id: 'shiroyama', label: '城山展望台' }]
    : [{ id: 'senganen', label: '仙岩园' }, { id: 'goromon', label: '御楼门 · 可选' }];
  return [...COMMON_STOPS, ...afternoon, { id: 'tenmonkan', label: '天文馆' }]
    .map((stop, index) => ({ ...stop, number: String(index + 1).padStart(2, '0') }));
}
