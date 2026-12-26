import { expect, it } from 'vitest'
import { FinishClock, target } from './growth'
it.each([20, 40, 60, 80])('装修界线 %i%% 严格越界保持五秒，冻结清时钟', (percent) => {
  const i = percent / 20,
    up = (percent + 2) / 100,
    down = (percent - 2) / 100
  const f = new FinishClock(percent / 100 - 0.1)
  expect(f.observe(up, 0)).toEqual({ grade: i - 1 })
  expect(f.observe(up + 0.001, 1)).toEqual({ grade: i - 1, next: i, since: 1 })
  expect(f.observe(up + 0.001, 5000).grade).toBe(i - 1)
  expect(f.observe(up + 0.001, 5001).grade).toBe(i)
  expect(f.observe(down, 5100)).toEqual({ grade: i })
  f.observe(down - 0.001, 5200)
  expect(f.observe(down - 0.001, 9900, true)).toEqual({ grade: i })
  expect(f.observe(down - 0.001, 10000).since).toBe(10000)
  expect(f.observe(down - 0.001, 14999).grade).toBe(i)
  expect(f.observe(down - 0.001, 15000).grade).toBe(i - 1)
})
it('跨多档独立累计，不重置第一道门槛', () => {
  const f = new FinishClock(0.5)
  f.observe(0.621, 0)
  f.observe(0.9, 3000)
  expect(f.observe(0.9, 5000)).toEqual({ grade: 3, next: 4, since: 3000 })
  expect(f.observe(0.9, 8000).grade).toBe(4)
})
it('短期封顶不改变实际增长，长期独立映射', () => {
  for (const [price, ratio] of [
    [100, 1],
    [105, 1.1025],
    [102, 1.0404],
    [84, 0.7056],
    [116, 1.3456],
    [200, 1.8],
  ]) {
    const t = target(price, 100, 6.5, 2)!
    expect(t.multiplier).toBeCloseTo(ratio, 10)
    expect(t.growthReturn).toBeCloseTo(price / 100 - 1)
  }
  expect(target(200, 100, 6.5, 2, true)?.multiplier).toBeCloseTo(1.26666667)
})
