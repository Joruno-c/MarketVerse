import { afterEach, describe, expect, it, vi } from 'vitest'
import type { RealRow } from '@marketverse/shared'
import { quotes } from '../demo'
import { KrakenTicker } from './crypto'
import { UsLive } from './usLive'
import { MinuteCollector } from './minutes'
import { indicatorsFor } from '../indicators'
import { materialize } from '../listings'

const start = Date.parse('2026-12-11T14:59:00Z')
const now = start + 62000
const id = quotes.find((q) => q.symbol === 'NVDA')!.id
const row: RealRow = {
  id,
  timestamp: new Date(start).toISOString(),
  source: 'Finnhub',
  mode: 'live',
  price: 100,
}

describe('完整分钟订阅', () => {
  it('美股窗口按事件时序保留末价、逐笔成交额和成交量，重连后清空', () => {
    const feed = new MinuteCollector('US')
    feed.connect(start - 19 * 60_000)
    for (let i = 19; i >= 0; i--) {
      const t = start - i * 60_000
      feed.trade(id, t + 2000, 3, 'end', t + 2100, 104)
      feed.trade(id, t + 1000, 1, 'start', t + 3000, 100)
      feed.trade(id, t + 1000, 1, 'start', t + 3100, 100)
    }
    const result = feed.attach({ ...row, timestamp: new Date(now).toISOString() }, now)
    expect(result.recent?.bars).toHaveLength(15)
    expect(result.recent?.bars.at(-1)).toEqual({ start, close: 104, volume: 4, vwap: 103 })
    const indicators = indicatorsFor(materialize('US', [result])[0], { now })
    expect(indicators.volatility?.value).toBe(0)
    expect(indicators.vwap).toMatchObject({ price: 103, approximate: false })
    feed.trade(id, start + 61000, 5, 'next', start + 61000, 110)
    const settling = feed.attach({ ...row, timestamp: new Date(now).toISOString() }, start + 121000)
    expect(settling.minutes).toBeUndefined()
    const previous = indicatorsFor(materialize('US', [settling])[0], { now: start + 121000 })
    expect(previous.vwap).toEqual(indicators.vwap)
    expect(previous.volatility).toEqual(indicators.volatility)
    expect(
      indicatorsFor(materialize('US', [settling])[0], { now: start + 125000 }).vwap,
    ).toBeUndefined()
    feed.connect(now)
    expect(feed.attach(row, now).recent).toBeUndefined()
  })
  it('排除启动时的半分钟、传输缓冲和断线区间', () => {
    const feed = new MinuteCollector('US')
    feed.connect(start + 100)
    feed.trade(id, start + 300, 10, 'a', start + 300)
    expect(feed.sealed(row, now)).toBeUndefined()
    feed.connect(start + 59000)
    feed.trade(id, start + 61000, 0, 'b', start + 61000)
    expect(feed.sealed(row, now + 59999)).toBeUndefined()
    expect(feed.sealed(row, now + 60000)?.current.volume).toBe(0)
    feed.interrupt()
    expect(feed.sealed(row, now + 60000)).toBeUndefined()
    feed.connect(now + 61000)
    feed.trade(id, start + 61000, 1000, 'b', now + 61000)
    expect(feed.sealed(row, now + 61000)).toBeUndefined()
  })
  it('重订后首个完整分钟在封存前 1 ms 仍不可核对，至边界才输出并支持修订', () => {
    const feed = new MinuteCollector('US')
    feed.connect(start - 60000)
    feed.trade(id, start - 59000, 100, 'old', start - 59000, 90)
    feed.interrupt()
    feed.connect(start - 2500)
    feed.trade(id, start - 2000, 20, 'partial', start - 2000, 91)
    expect(feed.attach(row, start + 2000).minutes).toBeUndefined()
    feed.trade(id, start + 1200, 10, 'a', start + 1200, 101)
    feed.trade(id, start + 1200, 10, 'a', start + 1201, 101)
    feed.trade(id, start + 1200, 5, 'b', start + 1202, 102)
    expect(feed.attach(row, start + 61999).minutes).toBeUndefined()
    expect(feed.attach(row, start + 62000).minutes?.current).toEqual({
      start,
      volume: 15,
      revision: 2,
    })
    feed.trade(id, start + 50, 3, 'late', start + 62001, 100)
    const revised = feed.attach(row, start + 62001)
    expect(revised.minutes?.current).toEqual({ start, volume: 18, revision: 3 })
    expect(revised.recent?.bars.at(-1)?.close).toBe(102)
  })
  it('逐笔量去重，迟到修订留在原分钟，异常量不累计', () => {
    const feed = new MinuteCollector('US')
    feed.connect(start)
    feed.trade(id, start + 2000, 20, 'a', start + 2000)
    feed.trade(id, start + 2000, 20, 'a', start + 2100)
    feed.trade(id, start + 60000, 120, 'b', start + 60000)
    expect(feed.sealed(row, now)?.current).toEqual({ start, volume: 20, revision: 1 })
    feed.trade(id, start + 1000, 5, 'c', now)
    expect(feed.sealed(row, now)?.current).toEqual({ start, volume: 25, revision: 2 })
    feed.trade(id, start + 3000, -10, 'd', now)
    expect(feed.sealed(row, now)).toBeUndefined()
    expect(feed.sealed(row, now + 60000)?.current.volume).toBe(120)
    feed.trade(id, start + 70000, Infinity, 'e', now + 60000)
    expect(feed.sealed(row, now + 60000)).toBeUndefined()
  })
  it('忽略盘前及跨分钟乱序噪声', () => {
    const feed = new MinuteCollector('US')
    const early = start - 3600_000
    feed.connect(early)
    feed.trade(id, early, 18, 'a', early)
    expect(feed.sealed(row, early + 62000)).toBeUndefined()
    feed.trade(id, start + 9000, 100, 'b', start + 1000)
    feed.trade(id, start - 1, 100, 'c', now)
    expect(feed.sealed(row, now)).toBeUndefined()
  })
  it('基础币跨日归零，重复、负量和向下修订不产生尖峰', () => {
    const feed = new MinuteCollector('CRYPTO')
    const edge = Date.parse('2026-12-11T23:59:00Z')
    const ticker: RealRow = { ...row, id: 'BTC', source: 'Kraken' }
    feed.connect(edge)
    feed.candle('BTC', edge, 99, edge + 5000)
    feed.candle('BTC', edge, 99, edge + 12000)
    feed.candle('BTC', edge, 90, edge + 48000)
    feed.candle('BTC', edge + 60000, 0.5, edge + 61000)
    expect(feed.sealed(ticker, edge + 63000)?.current).toEqual({
      start: edge,
      volume: 90,
      revision: 2,
    })
    expect(feed.sealed(ticker, edge + 122000)?.current.volume).toBe(0.5)
    feed.candle('BTC', edge + 60000, -1, edge + 122000)
    expect(feed.sealed(ticker, edge + 122000)).toBeUndefined()
  })
})
function fakeSocket() {
  const socket = { send: vi.fn(), close: vi.fn() } as unknown as WebSocket
  return {
    socket,
    open: () => socket.onopen!({} as Event),
    frame: (payload: unknown) =>
      socket.onmessage!({ data: JSON.stringify(payload) } as MessageEvent),
  }
}
describe('接口在同一条订阅上独立更新价格、分钟量', () => {
  afterEach(() => vi.useRealTimers())
  it('Kraken 的历史快照只进入独立指标窗口，首个半分钟不写入本机 RVOL 历史', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(now)
    const { socket, open, frame } = fakeSocket()
    const feed = new KrakenTicker(() => socket)
    try {
      const first = feed.read()
      open()
      const symbol = 'BTC/USD'
      frame({
        channel: 'ticker',
        data: [
          {
            symbol,
            last: 101,
            change_pct: 2,
            volume: 5000,
            vwap: 99,
            timestamp: new Date(now).toISOString(),
          },
        ],
      })
      const data = Array.from({ length: 9 }, (_, i) => ({
        symbol,
        interval: 1,
        interval_begin: new Date(start + (i - 7) * 60_000).toISOString(),
        volume: 1,
        vwap: i === 8 ? 200 : 100,
        close: 100 + i,
      }))
      frame({ channel: 'ohlc', type: 'snapshot', data })
      await vi.advanceTimersByTimeAsync(3600)
      const [snapshot] = await first
      expect(snapshot.minutes).toBeUndefined()
      expect(snapshot.recent?.bars).toHaveLength(8)
      expect(snapshot.vwap24h).toBe(99)
      const info = indicatorsFor(materialize('CRYPTO', [snapshot])[0], { now })
      expect(info.volatility?.samples).toBe(7)
      expect(info.vwap?.price).toBe(100)
      frame({ channel: 'ohlc', type: 'update', data: [{ ...data[7], vwap: 108 }] })
      const [revised] = await feed.read()
      expect(indicatorsFor(materialize('CRYPTO', [revised])[0], { now }).vwap?.price).toBe(101)
    } finally {
      feed.close()
    }
  })
  it('Kraken 取一分钟 OHLC，不使用 24h ticker 量或未完成的下一根', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(start - 5000)
    const { socket, open, frame } = fakeSocket()
    const feed = new KrakenTicker(() => socket)
    try {
      const first = feed.read()
      open()
      const symbol = 'BTC/USD'
      frame({
        channel: 'ticker',
        data: [
          {
            symbol,
            last: 100,
            change_pct: 2,
            volume: 2000,
            vwap: 95,
            timestamp: new Date().toISOString(),
          },
        ],
      })
      await vi.advanceTimersByTimeAsync(3600)
      expect((await first)[0].minutes).toBeUndefined()
      expect(socket.send).toHaveBeenCalledWith(expect.stringContaining('"channel":"ohlc"'))
      vi.setSystemTime(start + 5000)
      const candle = {
        symbol,
        interval: 1,
        interval_begin: new Date(start).toISOString(),
        volume: 0.75,
      }
      frame({
        channel: 'ohlc',
        type: 'update',
        data: [candle, { ...candle, volume: 1.25 }, { ...candle, interval: 5, volume: 34 }],
      })
      for (let time = start + 15000; time < now; time += 10_000) {
        vi.setSystemTime(time)
        frame({ channel: 'heartbeat' })
      }
      vi.setSystemTime(now)
      frame({
        channel: 'ohlc',
        type: 'update',
        data: [{ ...candle, interval_begin: new Date(start + 60000).toISOString(), volume: 5 }],
      })
      const [result] = await feed.read()
      expect(result).toMatchObject({
        volume: 2000,
        turnover24h: 190000,
        price: 100,
        minutes: { unit: 'base', source: 'Kraken', current: { start, volume: 1.25 } },
      })
      frame({
        channel: 'ticker',
        data: [
          { symbol, last: 104, change_pct: 1, volume: -1, timestamp: new Date().toISOString() },
        ],
      })
      expect((await feed.read())[0]).toMatchObject({
        price: 104,
        minutes: { current: { volume: 1.25 } },
      })
      frame({ channel: 'ohlc', type: 'update', data: [{ ...candle, volume: -1 }] })
      const [invalid] = await feed.read()
      expect(invalid.invalidMinute).toBe(start)
      expect(invalid.volume).toBeUndefined()
      expect(invalid.minutes).toBeUndefined()
      vi.setSystemTime(now + 60000)
      frame({ channel: 'heartbeat' })
      expect((await feed.read())[0].minutes).toBeUndefined()
    } finally {
      feed.close()
    }
  })
  it('美股逐笔量可修订，成交重复及乱序不会改写最新价格或重复累加', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(start - 5000)
    const { socket, open, frame } = fakeSocket()
    const feed = new UsLive(
      'test',
      async () => Response.json({ c: 100, t: (start - 5000) / 1000 }),
      () => socket,
    )
    try {
      const first = feed.read()
      open()
      const initial = await first
      expect(initial.find((r) => r.id === id)?.minutes).toBeUndefined()
      vi.setSystemTime(start + 5000)
      const a = { s: 'NVDA', p: 102, t: start + 4000, v: 40, c: ['A'] }
      frame({ type: 'trade', data: [a, a, { ...a, v: 10, c: ['Z'] }] })
      vi.setSystemTime(now)
      frame({
        type: 'trade',
        data: [
          { ...a, p: 101, v: 2, t: start + 2000 },
          { ...a, p: 105, v: 1, t: start + 61000 },
        ],
      })
      const latest = (await feed.read()).find((r) => r.id === id)
      expect(latest).toMatchObject({
        price: 105,
        minutes: { unit: 'shares', source: 'Finnhub', current: { start, volume: 52 } },
      })
      expect(latest?.recent?.bars[0].close).toBe(102)
      expect(latest?.recent?.bars[0].vwap).toBeCloseTo((102 * 50 + 101 * 2) / 52)
      vi.setSystemTime(now + 76000)
      await expect(feed.read()).rejects.toMatchObject({ code: 'offline' })
    } finally {
      feed.close()
    }
  })
})
