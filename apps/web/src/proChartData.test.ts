import { afterEach, expect, it, vi } from 'vitest'
import { minuteSeries, quotes } from '@marketverse/market-engine'
import type { Quote, WorldBar } from '@marketverse/shared'
import { cachedBars, completedCrypto, historyPath, loadHistory, validatedBars } from './ChartData'
import {
  aggregate,
  analyse,
  dailySamples,
  demoDaily,
  sampleTime,
  sessionSamples,
} from './proChartData'

const demo = quotes.find((q) => q.symbol === 'AAPL')!
const time = (iso: string) => Date.parse(iso) / 1000
const live: Quote = {
  ...demo,
  source: 'Finnhub',
  mode: 'live',
  price: 123,
  timestamp: '2026-06-03T00:30:00.000Z',
}
const bars: WorldBar[] = ['2025-12-28', '2025-12-29', '2025-12-31', '2026-01-02', '2026-01-05'].map(
  (s, i) => ({
    time: time(s),
    open: 10 + i,
    high: 15 + i,
    low: 9 + i,
    close: 13 + i,
    volume: 100 + i,
  }),
)
const raw = bars.map(({ time, close }) => ({ time, value: close }))

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

it('离线日线、分时与同一报价一致，实价禁止走合成路径', () => {
  const network = vi.fn()
  vi.stubGlobal('fetch', network)
  const intraday = sessionSamples(demo, [{ time: 1, value: 20 }])
  const day = demoDaily(demo)
  expect(day).toEqual(demoDaily(demo))
  expect(intraday).toHaveLength(96)
  expect(intraday.at(-1)?.value).toBe(demo.price)
  expect(intraday.reduce((n, p) => n + p.volume!, 0)).toBe(demo.volume)
  expect(day.at(-1)?.bar).toMatchObject({
    open: intraday[0].value,
    close: demo.price,
    volume: demo.volume,
    high: Math.max(...intraday.map((p) => p.value)),
    low: Math.min(...intraday.map((p) => p.value)),
  })
  expect(day).toHaveLength(252)
  expect(100 * (day.at(-1)!.value / day.at(-2)!.value - 1)).toBeCloseTo(demo.change)
  expect(
    validatedBars(
      day.map((p) => p.bar),
      day,
      false,
    ),
  ).toHaveLength(day.length)
  expect(() => demoDaily(live)).toThrow()
  expect(network).not.toHaveBeenCalled()
})
it('依照周一和自然月跨年聚合量价，首末标签以最后的实际交易日为准', () => {
  const samples = dailySamples(raw, bars, false)
  const weekly = aggregate(samples, 'week')
  expect(weekly).toHaveLength(3)
  expect(weekly[1].bar).toEqual({
    time: time('2026-01-02'),
    open: 11,
    high: 18,
    low: 10,
    close: 16,
    volume: 306,
  })
  expect(aggregate(samples, 'month').map((p) => p.bar)).toEqual([
    { time: time('2025-12-31'), open: 10, high: 17, low: 9, close: 15, volume: 303 },
    { time: time('2026-01-05'), open: 13, high: 19, low: 12, close: 17, volume: 207 },
  ])
  expect(aggregate(dailySamples(raw, undefined, false), 'month')).toEqual([raw[2], raw[4]])
  expect(bars[0].volume).toBe(100)
})
it('收盘、日期或成交量不匹配时拒绝量价副本，允许较短的已验证尾段', () => {
  expect(validatedBars(bars.slice(-2), raw, false)).toEqual(bars.slice(-2))
  expect(validatedBars(bars.slice(-2), raw, true)).toBeUndefined()
  for (const patch of [
    { close: 1 },
    { time: bars[0].time + 1 },
    { low: 11 },
    { open: 0 },
    { high: 12 },
    { volume: -1 },
    { volume: NaN },
    { volume: 1.5 },
  ])
    expect(validatedBars([{ ...bars[0], ...patch }, ...bars.slice(1)], raw, false)).toBeUndefined()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-01-05T00:10:00Z'))
  expect(dailySamples(raw, bars, true).at(-1)?.bar).toEqual(bars.at(-2))
  expect(dailySamples(raw, undefined, true)).toEqual(raw.slice(0, -1))
  expect(dailySamples(raw.slice(0, -1), bars.slice(0, -1), true).at(-1)?.bar).toEqual(bars.at(-2))
})
it('跨午夜锁定原请求的未完成日线，缓存过期后只在手动加载时更新', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  const start = time('2026-01-05')
  const path = '/api/history/CRYPTO/BTC/1Y'
  vi.setSystemTime((start + 86400 - 2) * 1000)
  const request = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ points: raw, closedBefore: start }))
    .mockResolvedValueOnce(Response.json({ points: raw, closedBefore: start + 86400 }))
  vi.stubGlobal('fetch', request)
  const first = await loadHistory(path)
  vi.setSystemTime((start + 86400 + 2) * 1000)
  expect(await loadHistory(path)).toBe(first)
  expect(completedCrypto(first, '1Y')).toEqual(raw.slice(0, -1))
  vi.setSystemTime((start + 86400 + 70) * 1000)
  expect(request).toHaveBeenCalledTimes(1)
  const fresh = await loadHistory(path)
  expect(completedCrypto(fresh, '1Y')).toEqual(raw)
  expect(completedCrypto(first, '1Y')).toEqual(raw.slice(0, -1))
  expect(request).toHaveBeenCalledTimes(2)
})
it('同一份请求按港股供应商隔离蜡烛，旧收盘数组无法套用新缓存', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-02-01'))
  const hk: Quote = { ...quotes.find((q) => q.symbol === '0700.HK')!, mode: 'delayed' }
  const path = historyPath(hk, '1Y')
  const request = vi.fn(async () => Response.json({ points: raw, bars, hkVendor: 'eodhd' }))
  vi.stubGlobal('fetch', request)
  const points = await loadHistory(path, 'eodhd')
  expect(cachedBars(path, points, 'eodhd')).toEqual(bars)
  expect(cachedBars(path, points, 'tushare')).toBeUndefined()
  expect(cachedBars(path, [...points], 'eodhd')).toBeUndefined()
  vi.setSystemTime(Date.now() + 3600001)
  expect(cachedBars(path, points, 'eodhd')).toBeUndefined()
  expect(request).toHaveBeenCalledTimes(1)
})
it('分时按交易地日历筛选含夏令时的会话，排除未来点、同秒重复和日终来源', () => {
  const end = time(live.timestamp)
  expect(sampleTime(end, 'US')).toBe('2026-06-02 20:30:00')
  expect(sampleTime(end, 'HK')).toBe('2026-06-03 08:30:00')
  expect(sampleTime(time('2026-01-01T14:30:00Z'), 'US')).toBe('2026-01-01 09:30:00')
  const observations = [
    { time: end - 10, value: 10 },
    { time: end - 100, value: 11 },
    { time: end - 10, value: 12 },
    { time: end - 1, value: NaN },
    { time: end + 1, value: 14 },
    { time: end, value: 99 },
    { time: time('2026-06-02T03:59:59Z'), value: 18 },
  ]
  expect(sessionSamples(live, observations)).toEqual([
    { time: end - 100, value: 11 },
    { time: end - 10, value: 12 },
    { time: end, value: 123 },
  ])
  expect(sessionSamples({ ...live, source: 'Tushare · 港股日终' }, observations)).toEqual([])
})
it('完整分钟只替换同源同口径的分钟内快照，无量不补零，不把日累计量当分钟量', () => {
  const end = time(live.timestamp)
  const observations = [{ time: end - 50, value: 121 }]
  const recent = {
    ...minuteSeries(live),
    bars: [
      { start: (end - 120) * 1000, close: 120 },
      { start: (end - 60) * 1000, close: 122, volume: 55 },
      { start: end * 1000, close: 900, volume: 80 },
    ],
  }
  expect(sessionSamples({ ...live, recent }, observations)).toEqual([
    { time: end - 120, value: 120, volume: undefined },
    { time: end - 60, value: 122, volume: 55 },
    { time: end, value: 123 },
  ])
  for (const patch of [{ basis: 'split:2' }, { id: 'other' }, { source: 'Kraken' }]) {
    expect(sessionSamples({ ...live, recent: { ...recent, ...patch } }, observations)).toEqual([
      ...observations,
      { time: end, value: 123 },
    ])
  }
})
it('均线、布林带、MACD 与 Wilder RSI 逐点计算，不偷看未来样本', () => {
  const series = Array.from({ length: 20 }, (_, i) => ({ time: i, value: i + 1 }))
  const result = analyse(series)
  expect(result[3].ma5).toBeUndefined()
  expect(result[18].upper).toBeUndefined()
  expect(result[19]).toMatchObject({ ma5: 18, ma10: 15.5, ma20: 10.5, average: 10.5 })
  expect(result[19].upper).toBeCloseTo(10.5 + 2 * Math.sqrt(33.25))
  expect(result[19].lower).toBeCloseTo(10.5 - 2 * Math.sqrt(33.25))
  expect(result[1].dif).toBeCloseTo(2 / 13 - 2 / 27)
  expect(result[1].macd).toBeCloseTo(1.6 * (2 / 13 - 2 / 27))
  expect(result[13].rsi).toBeUndefined()
  expect(result[14].rsi).toBeCloseTo(100)
  expect(analyse(series.map((p) => ({ ...p, value: 42 }))).at(-1)?.rsi).toBe(50)
  expect(analyse(series.map((p) => ({ ...p, value: 21 - p.value }))).at(-1)?.rsi).toBe(0)
  expect(analyse(series.slice(0, 17))).toEqual(result.slice(0, 17))
})
