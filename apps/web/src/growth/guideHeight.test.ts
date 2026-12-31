import { it, expect } from 'vitest'
import { quotes } from '@marketverse/market-engine'
import { capDimensions, target } from '@marketverse/city-engine'
import { explain, matchTopic } from '../dottieGuide'
import { guideHeight } from './guideHeight'
import { GrowthBook } from './store'
import { observation } from './explain'

const q = { ...quotes[0], price: 105, absoluteChange: -5, change: -4.55 }
const m = new GrowthBook(true).update([q], {}, 0).views.get(q.id)!
function sample(longTerm = false, price = 100) {
  return {
    ...m,
    ...target(105, price, m.point.baseHeight, 2, longTerm)!,
    longTerm,
    point: { ...m.point, price, factor: 1 },
    anchor: {
      ...m.anchor,
      gain: 2 as const,
      last: { ...m.anchor.last, price: 105, factor: 1, time: q.timestamp },
    },
  }
}
it('向导按选中报价的前收与成长起点分别展示涨跌，目标高度使用当前街区的放大尺度', () => {
  for (const long of [false, true]) {
    const v = sample(long)
    const result = guideHeight(q, v, v, long ? 'long' : 'short', false, false)
    if (result.kind !== 'price') throw Error('未取得可比报价')
    expect(result.daily).toBeCloseTo(-4.55, 2)
    expect(result.growth).toBeCloseTo(0.05)
    expect(result.reason).toContain('下跌，楼仍高于基准')
    expect(result.height).toBe(v.height)
    expect(result.initial).toBe(v.point.baseHeight)
    expect(result.mode).toBe('Demo')
  }
  for (const [price, bound] of [
    [10, '封顶'],
    [500, '保底'],
  ] as const) {
    const v = sample(false, price)
    expect(guideHeight(q, v, v, 'short', false, false)).toMatchObject({ kind: 'price', bound })
  }
})
it('向导不借用只读挂牌、旧市值、错柜台、旧时点或换尺度前的视图', () => {
  const v = sample()
  for (const patch of [
    { id: 'other' },
    { symbol: 'other' },
    { timestamp: 'invalid' },
    { price: 102 },
    { mode: 'live' as const },
    { source: 'different' },
    { absoluteChange: 2 },
    { change: 5 },
  ])
    expect(guideHeight({ ...q, ...patch }, v, v, 'short', false, false).kind).toBe('wait')
  for (const patch of [
    { needsReview: true },
    { pendingBasis: true },
    { hasTrustedAnchor: false },
    { height: v.height + 1 },
    { frozen: '暂不更新' },
    { growthReturn: NaN },
    { multiplier: 0.85 },
    { longTerm: true },
    { point: { ...v.point, time: 'invalid' } },
  ])
    expect(guideHeight(q, v, { ...v, ...patch }, 'short', false, false).kind).toBe('wait')
  expect(guideHeight(q, v, v, 'short', false, true).kind).toBe('wait')
  expect(guideHeight(q, v, undefined, 'short', false, false).kind).toBe('wait')
  expect(guideHeight(q, v, v, 'short', true, false).kind).toBe('wait')
  expect(guideHeight(q, { ...v, id: 'other' }, v, 'short', false, false).kind).toBe('wait')
})
it('按市值查看时只解释同一市场的体量，不显示价格基准、缺市值的占位高度或真实模式的旧模拟值', () => {
  const marketCap = 1450000000
  const quote = { ...q, marketCap }
  const cap = capDimensions(q.market, marketCap)
  const tower = { ...m, ...cap }
  expect(guideHeight(quote, tower, undefined, 'cap', false, false)).toEqual({
    kind: 'cap',
    cap: marketCap,
    height: cap.height,
  })
  for (const n of [0, -1, NaN, Infinity, 1])
    expect(guideHeight({ ...quote, marketCap: n }, tower, m, 'cap', false, false).kind).toBe('wait')
  expect(guideHeight({ ...quote, mode: 'live' }, tower, m, 'cap', true, false).kind).toBe('wait')
  expect(guideHeight(quote, tower, m, 'cap', false, true).kind).toBe('wait')
})
it('只有日期的日线不改写成午夜成交，个人城市不会收到市场楼高的引导', () => {
  expect(observation('Tushare · 港股日终', '2026-12-01T00:00:00Z')).toBe('2026-12-01 交易日')
  expect(observation('测试', 'bad')).toBe('时间待核')
  const view = { q, market: q.market, frozen: false, stars: 0, empire: false, real: false }
  expect(matchTopic('这栋楼的高度为什么会变？')).toBe('building')
  expect(explain('building', { ...view, guideBasis: 'cap' }).text).toContain('按市值')
  expect(explain('building', { ...view, guideBasis: 'long' }).text).toContain('长期成长')
  expect(explain('building', { ...view, guideBasis: 'cap', empire: true }).text).toContain('持仓')
})
