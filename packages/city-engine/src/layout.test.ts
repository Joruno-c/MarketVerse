import { expect, it } from 'vitest'
import { target, FinishClock, baseSize, gradeFor } from './growth'
import { scaled, seedOf } from './layout'
it('clamps dangerous scale inputs and uses deterministic seeds', () => {
  for (const n of [NaN, Infinity, -5, 0]) expect(scaled(n, 1, 5)).toBe(0)
  expect(scaled(100, 1, 10000)).toBeCloseTo(0.5)
  expect(scaled(900, 1, 10)).toBe(1)
  expect(seedOf('AAPL')).toBe(seedOf('AAPL'))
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
