import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { quotes } from '@marketverse/market-engine'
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

function stream(market: 'US' | 'CRYPTO', hasMinute = true) {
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
    async read(): Promise<RealRow[]> {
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
