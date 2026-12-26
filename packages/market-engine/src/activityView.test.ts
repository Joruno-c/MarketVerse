import { expect, it } from 'vitest'
import type { Quote } from '@marketverse/shared'
import { activityFor, minuteSeries } from './activity'
import { activityView } from './activityView'
import { quotes } from './demo'
import { comparableStarts, MINUTE } from './session'

const now = Date.parse('2026-12-14T15:01:10Z')
const start = Date.parse('2026-12-14T15:00:00Z')
const stock = quotes.find((q) => q.symbol === 'AAPL')!
const mark: Quote = {
  ...stock,
  timestamp: new Date(now).toISOString(),
  mode: 'live',
  source: 'Finnhub',
  volume: NaN,
  turnover: NaN,
  rvol: NaN,
}
const snapshot: Quote = { ...mark, mode: 'delayed', source: 'EODHD · 公开样本', volume: 8000 }
const observe = (q: Quote) => activityView(activityFor(q, { now }))
function windowFor(q: Quote, volume: number, count: number, mean = 100) {
  return {
    ...minuteSeries(q),
    current: { start, volume },
    history: comparableStarts(q.market, start)
      .slice(0, count)
      .map((start) => ({ start, volume: mean })),
  }
}

it('实时报价从首根完整分钟开始独立显示成交数量，五个有效历史样本才切换为 RVOL', () => {
  for (const count of [0, 1, 4]) {
    const minutes = windowFor(mark, 300, count)
    const info = activityFor({ ...mark, minutes }, { now, samples: 20, rvol: 3 })
    expect(info).toMatchObject({ samples: count, volume: 300 })
    expect(info.rvol).toBeUndefined()
    expect(info.activity).toBeUndefined()
    const view = activityView(info)
    expect(view).toEqual({ kind: 'minute', busy: Math.log1p(300) / Math.log1p(1e6) })
    expect(observe({ ...mark, minutes, volume: 9e10, turnover: 1e6, price: 7, rvol: 9 })).toEqual(
      view,
    )
  }
  expect(observe({ ...mark, minutes: windowFor(mark, 300, 5, 0) }).kind).toBe('minute')
  expect(observe({ ...mark, minutes: windowFor(mark, 300, 5) })).toMatchObject({
    kind: 'relative',
    rvol: 3,
    busy: Math.log1p(3) / Math.log(6),
  })
  expect(observe({ ...mark, minutes: windowFor(mark, 0, 0) })).toEqual({ kind: 'minute', busy: 0 })
  expect(observe({ ...mark, minutes: windowFor(mark, 0, 5) })).toEqual({
    kind: 'relative',
    rvol: 0,
    busy: 0,
  })
  expect(observe({ ...mark, minutes: windowFor(mark, 1e9, 1) }).busy).toBe(1)
})

it('模拟历史、真实交易对、滚动 24 小时数量与日频数据互不替代', () => {
  const coin: Quote = {
    ...quotes.find((q) => q.symbol === 'BTC')!,
    mode: 'live',
    source: 'Kraken',
    timestamp: mark.timestamp,
    turnover24h: 8e8,
    volume: 5e5,
    rvol: 12,
  }
  expect(observe(coin)).toEqual({ kind: 'neutral' })
  const demo = activityFor(stock)
  expect(demo.mode).toBe('Demo')
  expect(activityView(demo).kind).toBe('relative')
  const minute = observe({ ...coin, minutes: windowFor(coin, 0.001, 0) })
  expect(minute).toEqual({ kind: 'minute', busy: Math.log1p(1) / Math.log1p(1e9) })
  expect(observe({ ...coin, minutes: windowFor(mark, 300, 5) }).kind).toBe('neutral')
})

it('日频卡保留交易日、单位和累计时点，股数不明时不猜单位，不产生街景强度或历史倍数', () => {
  const info = activityFor(snapshot, { now })
  expect(info).toMatchObject({ samples: 0, volumeQuality: 'Missing' })
  expect(info.volume).toBeUndefined()
  expect(activityView(info)).toEqual({
    kind: 'daily',
    daily: {
      measure: 'volume',
      period: '2026-12-14 截至 15:01 UTC 累计',
      unit: '（来源单位）',
      value: 8000,
    },
  })
  const previous = {
    ...snapshot,
    source: 'AlphaDojo · 交易日参考价',
    timestamp: '2026-12-11T00:00:00.000Z',
    volume: NaN,
    turnover: 5123.45,
  }
  expect(observe(previous)).toEqual({
    kind: 'daily',
    daily: { measure: 'turnover', value: 5123.45, unit: 'USD', period: '2026-12-11 日终' },
  })
  expect(observe({ ...previous, timestamp: '2026-12-14T00:00:00Z' }).kind).toBe('neutral')
  const hk: Quote = {
    ...quotes.find((q) => q.symbol === '0700.HK')!,
    mode: 'delayed',
    source: 'Tushare · 港股日终',
    timestamp: '2026-12-14T00:00:00.000Z',
    volume: 0,
  }
  expect(observe(hk)).toMatchObject({
    kind: 'daily',
    daily: { value: 0, unit: '股', period: '2026-12-14 日终' },
  })
})

it('断线、异常、缺量与状态未知时不把失效的分钟或其他口径冒充日量', () => {
  const minutes = windowFor(snapshot, 300, 3)
  for (const q of [
    { ...snapshot, volume: NaN },
    { ...snapshot, volume: -1 },
    { ...snapshot, volume: Infinity },
    { ...snapshot, volume: 0.5 },
    { ...snapshot, source: '未说明口径的文件' },
    { ...snapshot, source: 'Finnhub' },
    { ...snapshot, source: 'Tushare · 港股日终' },
    { ...snapshot, invalidMinute: start },
    { ...snapshot, timestamp: new Date(now + 1).toISOString() },
    { ...snapshot, timestamp: '2026-12-13T15:01:10Z' },
    { ...snapshot, price: -5 },
    { ...snapshot, minutes: { ...minutes, current: { start, volume: -4 } } },
    { ...snapshot, minutes: { ...minutes, current: { start: start - MINUTE, volume: 123 } } },
    { ...snapshot, minutes: { ...minutes, current: { start: start + MINUTE, volume: 123 } } },
  ])
    expect(observe(q)).toEqual({ kind: 'neutral' })
  for (const q of [snapshot, { ...snapshot, minutes }]) {
    expect(activityView(activityFor(q, { now, connection: 'Offline' })).kind).toBe('neutral')
    for (const marketStatus of ['Unknown', 'Halted', 'Auction'] as const)
      expect(observe({ ...q, marketStatus }).kind).toBe('neutral')
  }
})

it('港股延迟快照按一小时判断鲜度，日累计成交量保持来源单位，只有日终价可跨交易日沿用', () => {
  const clock = Date.parse('2026-12-11T03:00:45.000Z')
  const hk: Quote = {
    ...quotes.find((q) => q.symbol === '0700.HK')!,
    mode: 'delayed',
    source: 'EODHD · 延迟',
    timestamp: '2026-12-11T02:00:45.000Z',
    volume: 12345,
  }
  const atLimit = activityFor(hk, { now: clock })
  expect(atLimit.priceQuality).toBe('Fresh')
  expect(activityView(atLimit)).toEqual({
    kind: 'daily',
    daily: {
      measure: 'volume',
      value: 12345,
      unit: '（来源单位）',
      period: '2026-12-11 截至 02:00 UTC 累计',
    },
  })
  const expired = activityFor(hk, { now: clock + 1 })
  expect(expired.priceQuality).toBe('Stale')
  expect(activityView(expired)).toEqual({ kind: 'neutral' })
  const close = activityFor(
    { ...hk, source: 'Tushare · 港股日终', timestamp: '2026-12-10T00:00:00.000Z' },
    { now: clock },
  )
  expect(close.priceQuality).toBe('Fresh')
  expect(close.daily).toMatchObject({ unit: '股', period: '2026-12-10 日终' })
  const hkex = activityFor(
    { ...hk, source: '港交所 · 每日报价表', timestamp: '2026-12-10T08:10:00.000Z' },
    { now: clock },
  )
  expect(hkex.priceQuality).toBe('Fresh')
})

it('街景只随同一分钟成交变化，日量和错误连接均无实时强度', () => {
  const minutes = windowFor(mark, 460, 5)
  const a = observe({ ...mark, minutes })
  expect(a).toEqual(observe({ ...mark, minutes, price: 84, change: -16 }))
  expect(a.busy).toBeCloseTo(0.96, 2)
  expect(observe(snapshot).busy).toBeUndefined()
  expect(activityView(activityFor({ ...mark, minutes }, { now, connection: 'Offline' })).kind).toBe(
    'neutral',
  )
})
