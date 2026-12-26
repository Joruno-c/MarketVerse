import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { ProviderError, quotes } from '@marketverse/market-engine'
import { type FeedObserver, hkPilotListings, hkLiveSource } from '@marketverse/market-engine/server'
import type { RealRow } from '@marketverse/shared'
import { verifyFeeds } from './acceptance'

const clock = Date.parse('2026-12-16T16:05:00.000Z')
const secret = 'SENSITIVE-LOCAL-VALUE'
const keys = { us: secret, eod: secret, hk: secret }
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(clock)
})
afterEach(() => {
  vi.useRealTimers()
})

function stream(market: 'US' | 'CRYPTO', hasMinute = true, actual: number | null = 50) {
  const source = market === 'US' ? 'Finnhub' : 'Kraken'
  const q = quotes.find(
    (q) => q.market === market && q.symbol === (market === 'US' ? 'AAPL' : 'BTC'),
  )!
  const row: RealRow = {
    id: q.id,
    source,
    price: 100,
    mode: 'live',
    timestamp: new Date(clock).toISOString(),
  }
  return {
    close: vi.fn(),
    observer: undefined as FeedObserver | undefined,
    opened: undefined as FeedObserver | undefined,
    emitted: false,
    async read(): Promise<RealRow[]> {
      if (this.observer && this.observer !== this.opened) {
        this.opened = this.observer
        this.emitted = false
        this.observer({ kind: 'request', id: q.id, receivedAtMs: Date.now() })
      }
      if (this.observer && actual !== null && !this.emitted && Date.now() >= clock + 60000) {
        this.emitted = true
        const event = { id: q.id, receivedAtMs: Date.now(), time: clock + 60000, volume: actual }
        this.observer(
          market === 'US'
            ? { ...event, kind: 'trade', latest: true, price: 100, fingerprint: 'a' }
            : { ...event, kind: 'ohlc' },
        )
      }
      if (!hasMinute || Date.now() < clock + 122000) return [row]
      return [
        {
          ...row,
          minutes: {
            id: q.id,
            market,
            unit: market === 'US' ? 'shares' : 'base',
            source,
            coverage: 'test',
            basis: 'raw',
            history: [],
            current: { start: clock + 60000, volume: 50 },
          },
        },
      ]
    },
  }
}
function fixture() {
  const paths: string[] = []
  const crypto = stream('CRYPTO')
  const us = stream('US')
  const request: typeof fetch = async (input, init) => {
    const url = new URL(String(input))
    paths.push(url.hostname + url.pathname)
    if (url.hostname === 'www.ecb.europa.eu')
      return new Response(
        '<gesmes:Envelope><Cube><Cube time="2026-12-16"><Cube currency="USD" rate="1.10"/><Cube currency="HKD" rate="8.80"/><Cube currency="CNY" rate="7.70"/></Cube></Cube></gesmes:Envelope>',
      )
    if (url.hostname === 'api.tushare.pro') {
      const { params, fields } = JSON.parse(String(init?.body))
      const items = ['20261215', '20261216'].map((day) =>
        [params.ts_code, day, 42, 2, 123].slice(0, fields.split(',').length),
      )
      return Response.json({ code: 0, data: { fields: fields.split(','), items } })
    }
    if (url.hostname !== 'eodhd.com') throw new Error('unexpected host')
    if (url.pathname.includes('/eod/'))
      return Response.json(['2026-12-14', '2026-12-15'].map((date) => ({ date, close: 123 })))
    const codes = [url.pathname.split('/').at(-1)!, ...(url.searchParams.get('s') ?? '').split(',')]
    return Response.json(
      codes.map((code) => ({ code, close: 111, timestamp: clock / 1000, volume: 777 })),
    )
  }
  const io = {
    request,
    kraken: () => crypto,
    finnhub: vi.fn(() => us),
    pause: async (ms: number) => {
      vi.setSystemTime(Date.now() + ms)
    },
  }
  return { io, crypto, us, paths }
}

test('公开入口只验免密钥路径，包含主动重订、完整分钟和未复权日线', async () => {
  const { io, crypto, paths } = fixture()
  const result = await verifyFeeds(undefined, io)
  expect(result).toHaveLength(3)
  expect(result.filter((r) => !r.ok)).toEqual([])
  expect(io.finnhub).not.toHaveBeenCalled()
  expect(crypto.close).toHaveBeenCalledTimes(2)
  expect(paths).toHaveLength(3)
  expect(JSON.stringify(result)).toContain('未复权日线 2 日')
})
test('个人授权独立查询，固定小样本，不继承全市场开关', async () => {
  const { io, us, paths } = fixture()
  const result = await verifyFeeds(keys, io)
  expect(result).toHaveLength(7)
  expect(result.filter((r) => !r.ok)).toEqual([])
  expect(paths.filter((s) => s.includes('tushare'))).toHaveLength(7)
  expect(paths.filter((s) => s.includes('real-time'))).toHaveLength(3)
  expect(us.close).toHaveBeenCalledTimes(2)
  expect(JSON.stringify(result)).not.toContain(secret)
})
test('空值和公开测试令牌不能使个人验收通过', async () => {
  const { io, paths } = fixture()
  const result = await verifyFeeds({ us: '', eod: ' DEMO ', hk: '  ' }, io)
  expect(result.filter((r) => !r.ok && r.evidence.includes('未配置'))).toHaveLength(4)
  expect(io.finnhub).not.toHaveBeenCalled()
  expect(paths).toHaveLength(3)
})
test('限流阻止同供应商后续请求，失败结果不含错误原文和密钥', async () => {
  const { io } = fixture()
  const calls: string[] = []
  io.request = async (input) => {
    const url = new URL(String(input))
    if (url.hostname === 'eodhd.com') {
      calls.push(url.pathname)
      return new Response(secret, { status: 429, headers: { 'Retry-After': '90' } })
    }
    throw new Error(secret)
  }
  io.finnhub.mockImplementation(() => {
    throw new Error(secret)
  })
  const result = await verifyFeeds(keys, io)
  expect(calls).toHaveLength(1)
  expect(result.filter((r) => r.evidence.includes('暂停同源'))).toHaveLength(2)
  expect(JSON.stringify(result)).toContain('90 秒')
  expect(JSON.stringify(result)).not.toContain(secret)
  expect(result.filter((r) => r.ok).map((r) => r.name)).toEqual(['Kraken 公开'])
})
test('仅有快照无法证明重订后收到成交，必须有完整分钟', async () => {
  const { io } = fixture()
  const silent = stream('US', false)
  io.finnhub.mockReturnValue(silent)
  const result = await verifyFeeds(keys, io)
  expect(result.filter((r) => !r.ok)).toMatchObject([
    { name: 'Finnhub US 个人', evidence: expect.stringContaining('完整成交分钟') },
  ])
  expect(silent.close).toHaveBeenCalledTimes(2)
})

test.each([
  ['finnhub', 'Finnhub US 个人', 0],
  ['tushare', 'Tushare HK 个人', 7],
  ['eodhd-us', 'EODHD US 个人', 2],
  ['eodhd-cn', 'EODHD CN 个人', 2],
  ['eodhd-hk', 'EODHD HK 个人', 2],
] as const)('仅验证 %s，不启动其他来源或额外消耗额度', async (only, name, count) => {
  const { io, crypto, paths } = fixture()
  const rows = await verifyFeeds(keys, io, undefined, only)
  expect(rows).toMatchObject([{ name, ok: true }])
  expect(paths).toHaveLength(count)
  expect(crypto.close).not.toHaveBeenCalled()
  expect(io.finnhub).toHaveBeenCalledTimes(only === 'finnhub' ? 1 : 0)
  if (only === 'eodhd-hk') {
    expect(paths).toContain('eodhd.com/api/eod/0700.HK')
    expect(rows[0].evidence).toContain('源时间')
  }
})

test('没有显式切换时保留 Tushare 验收，单项未配置时不发送请求', async () => {
  const { io, paths } = fixture()
  const noTushare = { ...keys, hk: '' }
  await expect(verifyFeeds(undefined, io, undefined, 'finnhub')).rejects.toThrow()
  expect((await verifyFeeds(noTushare, io, undefined, 'tushare'))[0].ok).toBe(false)
  expect(paths).toEqual([])
  const result = await verifyFeeds(noTushare, io)
  expect(result).toHaveLength(7)
  expect(result.filter((x) => !x.ok)).toMatchObject([{ name: 'Tushare HK 个人' }])
  expect(paths.some((path) => path.includes('.HK'))).toBe(false)
})

test('明确选择 EODHD 港股后整套仍须 7 项齐全，不访问 Tushare', async () => {
  const { io, paths } = fixture()
  const selected = { ...keys, hk: '', hkVendor: 'eodhd' as const }
  const result = await verifyFeeds(selected, io)
  expect(result).toHaveLength(7)
  expect(result.every((row) => row.ok)).toBe(true)
  expect(result.filter((row) => row.name.includes('HK'))).toMatchObject([{ name: 'EODHD HK 个人' }])
  expect(paths.some((s) => s.includes('tushare'))).toBe(false)
  expect(paths.filter((s) => s.includes('real-time/'))).toHaveLength(4)
  expect(paths).toContain('eodhd.com/api/eod/0700.HK')
  vi.setSystemTime(clock)
  const missing = await verifyFeeds({ ...selected, eod: 'demo', hk: secret }, io)
  expect(
    missing
      .filter((row) => !row.ok)
      .map((row) => row.name)
      .sort(),
  ).toEqual(['EODHD CN 个人', 'EODHD HK 个人', 'EODHD US 个人'])
  expect(paths.some((s) => s.includes('tushare'))).toBe(false)
})

test('选择 EODHD 时同源限流阻止后续市场、未选来源不能补考', async () => {
  const { io } = fixture()
  const request = io.request
  let calls = 0
  io.request = async (input, init) => {
    if (new URL(String(input)).hostname === 'eodhd.com') {
      calls++
      return new Response('', { status: 429 })
    }
    return request(input, init)
  }
  const result = await verifyFeeds({ ...keys, hkVendor: 'eodhd' }, io)
  expect(calls).toBe(1)
  expect(result.filter((row) => row.evidence.includes('暂停同源'))).toHaveLength(3)
  expect(result.filter((row) => row.ok)).toHaveLength(3)
})
test.each([null, 49])('成品分钟不能自证正确，独立记录为 %s 时不通过', async (actual) => {
  const { io } = fixture()
  io.finnhub.mockReturnValue(stream('US', true, actual))
  const result = await verifyFeeds(keys, io, undefined, 'finnhub')
  expect(result[0].ok).toBe(false)
  expect(result[0].evidence).toContain(actual === null ? '完整成交分钟' : '不一致')
})
test('港股推送默认不启动；显式验收区分权限、协议、超时、限流和无成交', async () => {
  const creds = { ...keys, hkLiveEnabled: true, hkLiveKey: secret }
  const { io } = fixture()
  const hkLive = vi.fn(() => stream('US', false))
  const injected = { ...io, hkLive }
  await verifyFeeds(creds, injected)
  expect(hkLive).not.toHaveBeenCalled()
  const run = async (links: typeof io = io, options: typeof creds = creds) =>
    (await verifyFeeds(options, links, undefined, 'hk-live'))[0]
  expect((await run()).evidence).toContain('协议')
  expect((await run(injected, { ...creds, hkLiveKey: '' })).evidence).toContain('未配置')
  expect((await run(injected, { ...creds, hkLiveEnabled: false })).evidence).toContain('开关')
  expect(hkLive).not.toHaveBeenCalled()
  expect((await run(injected)).evidence).toContain('超时')
  hkLive.mockImplementationOnce(() => {
    throw new ProviderError('throttled', 10000)
  })
  expect((await run(injected)).evidence).toContain('10 秒')
  hkLive.mockImplementationOnce(() => {
    throw new Error(secret)
  })
  const hidden = await run(injected)
  expect(hidden.ok).toBe(false)
  expect(JSON.stringify(hidden)).not.toContain(secret)
})
test.each(['denied', 'quiet', 'trade'])('港股单项检查真实分支与合成传输 %s', async (mode) => {
  vi.setSystemTime(Date.parse('2026-12-14T01:33:00Z'))
  const { io } = fixture()
  const hkLive = () => {
    const stream = {
      close: vi.fn(),
      observer: undefined as FeedObserver | undefined,
      subscribed: false,
      async read(): Promise<RealRow[]> {
        const now = Date.now()
        if (!this.subscribed)
          for (const { id } of hkPilotListings) {
            this.observer?.({ id, kind: 'request', receivedAtMs: now })
            this.observer?.({
              id,
              kind: mode === 'denied' ? 'denied' : 'confirm',
              receivedAtMs: now,
            })
          }
        this.subscribed = true
        if (mode !== 'trade') return []
        const id = hkPilotListings[0].id
        this.observer?.({
          id,
          kind: 'trade',
          price: 123,
          time: now,
          receivedAtMs: now,
          volume: 4,
          fingerprint: 'test-only',
          latest: true,
        })
        return [
          {
            id,
            source: hkLiveSource,
            mode: 'live',
            timestamp: new Date(now).toISOString(),
            price: 123,
          },
        ]
      },
    }
    return stream
  }
  const [result] = await verifyFeeds(
    { ...keys, hkLiveEnabled: true, hkLiveKey: secret },
    { ...io, hkLive },
    undefined,
    'hk-live',
  )
  expect(result.ok).toBe(mode === 'trade')
  expect(result.evidence).toContain(
    mode === 'trade' ? '5 / 5' : mode === 'quiet' ? '无合格新成交' : '授权无效',
  )
})
