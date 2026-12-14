import { expect, it } from 'vitest'
import { target, FinishClock, baseSize } from './growth'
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
