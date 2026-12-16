import { expect, it } from 'vitest'
import { quotes } from '../../market-engine/src/demo'
import { target, FinishClock, baseSize, gradeFor } from './growth'
import { capDimensions, marketLayout, scaled, seedOf } from './layout'
it('clamps dangerous scale inputs and uses deterministic seeds', () => {
  for (const n of [NaN, Infinity, -5, 0]) expect(scaled(n, 1, 5)).toBe(0)
  expect(scaled(100, 1, 10000)).toBeCloseTo(0.5)
  expect(scaled(900, 1, 10)).toBe(1)
  expect(seedOf('AAPL')).toBe(seedOf('AAPL'))
})

it('市值体量使用各市场的固定原币曲线，连续升高，楼宽只随装饰档位变化', () => {
  const limits = { US: 5e12, HK: 4e12, CN: 3.5e12, CRYPTO: 2.8e12 }
  for (const market of ['US', 'HK', 'CN', 'CRYPTO'] as const) {
    const max = limits[market]
    const widths = new Map<number, number>()
    let previous = capDimensions(market, 1)
    expect(previous.height).toBeGreaterThanOrEqual(1.65)
    expect(previous.width).toBeGreaterThanOrEqual(1.52)
    for (let i = -80; i <= 0; i++) {
      const current = capDimensions(market, max * 10 ** (i / 10))
      expect(current.height).toBeGreaterThan(previous.height)
      expect(current.luxury).toBeGreaterThan(previous.luxury)
      expect(current.grade).toBe(gradeFor(current.luxury))
      expect(current.width).toBeGreaterThanOrEqual(previous.width)
      expect(current.width).toBe(widths.get(current.grade) ?? current.width)
      widths.set(current.grade, current.width)
      previous = current
    }
    expect(new Set(widths.values()).size).toBe(5)
    expect(previous).toEqual({ height: 16.65, width: 2.65, grade: 4, luxury: 1 })
    expect(capDimensions(market, Number.MAX_VALUE)).toEqual(previous)
    for (const n of [0, NaN, Infinity, -1]) {
      expect(capDimensions(market, n)).toEqual({ height: 1.15, width: 1.52, grade: 0, luxury: 0 })
    }
  }
})

it('大市值与小市值的高度差扩大，市值地块不会继承价格模式的尺寸和装饰', () => {
  for (const [market, low, high] of [
    ['US', 25e9, 4.7e12],
    ['HK', 11e9, 3.1e12],
    ['CN', 34e9, 3.1e12],
  ] as const) {
    const large = capDimensions(market, high)
    const small = capDimensions(market, low)
    expect(large.height - small.height).toBeGreaterThan(12)
    expect(large.width - small.width).toBeGreaterThan(1)
    expect(large.grade - small.grade).toBe(4)
  }
  const q = { ...quotes[0], marketCap: 3e12 }
  const price = { x: 2, z: -3, height: 6.2, width: 1.8, grade: 1, luxury: 0.3, busy: 0.72 }
  const goals = new Map([[q.id, price]])
  const cap = marketLayout([q], 'cap', undefined, goals)[0]
  expect(cap).toMatchObject({ x: 2, z: -3, busy: 0.72, ...capDimensions(q.market, q.marketCap) })
  expect(marketLayout([q], 'price', undefined, goals)[0]).toMatchObject(price)
  expect(marketLayout([q])[0].height).toBe(6.5)
  const mixed = (['US', 'HK', 'CN'] as const).map((market) => ({
    ...q,
    id: market,
    market,
    marketCap: 180e9,
    turnover: NaN,
  }))
  const group = marketLayout(mixed, 'cap')
  expect(new Set(group.map((t) => t.height)).size).toBe(3)
  mixed.forEach((row, i) => {
    const standalone = marketLayout([{ ...row, turnover: 3e10 }], 'cap')[0]
    const expected = capDimensions(row.market, row.marketCap)
    expect(standalone).toMatchObject(expected)
    expect(group[i]).toMatchObject(expected)
  })
})

it('从固定价格重新计算，正收益下的回调仍收缩', () => {
  const heights = [100, 105, 102, 95].map((p) => target(p, 100, 100, 2)!.height)
  ;[100, 110.25, 104.04, 90.25].forEach((n, i) => expect(heights[i]).toBeCloseTo(n))
  expect(target(102, 100, 100, 1)?.height).toBe(102)
  expect(target(200, 100, 100, 2)).toMatchObject({ height: 180, bound: '封顶' })
  expect(target(20, 100, 100, 2)).toMatchObject({ height: 60, bound: '保底' })
  for (const x of [0, NaN, -1, Infinity]) {
    expect(target(x, 100, 100, 1)).toBeUndefined()
    expect(target(100, x, 100, 1)).toBeUndefined()
    expect(() => baseSize('US', x)).toThrow()
  }
})
it('长期成长保留原始价格变化和短期增益，楼高与装饰随价格连续变化', () => {
  const prices = [0.001, 10, 50, 100, 135, 200, 500, 1000, 1e8]
  const points = prices.map((price) => target(price, 100, 10, 2, true)!)
  for (const [i, point] of points.entries()) {
    expect(point).toEqual(target(prices[i], 100, 10, 1, true))
    expect(point.bound).toBeUndefined()
    expect(point.height).toBeGreaterThan(i ? points[i - 1].height : 6)
    expect(point.height).toBeLessThan(18)
    expect(point.luxury).toBeGreaterThan(i ? points[i - 1].luxury : 0)
    expect(point.luxury).toBeLessThan(1)
    expect(point.growthReturn).toBeCloseTo(prices[i] / 100 - 1)
  }
  expect(points[3]).toMatchObject({ multiplier: 1, growthReturn: 0, luxury: 0.5 })
  expect(points.slice(4, 7).map((p) => gradeFor(p.luxury))).toEqual([2, 3, 4])
  expect(points[4].multiplier).toBeCloseTo(1.119149, 5)
  expect(points[5].multiplier).toBeCloseTo(1.266667, 5)
  expect(points[6].multiplier).toBeCloseTo(1.533333, 5)
  for (const n of [0, NaN, -1, Infinity]) expect(target(n, 100, 10, 2, true)).toBeUndefined()
})
it('装饰等级需要持续五秒越过滞回区，拆分大跳跃，断线中止倒计时', () => {
  const t = new FinishClock(0.5)
  expect(t.observe(0.61, 0)).toEqual({ grade: 2 })
  t.observe(0.63, 100)
  t.observe(0.99, 3300)
  expect(t.observe(0.99, 5099).grade).toBe(2)
  expect(t.observe(0.99, 5100).grade).toBe(3)
  expect(t.observe(0.99, 8300).grade).toBe(4)
  t.observe(0.1, 8400)
  expect(t.observe(0.1, 16000, true)).toEqual({ grade: 4 })
  expect(t.observe(0.1, 20000).grade).toBe(4)
  expect(t.observe(0.1, 25000)).toEqual({ grade: 0 })
})
