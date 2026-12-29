import type { WorldItem } from '@marketverse/shared'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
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

describe('手动观察目录中的美股逐笔成交', () => {
  const time = Date.parse('2026-12-14T15:20:00Z')
  const item = (symbol = 'AMD', exchange = 'NASDAQ'): WorldItem => ({
    id: exchange + ':stock:' + symbol + ':USD',
    market: 'US',
    kind: 'stock',
    currency: 'USD',
    category: '股票',
    exchange,
    sector: '信息技术',
    name: '示例公司',
    symbol,
    ref: symbol,
  })
  const amd = item()
  const tick = { s: amd.symbol, p: 111, v: 30, t: time, c: ['1'] }
  const actions = (socket: Socket, symbol: string) =>
    socket.send.mock.calls
      .map(([payload]) => JSON.parse(payload))
      .filter((m) => m.symbol === symbol)
      .map((m) => m.type)
  beforeEach(() => vi.setSystemTime(time))

  it('附加观察严格执行 15 秒新鲜边界和 16 秒租期，不进入默认六只的诊断', async () => {
    const { live, sockets, start } = setup()
    const events: import('./feedEvent').FeedEvent[] = []
    live.observer = (event) => events.push(event)
    await start()
    await Promise.all([live.observe(amd), live.observe(item('QCOM')), live.observe(item('CSCO'))])
    const socket = sockets[0]
    socket.trades(tick, { ...tick, s: 'CSCO' })
    await vi.advanceTimersByTimeAsync(15000)
    expect((await live.observe(amd))?.price).toBe(111)
    await vi.advanceTimersByTimeAsync(1)
    expect(await live.observe(amd)).toBeUndefined()
    await vi.advanceTimersByTimeAsync(998)
    expect(actions(socket, 'CSCO')).toEqual(['subscribe'])
    await vi.advanceTimersByTimeAsync(1)
    expect(actions(socket, 'CSCO')).toEqual(['subscribe', 'unsubscribe'])
    expect(events.filter((e) => e.kind === 'trade')).toHaveLength(0)
    expect(events.filter((e) => e.kind === 'request')).toHaveLength(6)
    live.close()
  })

  it('一个连接处理六只精选与手动代码，多次轮询不重复订阅或请求行情快照', async () => {
    const { live, sockets, connect, request } = setup()
    const pending = [live.observe(amd), live.observe(amd), live.observe(item('NVDA'))]
    const defaults = live.read()
    const socket = sockets[0]
    socket.onopen?.()
    expect(await Promise.all(pending)).toEqual([undefined, undefined, undefined])
    expect((await defaults).length).toBe(6)
    expect(connect).toHaveBeenCalledTimes(1)
    expect(request).toHaveBeenCalledTimes(6)
    expect(request.mock.calls.some(([url]) => String(url).includes(amd.symbol))).toBe(false)
    expect(socket.send).toHaveBeenCalledTimes(7)
    expect(actions(socket, amd.symbol)).toEqual(['subscribe'])
    expect(actions(socket, 'NVDA')).toEqual(['subscribe'])
    expect(JSON.parse(socket.send.mock.calls[6][0])).toEqual({
      type: 'subscribe',
      symbol: amd.symbol,
    })
    socket.trades(tick)
    expect(await live.observe(amd)).toEqual({
      id: amd.id,
      source: 'Finnhub · 逐笔成交',
      price: 111,
      mode: 'live',
      timestamp: new Date(time).toISOString(),
    })
    const rows = await live.read()
    expect(rows).toHaveLength(6)
    expect(rows.every((r) => r.id !== amd.id && r.price === 105 && !r.minutes)).toBe(true)
    expect(await live.observe(item('NVDA'))).toBeUndefined()
    socket.trades({ ...tick, s: 'NVDA' })
    expect((await live.observe(item('NVDA')))?.price).toBe(111)
    expect((await live.read()).find((r) => r.id === item('NVDA').id)?.price).toBe(111)
    live.close()
  })

  it('最多额外三只，按最近一次轮询续租 16 秒，到期退订且不影响精选股票', async () => {
    const { live, sockets, start } = setup()
    await start()
    const socket = sockets[0]
    await Promise.all([
      live.observe(amd),
      live.observe(item('QCOM')),
      live.observe(item('CSCO')),
      live.observe(item('NVDA')),
    ])
    await expect(live.observe(item('ORCL', 'NYSE'))).rejects.toMatchObject({
      code: 'throttled',
      retryAfterMs: 16000,
    })
    await vi.advanceTimersByTimeAsync(5000)
    await live.observe(amd)
    await expect(live.observe(item('ORCL', 'NYSE'))).rejects.toMatchObject({
      code: 'throttled',
      retryAfterMs: 11000,
    })
    expect(actions(socket, 'ORCL')).toEqual([])
    await vi.advanceTimersByTimeAsync(11000)
    expect(actions(socket, 'AMD')).toEqual(['subscribe'])
    expect(actions(socket, 'NVDA')).toEqual(['subscribe'])
    expect(actions(socket, 'CSCO')).toEqual(['subscribe', 'unsubscribe'])
    expect(actions(socket, 'QCOM')).toEqual(['subscribe', 'unsubscribe'])
    await live.observe(item('ORCL', 'NYSE'))
    expect(actions(socket, 'ORCL')).toEqual(['subscribe'])
    await vi.advanceTimersByTimeAsync(5000)
    expect(actions(socket, 'AMD')).toEqual(['subscribe', 'unsubscribe'])
    socket.trades({ ...tick, t: Date.now() })
    expect(await live.observe(amd)).toBeUndefined()
    expect(actions(socket, 'AMD')).toEqual(['subscribe', 'unsubscribe', 'subscribe'])
    await vi.advanceTimersByTimeAsync(25000)
    expect(socket.close).toHaveBeenCalledTimes(1)
  })

  it('拒绝早到、无量、错序、标记异常和旧成交，去重后保留最新一笔，不累计成交量', async () => {
    const { live, sockets, start } = setup()
    await start()
    const socket = sockets[0]
    await live.observe(amd)
    for (const delta of [
      { v: 0 },
      { v: -1 },
      { v: 0.5 },
      { v: '100' },
      { v: undefined },
      { v: 1e20 },
      { v: 1e13 },
      { active: false },
      { t: time - 1 },
      { t: time + 1 },
      { t: time - 86400000 },
      { t: time / 1000 },
      { p: 0 },
      { p: 1e12 },
      { s: 'OTHER' },
      { s: 'amd' },
      { c: ['8'] },
      { c: ['1', '2'] },
      { c: '1' },
      { halted: true },
      { stale: true },
    ])
      socket.trades({ ...tick, ...delta })
    expect(await live.observe(amd)).toBeUndefined()
    await vi.advanceTimersByTimeAsync(100)
    const next = { ...tick, t: Date.now(), p: 112, c: undefined }
    socket.trades(next, { ...next, p: 113 }, next, tick)
    expect((await live.observe(amd))?.price).toBe(113)
    await vi.advanceTimersByTimeAsync(15001)
    expect(await live.observe(amd)).toBeUndefined()
    socket.trades({ ...tick, t: Date.now(), p: 114, c: [] })
    expect((await live.observe(amd))?.price).toBe(114)
    live.close()
  })

  it('不订阅身份、币种、股类或当日成交有冲突的记录，演示令牌不建立连接', async () => {
    const { live, sockets, connect, request } = setup()
    const date = '2026-12-14'
    const gap = { source: 'AlphaDojo' as const, date, reason: 'noVolume' as const }
    const rejected: WorldItem[] = [
      item('AMD?x'),
      item('BRK.B', 'NYSE'),
      item('NVDA', 'NYSE'),
      item('AMD', 'TXSE'),
      { ...amd, ref: 'AAPL' },
      { ...amd, id: item('AAPL').id },
      { ...amd, kind: 'etf' },
      { ...amd, currency: 'HKD' },
      { ...amd, market: 'HK' },
      { ...amd, usNonCommon: 'preferred' },
      { ...amd, usGap: gap },
      { ...amd, usGap: { ...gap, reason: 'conflict' } },
      {
        ...amd,
        quote: {
          id: amd.id,
          mode: 'delayed',
          price: 100,
          volume: 0,
          source: '示例',
          timestamp: new Date(time).toISOString(),
        },
      },
    ]
    for (const i of rejected)
      await expect(live.observe(i)).rejects.toMatchObject({ code: 'unsupported' })
    for (const key of [' ', 'demo'])
      await expect(new UsLive(key, request, connect).observe(amd)).rejects.toMatchObject({
        code: 'unconfigured',
      })
    expect(connect).not.toHaveBeenCalled()
    expect(request).not.toHaveBeenCalled()
    const allowed = live.observe({ ...amd, usGap: { ...gap, date: '2026-12-11' } })
    sockets[0].onopen?.()
    await allowed
    await expect(live.observe(item('AMD', 'NYSE'))).rejects.toMatchObject({ code: 'unsupported' })
    await expect(live.observe({ ...amd, usGap: gap })).rejects.toMatchObject({
      code: 'unsupported',
    })
    expect(actions(sockets[0], amd.symbol)).toEqual(['subscribe', 'unsubscribe'])
    live.close()
  })

  it('休眠唤醒先检查心跳，失效连接不会收到新的观察代码', async () => {
    const { live, sockets, start } = setup()
    await start()
    vi.setSystemTime(time + 75_001)
    await expect(live.observe(amd)).rejects.toMatchObject({ code: 'offline', retryAfterMs: 3000 })
    expect(actions(sockets[0], amd.symbol)).toEqual([])
    expect(sockets[0].close).toHaveBeenCalledTimes(1)
  })

  it('订阅写入失败时关闭连接，不泄露令牌或留下额外订阅', async () => {
    const { live, sockets, start } = setup()
    await start()
    sockets[0].send.mockImplementationOnce(() => {
      throw new Error(auth)
    })
    await expect(live.observe(amd)).rejects.toMatchObject({ code: 'offline', message: 'offline' })
    expect(sockets[0].close).toHaveBeenCalledTimes(1)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('休市、节假日、半日市收盘和未知日历均不使用旧成交，按夏令时开盘', async () => {
    const { live, sockets, connect } = setup(async () =>
      Response.json({ ...base, t: Math.floor(Date.now() / 1000) }),
    )
    for (const stamp of [
      '2026-12-13T15:30Z',
      '2026-12-14T14:29Z',
      '2026-12-14T21:00Z',
      '2026-12-25T15:00Z',
      '2026-12-24T18:00Z',
      '2030-12-13T16:00Z',
    ]) {
      vi.setSystemTime(new Date(stamp))
      expect(await live.observe(amd)).toBeUndefined()
    }
    expect(connect).not.toHaveBeenCalled()
    for (const stamp of ['2026-07-15T13:30Z', '2026-12-24T17:59:59Z']) {
      vi.setSystemTime(new Date(stamp))
      const pending = live.observe(amd)
      const socket = sockets.at(-1)!
      socket.onopen?.()
      socket.trades({ ...tick, t: Date.now() })
      expect((await pending)?.price).toBe(tick.p)
      if (stamp.includes('12-24')) {
        await vi.advanceTimersByTimeAsync(1000)
        expect(await live.observe(amd)).toBeUndefined()
        expect(actions(socket, 'AMD')).toEqual(['subscribe', 'unsubscribe'])
      }
      live.close()
    }
  })

  it('断线重连只恢复仍在请求的股票，休眠过期后清空旧成交', async () => {
    const { live, sockets, start } = setup()
    await start()
    await live.observe(amd)
    await live.observe(item('QCOM'))
    sockets[0].trades(tick)
    sockets[0].onclose?.({ code: 1006 })
    await expect(live.observe(amd)).rejects.toMatchObject({ code: 'offline', retryAfterMs: 3000 })
    await vi.advanceTimersByTimeAsync(3000)
    const reconnect = live.observe(amd)
    sockets[1].onopen?.()
    sockets[0].trades({ ...tick, t: Date.now() })
    expect(await reconnect).toBeUndefined()
    expect(actions(sockets[1], 'QCOM')).toEqual([])
    expect(actions(sockets[1], 'AMD')).toEqual(['subscribe'])
    sockets[1].trades(tick, { ...tick, t: Date.now(), p: 115 })
    expect((await live.observe(amd))?.price).toBe(115)
    vi.setSystemTime(time + 60000)
    sockets[1].trades({ ...tick, t: Date.now() })
    expect(await live.observe(amd)).toBeUndefined()
    expect(actions(sockets[1], 'AMD')).toEqual(['subscribe', 'unsubscribe', 'subscribe'])
    live.close()
    expect(vi.getTimerCount()).toBe(0)
  })
})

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
    absoluteChange: 5,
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
  const pending = (await live.read())[0]
  expect(pending).not.toHaveProperty('change')
  expect(pending).not.toHaveProperty('absoluteChange')
  const refreshed = (await live.read())[0]
  expect(refreshed.change).toBeCloseTo(20)
  expect(refreshed.absoluteChange).toBe(21)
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

it('单只快照超时时保留其余五只和原连接，新成交可用但不补昨收或重复消耗额度', async () => {
  const { live, start, request, sockets, connect } = setup(async (url) => {
    if (String(url).endsWith('AAPL')) throw new DOMException('private request', 'TimeoutError')
    return Response.json(base)
  })
  const seen: string[] = []
  live.observer = (e) => seen.push(e.kind + ' ' + e.id)
  const rows = await start()
  expect(rows).toHaveLength(5)
  expect(rows.some((q) => q.id.includes(':AAPL:'))).toBe(false)
  expect(seen.filter((s) => s.startsWith('snapshot '))).toHaveLength(5)
  expect(seen.filter((s) => s.startsWith('reject '))).toEqual(['reject NASDAQ:stock:AAPL:USD'])
  sockets[0].trades({ s: 'AAPL', p: 106, t: closeTime + 400 })
  const current = await live.read()
  expect(current).toHaveLength(6)
  expect(current[1]).toMatchObject({ id: 'NASDAQ:stock:AAPL:USD', price: 106 })
  expect(current[1]).not.toHaveProperty('change')
  expect(current[1]).not.toHaveProperty('absoluteChange')
  expect(sockets[0].close).not.toHaveBeenCalled()
  expect(connect).toHaveBeenCalledTimes(1)
  expect(request).toHaveBeenCalledTimes(6)
  live.close()
})

it.each([401, 403, 429, 503])(
  '单只 HTTP %i 涉及权限或限流时仍停止整批，不能走降级路径',
  async (status) => {
    const { live, start, request, sockets } = setup(async (url) =>
      String(url).endsWith('AAPL')
        ? new Response(null, { status, headers: { 'Retry-After': '85' } })
        : Response.json(base),
    )
    const code = status === 429 || status === 503 ? 'throttled' : 'unconfigured'
    await expect(start()).rejects.toMatchObject({
      code,
      ...(code === 'throttled' && { retryAfterMs: 85000 }),
    })
    await expect(live.read()).rejects.toMatchObject({ code })
    expect(sockets[0].close).toHaveBeenCalledOnce()
    expect(request).toHaveBeenCalledTimes(6)
  },
)

it('等待一分钟后只修复缺的快照，慢请求不影响实时成交或触发并行补拉', async () => {
  const open = Date.parse('2026-12-14T14:31:00Z')
  vi.setSystemTime(open)
  let finish!: (r: Response) => void
  const back = new Promise<Response>((done) => {
    finish = done
  })
  const ok = { c: 120, t: open / 1000, pc: 105 }
  const { live, request, sockets, start } = setup(async (url) =>
    String(url).endsWith('AAPL') ? new Response(null, { status: 502 }) : Response.json(ok),
  )
  const snapshots: string[] = []
  live.observer = (e) => {
    if (e.kind === 'snapshot') snapshots.push(e.id)
  }
  const first = await start()
  expect(first).toHaveLength(5)
  request.mockImplementationOnce(() => back)
  vi.setSystemTime(open + 59_999)
  sockets[0].trades({ s: 'AAPL', p: 130, t: Date.now(), v: 10 })
  expect((await live.read())[1].change).toBeUndefined()
  expect(request).toHaveBeenCalledTimes(6)
  vi.setSystemTime(open + 60_000)
  await Promise.all([live.read(), live.read()])
  expect(request).toHaveBeenCalledTimes(7)
  expect(request.mock.calls[6][0]).toBe('https://finnhub.io/api/v1/quote?symbol=AAPL')
  vi.setSystemTime(open + 60_030)
  sockets[0].trades({ s: 'AAPL', p: 132, t: Date.now(), v: 5 })
  const pending = (await live.read())[1]
  expect(pending.price).toBe(132)
  expect(pending.change).toBeUndefined()
  finish(Response.json({ ...ok, pc: 110 }))
  await vi.waitFor(() => expect(snapshots).toHaveLength(6))
  const restored = (await live.read())[1]
  expect(restored.price).toBe(132)
  expect(restored.change).toBeCloseTo(20)
  expect(restored.absoluteChange).toBe(22)
  vi.setSystemTime(open + 120_100)
  await live.read()
  expect(request).toHaveBeenCalledTimes(7)
  expect(sockets).toHaveLength(1)
  live.close()
})

it('补拉遇到 429 时遵守 Retry-After，停止当前流和进一步自愈', async () => {
  const { live, start, request, sockets } = setup(async (url) =>
    String(url).endsWith('AMZN') ? Response.json({ t: 0, c: 0 }) : Response.json(base),
  )
  expect(await start()).toHaveLength(5)
  const now = Date.now()
  request.mockResolvedValueOnce(
    new Response(null, { status: 429, headers: { 'Retry-After': '87' } }),
  )
  vi.setSystemTime(now + 60_001)
  await live.read()
  await vi.waitFor(() => expect(sockets[0].close).toHaveBeenCalledOnce())
  vi.setSystemTime(now + 105_000)
  await expect(live.read()).rejects.toMatchObject({ code: 'throttled' })
  expect(request).toHaveBeenCalledTimes(7)
  expect(sockets).toHaveLength(1)
  live.close()
})

it('旧会话结束后迟到的补拉包不能覆盖新会话的同名股票', async () => {
  let finish!: (r: Response) => void
  const back = new Promise<Response>((done) => {
    finish = done
  })
  const { live, request, start } = setup(async (url) =>
    String(url).endsWith('MSFT') ? Response.json({}) : Response.json(base),
  )
  await start()
  request.mockImplementationOnce(() => back)
  vi.setSystemTime(Date.now() + 60_010)
  await live.read()
  expect(request).toHaveBeenCalledTimes(7)
  live.close()
  request.mockImplementation(async () => Response.json({ ...base, c: 110 }))
  expect(await start()).toHaveLength(6)
  finish(Response.json({ ...base, c: 500, t: base.t + 100 }))
  await vi.advanceTimersByTimeAsync(1)
  expect((await live.read()).every((row) => row.price === 110)).toBe(true)
  expect(request).toHaveBeenCalledTimes(13)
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
it('诊断录入早到成交的原收件时间，不把订阅、快照、缓存、跟踪和重放当成新价', async () => {
  const t = Date.parse('2026-12-14T15:20:20Z')
  vi.setSystemTime(t)
  const { live, start, sockets } = setup(async () => Response.json({ t: t / 1000 - 1, c: 99 }))
  const events: import('./feedEvent').FeedEvent[] = []
  live.observer = (e) => events.push(e)
  await start()
  const msg = { s: 'NVDA', p: 120, t: t + 2000, v: 30 }
  sockets[0].trades(msg, msg, { ...msg, s: 'AMD' })
  expect((await live.read())[0].price).toBe(99)
  vi.setSystemTime(t + 2300)
  expect((await live.read())[0].price).toBe(120)
  await live.read()
  expect(events.filter((e) => e.kind === 'request')).toHaveLength(6)
  expect(events.filter((e) => e.kind === 'snapshot')).toHaveLength(6)
  expect(events.filter((e) => e.kind === 'trade')).toMatchObject([
    { time: t + 2000, receivedAtMs: t, latest: true },
    { latest: false },
  ])
  live.close()
  expect(events.filter((e) => e.kind === 'disconnect')).toHaveLength(6)
})
