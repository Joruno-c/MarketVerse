import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { paprikaBook } from './paprika'
import { paprikaTopics } from './paprikaTopics'

vi.mock('node:timers/promises', () => ({ setTimeout: vi.fn() }))
const now = Date.parse('2026-12-12T12:00:00Z')
const listed = {
  id: 'sam-sample',
  name: 'Sample Project',
  symbol: 'SAM',
  type: 'coin',
  is_active: true,
  rank: 2,
}
const second = { ...listed, id: 'sam-second', type: 'token', name: 'Another Project', rank: 1 }
const utc = '2026-12-12T11:59:55Z'
const usd = {
  price: 12.25,
  market_cap: 2400,
  volume_24h: 0,
  percent_change_1h: 0,
  percent_change_24h: -3.5,
  percent_change_7d: 8.2,
}
const ticker = { ...listed, last_updated: utc, quotes: { USD: usd } }
const tag = { id: 'gaming', coins: [listed.id] }
const root = 'https://api.coinpaprika.com/v1/'
const allow = ['coins', 'tickers', 'tags?additional_fields=coins'].map((path) => root + path)
// Each fixture gets its own clock window, even if tests run out of order.
let current = now
beforeEach(() => {
  current += 3600000
  vi.spyOn(Date, 'now').mockImplementation(() => current)
})
afterEach(() => {
  vi.restoreAllMocks()
})
function fixture(coins: unknown = [listed], tickers: unknown = [ticker], tags: unknown = [tag]) {
  const replies = [coins, tickers, tags]
  const request = vi.fn<typeof fetch>(async (url) => {
    const value = replies[allow.indexOf(String(url))]
    if (value instanceof Error) throw value
    return value instanceof Response ? value : Response.json(value)
  })
  return { request, read: (signal?: AbortSignal) => paprikaBook({ request, now, signal }) }
}

describe('CoinPaprika 活跃项目、美元报价和标签', () => {
  it('只读三个公开资源，按来源编号区分同名代码，三段变化共用一条美元记录', async () => {
    const { request, read } = fixture([listed, second])
    const book = await read()
    expect(request.mock.calls.map(([url]) => String(url))).toEqual(allow)
    for (const [, init] of request.mock.calls) {
      expect(init?.redirect).toBe('error')
      expect(init?.headers).toBeUndefined()
      expect(init?.body).toBeUndefined()
      expect(init?.method ?? 'GET').toBe('GET')
      expect(init?.signal).toBeInstanceOf(AbortSignal)
    }
    expect(book).toMatchObject({
      market: 'CRYPTO',
      source: 'Powered by CoinPaprika',
      partial: false,
    })
    const [other, asset] = book.items
    expect(other).toMatchObject({ ref: second.id, symbol: 'SAM', category: '代币 · token' })
    expect(other.quote).toBeUndefined()
    expect(other.cryptoMoves).toBeUndefined()
    expect(other.cryptoTopics).toBeUndefined()
    const id = 'PAPRIKA:crypto:sam-sample:USD'
    const timestamp = '2026-12-12T11:59:55.000Z'
    expect(asset).toMatchObject({
      id,
      ref: listed.id,
      exchange: 'PAPRIKA',
      kind: 'crypto',
      currency: 'USD',
      quote: {
        id,
        price: 12.25,
        marketCap: 2400,
        turnover24h: 0,
        source: book.source,
        mode: 'delayed',
        timestamp,
        change: -3.5,
      },
      cryptoMoves: { asOf: timestamp, hour: 0, week: 8.2 },
    })
    expect(asset.referenceShares).toBeUndefined()
    expect(asset.quote?.volume).toBeUndefined()
  })

  it('剔除全部重复编号、越界或无效项目，报价与标签的重复各自隔离', async () => {
    const rejected = [
      listed,
      { ...listed, name: 'Other' },
      { ...listed, id: 'wrong/type' },
      { ...listed, id: 'space id' },
      { ...listed, id: '𐐀'.repeat(70) },
      { ...listed, id: 'bad', type: 'stock' },
      { ...listed, id: 'control', symbol: 'S\u0000M' },
      { ...listed, id: 'old', is_active: false },
    ]
    const safe = { ...listed, id: '代币-二' }
    const q = { ...ticker, ...second }
    const book = await fixture(
      [...rejected, second, safe],
      [q, { ...q, quotes: { USD: { price: 30 } } }, { ...ticker, ...safe }],
      [
        { ...tag, coins: [second.id] },
        { ...tag, coins: [safe.id] },
        { id: 'payments', coins: [safe.id] },
      ],
    ).read()
    expect(book.partial).toBe(true)
    expect(book.items.map((i) => i.ref)).toEqual([second.id, safe.id])
    expect(book.items[0].quote).toBeUndefined()
    expect(book.items[0].cryptoTopics).toBeUndefined()
    expect(book.items[1].quote?.price).toBe(12.25)
    expect(book.items[1].sector).toBe('支付网络')
    const missing = fixture([listed, listed])
    await expect(missing.read()).rejects.toMatchObject({ code: 'offline' })
    expect(missing.request).toHaveBeenCalledTimes(1)
  })

  it('比对原始空格、大小写、名称、代码与编号，显示名清理不能成为身份依据', async () => {
    const raw = { ...listed, name: ' Sample Project ', symbol: 'SAM ' }
    const exact = { ...ticker, ...raw }
    for (const patch of [
      { name: listed.name },
      { name: ' Sample  Project ' },
      { symbol: 'SAM' },
      { symbol: 'sam ' },
      { id: second.id },
    ]) {
      const book = await fixture([raw], [{ ...exact, ...patch }]).read()
      expect(book.items[0].quote).toBeUndefined()
      expect(book.items[0].cryptoMoves).toBeUndefined()
    }
    const match = await fixture([raw], [exact]).read()
    expect(match.items[0]).toMatchObject({
      name: listed.name,
      symbol: 'SAM',
      quote: { price: usd.price },
    })
  })

  it('过期、未来、其他币种及非正价格均保留目录，缺失的涨幅不补零', async () => {
    for (const patch of [
      { last_updated: '2026-12-11T11:59:59Z' },
      { last_updated: '2026-12-12T12:01:01Z' },
      { last_updated: '2026-12-12T13:00:00+01:00' },
      { quotes: { EUR: usd } },
      { quotes: { USD: { ...usd, price: 0 } } },
    ]) {
      const book = await fixture([listed], [{ ...ticker, ...patch }]).read()
      expect(book.partial).toBe(true)
      expect(book.items[0].quote).toBeUndefined()
      expect(book.items[0].industry).toBe('链上游戏')
    }
    const valid = await fixture(
      [listed],
      [
        {
          ...ticker,
          quotes: { USD: { price: 2, percent_change_1h: -100, percent_change_7d: 'bad' } },
        },
      ],
    ).read()
    expect(valid.items[0].cryptoMoves).toBeUndefined()
    expect(valid.items[0].quote?.change).toBeUndefined()
  })

  it('重叠标签按主题排序去重，未知标签仅展示，不靠代码猜行业', async () => {
    const tags = [
      { id: 'unmapped', coins: [listed.id, second.id] },
      { id: 'defi', coins: [listed.id] },
      { id: 'stablecoin', coins: [listed.id, listed.id] },
      { id: 'wrapped-token', coins: [listed.id, 'SAM'] },
      { id: 'bad/tag', coins: [listed.id] },
    ]
    const { items } = await fixture([listed, second], [ticker], tags).read()
    expect(items[1]).toMatchObject({
      sector: '封装与桥接',
      industry: '封装资产',
      cryptoTopics: [
        {
          source: 'CoinPaprika',
          sourceId: listed.id,
          date: '2026-12-12',
          labels: ['wrapped-token', 'stablecoin', 'defi', 'unmapped'],
        },
      ],
    })
    expect(items[0].sector).toBe('其他加密资产')
    expect(items[0].cryptoTopics?.[0].labels).toEqual(['unmapped'])
    const labels = paprikaTopics(
      new Set([...Array.from({ length: 40 }, (_, i) => 'misc-' + i), 'layer-2-l2']),
    )
    expect(labels?.labels).toHaveLength(32)
    expect(labels?.industry).toBe('二层网络')
  })

  it('报价超时保留分类，分类超时保留报价，主档超时不构造目录', async () => {
    const timeout = new DOMException('fixture', 'TimeoutError')
    const first = await fixture([listed], timeout).read()
    expect(first.partial).toBe(true)
    expect(first.items[0].quote).toBeUndefined()
    expect(first.items[0].industry).toBe('链上游戏')
    const last = await fixture([listed], [ticker], timeout).read()
    expect(last.partial).toBe(true)
    expect(last.items[0].quote?.price).toBe(12.25)
    expect(last.items[0].cryptoTopics).toBeUndefined()
    const master = fixture(timeout)
    await expect(master.read()).rejects.toMatchObject({ code: 'offline' })
    expect(master.request).toHaveBeenCalledTimes(1)
  })

  it('取消读取不再调用后续接口，限流时跳过标签并共享至少十五分钟的冷却', async () => {
    const controller = new AbortController()
    const cancelled = fixture()
    cancelled.request.mockImplementationOnce(async () => {
      controller.abort()
      return Response.json([listed])
    })
    await expect(cancelled.read(controller.signal)).rejects.toMatchObject({ name: 'AbortError' })
    expect(cancelled.request).toHaveBeenCalledTimes(1)
    const limited = fixture(
      [listed],
      new Response('private', { status: 429, headers: { 'Retry-After': '2' } }),
    )
    const partial = await limited.read()
    expect(partial.partial).toBe(true)
    expect(JSON.stringify(partial)).not.toContain('private')
    expect(limited.request).toHaveBeenCalledTimes(2)
    const next = fixture()
    await expect(next.read()).rejects.toMatchObject({ code: 'throttled', retryAfterMs: 900000 })
    expect(next.request).not.toHaveBeenCalled()
    current += 900001
    expect((await next.read()).items[0].quote?.price).toBe(usd.price)
  })
})
