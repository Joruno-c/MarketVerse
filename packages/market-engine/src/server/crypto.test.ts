import { expect, it, vi } from 'vitest'
import { quotes } from '../demo'
import { materialize } from '../listings'
import { fetchCryptoHistory, KrakenTicker, parseTick } from './crypto'

it('accepts a complete 30-day hourly window and the open candle at its edge', async () => {
  const now = Date.parse('2026-12-11T20:00:00Z')
  const series = Array.from({ length: 721 }, (_, i) => [
    now / 1000 - 3600 * (720 - i),
    0,
    0,
    0,
    100,
  ])
  const data = await fetchCryptoHistory(
    btc,
    '1M',
    async () => Response.json({ error: [], result: { XXBTZUSD: series } }),
    now,
  )
  expect(data).toHaveLength(721)
})

const time = Date.parse('2026-12-11T20:00:00Z')
const btc = quotes.find((q) => q.symbol === 'BTC')!
const frame = {
  symbol: 'BTC/USD',
  last: 101,
  volume: 53,
  vwap: 99,
  change_pct: 1,
  change: 1,
  timestamp: new Date(time).toISOString(),
}

it('uses the exchange timestamp and never fills missing values with synthetic metrics', () => {
  const row = parseTick(frame, time)!
  expect(row).toMatchObject({
    id: btc.id,
    price: 101,
    mode: 'live',
    turnover24h: 5247,
    timestamp: frame.timestamp,
  })
  const [q] = materialize('CRYPTO', [row])
  expect(q.marketCap).toBeNaN()
  expect(q.rvol).toBeNaN()
  expect(q.price).toEqual(row.price)
  expect(q.exchange).toBe('KRAKEN')
  expect(materialize('US', [row])).toEqual([])
  expect(materialize('CRYPTO', [{ ...row, price: 0 }])).toEqual([])
  expect(materialize('CRYPTO', [{ ...row, id: 'fake' }])).toEqual([])
})
it.each([
  { last: NaN },
  { last: 0 },
  { volume: -1 },
  { change_pct: -100 },
  { symbol: 'BTC/EUR' },
  { symbol: 'NOTREAL/USD' },
  { timestamp: 'yesterday' },
  { timestamp: new Date(time + 62000).toISOString() },
  { timestamp: new Date(time - 86401000).toISOString() },
])('rejects invalid tick %o', (patch) => {
  expect(parseTick({ ...frame, ...patch }, time)).toBeUndefined()
})
it('shares a stream, rejects older frames, backs off and disconnects when idle', async () => {
  vi.useFakeTimers()
  vi.setSystemTime(time)
  try {
    const close = vi.fn(),
      send = vi.fn()
    const socket = { close, send } as unknown as WebSocket
    const connect = vi.fn(() => socket)
    const ws = new KrakenTicker(connect)
    const sendTick = (data: object) =>
      socket.onmessage!({
        data: JSON.stringify({ channel: 'ticker', data: [data] }),
      } as MessageEvent)
    const first = ws.read()
    socket.onopen!({} as Event)
    expect(JSON.parse(send.mock.calls[0][0]).params.symbol).toHaveLength(48)
    sendTick(frame)
    sendTick({ ...frame, last: 30, timestamp: new Date(time - 500).toISOString() })
    await vi.advanceTimersByTimeAsync(3600)
    expect(await first).toMatchObject([{ price: 101 }])
    expect(await ws.read()).toMatchObject([{ price: 101 }])
    expect(connect).toHaveBeenCalledOnce()
    socket.onclose!({} as CloseEvent)
    await expect(ws.read()).rejects.toMatchObject({ code: 'offline', retryAfterMs: 3000 })
    await vi.advanceTimersByTimeAsync(3100)
    const second = ws.read()
    sendTick(frame)
    await vi.advanceTimersByTimeAsync(3600)
    await second
    for (let i = 0; i < 6; i++) {
      socket.onmessage!({ data: '{"channel":"heartbeat"}' } as MessageEvent)
      await vi.advanceTimersByTimeAsync(4000)
    }
    expect(connect).toHaveBeenCalledTimes(2)
    expect(close).toHaveBeenCalledTimes(2)
  } finally {
    vi.useRealTimers()
  }
})
it('retains sorted OHLC closes within the requested range and interprets rate limits', async () => {
  const now = time / 1000
  const bar = (time: number, v: string) => [time, 0, 0, 0, v]
  const response = () =>
    Response.json({
      error: [],
      result: {
        XXBTZUSD: [
          bar(now - 100000, '101'),
          bar(now - 900, '100'),
          bar(now - 900, '125'),
          bar(now - 600, '-5'),
          bar(now - 300, '99'),
          bar(now + 5, '103'),
        ],
        last: now,
      },
    })
  const data = await fetchCryptoHistory(
    btc,
    '1D',
    async (url) => {
      expect(String(url)).toContain('pair=BTCUSD&interval=5')
      return response()
    },
    time,
  )
  expect(data).toEqual([
    { time: now - 900, value: 100 },
    { time: now - 300, value: 99 },
  ])
  await expect(
    fetchCryptoHistory(
      btc,
      '1Y',
      async () => new Response(null, { status: 429, headers: { 'Retry-After': '22' } }),
    ),
  ).rejects.toMatchObject({ code: 'throttled', retryAfterMs: 22000 })
  await expect(fetchCryptoHistory(quotes[0], '1D', async () => response())).rejects.toMatchObject({
    code: 'unsupported',
  })
})
it('按币对区分 ticker 确认、首帧、成交触发更新与 OHLC 分钟，心跳和缓存不计入', async () => {
  vi.useFakeTimers()
  vi.setSystemTime(time)
  const socket = { send: vi.fn(), close: vi.fn() } as unknown as WebSocket
  const ws = new KrakenTicker(() => socket)
  const events: import('./feedEvent').FeedEvent[] = []
  ws.observer = (e) => events.push(e)
  try {
    const read = ws.read()
    socket.onopen!({} as Event)
    const emit = (msg: unknown) => socket.onmessage!({ data: JSON.stringify(msg) } as MessageEvent)
    emit({
      method: 'subscribe',
      result: { symbol: frame.symbol, channel: 'ticker' },
      success: true,
    })
    emit({ channel: 'ticker', type: 'snapshot', data: [frame] })
    emit({ channel: 'ticker', type: 'update', data: [{ ...frame, last: 100 }] })
    emit({
      channel: 'ohlc',
      type: 'update',
      data: [{ symbol: frame.symbol, interval: 1, interval_begin: frame.timestamp, volume: 3 }],
    })
    emit({ channel: 'heartbeat' })
    emit({
      channel: 'ticker',
      type: 'update',
      data: [
        { ...frame, last: 99 },
        { ...frame, last: 100 },
      ],
    })
    await vi.advanceTimersByTimeAsync(3600)
    await read
    expect((await ws.read())[0].price).toBe(99)
    expect(events.filter((e) => e.kind === 'request')).toHaveLength(48)
    expect(events.filter((e) => e.id === btc.id).map((e) => e.kind)).toEqual([
      'request',
      'confirm',
      'snapshot',
      'ticker',
      'ohlc',
      'ticker',
      'duplicate',
    ])
  } finally {
    ws.close()
    vi.useRealTimers()
  }
})
