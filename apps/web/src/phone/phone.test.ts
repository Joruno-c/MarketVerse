import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { stockQueryCode } from '@marketverse/market-engine/public'
import { quoteFor } from '@marketverse/market-engine'
import { type StockSnapshot } from '@marketverse/shared'
import {
  cachedHistory,
  historyPath,
  cachedBars,
  loadHistory,
  rememberStockDays,
} from '../ChartData'
import { marketBrief } from '../dottieMarket'
import { sessionSamples } from '../proChartData'
import { PhoneQuotes } from './gateway'
import { adjacentClose } from './comparison'
import { fixedRoute, StockBudget } from './requests'
import { mobileRoutes, phoneListings, phonePairs } from './listings'

const at = Date.parse('2026-12-18T21:30:00Z')
const apple = 'NASDAQ:stock:AAPL:USD'
const tencent = 'HKEX:stock:0700.HK:HKD'
const cn = 'SSE:stock:600519.SH:CNY'
function stock(m: string, id: string) {
  return '/api/world/' + m + '/stock?mode=public&ids=' + encodeURIComponent(id)
}
const packet = {
  ok: true,
  endpoint: 'quote',
  data: ['18', '17', '16', '15'].map((dt, i) => ({
    date: '2026-12-' + dt,
    open: 105,
    high: 113,
    low: 95,
    last: 108.62 - i * 0.5,
    volume: 120,
    amount: 1260000,
  })),
}
function mockStorage() {
  const db = new Map<string, string>()
  return {
    getItem: (key: string) => db.get(key) ?? null,
    setItem: (key: string, value: string) => db.set(key, value),
    db,
  }
}

describe('手机公开行情', () => {
  const http = vi.fn<typeof fetch>()
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(at)
    http.mockReset().mockImplementation(async () => Response.json(packet))
    vi.stubGlobal('fetch', http)
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('离线查目录，三个市场各至少 500 只，公开请求标识一一对应且不含模拟估值', async () => {
    const client = new PhoneQuotes()
    const routes = mobileRoutes()
    expect(phonePairs.size).toBe(48)
    expect(new Set(routes).size).toBe(routes.length)
    expect(routes.length).toBe(phoneListings.size + phonePairs.size + 2)
    for (const market of ['US', 'HK', 'CN'] as const) {
      const board = client.board(market, 0, at)
      expect(board.count).toBeGreaterThanOrEqual(500)
      expect(board.count).toBe(board.items.length)
      expect(board.partial).toBe(true)
      expect(board.priced).toBe(0)
      expect(
        board.items.every(
          (q) =>
            !q.quote &&
            q.market === market &&
            q.kind === 'stock' &&
            !('price' in q) &&
            !('marketCap' in q),
        ),
      ).toBe(true)
      expect(client.board(market, board.cursor, at).items).toEqual([])
    }
    for (const item of phoneListings.values())
      expect(routes.includes('stock/' + stockQueryCode(item))).toBe(true)
    expect(http).not.toHaveBeenCalled()
  })

  it.each([
    ['US', apple, 'usAAPL'],
    ['HK', tencent, 'hk00700'],
    ['CN', cn, 'sh600519'],
  ])('查价只发送 %s 代码，本机复用日线，过期撤回', async (m, id, code) => {
    const market = m as 'US' | 'CN' | 'HK',
      client = new PhoneQuotes(),
      signal = new AbortController().signal
    const result = await client.read(stock(m, id), signal)
    expect(result.ok).toBe(true)
    const verified: StockSnapshot = await result.json()
    expect(verified.quote).toMatchObject({
      id,
      mode: 'delayed',
      price: 108.62,
      timestamp: '2026-12-18T00:00:00.000Z',
    })
    expect(http.mock.calls[0][0]).toBe('/__feed/stock/' + code)
    expect(http.mock.calls[0][1]).toMatchObject({
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      redirect: 'error',
      method: 'GET',
    })
    expect(http.mock.calls[0][1]?.body).toBeUndefined()
    const next = client.board(market, 0, at)
    expect(next.priced).toBe(1)
    expect(next.items.find((q) => q.id === id)?.quote).toEqual(verified.quote)
    expect((await client.read(stock(m, id), signal)).ok).toBe(true)
    const history = await client.read(stock(m, id).replace('/stock?', '/history?'), signal)
    expect(await history.json()).toEqual(verified.history)
    expect(http).toHaveBeenCalledTimes(1)
    const gone = client.board(market, next.cursor, at + 900000)
    expect(gone.reset).toBe(true)
    expect(gone.priced).toBe(0)
  })

  it('未收盘不进入 K 线，收盘后立即从目录撤下旧的盘中参考', async () => {
    const client = new PhoneQuotes(),
      time = Date.parse('2026-12-18T06:59Z')
    vi.setSystemTime(time)
    const data = await client.stock('CN', cn, new AbortController().signal)
    expect(data.quote.source).toContain('盘中')
    expect(data.history.bars?.length).toBe(3)
    const first = client.board('CN', 0, time)
    expect(first.priced).toBe(1)
    const closed = client.board('CN', first.cursor, time + 61000)
    expect(closed.reset).toBe(true)
    expect(closed.priced).toBe(0)
  })

  it('查询频率和限流跨市场、跨重开生效，仅保存请求时间', async () => {
    const db = mockStorage()
    const first = new PhoneQuotes(db)
    const signal = new AbortController().signal
    await first.read(stock('US', apple), signal)
    await first.read(stock('HK', tencent), signal)
    expect((await new PhoneQuotes(db).read(stock('CN', cn), signal)).status).toBe(429)
    expect(http).toHaveBeenCalledTimes(2)
    vi.setSystemTime(at + 60100)
    http.mockResolvedValueOnce(
      Response.json({}, { status: 429, headers: { 'Retry-After': '180' } }),
    )
    expect((await new PhoneQuotes(db).read(stock('CN', cn), signal)).status).toBe(429)
    vi.setSystemTime(at + 240099)
    expect((await new PhoneQuotes(db).read(stock('HK', tencent), signal)).status).toBe(429)
    expect(http).toHaveBeenCalledTimes(3)
    vi.setSystemTime(at + 240100)
    expect((await new PhoneQuotes(db).read(stock('CN', cn), signal)).ok).toBe(true)
    expect(db.db.size).toBe(1)
    expect(JSON.stringify([...db.db])).not.toMatch(/AAPL|0700|600519|108\.62|asset|symbol|price/)
  })

  it('脚本单日额度与源端退避中较晚的一项生效', () => {
    const db = mockStorage()
    db.setItem(
      'marketverse.public.quota.1',
      JSON.stringify({
        times: Array.from({ length: 2000 }, (_, i) => at - 85_000_000 + i * 32000),
        until: 0,
      }),
    )
    const quota = new StockBudget(db)
    expect(() => quota.reserve(at)).toThrow('throttled')
    quota.pause(at, 2000000)
    expect(() => quota.reserve(at + 1900000)).toThrow('throttled')
    quota.reserve(at + 2000000)
  })

  it('错误证券、混币种、过期日线、取消查价均不进入目录', async () => {
    for (const raw of [
      { ...packet, symbol: 'usNVDA' },
      { ...packet, currency: 'EUR' },
      { ...packet, data: packet.data.slice(1) },
    ]) {
      const client = new PhoneQuotes()
      http.mockResolvedValueOnce(Response.json(raw))
      expect((await client.read(stock('US', apple), new AbortController().signal)).ok).toBe(false)
      expect(client.board('US', 0, at).priced).toBe(0)
    }
    const ctrl = new AbortController(),
      client = new PhoneQuotes()
    http.mockImplementationOnce(async () => {
      ctrl.abort()
      return Response.json(packet)
    })
    await expect(client.read(stock('US', apple), ctrl.signal)).rejects.toThrow()
    expect(client.board('US', 0, at).priced).toBe(0)
  })

  it('只允许固定行情查询，没有任意网络地址、个人额度或组合接口', async () => {
    const client = new PhoneQuotes()
    for (const path of [
      stock('US', tencent),
      stock('HK', apple),
      stock('US', apple + ',other'),
      stock('US', apple) + '&extra=x',
      stock('US', apple).replace('mode=public', 'mode=file'),
      '/api/world/US/personal?mode=public&ids=' + encodeURIComponent(apple),
      '/api/markets/US',
      '/api/dottie/ask',
      '/api/portfolio',
      'https://example.org/anything',
      '/api/history/CRYPTO/BTC/1Y',
    ]) {
      expect((await client.read(path, new AbortController().signal)).ok, path).toBe(false)
    }
    expect(http).not.toHaveBeenCalled()
    const safe =
      'https://api.kraken.com/0/public/OHLC?pair=BTCUSD&interval=5&since=' +
      Math.floor(at / 1000 - 3600)
    expect(fixedRoute(safe, at)).toMatch(/^ohlc\/BTC\/5\/\d{10}$/)
    for (const bad of [
      safe.replace('BTC', 'UNKNOWN'),
      safe.replace('BTCUSD', 'BTC%2FUSD'),
      safe + '&key=x',
      safe.replace('https:', 'http:'),
      safe.replace('api.kraken.com', 'other.invalid'),
      safe.replace('=5&', '=8&'),
    ])
      expect(() => fixedRoute(bad, at)).toThrow()
  })

  it('同源图表、Dottie 和街区按同一次报价核对，不读外部名称或拼接分时', async () => {
    const client = new PhoneQuotes(),
      signal = new AbortController().signal
    const item = phoneListings.get(cn)!
    const value = await client.stock('CN', cn, signal)
    rememberStockDays(item, value)
    const q = {
      ...quoteFor({ ...item, quote: value.quote }),
      worldQuote: true as const,
      name: '外部名称',
      sector: '外部行业',
    }
    const path = historyPath(q, '1Y')
    const raw = cachedHistory(path)!
    const change = adjacentClose(q, raw)
    expect(change?.start).toBe('2026-12-17')
    expect(change?.relative).toBeCloseTo((q.price / raw.at(-2)!.value - 1) * 100, 6)
    expect(adjacentClose({ ...q, price: 1 }, raw)).toBeUndefined()
    expect(adjacentClose({ ...q, source: 'AShareAPI · 盘中日线（仅日期）' }, raw)).toBeUndefined()
    expect(adjacentClose(q, raw.slice(-1))).toBeUndefined()
    expect(adjacentClose(q, [{ ...raw.at(-2)!, value: 0 }, raw.at(-1)!])).toBeUndefined()
    expect(adjacentClose(q, [...raw].reverse())).toBeUndefined()
    expect(raw.length).toBe(4)
    expect(cachedBars(path, raw)).toHaveLength(4)
    expect(sessionSamples(q, [{ time: at / 1000, value: 99 }])).toEqual([])
    const facts = marketBrief(q, { real: true, frozen: false, observations: [] }).facts.join(' ')
    expect(facts).toContain('AShareAPI 交易日日线')
    expect(facts).toContain('108.62')
    expect(facts).toContain('复权口径未列')
    expect(facts).not.toMatch(/外部名称|外部行业|报价距今|00:00:00/)
    const wrong = { ...q, symbol: '000001.SZ' }
    expect(marketBrief(wrong, { real: true, frozen: false, observations: [] }).points).toBe(0)
    expect(cachedHistory(historyPath({ ...q, price: 99 }, '1Y'))).toBeUndefined()
    vi.setSystemTime(at + 900001)
    await expect(loadHistory(path)).rejects.toThrow(/查报价/)
    expect(http).toHaveBeenCalledTimes(1)
  })
})
