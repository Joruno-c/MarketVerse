import { expect, it } from 'vitest'
import { quotes } from '@marketverse/market-engine'
import { target } from '@marketverse/city-engine'
import { GrowthBook } from './store'
import { explainGrowth } from './explain'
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
