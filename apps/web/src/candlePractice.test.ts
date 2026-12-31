import { describe, expect, it } from 'vitest'
import { quotes, tick } from '@marketverse/market-engine'
import type { Quote } from '@marketverse/shared'
import type { Context } from './dottieGuide'
import { practiceDay, prices, candleGeometry, locatePrice } from './candlePractice'
import { demoDaily, sampleTime } from './proChartData'
import { formatPrice } from './chartPrice'

function view(q: Quote): Context {
  return { q, market: q.market, real: false, empire: false, frozen: false, stars: 0 }
}

describe('在向导练习读当天的模拟日 K', () => {
  it('四个市场的挂牌及模拟播放都使用专业 K 线的同一根日线', () => {
    const markets = new Set<string>()
    for (const source of quotes) {
      for (const q of [source, tick(source, 370)]) {
        const b = practiceDay(view(q), [q])
        expect(b, q.symbol).toEqual(demoDaily(q).at(-1)?.bar)
        expect(b?.close).toBe(q.price)
        expect(sampleTime(b!.time)).toBe(q.timestamp.slice(0, 10))
        markets.add(q.market)
        const g = candleGeometry(b!)
        for (const [key] of prices) {
          expect(g[key]).toBeGreaterThanOrEqual(g.high)
          expect(g[key]).toBeLessThanOrEqual(g.low)
        }
      }
    }
    expect(markets).toEqual(new Set(['HK', 'CN', 'US', 'CRYPTO']))
  })
  it('真实记录、市场切换、失效状态和不在当前表内的挂牌不能进入练习', () => {
    const q = quotes[0],
      ctx = view(q)
    for (const patch of [
      { real: true },
      { empire: true },
      { frozen: true },
      { q: undefined },
      { market: q.market === 'US' ? ('HK' as const) : ('US' as const) },
      { error: '不可用' },
    ]) {
      expect(practiceDay({ ...ctx, ...patch }, quotes)).toBeUndefined()
    }
    for (const rows of [[], [{ ...q }], [q, q], [tick(q, 1)]]) {
      expect(practiceDay(ctx, rows)).toBeUndefined()
    }
    for (const patch of [
      { mode: 'live' as const },
      { mode: 'delayed' as const },
      { source: 'Finnhub' },
      { worldQuote: true as const },
      { price: NaN },
      { price: 0 },
      { id: q.id + '.1' },
      { timestamp: '非法' },
      { volume: -1 },
      { change: -100 },
      { change: Infinity },
    ]) {
      const wrong = { ...q, ...patch }
      expect(practiceDay(view(wrong), [wrong])).toBeUndefined()
    }
  })
  const up = { time: 123456, open: 2, close: 4, high: 5, low: 1 }
  it('开收顺序反过来时标注也反过来，最高与最低取影线端点', () => {
    const down = { ...up, open: 4, close: 2 }
    expect(candleGeometry(up)).toEqual({
      open: 70.5,
      close: 29.5,
      high: 9,
      low: 91,
      top: 29.5,
      height: 41,
    })
    expect(candleGeometry(down)).toEqual({ ...candleGeometry(up), open: 29.5, close: 70.5 })
    for (const [key] of prices) {
      expect(locatePrice(up, key)).toContain(
        { open: '下沿', close: '上沿', high: '上影线', low: '下影线' }[key],
      )
      expect(locatePrice(down, key)).toContain(
        { open: '上沿', close: '下沿', high: '上影线', low: '下影线' }[key],
      )
    }
  })
  it('光头、光脚、十字线和一字线不补出不存在的影线', () => {
    const noWick = { ...up, high: 4, low: 2 }
    expect(locatePrice(noWick, 'high')).toContain('上沿重合')
    expect(locatePrice(noWick, 'low')).toContain('下沿重合')
    const same = { ...up, close: 2 }
    expect(locatePrice(same, 'open')).toContain('同价')
    expect(candleGeometry(same).height).toBe(0)
    const flat = { ...same, high: 2, low: 2 }
    for (const [key] of prices) {
      expect(locatePrice(flat, key)).toContain('四个价格重合')
      expect(candleGeometry(flat)[key]).toBe(50)
    }
  })
  it('小数精度与十万级价格不依赖系统区域设置', () => {
    expect(
      [undefined, NaN, 0, 0.00000000001, 0.012345678, 10, 100001.25032].map(formatPrice),
    ).toEqual(['—', '—', '0.00', '1.000e-11', '0.0123457', '10.00', '100,001.2503'])
  })
})
