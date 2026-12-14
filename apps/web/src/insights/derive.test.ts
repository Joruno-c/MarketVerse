import { expect, it } from 'vitest'
import { indicatorsFor, quotes } from '@marketverse/market-engine'
import { allLayers, mapMetrics, referenceHeight, amplitudeCap } from './derive'

const info = indicatorsFor(quotes[0], { volatilityPct: 0.5, vwapDeviationPct: -4, turnoverPct: 2 })
const price = { base: quotes[0].price, height: 8, factor: 1, gain: 2 as const }
it('波动和换手映射到两道刻度，偏离取现价与 VWAP 的比值，切换图层不改变数据', () => {
  const s = mapMetrics('a', info, allLayers, price)!
  expect(s.volatility).toBeCloseTo(0.5)
  expect(s.turnover).toBeCloseTo(0.4)
  expect(s.vwapHeight).toBeCloseTo(8 / 0.96 ** 2)
  expect(s.vwapLabel).toContain('≈')
  expect(mapMetrics('a', info, allLayers)?.vwapHeight).toBeUndefined()
  expect(
    mapMetrics('a', info, { volatility: false, vwap: false, turnover: false }, price),
  ).toBeUndefined()
  expect(info.vwap!.deviation).toBeCloseTo(-0.04)
  expect(amplitudeCap('1 分钟')).toBeLessThan(amplitudeCap('日线'))
})
it('同口径拆股不挪动参考线，视觉封顶不改写原始指标', () => {
  const adjusted = { ...info, vwap: { ...info.vwap!, price: info.vwap!.price / 2 } }
  expect(referenceHeight(adjusted, { ...price, factor: 2 })).toEqual(referenceHeight(info, price))
  const high = {
    ...info,
    turnover: { ...info.turnover!, rate: 0.55 },
    volatility: { ...info.volatility!, value: 0.19 },
  }
  expect(mapMetrics('a', high, allLayers, { ...price, base: 1 })).toMatchObject({
    volatility: 1,
    turnover: 1,
    vwapHeight: 14.4,
  })
  expect(high.turnover.rate).toBe(0.55)
})
it('光环和换手零值留在零刻度，缺失值不进入绘制参数', () => {
  const zero = indicatorsFor(quotes[0], { volatilityPct: 0, turnoverPct: 0 })
  expect(mapMetrics('a', zero, allLayers)).toMatchObject({ volatility: 0, turnover: 0 })
  expect(mapMetrics('a', { source: 'none', unit: '股' }, allLayers)).toBeUndefined()
})
