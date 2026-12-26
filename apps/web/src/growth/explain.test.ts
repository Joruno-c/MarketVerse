import { expect, it } from 'vitest'
import { quotes } from '@marketverse/market-engine'
import { target } from '@marketverse/city-engine'
import { GrowthBook } from './store'
import { explainGrowth, quoteMovement } from './explain'
const quote = { ...quotes[0], price: 105, absoluteChange: -5, change: -4.55 }
function sample(gain: 1 | 2 = 2) {
  const v = new GrowthBook(true).update([quote], {}, 0).views.get(quote.id)!
  return {
    ...v,
    ...target(105, 100, v.point.baseHeight, gain)!,
    point: { ...v.point, price: 100, factor: 1 },
    anchor: {
      ...v.anchor,
      gain,
      last: { ...v.anchor.last, price: 105, factor: 1, time: quote.timestamp },
    },
  }
}
it('同一报价并列区间增长、当日跌幅、前收和目标高度', () => {
  const r = explainGrowth(quote, sample(), false, false)
  if (!r.ok) throw Error(r.reason)
  expect(r.previous).toBe(110)
  expect(r.growth).toBeCloseTo(0.05)
  expect(r.daily).toBeCloseTo(-4.55, 2)
  expect(r.multiplier).toBeCloseTo(1.1025)
  expect(r.reason).toContain('下跌')
  expect(explainGrowth(quote, sample(1), false, false)).toMatchObject({ multiplier: 1.05 })
  expect(
    explainGrowth({ ...quote, absoluteChange: undefined }, sample(), false, false),
  ).toMatchObject({ previous: undefined })
})
it('隔离错柜台、旧价、切源、占位、拆股、市值与断线', () => {
  const v = sample()
  for (const patch of [
    { currency: 'HKD' as const },
    { id: 'other' },
    { source: 'other' },
    { mode: 'live' as const },
    { timestamp: 'bad' },
    { price: 95 },
  ]) {
    expect(explainGrowth({ ...quote, ...patch }, v, false, false).ok).toBe(false)
  }
  for (const patch of [
    { pendingBasis: true },
    { hasTrustedAnchor: false },
    { needsReview: true },
    { frozen: '中断' },
  ])
    expect(explainGrowth(quote, { ...v, ...patch }, false, false).ok).toBe(false)
  expect(explainGrowth(quote, v, true, false).ok).toBe(false)
  expect(explainGrowth(quote, v, false, true).ok).toBe(false)
})

it('概览、图表与建筑使用同一差额，不用涨跌百分比反推', () => {
  for (const absoluteChange of [undefined, NaN, Infinity, 105, 106]) {
    expect(quoteMovement({ ...quote, absoluteChange })).toEqual({
      absolute: undefined,
      previous: undefined,
      daily: -4.55,
    })
  }
  const known = quoteMovement({ ...quote, change: NaN })
  expect(known).toMatchObject({ absolute: -5, previous: 110 })
  expect(known.daily).toBeCloseTo(-4.55, 2)
  expect(quoteMovement({ ...quote, absoluteChange: 0, change: 0 })).toEqual({
    absolute: 0,
    previous: 105,
    daily: 0,
  })
  expect(quoteMovement({ ...quote, market: 'CRYPTO' })).toEqual({
    absolute: -5,
    previous: undefined,
    daily: -4.55,
  })
})

it('成交评分与解释同时核对挂牌、来源和冻结状态，市值视角保留可信活动', () => {
  const v = sample()
  for (const patch of [
    { anchor: { ...v.anchor, exchange: 'OTHER' } },
    { anchor: { ...v.anchor, market: 'HK' as const } },
    { info: { ...v.info, provider: 'OTHER' } },
    { pendingBasis: true },
    { frozen: '数据断开' },
  ]) {
    expect(explainGrowth(quote, { ...v, ...patch }, false, false)).toMatchObject({
      ok: false,
      activity: { kind: 'neutral' },
    })
  }
  expect(explainGrowth({ ...quote, source: '其他来源' }, v, false, false).activity.kind).toBe(
    'neutral',
  )
  expect(explainGrowth(quote, v, false, true).activity.kind).toBe('neutral')
  expect(explainGrowth(quote, v, true, false)).toMatchObject({
    ok: false,
    activity: { kind: 'relative' },
  })
})
