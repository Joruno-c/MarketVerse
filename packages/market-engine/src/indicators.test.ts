import { describe, it, expect } from 'vitest'
import type { Quote, AdjustedDaily, MinuteBar } from '@marketverse/shared'
import { activityFor, minuteSeries } from './activity'
import { quotes, tick } from './demo'
import { indicatorsFor, logVolatility, weightedPrice, shareTurnover } from './indicators'

const now = Date.parse('2026-12-11T15:00:05Z')
const edge = now - 5000
const stock = quotes.find((q) => q.symbol === 'AAPL')!
const btc = quotes.find((q) => q.symbol === 'BTC')!
const minute = 60_000
const bars = (count: number): MinuteBar[] =>
  Array.from({ length: count }, (_, i) => ({
    start: edge - (count - i) * minute,
    close: 90 + i,
    volume: i + 1,
    vwap: 100 + i,
  }))
function live(count = 6, crypto = true) {
  const q: Quote = {
    ...(crypto ? btc : stock),
    mode: 'live',
    source: crypto ? 'Kraken' : 'Finnhub',
    timestamp: new Date(now).toISOString(),
    price: 105,
  }
  q.recent = { ...minuteSeries(q), bars: bars(count) }
  q.minutes = { ...minuteSeries(q), current: { start: edge - minute, volume: count }, history: [] }
  return q
}
describe('量价计算独立于资产、账本和场景', () => {
  it('每期波动率使用连续对数收益的样本标准差，不年化、不表达方向', () => {
    const prices = [1, 2, 1, 2, 1, 1]
    expect(logVolatility(prices)).toBeCloseTo(Math.log(2), 12)
    expect(logVolatility(prices.map((x) => 1 / x))).toBeCloseTo(Math.log(2), 12)
    expect(logVolatility(prices.map((x) => x * 0.0003))).toBeCloseTo(Math.log(2), 12)
    expect(logVolatility(prices.map(() => 3))).toBe(0)
    expect(logVolatility(prices.slice(1))).toBeUndefined()
    for (const x of [0, -1, Infinity, NaN]) expect(logVolatility([...prices, x])).toBeUndefined()
  })
  it('VWAP 按成交数量加权，报价为零、负数和非有限数不得伪装为成交价', () => {
    const series = [
      { start: 0, vwap: 10, close: 11, volume: 1 },
      { start: 1, vwap: 14, close: 15, volume: 3 },
    ]
    expect(weightedPrice(series)).toBe(13)
    expect(weightedPrice(series, true)).toBe(14)
    expect(weightedPrice([...series, { start: 2, volume: 0 }])).toBe(13)
    expect(weightedPrice([{ start: 0, close: 100, volume: 2 }])).toBeUndefined()
    expect(weightedPrice([{ start: 0, volume: 0 }])).toBeUndefined()
    for (const v of [-1, Infinity, NaN]) {
      expect(weightedPrice([...series, { start: 2, volume: v, vwap: 10 }])).toBeUndefined()
      expect(weightedPrice([...series, { start: 2, volume: 1, vwap: v }])).toBeUndefined()
    }
  })
  it('换手率按股数计算，允许零量和高于百分之百，分母必须为正', () => {
    expect(shareTurnover(300, 2000)).toBe(0.15)
    expect(shareTurnover(0, 1000)).toBe(0)
    expect(shareTurnover(2000, 1000)).toBe(2)
    expect(shareTurnover(100, 0)).toBeUndefined()
    for (const v of [-1, Infinity, NaN]) {
      expect(shareTurnover(v, 10)).toBeUndefined()
      expect(shareTurnover(10, v)).toBeUndefined()
    }
  })
})
describe('离线演示与实验室', () => {
  it('全部目录可复算，分钟形成前不会改写历史，加密资产不推测股本', () => {
    for (const q of quotes) {
      const a = indicatorsFor(q)
      const b = indicatorsFor(tick(q, 59))
      expect(a.volatility).toMatchObject({ frequency: '1 分钟', samples: 14 })
      expect(a.volatility).toEqual(b.volatility)
      expect(a.vwap?.price).toBe(b.vwap?.price)
      expect(a.vwap?.approximate).toBe(true)
      expect(a.vwap?.method).toContain('近似')
      if (q.market === 'CRYPTO') {
        expect(a.turnover).toBeUndefined()
        expect(a.turnoverReason).toContain('不适用')
        expect(a.unit).toBe(q.symbol)
      } else {
        expect(a.turnover?.basis).toBe('total')
        expect(a.turnover?.period).toContain('2026-12-10')
        expect(a.turnover?.rate).toBe(a.turnover!.volume / a.turnover!.shares)
        expect(a.unit).toBe(q.kind === 'etf' ? '份' : '股')
      }
    }
    expect(indicatorsFor(tick(stock, 60)).volatility?.to).not.toBe(
      indicatorsFor(stock).volatility?.to,
    )
  })
  it.each([
    [0, 0, 0],
    [0.45, -3.5, 1.2],
    [1.15, 6, 3],
  ])('按指定百分数生成可验证的窗口 %f, %f, %f', (volatilityPct, vwapDeviationPct, turnoverPct) => {
    const q = { ...stock, id: 'SIM:stock:synthetic:USD', price: 100 }
    const o = { volatilityPct, vwapDeviationPct, turnoverPct }
    const info = indicatorsFor(q, o)
    expect(info.volatility?.value).toBeCloseTo(volatilityPct / 100, 12)
    expect(info.vwap?.deviation).toBeCloseTo(vwapDeviationPct / 100, 12)
    expect(info.vwap?.price).toBeCloseTo(q.price / (1 + vwapDeviationPct / 100), 10)
    expect(info.turnover?.rate).toBeCloseTo(turnoverPct / 100, 12)
    const split = indicatorsFor({ ...q, price: 50, splitFactor: 2 }, o)
    expect(split.volatility?.value).toBeCloseTo(info.volatility!.value, 12)
    expect(split.vwap!.price).toBeCloseTo(info.vwap!.price / 2, 10)
    expect(split.turnover?.rate).toBe(info.turnover?.rate)
  })
  it('不借用前日，开盘后第六个完整分钟可独立设置三个指标', () => {
    const early = Date.parse('2026-12-11T14:35:10Z')
    const short = { ...stock, timestamp: new Date(early).toISOString() }
    const o = { volatilityPct: 0.45, vwapDeviationPct: -3, turnoverPct: 1 }
    expect(indicatorsFor(short, o).volatility).toBeUndefined()
    const valid = indicatorsFor({ ...stock, timestamp: new Date(early + minute).toISOString() }, o)
    expect(valid.volatility?.value).toBeCloseTo(0.0045, 12)
    expect(valid.volatility?.samples).toBe(5)
    expect(valid.vwap?.deviation).toBeCloseTo(-0.03, 12)
  })
  it('实验室缺量、缺价和无效控件按字段处理', () => {
    const missing = indicatorsFor(stock, { info: activityFor(stock, { rvol: null }) })
    expect(missing.vwap).toBeUndefined()
    expect(missing.volatility).toBeDefined()
    expect(missing.turnover).toBeUndefined()
    expect(
      indicatorsFor(stock, { info: activityFor(stock, { missingPrice: true }) }).vwap,
    ).toBeUndefined()
    expect(indicatorsFor(stock, { volatilityPct: -2 }).volatility).toBeUndefined()
    expect(indicatorsFor(stock, { vwapDeviationPct: -100 }).vwap).toBeUndefined()
    expect(indicatorsFor(stock, { turnoverPct: -1 }).turnover).toBeUndefined()
  })
})
describe('实时来源和时间约束', () => {
  it.each([true, false])('真实源不接受模拟参数，来源和量价分离 crypto=%s', (crypto) => {
    const q = live(6, crypto)
    const actual = indicatorsFor(q, { now, turnoverPct: 3, volatilityPct: 3, vwapDeviationPct: 8 })
    expect(actual).toEqual(indicatorsFor(q, { now }))
    expect(actual.volatility?.samples).toBe(5)
    expect(actual.vwap?.price).toBeCloseTo(103.3333333333)
    expect(actual.vwap?.approximate).toBe(false)
    expect(actual.vwap?.method).toContain(crypto ? 'Kraken' : 'Finnhub')
    expect(actual.turnover).toBeUndefined()
    const mismatched = { ...q, recent: { ...q.recent!, basis: 'split:2' } }
    expect(indicatorsFor(mismatched, { now }).volatility).toBeUndefined()
    expect(indicatorsFor({ ...q, splitFactor: 2 }, { now }).vwap).toBeUndefined()
  })
  it('缺口、重复、当前半分钟及无效价格不会拼接，成交量错误不污染收盘波动率', () => {
    const q = live(8)
    const series = q.recent!
    const view = () => indicatorsFor(q, { now })
    series.bars.splice(-4, 1)
    expect(view().volatility).toBeUndefined()
    series.bars = bars(8)
    series.bars.push(series.bars[0])
    expect(view().volatility).toBeUndefined()
    series.bars = bars(8)
    series.bars.at(-1)!.start = edge
    expect(view().volatility).toBeUndefined()
    series.bars = bars(8)
    series.bars[0].volume = -1
    expect(view().vwap).toBeUndefined()
    expect(view().volatility).toBeDefined()
    series.bars[0].close = 0
    expect(view().volatility).toBeUndefined()
  })
  it('短窗口只允许独立且有效的 Kraken 24 小时均价，不从日量推算', () => {
    const q = { ...live(5), vwap24h: 102, volume: 1000 }
    const result = indicatorsFor(q, { now })
    expect(result.volatility).toBeUndefined()
    expect(result.vwap).toMatchObject({ price: 102, approximate: false })
    expect(result.vwap?.method).toContain('24 小时')
    expect(Date.parse(result.vwap!.to) - Date.parse(result.vwap!.from)).toBe(86400000)
    expect(indicatorsFor({ ...q, volume: 0 }, { now }).vwap).toBeUndefined()
    expect(indicatorsFor({ ...live(5, false), vwap24h: 100 }, { now }).vwap).toBeUndefined()
  })
  it('断线、价格失效、停牌或拆股口径冲突时停用当前指标', () => {
    const q = live(15, false)
    for (const connection of ['Reconnecting', 'Offline'] as const) {
      expect(
        indicatorsFor(q, { now, info: activityFor(q, { now, connection }) }).volatility,
      ).toBeUndefined()
    }
    for (const change of [
      { marketStatus: 'Halted' as const },
      { price: NaN },
      { timestamp: new Date(now - 600_000).toISOString() },
      { splitFactor: 0 },
    ]) {
      expect(indicatorsFor({ ...q, ...change }, { now }).vwap).toBeUndefined()
    }
    expect(indicatorsFor(q, { now, afterSplit: '2026-12-12' }).volatility).toBeUndefined()
    expect(indicatorsFor(q, { now, afterSplit: '2026-02-30' }).vwap).toBeUndefined()
    expect(indicatorsFor(q, { now, afterSplit: '2026-12-11' }).volatility).toBeDefined()
  })
})
describe('EODHD 日线独立口径', () => {
  const dates = ['02', '03', '04', '07', '08', '09', '10', '11']
  const adjusted: AdjustedDaily = {
    id: stock.id,
    source: 'EODHD',
    basis: 'splits-and-dividends',
    points: dates.map((d, i) => ({
      time: Date.parse('2026-12-' + d) / 1000,
      value: i % 2 ? 50 : 49,
    })),
  }
  const close = Date.parse('2026-12-11T21:00:00Z')
  const q: Quote = {
    ...stock,
    mode: 'delayed',
    source: 'EODHD · 延迟',
    timestamp: new Date(close).toISOString(),
    dailyAdjusted: adjusted,
  }
  it('盘中不纳入当日未完结日线，周末只用上个完整交易日及以前的复权收盘', () => {
    const session = indicatorsFor({ ...q, timestamp: new Date(now).toISOString() }, { now })
    expect(session.volatility).toMatchObject({ to: '2026-12-10', samples: 6 })
    const weekend = indicatorsFor(q, { now: close + 86400000 })
    expect(weekend.volatility).toMatchObject({
      frequency: '日线 · 拆股及股息复权',
      to: '2026-12-11',
      samples: 7,
    })
    expect(weekend.volatility?.value).toBeCloseTo(
      logVolatility(adjusted.points.map((p) => p.value))!,
    )
    expect(weekend.turnover).toBeUndefined()
    expect(weekend.vwap).toBeUndefined()
  })
  it('缺少最近日、异源或缺失复权因子时拒绝取原始报价代替', () => {
    for (const dailyAdjusted of [
      undefined,
      { ...adjusted, id: 'other' },
      { ...adjusted, points: adjusted.points.slice(0, -1) },
      { ...adjusted, points: adjusted.points.filter((_, i) => i !== 5) },
    ]) {
      expect(indicatorsFor({ ...q, dailyAdjusted }, { now: close }).volatility).toBeUndefined()
    }
    expect(indicatorsFor({ ...q, source: 'Tushare' }, { now: close }).volatility).toBeUndefined()
  })
})
it('港元连续成交足量才提供港股 VWAP，不冒用美股口径或日线', () => {
  const at = Date.parse('2026-12-14T02:00:05Z')
  const q: Quote = {
    ...quotes.find((v) => v.symbol === '0700.HK')!,
    mode: 'live',
    source: 'HK · 授权成交',
    price: 105,
    timestamp: new Date(at).toISOString(),
  }
  const series = minuteSeries(q)
  q.recent = { ...series, bars: bars(6).map((b) => ({ ...b, start: b.start + at - now })) }
  q.minutes = { ...series, current: { start: at - 5000 - minute, volume: 6 }, history: [] }
  const out = indicatorsFor(q, { now: at })
  expect(out.vwap?.method).toContain('港股')
  expect(out.vwap?.method).not.toContain('Finnhub')
  expect(out.vwap?.approximate).toBe(false)
  for (const invalid of [
    { currency: 'CNY' as const },
    { source: 'Finnhub' },
    { recent: undefined },
    { id: 'HKEX:stock:0700.HK:CNY' },
  ])
    expect(indicatorsFor({ ...q, ...invalid }, { now: at }).vwap).toBeUndefined()
})
