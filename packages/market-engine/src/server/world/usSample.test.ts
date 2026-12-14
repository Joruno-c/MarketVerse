import { describe, it, expect, vi } from 'vitest'
import type { WorldItem } from '@marketverse/shared'
import { marketHistory, sampleDays, sampleQuotes, sampleRedirect, sampleRows } from './usSample'
import { usProvider } from './us'

vi.mock('node:timers/promises', () => ({ setTimeout: async () => {} }))
// Synthetic rows only. Upstream trial files are never checked into the repository.
vi.mock('hyparquet', () => ({
  parquetMetadata: () => ({
    num_rows: 1n,
    schema: Array(9),
    row_groups: [
      {
        num_rows: 1n,
        total_byte_size: 100n,
        columns: ['date', 'symbol', 'asset_type', 'open', 'high', 'low', 'close', 'volume'].map(
          (field) => ({
            meta_data: {
              path_in_schema: [field],
              codec: 'SNAPPY',
              num_values: 1n,
              total_uncompressed_size: 20n,
            },
          }),
        ),
      },
    ],
  }),
  parquetReadObjects: ({ file }: { file: ArrayBuffer }) => {
    const day = new TextDecoder().decode(file)
    return [
      {
        date: new Date(day),
        asset_type: 'Stock',
        symbol: 'XXX',
        open: 10,
        low: 9,
        high: 12,
        close: day === '2026-12-11' ? 11 : 10,
        volume: 23,
      },
    ]
  },
}))
const now = Date.parse('2026-12-13T12:00:00Z')
const asset: WorldItem = {
  id: 'NYSE:stock:XXX:USD',
  market: 'US',
  symbol: 'XXX',
  ref: 'XXX',
  exchange: 'NYSE',
  kind: 'stock',
  currency: 'USD',
  name: 'Example Inc.',
  category: '股票',
  sector: '未分类',
}
const row = {
  date: new Date('2026-12-11'),
  asset_type: 'Stock',
  symbol: 'XXX',
  open: 3,
  high: 4,
  low: 2,
  close: 3.5,
  volume: 100,
}
const host = 'e658156947fdd29fed35633bcb898127.r2.cloudflarestorage.com'
const redirect =
  'https://' +
  host +
  '/backtest-data/by_date/stock_daily/2026/2026-12-11.parquet?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Signature=' +
  'a'.repeat(64)
const asDay = (t: number) => new Date(t).toISOString().slice(0, 10)
describe('MarketParquet local trial', () => {
  it('limits file dates to closed sessions including holidays, half days, DST and supported calendar years', () => {
    expect(sampleDays(now).map(asDay)).toEqual(['2026-12-11', '2026-12-10', '2026-12-09'])
    const latest = (at: string) => asDay(sampleDays(Date.parse(at))[0])
    expect(latest('2026-11-27T17:59Z')).toBe('2026-11-25')
    expect(latest('2026-11-27T18:00Z')).toBe('2026-11-27')
    expect(latest('2026-07-06T19:59Z')).toBe('2026-07-02')
    expect(latest('2026-07-06T20:00Z')).toBe('2026-07-06')
    expect(sampleDays(Date.parse('2099-01-31'))).toEqual([])
  })
  it('accepts only the signed, matching R2 object from the known origin', () => {
    const check = (url: string) => sampleRedirect('stock', '2026-12-11', url)
    expect(check(redirect).host).toBe(host)
    for (const bad of [
      redirect.replace('https', 'http'),
      redirect.replace(host, host + '.example.org'),
      redirect.replace('https://', 'https://user@'),
      redirect.replace('stock', 'etf'),
      redirect.replace('2026-12-11', '2026-12-10'),
      redirect.split('?')[0],
    ])
      expect(() => check(bad)).toThrow()
  })
  it('checks asset type, date and OHLC and suppresses duplicate or untraded prices', () => {
    const parse = (rows: unknown[]) => sampleRows(rows, 'stock', row.date.getTime())
    const values = parse([
      row,
      { ...row, symbol: 'BAD', close: 1 },
      { ...row, symbol: 'HIGH', close: 9 },
      { ...row, symbol: 'NIL', volume: 0 },
      { ...row, symbol: 'DUP' },
      { ...row, symbol: 'DUP' },
    ])
    expect([...values.keys()]).toEqual(['XXX'])
    expect(() => parse([{ ...row, asset_type: 'ETF' }])).toThrow()
    expect(() => parse([{ ...row, date: new Date(0) }])).toThrow()
  })
  it('honors explicit opt-in, reads only two files and reuses the derived daily values for a district', async () => {
    const request = vi.fn<typeof fetch>(
      async (input) => new Response(new URL(String(input)).pathname.slice(-18, -8)),
    )
    const opts = { request, now, full: true, eod: 'do-not-use' }
    await expect(sampleQuotes([asset], opts)).rejects.toThrow('unconfigured')
    const sample = { ...opts, parquetSample: true }
    const q = await usProvider.quotes!([asset], sample)
    expect(q[0]).toMatchObject({
      price: 11,
      volume: 23,
      mode: 'delayed',
      timestamp: '2026-12-11T21:00:00.000Z',
    })
    expect(q[0].change).toBeCloseTo(10)
    await usProvider.quotes!([asset], sample)
    expect(request).toHaveBeenCalledTimes(2)
    expect(
      request.mock.calls.every(([u]) => String(u).startsWith('https://marketparquet.com/')),
    ).toBe(true)
    await expect(usProvider.history!(asset, sample)).rejects.toThrow('unconfigured')
  })
  it('falls back on missing dates only and labels lag or unavailable comparisons', async () => {
    const request = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(new Response('2026-12-10'))
      .mockResolvedValueOnce(new Response(null, { status: 403 }))
    const result = await sampleQuotes([asset], { request, now, parquetSample: true })
    expect(result.rows[0].timestamp).toBe('2026-12-10T21:00:00.000Z')
    expect(result.rows[0].change).toBeUndefined()
    expect(result.partial).toBe(true)
    expect(result.notes.join('')).toContain('最新交易日文件暂缺')
    const forbidden = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 403 }))
    await expect(
      sampleQuotes([asset], { request: forbidden, now, parquetSample: true }),
    ).rejects.toThrow()
    expect(forbidden).toHaveBeenCalledTimes(1)
  })
  it('does not follow an untrusted redirect or forward secrets to signed storage', async () => {
    const request = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(null, { status: 302, headers: { location: 'https://example.invalid/data' } }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 302, headers: { location: redirect } }))
      .mockResolvedValueOnce(new Response('2026-12-11'))
      .mockResolvedValueOnce(new Response('2026-12-10'))
    const opts = { now, request, parquetSample: true, alpacaSecret: 'secret' }
    await expect(sampleQuotes([asset], opts)).rejects.toThrow()
    expect(request).toHaveBeenCalledTimes(1)
    await sampleQuotes([asset], opts)
    const init = request.mock.calls[2][1]
    expect(init?.headers).toBeUndefined()
    expect(init?.redirect).toBe('error')
  })
})

describe('GetMarketHistory selected daily history', () => {
  const daily = (day: string) => ({
    ...row,
    symbol_id: 17,
    timestamp: day + 'T05:00:00Z',
    is_gap: false,
    gap_fill_method: 0,
  })
  const bars = [
    daily('2026-12-10'),
    daily('2026-12-11'),
    { ...daily('2026-12-09'), is_gap: true },
    daily('2026-12-14'),
    { ...daily('2026-12-08'), close: 0 },
  ]
  const payload = (data: unknown[]) =>
    Response.json({ bars: data, count: data.length, next_cursor: null })
  it('enforces consent, quota classes and excludes gaps, future and invalid data', async () => {
    const request = vi.fn<typeof fetch>(async () => payload(bars))
    const opts = { request, now, marketHistory: true }
    await expect(marketHistory(asset, { now, request })).rejects.toThrow('unconfigured')
    const first = await usProvider.history!(asset, opts)
    expect(first.points.map((x) => asDay(x.time * 1000))).toEqual(['2026-12-10', '2026-12-11'])
    expect(first.source).toContain('近一年')
    const next = await marketHistory(asset, opts)
    expect(next.source).toContain('100')
    expect(String(request.mock.calls[0][0])).toContain('start=')
    expect(String(request.mock.calls[1][0])).not.toContain('start=')
  })
  it('prevents symbol reuse, cursor truncation or duplicate day history', async () => {
    const request = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(payload([...bars, { ...daily('2026-12-07'), symbol_id: 18 }]))
      .mockResolvedValueOnce(payload([...bars, bars[0]]))
      .mockResolvedValueOnce(Response.json({ bars, count: bars.length, next_cursor: 'more' }))
    for (let i = 0; i < 3; i++)
      await expect(marketHistory(asset, { request, now, marketHistory: true })).rejects.toThrow(
        'offline',
      )
  })
})
