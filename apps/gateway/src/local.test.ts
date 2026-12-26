import { createServer } from 'node:http'
import { once } from 'node:events'
import { afterEach, it, expect, vi } from 'vitest'
import { createLocalApi } from './local'
import { Feeds, gatewayOptions } from './feeds'
import { World } from './world'

const headers = { 'X-MarketVerse': '1' }
const cleanup: Array<() => void> = []
afterEach(() => {
  for (const stop of cleanup.splice(0)) stop()
  vi.useRealTimers()
})
async function setup(request: typeof fetch, settings: Record<string, string> = {}) {
  // Never fall through to the real local configuration, including the unrelated Atlas gateway.
  const options = gatewayOptions((key) => settings[key] ?? '')
  const api = createLocalApi(new Feeds(options, request), new World(options, request))
  const server = createServer(api.handle).listen(0, '127.0.0.1')
  cleanup.push(() => {
    api.close()
    server.close()
  })
  await once(server, 'listening')
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('未监听')
  return 'http://127.0.0.1:' + address.port + '/api/'
}
it('guards the gateway, exposes only allowlisted feeds and never sends secrets to clients', async () => {
  const mock = vi.fn(async () => {
    throw new Error('secret_token=private')
  })
  const base = await setup(mock)
  expect(await (await fetch(base + 'health')).json()).toEqual({
    app: 'MarketVerse',
    version: '2.2.2',
  })
  const path = base + 'markets/US'
  expect((await fetch(path)).status).toBe(403)
  expect(
    (await fetch(path, { headers: { ...headers, Origin: 'https://example.org' } })).status,
  ).toBe(403)
  expect((await fetch(path, { method: 'POST', headers })).status).toBe(405)
  expect((await fetch(path + '?extra=1', { headers })).status).toBe(404)
  expect((await fetch(base + 'history/US/OTHER/1Y', { headers })).status).toBe(503)
  expect(await (await fetch(base + 'markets/HK', { headers })).json()).toMatchObject({
    code: 'unconfigured',
    hkVendor: 'tushare',
  })
  expect(await (await fetch(base + 'markets/CN', { headers })).json()).toMatchObject({
    code: 'unconfigured',
  })
  expect(mock).not.toHaveBeenCalled()
  const result = await fetch(path, { headers })
  expect(result.status).toBe(503)
  expect(await result.text()).not.toContain('private')
})
it('coalesces reads and caches a partial market without fabricating missing listings', async () => {
  const request = vi.fn(async () =>
    Response.json([
      { code: 'AAPL.US', timestamp: Math.floor(Date.now() / 1000), close: 180, previousClose: 175 },
    ]),
  )
  const path = (await setup(request)) + 'markets/US'
  const [a, b] = await Promise.all([fetch(path, { headers }), fetch(path, { headers })])
  expect(await a.json()).toMatchObject({ expected: 4, rows: [{ price: 180, mode: 'delayed' }] })
  expect((await b.json()).rows).toHaveLength(1)
  await fetch(path, { headers })
  expect(request).toHaveBeenCalledOnce()
})
it('respects upstream limits across history and snapshots', async () => {
  const request = vi.fn(
    async () => new Response(null, { status: 429, headers: { 'Retry-After': '60' } }),
  )
  const base = await setup(request)
  expect((await fetch(base + 'markets/US', { headers })).status).toBe(429)
  const retry = await fetch(base + 'history/US/AAPL/1Y', { headers })
  expect(retry.status).toBe(429)
  expect(Number(retry.headers.get('retry-after'))).toBeGreaterThan(55)
  expect(request).toHaveBeenCalledOnce()
})

const selected = {
  MARKETVERSE_HK_EODHD: 'true',
  EODHD_API_TOKEN: 'synthetic',
  TUSHARE_TOKEN: 'fixture',
}

it('精选港股快照和一年日线使用同一授权，缓存并发请求，响应只提供来源标志', async () => {
  const request = vi.fn<typeof fetch>(async (input) => {
    const path = new URL(String(input)).pathname
    if (path === '/api/real-time/0700.HK')
      return Response.json([
        { code: '0700.HK', currency: 'HKD', timestamp: Math.floor(Date.now() / 1000), close: 98 },
      ])
    if (path === '/api/eod/0700.HK') {
      const now = Date.now()
      return Response.json(
        [3, 2].map((n) => ({
          date: new Date(now - n * 86400000).toISOString().slice(0, 10),
          close: 80 + n,
        })),
      )
    }
    throw new Error('Unexpected upstream')
  })
  const base = await setup(request, selected)
  const read = async (path: string) => (await fetch(base + path, { headers })).json()
  const [snapshot, duplicate, chart] = await Promise.all([
    read('markets/HK'),
    read('markets/HK'),
    read('history/HK/0700.HK/1Y'),
  ])
  expect(snapshot).toEqual(duplicate)
  expect(snapshot).toMatchObject({
    hkVendor: 'eodhd',
    expected: 6,
    rows: [{ id: 'HKEX:stock:0700.HK:HKD', source: 'EODHD · 延迟', price: 98 }],
  })
  expect(snapshot.slots).toHaveLength(6)
  expect(chart).toMatchObject({ hkVendor: 'eodhd', points: [{ value: 83 }, { value: 82 }] })
  expect(JSON.stringify([snapshot, chart])).not.toMatch(/fixture|synthetic|api_token|eodhd\.com/)
  expect(await read('history/HK/0700.HK/1Y')).toEqual(chart)
  expect((await fetch(base + 'markets/HK?vendor=tushare', { headers })).status).toBe(404)
  expect(request).toHaveBeenCalledTimes(2)
  for (const [input] of request.mock.calls) {
    const url = new URL(String(input))
    expect(url.hostname).toBe('eodhd.com')
    expect(url.searchParams.get('api_token')).toBe('synthetic')
  }
})

it('精选港股缺少所选授权或授权被拒时不会自动换源', async () => {
  const request = vi.fn<typeof fetch>(async () => new Response(null, { status: 403 }))
  for (const settings of [
    { ...selected, EODHD_API_TOKEN: '' },
    { ...selected, MARKETVERSE_HK_EODHD: 'false', TUSHARE_TOKEN: '' },
  ]) {
    const base = await setup(request, settings)
    const eod = settings.MARKETVERSE_HK_EODHD === 'true'
    for (const path of ['markets/HK', 'history/HK/0700.HK/1Y']) {
      const response = await fetch(base + path, { headers })
      expect(response.status).toBe(503)
      expect(await response.json()).toMatchObject({
        code: 'unconfigured',
        hkVendor: eod ? 'eodhd' : 'tushare',
        error: expect.stringContaining(eod ? 'EODHD_API_TOKEN' : 'TUSHARE_TOKEN'),
      })
    }
  }
  expect(request).not.toHaveBeenCalled()
  const denied = await setup(request, selected)
  const report = await (await fetch(denied + 'markets/HK', { headers })).json()
  expect(report).toMatchObject({ code: 'unconfigured', hkVendor: 'eodhd' })
  expect(JSON.stringify(report)).not.toMatch(/fixture|synthetic|TUSHARE_TOKEN/)
  expect(request).toHaveBeenCalledOnce()
})

it('两个授权均存在时，未主动切换的港股保留 Tushare 日终和日线，不受 EODHD 限流影响', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-11T12:00:00Z'))
  const request = vi.fn<typeof fetch>(async (input, options) => {
    if (new URL(String(input)).hostname === 'eodhd.com') return new Response(null, { status: 429 })
    const { params } = JSON.parse(String(options?.body))
    return Response.json({
      code: 0,
      data: {
        fields: ['ts_code', 'trade_date', 'close'],
        items: [
          [params.ts_code, '20261211', 88],
          [params.ts_code, '20261210', 87],
        ],
      },
    })
  })
  const base = await setup(request, { ...selected, MARKETVERSE_HK_EODHD: 'false' })
  expect((await fetch(base + 'markets/US', { headers })).status).toBe(429)
  const snapshot = await (await fetch(base + 'markets/HK', { headers })).json()
  expect(snapshot.hkVendor).toBe('tushare')
  expect(snapshot.rows).toHaveLength(6)
  expect(snapshot.rows[0]).toMatchObject({
    source: 'Tushare · 港股日终',
    timestamp: '2026-12-11T00:00:00.000Z',
  })
  const history = await (await fetch(base + 'history/HK/0700.HK/1Y', { headers })).json()
  expect(history).toMatchObject({ hkVendor: 'tushare', points: [{ value: 87 }, { value: 88 }] })
  expect(request).toHaveBeenCalledTimes(8)
  for (const [input, options] of request.mock.calls.slice(1)) {
    expect(String(input)).toBe('https://api.tushare.pro/')
    expect(JSON.parse(String(options?.body)).token).toBe('fixture')
  }
})

it('港股 EODHD 用尽当日额度会同时暂停同一供应商的美股和 A 股查询', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-11T12:00:00Z'))
  const request = vi.fn<typeof fetch>(async () => new Response(null, { status: 402 }))
  const base = await setup(request, selected)
  for (const path of ['markets/HK', 'history/HK/0700.HK/1Y', 'markets/CN', 'markets/US']) {
    const response = await fetch(base + path, { headers })
    expect(response.status).toBe(429)
    const body = await response.json()
    expect(body.code).toBe('throttled')
    expect(body.hkVendor).toBe(path.includes('/HK') ? 'eodhd' : undefined)
  }
  expect(request).toHaveBeenCalledOnce()
})
it('真实回环路由在港股试点缺权限、冲突、未支持协议或历史时保留来源与推送状态', async () => {
  const mock = vi.fn<typeof fetch>()
  const key = { HK_LIVE_API_KEY: 'SENSITIVE-LOCAL-VALUE' }
  for (const [settings, code] of [
    [{}, 'unconfigured'],
    [key, 'unsupported'],
    [{ ...key, MARKETVERSE_HK_EODHD: 'true' }, 'unconfigured'],
  ] as const) {
    const base = await setup(mock, { ...settings, MARKETVERSE_HK_LIVE: 'true' })
    for (const route of ['markets/HK', 'history/HK/0700.HK/1Y']) {
      const response = await fetch(base + route, { headers })
      expect(response.status).toBe(503)
      const value = await response.json()
      expect(value).toMatchObject({
        hkVendor: 'live',
        stream: true,
        expected: 5,
        code: route.startsWith('history') ? 'unsupported' : code,
      })
      expect(value.slots).toContain('HKEX:stock:0700.HK:HKD')
      expect(JSON.stringify(value)).not.toContain(key.HK_LIVE_API_KEY)
    }
  }
  expect(mock).not.toHaveBeenCalled()
})
