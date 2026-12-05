const COMMON_STOPS = [
  { id: 'airport', label: '福冈机场' },
  { id: 'hakata', label: '博多站' },
  { id: 'shinkansen', label: '新干线' }
];

/** 返回当前路线的连续编号；未知选择使用正常路线。 */
export function getRouteStops(mode) {
  const afternoon = mode === 'late'
    ? [{ id: 'hotel', label: '天文馆入住' }, { id: 'shiroyama', label: '城山展望台' }]
    : [
      { id: 'luggage', label: '中央站存箱' },
      { id: 'senganen', label: '仙岩园' },
      { id: 'chuo-return', label: '回中央站取箱' },
      { id: 'hotel', label: '天文馆入住' }
    ];
  return [...COMMON_STOPS, ...afternoon, { id: 'tenmonkan', label: '天文馆晚餐' }, { id: 'nightwalk', label: '西乡与灯饰散步' }]
    .map((stop, index) => ({ ...stop, number: String(index + 1).padStart(2, '0') }));
}
