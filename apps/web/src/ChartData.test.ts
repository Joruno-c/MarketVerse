import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { indicatorsFor, quotes } from '@marketverse/market-engine'
import type { Quote } from '@marketverse/shared'
import {
  cachedHistory,
  demoPoints,
  historyDelay,
  historyPath,
  loadHistory,
  visiblePoints,
  observeAdjustedDaily,
  withAdjustedDaily,
} from './ChartData'

const sample = quotes.find((q) => q.symbol === 'BTC')!
const crypto: Quote = { ...sample, mode: 'live', price: 26, timestamp: '2026-12-10T11:35:00Z' }
const apple: Quote = { ...quotes.find((q) => q.symbol === 'AAPL')!, mode: 'delayed', price: 12 }
const time = Date.parse(crypto.timestamp) / 1000
const points = [
  { time: time - 600, value: 21 },
  { time: time - 300, value: 23 },
]

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-10T12:00:00Z'))
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

it('模拟轨迹和真实历史严格分离', () => {
  const request = vi.fn()
  vi.stubGlobal('fetch', request)
  expect(demoPoints(sample, '1D').at(-1)?.value).toBe(sample.price)
  expect(() => demoPoints(crypto, '1D')).toThrow()
  expect(() => historyPath(sample, '1D')).toThrow()
  expect(() => visiblePoints(points, sample, '1D')).toThrow()
  expect(request).not.toHaveBeenCalled()
})

it('加密快照只更新最新时刻，不倒写历史，也不改变缓存数组', () => {
  const tail = { time, value: 26 }
  expect(visiblePoints(points, crypto, '1D')).toEqual([...points, tail])
  expect(visiblePoints([...points, { time, value: 33 }], crypto, '1D')).toEqual([...points, tail])
  const newer = [...points, { time: time + 2, value: 30 }]
  expect(visiblePoints(newer, crypto, '1D')).toEqual(newer)
  expect(points).toHaveLength(2)
})

it('股票始终同一年度路径，只在本机裁剪日线', () => {
  const year = historyPath(apple, '1Y')
  expect(year).toBe('/api/history/US/AAPL/1Y')
  expect(historyPath(apple, '1W')).toBe(year)
  const series = [{ time: time - 8 * 86400, value: 18 }, ...points]
  expect(visiblePoints(series, apple, '1W')).toEqual(points)
  expect(visiblePoints(series, apple, '1Y')).toEqual(series)
})

it('复用已加载的复权序列，不请求额外接口、不改变图表，也不向另一资产或来源传递', async () => {
  const raw = ['02', '03', '04', '07', '08', '09'].map((d, i) => ({
    time: Date.parse('2026-12-' + d) / 1000,
    value: i < 3 ? 200 : 100,
  }))
  const q: Quote = { ...apple, source: 'EODHD · 公开样本', timestamp: '2026-12-09T21:00:00Z' }
  const adjustedDaily = {
    id: q.id,
    source: 'EODHD',
    basis: 'splits-and-dividends',
    points: raw.map((p) => ({ ...p, value: 100 })),
  }
  const request = vi.fn(async () => Response.json({ points: raw, adjustedDaily }))
  vi.stubGlobal('fetch', request)
  const listener = vi.fn()
  const stop = observeAdjustedDaily(listener)
  try {
    expect(withAdjustedDaily(q)).toBe(q)
    expect(request).not.toHaveBeenCalled()
    const path = historyPath(q, '1Y')
    expect(await loadHistory(path)).toEqual(raw)
    const enriched = withAdjustedDaily(q)
    expect(indicatorsFor(enriched).volatility?.value).toBe(0)
    expect(indicatorsFor(q).volatility).toBeUndefined()
    expect(withAdjustedDaily({ ...q, id: 'other' }).dailyAdjusted).toBeUndefined()
    expect(
      withAdjustedDaily({ ...q, source: 'Finnhub', mode: 'live' }).dailyAdjusted,
    ).toBeUndefined()
    expect(listener).toHaveBeenCalledTimes(1)
    expect(request).toHaveBeenCalledTimes(1)
    stop()
    vi.setSystemTime(Date.now() + 3600_001)
    expect(withAdjustedDaily(enriched).dailyAdjusted).toBeUndefined()
    adjustedDaily.points[0].time += 86400
    expect(await loadHistory(path)).toEqual(raw)
    expect(withAdjustedDaily(q).dailyAdjusted).toBeUndefined()
    expect(listener).toHaveBeenCalledTimes(1)
  } finally {
    stop()
  }
})

it('并发及反复切换不重复查询，短时快速切换避开网关频次上限', async () => {
  const request = vi.fn(async () => Response.json({ points }))
  vi.stubGlobal('fetch', request)
  const path = historyPath(crypto, '1D')
  expect(path).toBe('/api/history/CRYPTO/BTC/1D')
  const result = loadHistory(path)
  expect(loadHistory(path)).toBe(result)
  expect(historyDelay(path)).toBe(0)
  expect(historyDelay(historyPath(crypto, '1W'))).toBeGreaterThan(1050)
  expect(historyDelay(historyPath(apple, '1Y'))).toBe(0)
  await expect(result).resolves.toEqual(points)
  await expect(loadHistory(path)).resolves.toEqual(points)
  expect(request).toHaveBeenCalledTimes(1)
  expect(request).toHaveBeenCalledWith(
    path,
    expect.objectContaining({
      mode: 'same-origin',
      headers: { 'X-MarketVerse': '1' },
      redirect: 'error',
    }),
  )
  vi.setSystemTime(new Date('2026-12-10T12:01:01Z'))
  expect(cachedHistory(path)).toBeUndefined()
  await loadHistory(path)
  expect(request).toHaveBeenCalledTimes(2)
})

it('无效点和错误响应不缓存，提供真实重试', async () => {
  const path = historyPath(crypto, '3M')
  for (const invalid of [
    [],
    points.slice(0, 1),
    points.slice().reverse(),
    [...points, points[1]],
    [...points, { time, value: 0 }],
    [...points, { time: time + 86400, value: 6 }],
  ]) {
    vi.stubGlobal('fetch', async () => Response.json({ points: invalid }))
    await expect(loadHistory(path)).rejects.toThrow()
    expect(cachedHistory(path)).toBeUndefined()
  }
  vi.stubGlobal('fetch', async () =>
    Response.json({ error: '数据源限流，请稍后重试' }, { status: 429 }),
  )
  await expect(loadHistory(path)).rejects.toThrow('数据源限流')
  vi.stubGlobal('fetch', async () => Response.json({ points }))
  await expect(loadHistory(path)).resolves.toEqual(points)
})

it('港股来源切换隔离并发和已缓存的未复权日线，不接受标签错配，也不推算复权波动率', async () => {
  const hk: Quote = {
    ...quotes.find((q) => q.symbol === '0700.HK')!,
    mode: 'delayed',
    source: 'EODHD · 延迟',
    timestamp: '2026-12-10T03:30:00Z',
  }
  const path = historyPath(hk, '1Y')
  const first = Date.parse('2026-12-08T00:00:00Z') / 1000
  const daily = [
    { time: first, value: 411 },
    { time: first + 86400, value: 422 },
  ]
  const legacy = daily.map((p) => ({ ...p, value: p.value + 2 }))
  const request = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ points: legacy }))
    .mockResolvedValueOnce(Response.json({ hkVendor: 'eodhd', points: daily }))
  vi.stubGlobal('fetch', request)
  const older = loadHistory(path, 'tushare')
  const licensed = loadHistory(path, 'eodhd')
  expect(older).not.toBe(licensed)
  expect(await older).toEqual(legacy)
  expect(await licensed).toEqual(daily)
  expect(cachedHistory(path, 'tushare')).toEqual(legacy)
  expect(cachedHistory(path, 'eodhd')).toEqual(daily)
  expect(withAdjustedDaily(hk).dailyAdjusted).toBeUndefined()
  expect(indicatorsFor(hk).volatility).toBeUndefined()
  expect(indicatorsFor(hk).volatilityReason).toBe('缺少可核实的复权日线')
  const other = '/api/history/HK/9988.HK/1Y'
  request.mockResolvedValueOnce(Response.json({ hkVendor: 'tushare', points: legacy }))
  await expect(loadHistory(other, 'eodhd')).rejects.toThrow('来源已变化')
  expect(cachedHistory(other, 'eodhd')).toBeUndefined()
  request.mockResolvedValueOnce(
    Response.json({ hkVendor: 'eodhd', code: 'unconfigured' }, { status: 503 }),
  )
  await expect(loadHistory(other, 'eodhd')).rejects.toThrow('EODHD_API_TOKEN')
})
it('港股推送只可查看本地分时，禁止加载或拼接延迟日线、目录历史', async () => {
  const q: Quote = {
    ...quotes.find((v) => v.symbol === '0700.HK')!,
    mode: 'live',
    source: 'HK · 授权成交',
  }
  const request = vi.fn<typeof fetch>()
  vi.stubGlobal('fetch', request)
  for (const item of [q, { ...q, worldQuote: true as const }]) {
    expect(historyPath(item, '1Y')).toBe('')
    expect(visiblePoints(points, item, '1Y')).toEqual([])
  }
  const path = '/api/history/HK/0700.HK/1Y'
  expect(cachedHistory(path, 'live')).toBeUndefined()
  await expect(loadHistory(path, 'live')).rejects.toThrow('同源日线')
  expect(request).not.toHaveBeenCalled()
})
