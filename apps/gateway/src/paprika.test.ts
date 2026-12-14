import type { IncomingMessage, ServerResponse } from 'node:http'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createLocalApi } from './local'
import { World } from './world'

// Run the real local handler and provider in memory, with no socket, user
// configuration, access keys, filesystem or upstream HTTP connection.
vi.mock('node:timers/promises', () => ({ setTimeout: vi.fn() }))
vi.mock('./feeds', () => ({
  config: () => ({ us: 'test-setting', eastmoney: true, full: true, eod: 'test-setting' }),
  Feeds: class {
    close() {}
  },
}))
const root = 'https://api.coinpaprika.com/v1/'
const board = '/api/world/CRYPTO/board?mode=paprika&since='
const coin = { id: 'smp-example', symbol: 'SMP', name: 'Synthetic', type: 'token', is_active: true }
const id = 'PAPRIKA:crypto:smp-example:USD'
const close: Array<() => void> = []
const unexpected = vi.fn<typeof fetch>(async () => {
  throw Error('Unexpected network call')
})
let now = Date.parse('2026-12-12T12:00:00Z')
beforeEach(() => {
  vi.useFakeTimers()
  now += 3600000
  vi.setSystemTime(now)
  vi.stubGlobal('fetch', unexpected)
})
afterEach(() => {
  for (const stop of close.splice(0)) stop()
  vi.clearAllTimers()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  expect(unexpected).not.toHaveBeenCalled()
})
function fixture() {
  const request = vi.fn<typeof fetch>(async (url) => {
    switch (String(url)) {
      case root + 'coins':
        return Response.json([coin])
      case root + 'tickers':
        return Response.json([
          {
            ...coin,
            last_updated: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
            quotes: {
              USD: { price: 8, percent_change_1h: 1, percent_change_24h: 2, percent_change_7d: 3 },
            },
          },
        ])
      case root + 'tags?additional_fields=coins':
        return Response.json([{ id: 'lending', coins: [coin.id] }])
      default:
        throw Error('Unexpected provider path')
    }
  })
  const world = new World(undefined, request)
  const api = createLocalApi(undefined, world)
  close.push(api.close)
  async function call(
    url: string,
    headers: Record<string, string | undefined> = {},
    method = 'GET',
  ) {
    const req = {
      url,
      method,
      socket: { localPort: 12345 },
      headers: {
        host: '127.0.0.1:12345',
        origin: 'http://127.0.0.1:12345',
        'x-marketverse': '1',
        'sec-fetch-site': 'same-origin',
        ...headers,
      },
    } as unknown as IncomingMessage
    let status = 0,
      text = ''
    const sent: Record<string, string> = {}
    const res = {
      setHeader: (key: string, value: string) => {
        sent[key] = value
      },
      writeHead: (code: number, fields: Record<string, string>) => {
        status = code
        Object.assign(sent, fields)
      },
      end: (body: string) => {
        text = body
      },
    } as unknown as ServerResponse
    await api.handle(req, res)
    return { status, headers: sent, body: JSON.parse(text) as Record<string, unknown>, text }
  }
  return { world, request, call }
}
describe('CoinPaprika 只读网关', () => {
  it('白名单只接受本机同源的加密目录请求，错误模式和非加密市场不启动加载', async () => {
    const { call, request } = fixture()
    for (const market of ['US', 'HK', 'CN']) {
      expect(await call(board.replace('CRYPTO', market) + '0')).toMatchObject({
        status: 503,
        body: { code: 'unsupported' },
      })
    }
    const path = board + '0'
    for (const headers of [
      { 'x-marketverse': '0' },
      { host: 'example.invalid' },
      { origin: 'https://example.invalid' },
      { 'sec-fetch-site': 'cross-site' },
    ]) {
      expect((await call(path, headers)).status).toBe(403)
    }
    expect((await call(path, {}, 'POST')).status).toBe(405)
    for (const invalid of [
      path + '&asset=SMP',
      path.replace('paprika', 'paprikaX'),
      path.replace('since', 'ids'),
      board + '-1',
    ]) {
      expect((await call(invalid)).status).toBe(404)
    }
    await vi.advanceTimersByTimeAsync(0)
    expect(request).not.toHaveBeenCalled()
  })

  it('并发标签页共享整批与增量游标，多个配置不会启用逐币详情、交易或付费渠道', async () => {
    const { world, request, call } = fixture()
    const first = world.board('CRYPTO', 'paprika')
    expect(first.loading).toBe(true)
    expect(world.board('CRYPTO', 'paprika').cursor).toBe(first.cursor)
    await vi.advanceTimersByTimeAsync(0)
    const current = world.board('CRYPTO', 'paprika', first.cursor)
    expect(current).toMatchObject({
      market: 'CRYPTO',
      loading: false,
      count: 1,
      priced: 1,
      classified: 1,
      canRefresh: false,
      canHistory: false,
      source: 'Powered by CoinPaprika',
      items: [
        {
          id,
          sector: '去中心化金融',
          industry: '链上借贷',
          quote: { price: 8, change: 2 },
          cryptoMoves: { hour: 1, week: 3 },
        },
      ],
    })
    expect(current.paid).toBeUndefined()
    expect(world.board('CRYPTO', 'paprika', current.cursor).items).toEqual([])
    const loaded = await call(board + '0')
    expect(loaded).toMatchObject({
      status: 200,
      headers: { 'Cache-Control': 'no-store' },
      body: { count: 1, priced: 1, reset: true },
    })
    expect(loaded.text).not.toContain('test-setting')
    for (const operation of ['quotes', 'stock', 'history', 'calendar', 'filings', 'events']) {
      const query = ['filings', 'events'].includes(operation)
        ? 'since=' + current.cursor
        : 'ids=' + encodeURIComponent(id)
      const result = await call('/api/world/CRYPTO/' + operation + '?mode=paprika&' + query)
      expect(result).toMatchObject({ status: 503, body: { code: 'unsupported' } })
    }
    expect(request.mock.calls.map(([url]) => String(url))).toEqual([
      root + 'coins',
      root + 'tickers',
      root + 'tags?additional_fields=coins',
    ])
    for (const [, init] of request.mock.calls) {
      expect(init?.headers).toBeUndefined()
      expect(init?.body).toBeUndefined()
    }
    await vi.advanceTimersByTimeAsync(900000)
    expect(world.board('CRYPTO', 'paprika').cursor).toBe(current.cursor)
    await vi.advanceTimersByTimeAsync(1)
    expect(world.board('CRYPTO', 'paprika').loading).toBe(true)
    await vi.advanceTimersByTimeAsync(0)
    expect(world.board('CRYPTO', 'paprika', current.cursor).reset).toBe(true)
    expect(request).toHaveBeenCalledTimes(6)
  })

  it('限流错误留在本机缓存，遵守更长的上游等待时间，不回传响应正文', async () => {
    const { world, request, call } = fixture()
    request.mockResolvedValueOnce(
      new Response('private-fixture', { status: 429, headers: { 'Retry-After': '1200' } }),
    )
    expect(world.board('CRYPTO', 'paprika').loading).toBe(true)
    await vi.advanceTimersByTimeAsync(0)
    const result = await call(board + '0')
    expect(result).toMatchObject({
      status: 429,
      headers: { 'Retry-After': '1200' },
      body: { code: 'throttled', retryAfterMs: 1200000 },
    })
    expect(result.text).not.toContain('private-fixture')
    await vi.advanceTimersByTimeAsync(1000000)
    expect(await call(board + '0')).toMatchObject({
      status: 429,
      headers: { 'Retry-After': '200' },
      body: { code: 'throttled', retryAfterMs: 200000 },
    })
    expect(request).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(200001)
    expect(world.board('CRYPTO', 'paprika').loading).toBe(true)
    await vi.advanceTimersByTimeAsync(0)
    expect(world.board('CRYPTO', 'paprika').priced).toBe(1)
    expect(request).toHaveBeenCalledTimes(4)
  })
})
