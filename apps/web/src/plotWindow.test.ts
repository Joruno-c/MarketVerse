import { describe, expect, it } from 'vitest'
import { priceTicks, windowTicks } from './plotWindow'

describe('小屏图表刻度', () => {
  it('不超出屏幕，不把裁去的半根 K 线当作窗口起止日', () => {
    expect(windowTicks(252, 200.3, 249.8, 200)).toEqual([201, 249])
    expect(windowTicks(96, 0, 95, 165)).toEqual([0, 95])
    expect(windowTicks(2, -1, 4, 700)).toEqual([0, 1])
    expect(windowTicks(12, 3.9, 4.1, 100)).toEqual([4])
    expect(windowTicks(0, -1, 3, 340)).toEqual([])
    expect(windowTicks(252, 0, 251, 0)).toEqual([])
    expect(windowTicks(2, 1.01, 1.99, 210)).toEqual([])
  })
  it('旋转时保留首末点，处理绘图库的小数误差，窄图优先末点', () => {
    const wide = windowTicks(252, 2.00000001, 250.99999999, 550)
    expect(wide[0]).toBe(2)
    expect(wide.at(-1)).toBe(251)
    expect(wide).toHaveLength(6)
    expect(new Set(wide).size).toBe(6)
    expect(windowTicks(252, 2, 251, 120)).toEqual([251])
  })
})

it('价格标签覆盖相邻刻度时仍保留报价数字和完整数据', () => {
  const ticks = [105, 100, 95]
  expect(priceTicks(ticks, 104.8, String)).toEqual(['', '100', '95'])
  expect(priceTicks(ticks, 99.95, String)).toEqual(['105', '', '95'])
  expect(priceTicks(ticks, 80, String)).toEqual(ticks.map(String))
  expect(priceTicks([3], undefined, String)).toEqual(['3'])
  expect(ticks).toEqual([105, 100, 95])
})
