import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { WorldBook, WorldItem } from '@marketverse/shared'
import { eodBulk, bulkDay } from './usQuotes'
import { usProvider } from './us'
import { usDirectory } from './usCatalog'
import { hkCompanies } from './asiaIndustry'
import { loadHk } from './asiaHK'
import { completeHongKong } from './asia'
import { enrichUSEast } from './usLicensed'
import { eastQuotes } from './eastmoney'
import type { WorldOptions } from './types'

vi.mock('node:timers/promises', () => ({ setTimeout: async () => {} }))
vi.mock('./usCatalog', () => ({ usDirectory: vi.fn() }))
vi.mock('./usIndustry', () => ({ enrichUS: async (items: WorldItem[]) => ({ items, count: 0 }) }))
vi.mock('./usFinance', () => ({ enrichFinanceUS: async (book: WorldBook) => book }))
vi.mock('./asiaIndustry', () => ({ hkCompanies: vi.fn() }))

const now = Date.parse('2026-12-13T12:00:00Z')
const usTime = '2026-12-11T20:59:00.000Z'
const hkTime = '2026-12-11T08:00:00.000Z'
const date = '2026-12-11'
const us = (n: number): WorldItem => {
  const symbol = 'Z' + n
  return {
    market: 'US',
    id: 'NASDAQ:stock:' + symbol + ':USD',
    kind: 'stock',
    sector: '未分类',
    category: '股票',
    currency: 'USD',
    exchange: 'NASDAQ',
    name: '示例',
    symbol,
    ref: symbol,
  }
}
const hk = (n: number, kind: 'stock' | 'etf' = 'stock'): WorldItem => {
  const symbol = String(n).padStart(4, '0') + '.HK'
  return {
    ...us(n),
    kind,
    market: 'HK',
    currency: 'HKD',
    exchange: 'HKEX',
    id: 'HKEX:' + kind + ':' + symbol + ':HKD',
    symbol,
    ref: String(n).padStart(5, '0'),
  }
}
const usBook = (count: number): WorldBook => ({
  market: 'US',
  items: Array.from({ length: count }, (_, i) => us(i)),
  asOf: usTime,
  source: '测试',
  notes: [],
})
const hkBook = (count: number) =>
  new Map(
    Array.from({ length: count }, (_, i) => {
      const item = hk(i + 1)
      return [item.ref!, item] as const
    }),
  )
const paid = { now, full: true, eod: 'test-key', eodBulk: true, hkEodBulk: true }
const alpaca = { alpacaKey: 'test-id', alpacaSecret: 'test-secret' }
const bar = { date, close: 10, adjusted_close: 2, volume: 75, low: 9, high: 11 }
const hkBar = { ...bar, code: '0001', exchange_short_name: 'HK' }
const usBar = { ...bar, code: 'Z0', exchange_short_name: 'US' }

beforeEach(() => {
  vi.mocked(usDirectory).mockImplementation(async () => usBook(102))
  vi.mocked(hkCompanies).mockImplementation(async (_o, fund) => (fund ? new Map() : hkBook(2)))
})

describe('EODHD 交易所整日额度与身份', () => {
  it('waits for the publishing window after local regular and shortened sessions including summer time', () => {
    const d = (m: 'US' | 'HK', time: string) => bulkDay(m, Date.parse(time))
    expect(d('US', '2026-12-11T23:59:59Z')).toBe('2026-12-10')
    expect(d('US', '2026-12-12T00:00:00Z')).toBe(date)
    expect(d('US', '2026-07-06T23:00:00Z')).toBe('2026-07-06')
    expect(d('US', '2026-11-27T20:59:59Z')).toBe('2026-11-25')
    expect(d('US', '2026-11-27T21:00:00Z')).toBe('2026-11-27')
    expect(d('HK', '2026-12-11T10:59:59Z')).toBe('2026-12-10')
    expect(d('HK', '2026-12-11T11:00:00Z')).toBe(date)
    expect(d('HK', '2026-12-24T07:00:00Z')).toBe('2026-12-24')
    expect(d('HK', '2026-12-25T11:00:00Z')).toBe('2026-12-24')
    expect(d('US', '2099-01-01T08:00:00Z')).toBeUndefined()
    expect(d('HK', '2099-01-01T08:00:00Z')).toBeUndefined()
  })
  it('requires a personal credential, full-market permission and specific market switch, with no selected competing source', async () => {
    const request = vi.fn<typeof fetch>()
    const options = { ...paid, request }
    for (const override of [
      { full: false },
      { eod: '' },
      { eod: 'Demo' },
      { eastmoney: true },
      { parquetSample: true },
      { marketHistory: true },
    ]) {
      await expect(eodBulk([us(0)], { ...options, ...override })).rejects.toThrow('unconfigured')
      await expect(eodBulk([hk(1)], { ...options, ...override }, 'HK')).rejects.toThrow(
        'unconfigured',
      )
    }
    for (const override of [{ eodBulk: false }, { tencent: true }, alpaca]) {
      await expect(eodBulk([us(0)], { ...options, ...override })).rejects.toThrow('unconfigured')
    }
    for (const override of [
      { hkEodBulk: false },
      { hkex: true },
      { hkLocal: { listing: new Uint8Array() } },
      { tushareHKWorld: true },
    ]) {
      await expect(eodBulk([hk(1)], { ...options, ...override }, 'HK')).rejects.toThrow(
        'unconfigured',
      )
    }
    await expect(eodBulk([hk(1)], options)).rejects.toThrow('unsupported')
    await expect(eodBulk([us(0)], { ...options, now: Date.parse('2099-02-01') })).rejects.toThrow(
      'unsupported',
    )
    expect(request).not.toHaveBeenCalled()
  })
  it('coalesces concurrent scans, rechecks each caller’s identities and consumes one request per trading day and market', async () => {
    const request = vi.fn<typeof fetch>(async (input) => {
      const url = new URL(String(input))
      const when = url.searchParams.get('date')
      return Response.json(
        url.pathname.endsWith('/HK')
          ? [hkBar]
          : [
              { ...usBar, date: when },
              { ...usBar, code: 'Z1', date: when },
            ],
      )
    })
    const options = { ...paid, request }
    const [a, b] = await Promise.all([eodBulk([us(0)], options), eodBulk([us(1)], options)])
    expect(a[0].id).toBe(us(0).id)
    expect(b[0].id).toBe(us(1).id)
    a[0].price = 1000
    const sameDate = await eodBulk([us(0)], { ...options, now: Date.parse('2026-12-14T22:00:00Z') })
    expect(sameDate[0].price).toBe(10)
    expect(request).toHaveBeenCalledTimes(1)
    await eodBulk([hk(1)], options, 'HK')
    const later = await eodBulk([us(0)], { ...options, now: Date.parse('2026-12-15T01:00:00Z') })
    expect(later[0].timestamp).toBe('2026-12-14T00:00:00.000Z')
    expect(request).toHaveBeenCalledTimes(3)
    for (const [target, init] of request.mock.calls) {
      const url = new URL(String(target))
      expect(url.origin).toBe('https://eodhd.com')
      expect(url.searchParams.has('symbols')).toBe(false)
      expect(url.searchParams.get('date')).toMatch(/^2026-12-1[14]$/)
      expect(init?.redirect).toBe('error')
    }
  })
  it('never automatically repeats a dispatched failure, including an abort; no credential is leaked in errors', async () => {
    const request = vi.fn<typeof fetch>().mockRejectedValueOnce(new Error('test-key'))
    const opts = { ...paid, request }
    for (let i = 0; i < 2; i++)
      await expect(eodBulk([hk(1)], opts, 'HK')).rejects.toThrow('offline')
    expect(request).toHaveBeenCalledTimes(1)
    const controller = new AbortController()
    const cancel = vi.fn<typeof fetch>(async () => {
      controller.abort()
      throw new Error('test-key')
    })
    await expect(
      eodBulk([us(0)], { ...paid, request: cancel, signal: controller.signal }),
    ).rejects.toThrow('offline')
    await expect(eodBulk([us(0)], { ...paid, request: cancel })).rejects.toThrow('offline')
    expect(cancel).toHaveBeenCalledTimes(1)
  })
  it('rejects duplicates, foreign counters, silent date fallback, bad ranges and suspended symbols, and maps both four- and five-digit codes', async () => {
    const records = [
      hkBar,
      { ...hkBar, code: '10001' },
      { ...hkBar, code: '0002', currency: 'USD' },
      { ...hkBar, code: '0003', volume: 0 },
      { ...hkBar, code: '0004', date: '2026-12-10' },
      { ...hkBar, code: '0005', high: 2 },
      { ...hkBar, code: '0006' },
      { ...hkBar, code: '00006' },
      { ...hkBar, code: '0007', exchange_short_name: 'US' },
      { ...hkBar, code: '0008' },
      { ...hkBar, code: '0009', close: 0 },
    ]
    const request = vi.fn<typeof fetch>(async () => Response.json(records))
    const items = Array.from({ length: 9 }, (_, i) => hk(i + 1))
    items[7] = { ...items[7], currency: 'USD', id: 'HKEX:stock:0008.HK:USD' }
    const output = await eodBulk([...items, hk(10001, 'etf')], { ...paid, request }, 'HK')
    expect(output.map((row) => row.id)).toEqual([hk(1).id, hk(10001, 'etf').id])
    expect(output[0]).toMatchObject({
      price: 10,
      volume: 75,
      mode: 'delayed',
      timestamp: '2026-12-11T00:00:00.000Z',
    })
    expect(output[0].change).toBeUndefined()
  })
  it('plugs into Hong Kong and US directories with cost disclosure, never making a paid fallback when another source is selected', async () => {
    const request = vi.fn<typeof fetch>(async (input) =>
      Response.json([String(input).includes('/HK?') ? hkBar : usBar]),
    )
    const opts = { ...paid, request }
    const items = new Map<string, WorldItem>(),
      notes: string[] = []
    const load = (o: WorldOptions) =>
      loadHk(
        o,
        items,
        new Set(),
        notes,
        () => {},
        (i) => i,
      )
    await load({ ...opts, eastmoney: true, hkex: true })
    expect(request).not.toHaveBeenCalled()
    expect(items.size).toBe(2)
    items.clear()
    await load(opts)
    expect(items.get('00001')?.quote?.source).toContain('EODHD')
    expect(notes.join(' ')).toContain('100 额度')
    const b = await usProvider.book(opts)
    expect(b.items[0].quote?.price).toBe(10)
    expect(b.notes.join(' ')).toContain('100 额度')
    expect(request).toHaveBeenCalledTimes(2)
    await usProvider.book({ ...opts, tencent: true })
    await usProvider.book({ ...opts, ...alpaca })
    expect(request).toHaveBeenCalledTimes(2)
  })
})

function eastQuote(id: string, price = 5) {
  const [market, symbol] = id.split('.')
  return {
    f12: symbol,
    f13: Number(market),
    f14: '测试',
    f2: price,
    f124: Date.parse(market === '116' ? hkTime : usTime) / 1000,
  }
}
const eastResponse = (rows: unknown[], total = rows.length) =>
  Response.json({ rc: 0, data: { diff: rows, total } })
describe('授权扩展行情分批补充', () => {
  it('completes US listing pages before seeking only absent, supported symbols and reports interim progress', async () => {
    const requests: string[][] = []
    const request = vi.fn<typeof fetch>(async (input) => {
      const q = new URL(String(input)).searchParams
      if (!q.has('secids')) return eastResponse([eastQuote('105.Z0'), eastQuote('105.Z1', 0)])
      const ids = q.get('secids')!.split(',')
      requests.push(ids)
      return eastResponse(ids.map((id) => eastQuote(id)))
    })
    const original = usBook(103)
    original.items.push({ ...us(106), exchange: 'ARCA', id: 'ARCA:stock:Z106:USD' })
    const publish = vi.fn()
    const result = await enrichUSEast(original, { now, request, publish, eastmoney: true })
    expect(requests.map((ids) => ids.length)).toEqual([100, 1])
    expect(requests[0][0]).toBe('105.Z2')
    expect(result.items.filter((i) => i.quote)).toHaveLength(102)
    expect(result.items[1].quote).toBeUndefined()
    expect(result.items.at(-1)?.quote).toBeUndefined()
    expect(publish).toHaveBeenCalled()
  })
  it('stops on failed or repeated pages while retaining previous valid rows, without a supplemental lookup', async () => {
    const request = vi.fn<typeof fetch>(async () => eastResponse([eastQuote('105.Z0')], 200))
    const out = await enrichUSEast(usBook(200), { request, now, eastmoney: true })
    expect(request).toHaveBeenCalledTimes(2)
    expect(out.partial).toBe(true)
    expect(out.items[0].quote?.price).toBe(5)
    expect(request.mock.calls.every(([url]) => String(url).includes('/clist/'))).toBe(true)
    const truncated = vi.fn<typeof fetch>(async () => eastResponse([eastQuote('105.Z0')], 50))
    const incomplete = await enrichUSEast(usBook(50), { request: truncated, now, eastmoney: true })
    expect(incomplete.partial).toBe(true)
    expect(truncated).toHaveBeenCalledTimes(1)
  })
  it('requests only unreported HKD stock and ETF counters, with no unrequested or duplicate response matches', async () => {
    const items = hkBook(105)
    items.set('00105', hk(105, 'etf'))
    items.set('00004', { ...hk(4), currency: 'USD' })
    items.set('00003', { ...hk(3), kind: 'security' })
    items.set('00002', {
      ...hk(2),
      quote: { id: hk(2).id, source: 'fixture', price: 12, mode: 'delayed', timestamp: hkTime },
    })
    const request = vi.fn<typeof fetch>(async (input) => {
      const ids = new URL(String(input)).searchParams.get('secids')!.split(',')
      const records = ids.map((id) => eastQuote(id))
      if (ids.length === 1) records.push(eastQuote(ids[0]), eastQuote('116.00001'))
      return eastResponse(records)
    })
    const run = (eastmoney: boolean) =>
      completeHongKong(
        items,
        new Set(['00001']),
        { now, request, eastmoney },
        () => now,
        () => {},
      )
    await expect(run(false)).rejects.toThrow('unconfigured')
    expect(request).not.toHaveBeenCalled()
    expect(await run(true)).toBe(100)
    expect(request).toHaveBeenCalledTimes(2)
    expect(items.get('00002')?.quote?.price).toBe(12)
    expect(items.get('00001')?.quote).toBeUndefined()
    expect(items.get('00105')?.quote).toBeUndefined()
    expect(String(request.mock.calls[1][0])).toContain('116.00105')
  })
  it('applies Retry-After across both markets and avoids a second request', async () => {
    const request = vi.fn<typeof fetch>(
      async () =>
        new Response(null, {
          status: 429,
          headers: { 'Retry-After': new Date(Date.now() + 600000).toUTCString() },
        }),
    )
    const options = { now, request, eastmoney: true }
    expect((await enrichUSEast(usBook(5), options)).partial).toBe(true)
    await expect(eastQuotes(['116.00001'], options)).rejects.toMatchObject({
      code: 'throttled',
      retryAfterMs: expect.any(Number),
    })
    expect(request).toHaveBeenCalledTimes(1)
  })
})

function snapshots(input: RequestInfo | URL, headers?: HeadersInit) {
  const symbols = new URL(String(input)).searchParams.get('symbols')!.split(',')
  return Response.json(
    Object.fromEntries(symbols.map((s) => [s, { latestTrade: { p: 4, t: usTime } }])),
    { headers },
  )
}
describe('Alpaca 按授权扫描', () => {
  it('requires a separate opt-in and keeps account keys out of URLs, with no paid fallback', async () => {
    const request = vi.fn<typeof fetch>(async (input) => snapshots(input))
    const opts = { ...paid, ...alpaca, request }
    await usProvider.book(opts)
    await usProvider.book({ ...opts, alpacaScan: true, alpacaSecret: '' })
    expect(request).not.toHaveBeenCalled()
    const published: number[] = []
    const result = await usProvider.book({
      ...opts,
      alpacaScan: true,
      publish: (b) => published.push(b.items.filter((i) => i.quote).length),
    })
    expect(result.items.filter((i) => i.quote)).toHaveLength(102)
    expect(published).toContain(50)
    expect(result.notes.join(' ')).toContain('3 次')
    expect(
      request.mock.calls.map(
        ([raw]) => new URL(String(raw)).searchParams.get('symbols')!.split(',').length,
      ),
    ).toEqual([50, 50, 2])
    for (const [input, init] of request.mock.calls) {
      const url = new URL(String(input))
      expect(url.origin).toBe('https://data.alpaca.markets')
      expect(url.searchParams.get('feed')).toBe('iex')
      expect(url.toString()).not.toContain(alpaca.alpacaSecret)
      expect(init?.redirect).toBe('error')
    }
    // Simulate 5,531 stocks plus 5,834 ETFs, without touching any real account.
    request.mockClear()
    const catalog = usBook(11365)
    for (const item of catalog.items.slice(5531)) {
      item.kind = 'etf'
      item.id = item.id.replace(':stock:', ':etf:')
      item.category = 'ETF'
    }
    vi.mocked(usDirectory).mockResolvedValueOnce(catalog)
    const scan = await usProvider.book({ ...opts, alpacaScan: true })
    expect(scan.items.filter((i) => i.quote)).toHaveLength(11365)
    expect(request).toHaveBeenCalledTimes(228)
    expect(scan.items.at(-1)?.quote?.id).toBe('NASDAQ:etf:Z11364:USD')
  })
  it('aborts remaining batches as soon as the page is abandoned', async () => {
    const request = vi.fn<typeof fetch>(async (input) => snapshots(input))
    const controller = new AbortController()
    await expect(
      usProvider.book({
        ...paid,
        ...alpaca,
        request,
        alpacaScan: true,
        signal: controller.signal,
        publish: (b) => {
          if (b.items.some((i) => i.quote)) controller.abort()
        },
      }),
    ).rejects.toThrow()
    expect(request).toHaveBeenCalledTimes(1)
  })
  it('keeps a completed batch and stops at the server-reported account limit', async () => {
    const request = vi.fn<typeof fetch>(async (input) =>
      snapshots(input, {
        'X-RateLimit-Remaining': '0',
        'X-RateLimit-Reset': String(Math.floor(Date.now() / 1000) + 400),
      }),
    )
    const out = await usProvider.book({ ...paid, ...alpaca, request, alpacaScan: true })
    expect(out.partial).toBe(true)
    expect(out.items.filter((i) => i.quote)).toHaveLength(50)
    expect(out.notes.join(' ')).toContain('上游限额')
    expect(request).toHaveBeenCalledTimes(1)
  })
})
