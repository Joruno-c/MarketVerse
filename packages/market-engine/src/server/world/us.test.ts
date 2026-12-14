import { describe, it, expect, vi } from 'vitest'
import type { WorldItem } from '@marketverse/shared'
import { parseUSDirectory } from './usCatalog'
import { usIndustries, sicSector } from './usIndustry'
import { usProvider as provider } from './us'
import { eodBulk, eodHistory } from './usQuotes'
import { worldText } from './usTransport'

vi.mock('node:timers/promises', () => ({ setTimeout: async () => {} }))
const now = Date.parse('2026-12-13T12:00:00Z'),
  at = Date.parse('2026-12-11T21:00:00Z')
const header =
  'Nasdaq Traded|Symbol|Security Name|Listing Exchange|Market Category|ETF|Round Lot Size|Test Issue|Financial Status|CQS Symbol|NASDAQ Symbol|NextShares'
const footer = 'File Creation Time: 1211202618:02|||||||||||'
const listed = (symbol: string, name: string) =>
  'Y|' + symbol + '|' + name + '|Q|Q|N|100|N|N||' + symbol + '|N'
const listing = [
  header,
  listed('AAPL', 'Apple Inc. - Common Stock'),
  listed('AAA', 'Example Holdings - Common Stock'),
  footer,
].join('\r\n')
const sic =
  'Ticker,Issuer Name,SEC Company Name,Exchange,Market Tier,Sector,Industry (SIC Description),SIC Code,Other\n'
const stock = (symbol: string): WorldItem => ({
  id: 'NASDAQ:stock:' + symbol + ':USD',
  market: 'US',
  symbol,
  ref: symbol,
  exchange: 'NASDAQ',
  kind: 'stock',
  currency: 'USD',
  name: symbol + ' Company',
  category: '股票',
  sector: '未分类',
})
describe('美国挂牌目录与行业', () => {
  it('retains non-Nasdaq and read-only securities, excluding test listings', () => {
    const b = parseUSDirectory(
      [
        header,
        listed('ABC', 'Example Common Shares'),
        listed('TEST', 'Test').replace('|100|N|', '|100|Y|'),
        'N|BRK.A|Issuer Class A Common Stock|N| |N|1|N| |BRK.A|BRK/A|N',
        'Y|FUN|Semiconductor ETF|P| |Y|100|N| |FUN|FUN|N',
        listed('WAR', 'Example Warrants'),
        listed('P$A', 'Preferred Stock'),
        listed('ADR', 'Issuer American Depositary Shares'),
        listed('Z', 'Senior Notes due 2030'),
        footer,
      ].join('\n'),
      now,
    )
    expect(b.items).toHaveLength(7)
    expect(b.asOf).toBe('2026-12-11T23:02:00.000Z')
    expect(b.items[0].board).toBe('纳斯达克全球精选')
    expect(b.items[1].id).toBe('NYSE:stock:BRK.A:USD')
    expect(b.items[2]).toMatchObject({ industry: '半导体', kind: 'etf', exchange: 'ARCA' })
    expect(b.items.slice(3).map((x) => x.category)).toEqual([
      '认股权证',
      '优先股及存托份额',
      '美国存托凭证',
      '债务证券',
    ])
    expect(b.items[4].id).toContain('P_A')
  })
  it('rejects stale, truncated and ambiguous feeds and decodes daylight time', () => {
    expect(() => parseUSDirectory(listing, now + 20 * 86400_000)).toThrow()
    expect(() => parseUSDirectory(listing.replace(footer, ''), now)).toThrow()
    const b = parseUSDirectory(
      listing.replace('1211', '0710').replace('AAA', 'AAPL'),
      Date.parse('2026-07-11'),
    )
    expect(b.partial).toBe(true)
    expect(b.asOf).toBe('2026-07-10T22:02:00.000Z')
  })
  it('matches SIC on issuer + exchange + symbol with quoted commas, skipping ambiguous and reassigned symbols', () => {
    const items = parseUSDirectory(listing, now).items
    const row =
      'AAA,"Example Holdings, Inc.",Example Holdings,NASDAQ,Q,Tech,"Computers, Hardware",3571.0,x\n'
    const r = usIndustries(items, sic + row + 'AAPL,Other,Other,NASDAQ,Q,Tech,Services,7372,x')
    expect(r.count).toBe(1)
    expect(r.items[1]).toMatchObject({
      industry: 'Computers, Hardware · SIC 3571',
      sector: '信息技术',
    })
    expect(usIndustries(items, sic + row + row).count).toBe(0)
    expect(usIndustries(items, sic + row.replace('NASDAQ', 'NYSE')).count).toBe(0)
    expect([2834, 6021, 6798, 1311, 4911].map(sicSector)).toEqual([
      '医疗健康',
      '金融',
      '房地产',
      '能源',
      '公用事业',
    ])
  })
})

describe('美国报价源与授权', () => {
  it('keeps the four eligible EODHD symbols when public reference data is unavailable and paid access is off', async () => {
    const request = vi.fn<typeof fetch>(async (input) => {
      const url = new URL(String(input))
      if (url.host === 'www.nasdaqtrader.com') return new Response(listing)
      if (url.host === 'huggingface.co') return new Response(null, { status: 503 })
      if (url.host === 'raw.githubusercontent.com') return new Response(sic)
      return Response.json({
        code: 'AAPL.US',
        close: 12,
        timestamp: at / 1000,
        change_p: 1,
        volume: 200,
      })
    })
    const options = { request, now, eod: 'private-token', full: false, eodBulk: true }
    const book = await provider.book(options)
    expect(book.items.map((i) => i.quote?.price)).toEqual([12, undefined])
    expect(request.mock.calls.filter(([url]) => String(url).includes('eodhd.com'))).toHaveLength(1)
    expect(
      request.mock.calls
        .slice(3)
        .every(
          ([url]) =>
            (String(url).startsWith(
              'https://raw.githubusercontent.com/JerBouma/FinanceDatabase/',
            ) ||
              String(url).startsWith('https://huggingface.co/datasets/AlphaDojo/')) &&
            !String(url).includes('private-token'),
        ),
    ).toBe(true)
    const calls = request.mock.calls.length
    const url = new URL(String(request.mock.calls[2][0]))
    expect(url.searchParams.get('api_token')).toBe('demo')
    expect(url.pathname).toBe('/api/real-time/AAPL.US')
    await expect(provider.history!(stock('AAA'), options)).rejects.toMatchObject({
      code: 'unconfigured',
    })
    await expect(eodBulk(book.items, options)).rejects.toMatchObject({ code: 'unconfigured' })
    expect(await provider.quotes!([stock('AAA'), stock('../')], options)).toEqual([])
    expect(request).toHaveBeenCalledTimes(calls)
  })
  it('enforces bulk permission and validates venue, raw close, date and stale rows', async () => {
    const request = vi.fn<typeof fetch>().mockResolvedValueOnce(
      Response.json([
        {
          code: 'AAPL',
          exchange_short_name: 'US',
          close: 100,
          adjusted_close: 20,
          date: '2026-12-11',
        },
        { code: 'AMZN', exchange_short_name: 'US', close: 33, date: '2026-12-14' },
        { code: 'TSLA', exchange_short_name: 'UK', close: 1, date: '2026-12-11' },
        { code: 'VTI', exchange_short_name: 'US', close: 10, date: '2026-11-01' },
      ]),
    )
    const rows = await eodBulk(['AAPL', 'TSLA', 'AMZN', 'VTI'].map(stock), {
      request,
      now,
      eod: 'key',
      full: true,
      eodBulk: true,
    })
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ price: 100, mode: 'delayed' })
    expect(rows[0].change).toBeUndefined()
  })
  it('uses EODHD bounded batches, translates classes and protects keys against redirects and errors', async () => {
    const request = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        Response.json([{ code: 'BRK-B.US', timestamp: at / 1000, close: 500 }]),
      )
      .mockResolvedValueOnce(Response.json([]))
      .mockRejectedValueOnce(new Error('secret-key'))
    const opts = { now, request, eod: 'secret-key', full: true }
    const rows = await provider.quotes!(
      [stock('BRK.B'), ...Array.from({ length: 15 }, (_, i) => stock('X' + i))],
      opts,
    )
    expect(rows[0].id).toBe(stock('BRK.B').id)
    expect(request).toHaveBeenCalledTimes(2)
    expect(request.mock.calls[0][1]?.redirect).toBe('error')
    await expect(provider.history!(stock('AAA'), opts)).rejects.toThrow('offline')
  })
  it('uses only IEX, filters future trades and paginates raw daily bars', async () => {
    const snap = {
      latestTrade: { p: 105, t: '2026-12-11T20:59:00.123456789Z' },
      dailyBar: { t: '2026-12-11T05:00:00Z', v: 42 },
      prevDailyBar: { t: '2026-12-10T05:00:00Z', c: 100 },
    }
    const request = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        Response.json({ AAA: snap, BBB: { latestTrade: { p: 5, t: '2026-12-15T05:00:00Z' } } }),
      )
      .mockResolvedValueOnce(
        Response.json({
          bars: { AAA: [{ t: '2026-12-10T05:00:00Z', c: 100 }] },
          next_page_token: 'page2',
        }),
      )
      .mockResolvedValueOnce(
        Response.json({
          bars: { AAA: [{ t: '2026-12-11T05:00:00Z', c: 105 }] },
          next_page_token: null,
        }),
      )
    const options = { request, now, alpacaKey: 'id', alpacaSecret: 'secret' }
    const q = await provider.quotes!([stock('AAA'), stock('BBB')], options)
    expect(q).toHaveLength(1)
    expect(q[0].change).toBeCloseTo(5)
    expect(q[0].volume).toBe(42)
    expect((await provider.history!(stock('AAA'), options)).points.map((p) => p.value)).toEqual([
      100, 105,
    ])
    for (const [target, init] of request.mock.calls) {
      expect(String(target)).toContain('feed=iex')
      expect(String(target)).not.toContain('secret')
      expect(init?.headers).toMatchObject({ 'APCA-API-SECRET-KEY': 'secret' })
    }
  })
  it('requires explicit Tencent or Eastmoney flags and rejects cross-market matches', async () => {
    const f = Array<string>(33).fill('')
    f[2] = 'AAA.OQ'
    f[3] = '1.25'
    f[30] = '2026-12-11 16:00:00'
    f[32] = '0.25'
    const request = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('v_usAAA="' + f.join('~') + '";'))
      .mockResolvedValueOnce(
        Response.json({
          rc: 0,
          data: {
            diff: [
              { f12: 'AAA', f13: 106, f2: 3, f124: at / 1000 },
              { f12: 'BBB', f13: 105, f2: 4, f124: at / 1000 },
            ],
          },
        }),
      )
    const assets = [stock('AAA'), stock('BBB')]
    const rows = await provider.quotes!(assets, { now, request, tencent: true })
    expect(rows[0]).toMatchObject({ timestamp: new Date(at).toISOString(), price: 1.25 })
    const east = await provider.quotes!(assets, { now, request, eastmoney: true })
    expect(east.map((q) => q.price)).toEqual([4])
  })
  it('honors Retry-After and streamed size limits', async () => {
    const url = new URL('https://data.example.invalid/sample')
    const request = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('12345'))
      .mockResolvedValueOnce(new Response(null, { status: 429, headers: { 'retry-after': '90' } }))
    const read = () => worldText({ now, request }, url, { maxBytes: 4, pace: 1000 })
    await expect(read()).rejects.toThrow('offline')
    await expect(read()).rejects.toMatchObject({ code: 'throttled', retryAfterMs: 90000 })
    await expect(read()).rejects.toThrow('throttled')
    expect(request).toHaveBeenCalledTimes(2)
  })
})

describe('EODHD 日 K 线只取连续完整数据', () => {
  const rows = ['03', '04', '07', '08', '09', '10', '11'].map((d) => ({
    date: '2026-12-' + d,
    open: 10,
    high: 12,
    low: 9,
    close: 11,
    volume: 123456,
    adjusted_close: 99,
  }))
  const read = (data: unknown[], clock = now) =>
    eodHistory(stock('AAPL'), { request: async () => Response.json(data), now: clock })
  it('保留原始收盘价与来源量，周末不断开', async () => {
    const result = await read([...rows].reverse())
    expect(result.bars).toHaveLength(7)
    expect(result.points.map((p) => p.value)).toEqual(Array(7).fill(11))
    expect(result.bars?.map((b) => b.time)).toEqual(result.points.map((p) => p.time))
    expect(result.bars?.at(-1)).toEqual({
      time: Date.parse('2026-12-11') / 1000,
      open: 10,
      high: 12,
      low: 9,
      close: 11,
      volume: 123456,
    })
  })
  it('缺一个交易日或量价不合便截断，收盘线仍可用', async () => {
    expect((await read(rows.filter((r) => r.date !== '2026-12-08'))).bars).toHaveLength(3)
    for (const bad of [
      { high: 10 },
      { low: 10.1 },
      { open: -1 },
      { volume: 0 },
      { volume: 3.5 },
      { volume: Infinity },
    ]) {
      const result = await read(rows.map((row, k) => (k === 4 ? { ...row, ...bad } : row)))
      expect(result.bars).toHaveLength(2)
      expect(result.points).toHaveLength(7)
    }
    expect(
      (await read(rows.map((row, k) => (k === 5 ? { ...row, volume: 0 } : row)))).bars,
    ).toBeUndefined()
    expect((await read(rows, at - 1)).bars).toBeUndefined()
    expect((await read([...rows, { ...rows[5], close: 0 }])).bars).toBeUndefined()
    await expect(read([...rows, rows[0]])).rejects.toThrow()
  })
})
