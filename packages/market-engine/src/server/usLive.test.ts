import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { UsLive } from './usLive'

const friday = '2026-12-11T21:00:00.000Z'
const closeTime = Date.parse(friday)
const base = { t: closeTime / 1000, c: 105, pc: 100, dp: 5 }
const auth = 'test-only'

class Socket {
  onopen?: () => void
  onmessage?: (e: { data: string }) => void
  onclose?: (e: { code: number }) => void
  onerror?: () => void
  send = vi.fn<(text: string) => void>()
  close = vi.fn()
  trades(...data: unknown[]) {
    this.onmessage?.({ data: JSON.stringify({ type: 'trade', data }) })
  }
}

function setup(fetcher: typeof fetch = async () => Response.json(base)) {
  const sockets: Socket[] = []
  const connect = vi.fn<(url: string) => WebSocket>(() => {
    const socket = new Socket()
    sockets.push(socket)
    return socket as unknown as WebSocket
  })
  const request = vi.fn(fetcher)
  const live = new UsLive(auth, request, connect)
  const start = () => {
    const result = live.read()
    sockets.at(-1)?.onopen?.()
    return result
  }
  return { live, sockets, request, connect, start }
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-13T12:00:00Z'))
})
afterEach(() => vi.useRealTimers())

it('缺少密钥时不访问上游', async () => {
  const { connect, request } = setup()
  await expect(new UsLive(' ', request, connect).read()).rejects.toMatchObject({
    code: 'unconfigured',
  })
  expect(connect).not.toHaveBeenCalled()
  expect(request).not.toHaveBeenCalled()
})

it('成交早到 4 秒时保留原时间，跨分钟等本机追上再更新价格、成交量和均价', async () => {
  const startTime = Date.parse('2026-12-14T15:20:00Z')
  vi.setSystemTime(startTime - 10000)
  const { live, start, sockets } = setup(async () =>
    Response.json({ c: 90, pc: 89, t: startTime / 1000 - 15 }),
  )
  await start()
  const tick = { s: 'NVDA', p: 100, t: startTime + 1000, v: 30 }
  vi.setSystemTime(startTime - 3000)
  sockets[0].trades(tick, tick, { ...tick, t: startTime + 2001, p: 999 })
  expect((await live.read())[0].price).toBe(90)
  vi.setSystemTime(tick.t)
  expect((await live.read())[0]).toMatchObject({
    price: 100,
    timestamp: new Date(tick.t).toISOString(),
  })
  vi.setSystemTime(startTime + 56000)
  sockets[0].trades({ ...tick, p: 104, v: 10, t: startTime + 59999 })
  vi.setSystemTime(startTime + 61000)
  expect((await live.read())[0].minutes).toBeUndefined()
  vi.setSystemTime(startTime + 62000)
  expect((await live.read())[0]).toMatchObject({
    price: 104,
    minutes: { current: { start: startTime, volume: 40, revision: 2 } },
    recent: { bars: [{ start: startTime, close: 104, vwap: 101 }] },
  })
  live.close()
})

it.each([false, true])('同毫秒不同成交按到达顺序定收盘价，中途轮询 %s 不改变结果', async (poll) => {
  const time = Date.parse('2026-12-14T15:20:00Z')
  vi.setSystemTime(time - 10000)
  const { live, start, sockets } = setup(async () =>
    Response.json({ c: 90, pc: 89, t: time / 1000 - 15 }),
  )
  await start()
  vi.setSystemTime(time + 1000)
  const tick = { s: 'NVDA', p: 100, t: time + 2000, v: 10 }
  sockets[0].trades({ ...tick, s: 'AAPL', t: time + 5500 }, tick)
  vi.setSystemTime(tick.t)
  if (poll) await live.read()
  vi.setSystemTime(tick.t + 1)
  sockets[0].trades({ ...tick, p: 101, v: 20 }, tick)
  vi.setSystemTime(time + 63000)
  const [stock, apple] = await live.read()
  expect(stock.price).toBe(101)
  expect(stock.minutes?.current.volume).toBe(30)
  expect(stock.recent?.bars[0].close).toBe(101)
  expect(stock.recent?.bars[0].vwap).toBeCloseTo(3020 / 30)
  expect(apple.minutes?.current.volume).toBe(10)
  live.close()
})

it('快照与推送遵守同一个 5 秒上限，异常的未来快照不会压住成交', async () => {
  const time = Date.parse('2026-12-14T15:20:00Z')
  vi.setSystemTime(time - 1)
  const { live, start, sockets } = setup(async (input) =>
    Response.json({
      c: 90,
      pc: 89,
      t: time / 1000 + (String(input).endsWith('NVDA') ? 5 : 4),
    }),
  )
  const initial = await start()
  expect(initial).toHaveLength(5)
  vi.setSystemTime(time)
  sockets[0].trades({ s: 'NVDA', t: time, p: 101, v: 10 })
  expect((await live.read())[0].price).toBe(101)
  live.close()
  const exact = setup(async () => Response.json({ c: 90, pc: 89, t: time / 1000 + 5 }))
  expect(await exact.start()).toHaveLength(6)
  exact.live.close()
})

it('边界重连不报告可能只接收到一部分的分钟，旧连接暂存数据不会补进新订阅', async () => {
  const time = Date.parse('2026-12-14T15:20:00Z')
  vi.setSystemTime(time - 4000)
  const { live, start, sockets } = setup(async () =>
    Response.json({ c: 90, pc: 89, t: time / 1000 - 15 }),
  )
  await start()
  sockets[0].trades({ s: 'NVDA', p: 200, t: time + 500, v: 50 })
  live.close()
  await start()
  vi.setSystemTime(time + 1000)
  expect((await live.read())[0].price).toBe(90)
  sockets[1].trades({ s: 'NVDA', p: 120, t: time + 1000, v: 2 })
  vi.setSystemTime(time + 63000)
  const row = (await live.read())[0]
  expect(row.price).toBe(120)
  expect(row.minutes).toBeUndefined()
  expect(row.recent).toBeUndefined()
  live.close()
})

it('共享一次初始化和一个连接，休市保留原始价格和时间，不带模拟字段', async () => {
  const { live, connect, sockets, start, request } = setup()
  const [rows, other] = await Promise.all([start(), live.read()])
  expect(rows).toEqual(other)
  expect(rows).toHaveLength(6)
  expect(rows[0]).toEqual({
    id: 'NASDAQ:stock:NVDA:USD',
    price: 105,
    timestamp: friday,
    change: 5,
    source: 'Finnhub',
    mode: 'live',
  })
  expect(connect).toHaveBeenCalledExactlyOnceWith('wss://ws.finnhub.io?token=' + auth)
  expect(sockets[0].send.mock.calls.map(([text]) => JSON.parse(text))).toEqual(
    ['NVDA', 'AAPL', 'MSFT', 'GOOGL', 'AMZN', 'TSLA'].map((symbol) => ({
      type: 'subscribe',
      symbol,
    })),
  )
  expect(request).toHaveBeenCalledTimes(6)
  for (const [input, options] of request.mock.calls) {
    const url = new URL(String(input))
    expect(url.origin + url.pathname).toBe('https://finnhub.io/api/v1/quote')
    expect([...url.searchParams.keys()]).toEqual(['symbol'])
    expect(new Headers(options?.headers).get('X-Finnhub-Token')).toBe(auth)
    expect(options?.redirect).toBe('error')
  }
  await vi.advanceTimersByTimeAsync(24999)
  expect(await live.read()).toEqual(rows)
  await vi.advanceTimersByTimeAsync(24999)
  expect(sockets[0].close).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(1)
  expect(sockets[0].close).toHaveBeenCalledTimes(1)
  await start()
  expect(connect).toHaveBeenCalledTimes(2)
  live.close()
})

it('早到成交不被旧快照覆盖，批量更新丢弃异常、过期、倒序和未知成交', async () => {
  const { live, sockets, start, request } = setup()
  const result = start()
  const mark = { s: 'NVDA', p: 125, t: closeTime + 520, v: 15 }
  const socket = sockets[0]
  socket.trades(mark)
  expect((await result)[0]).toMatchObject({
    price: 125,
    change: 25,
    timestamp: '2026-12-11T21:00:00.520Z',
  })
  socket.onmessage?.({ data: 'broken' })
  socket.onmessage?.({ data: '{"type":"ping"}' })
  socket.trades(
    { ...mark, p: 10, t: closeTime + 20 },
    { ...mark, p: 0 },
    { ...mark, p: '3' },
    { ...mark, t: Date.now() + 61_000 },
    { ...mark, t: closeTime / 1000 },
    { ...mark, s: 'BAD' },
    { ...mark, p: 80, s: 'MSFT' },
  )
  const rows = await live.read()
  expect(rows).toHaveLength(6)
  expect(rows[0].price).toBe(125)
  expect(rows[2].change).toBeCloseTo(-20)
  expect(rows[2]).not.toHaveProperty('volume')
  expect(request).toHaveBeenCalledTimes(6)
  live.close()
})

it('纽约交易日期切换时不沿用旧昨收；UTC 跨日不触发错误切换', async () => {
  const { live, start, request, sockets } = setup()
  await start()
  const socket = sockets[0]
  socket.trades({ s: 'NVDA', t: Date.parse('2026-12-12T00:10:00Z'), p: 125 })
  expect((await live.read())[0].change).toBe(25)
  expect(request).toHaveBeenCalledTimes(6)
  const monday = Date.parse('2026-12-14T14:31:00Z')
  vi.setSystemTime(monday)
  request.mockImplementation(async () => Response.json({ c: 124, pc: 105, t: monday / 1000 - 10 }))
  socket.trades({ s: 'NVDA', p: 126, t: monday })
  expect((await live.read())[0]).not.toHaveProperty('change')
  expect((await live.read())[0].change).toBeCloseTo(20)
  expect(request).toHaveBeenCalledTimes(12)
  live.close()
})

it('单个无效报价只影响对应股票；成交缺少昨收则不伪造涨跌', async () => {
  const { live, start, sockets } = setup(async (input) =>
    Response.json(String(input).endsWith('AAPL') ? { c: 0, t: 0 } : base),
  )
  expect(await start()).toHaveLength(5)
  sockets[0].trades({ s: 'AAPL', p: 105, t: closeTime + 200 })
  const rows = await live.read()
  expect(rows).toHaveLength(6)
  expect(rows[1]).not.toHaveProperty('change')
  live.close()
})

it.each([401, 403, 429, 503, 500])(
  'HTTP %i 安全失败，没有二次来源，也不重复使用额度',
  async (status) => {
    const { start, live, connect, sockets } = setup(
      async () => new Response(auth, { status, headers: { 'retry-after': '73' } }),
    )
    const code =
      status === 429 || status === 503 ? 'throttled' : status === 500 ? 'offline' : 'unconfigured'
    const reason = await start().catch((e) => e)
    expect(reason.code).toBe(code)
    if (code === 'throttled') expect(reason.retryAfterMs).toBe(73000)
    expect(sockets[0].close).toHaveBeenCalledOnce()
    expect(String(reason) + JSON.stringify(reason)).not.toContain(auth)
    await expect(live.read()).rejects.toMatchObject({ code })
    expect(connect).toHaveBeenCalledTimes(1)
  },
)

it('密钥不会随连接异常、解析错误和大响应返回', async () => {
  const reject: typeof fetch = async () => {
    throw new Error(auth)
  }
  const invalid: typeof fetch = async () => new Response(auth)
  const oversized: typeof fetch = async () => Response.json({ ...base, extra: auth.repeat(2048) })
  const zero: typeof fetch = async () => Response.json({ c: 0, t: 0 })
  for (const fetcher of [reject, invalid, oversized, zero]) {
    const { start } = setup(fetcher)
    await expect(start()).rejects.toMatchObject({ code: 'offline', message: 'offline' })
  }
  const live = new UsLive(auth, reject, (url) => {
    throw new Error(url)
  })
  await expect(live.read()).rejects.toMatchObject({ code: 'offline', message: 'offline' })
})

it('断线指数退避，重连忽略旧连接上的事件', async () => {
  const { live, start, sockets } = setup()
  await start()
  sockets[0].onerror?.()
  await expect(live.read()).rejects.toMatchObject({ code: 'offline', retryAfterMs: 3000 })
  await vi.advanceTimersByTimeAsync(3000)
  await start()
  sockets[0].trades({ s: 'NVDA', t: closeTime + 900, p: 500 })
  sockets[0].onclose?.({ code: 1008 })
  expect((await live.read())[0].price).toBe(105)
  sockets[1].onclose?.({ code: 1006 })
  await expect(live.read()).rejects.toMatchObject({ code: 'offline', retryAfterMs: 6000 })
})

it('握手超时能退出，收到上游连接数限制时等待一分钟', async () => {
  const { live, start, sockets } = setup()
  const pending = expect(live.read()).rejects.toMatchObject({ code: 'offline' })
  await vi.advanceTimersByTimeAsync(10_000)
  await pending
  await vi.advanceTimersByTimeAsync(3000)
  await start()
  sockets[1].onmessage?.({
    data: JSON.stringify({ type: 'error', msg: 'Connection limit exceeded' }),
  })
  await expect(live.read()).rejects.toMatchObject({ code: 'throttled', retryAfterMs: 60000 })
})
