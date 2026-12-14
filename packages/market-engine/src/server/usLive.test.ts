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
