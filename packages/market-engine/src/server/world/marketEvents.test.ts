import { afterEach, describe, expect, it, vi } from 'vitest'
import { parquetMetadataAsync, parquetRead } from 'hyparquet'
import type { WorldItem } from '@marketverse/shared'
import { ProviderError } from '../../provider'
import { dojoQuotes, type DojoRow, type Snapshot } from './dojo'
import * as events from './dojoEvents'
import { referenceQuote } from './referenceQuote'
import { marketCalendars } from './marketEvents'

vi.mock('node:timers/promises', async (original) => ({
  ...(await original<typeof import('node:timers/promises')>()),
  setTimeout: vi.fn(),
}))
vi.mock('hyparquet', () => ({ parquetRead: vi.fn(), parquetMetadataAsync: vi.fn() }))

const now = Date.parse('2026-12-13T02:00:00Z')
const date = '2026-12-11'
const sh: DojoRow = {
  symbol: '600123.SS',
  name: '甲乙科技',
  exchange: 'SH',
  currency: 'CNY',
  venue: 'Shanghai',
  kind: 'stock',
  date,
  listed: '2001-01-02',
  price: 10,
  totalShares: 100000,
  marketCap: 1000000,
}
const sz = { ...sh, symbol: '000001.SZ', exchange: 'SZ', venue: 'Shenzhen' }
const hk = { ...sh, symbol: '0123.HK', exchange: 'hk', currency: 'HKD', venue: 'HKSE' }
const us = {
  ...sh,
  symbol: 'ABCD',
  exchange: 'OQ',
  currency: 'USD',
  venue: 'NasdaqGS',
  company: 'Example Systems Inc.',
}
const catalog = [sh, sz, hk, us]
function item(row: DojoRow): WorldItem {
  const symbol = row.symbol.replace(/\.SS$/, '.SH')
  const market = row.currency === 'USD' ? 'US' : row.currency === 'HKD' ? 'HK' : 'CN'
  const exchange =
    market === 'US' ? 'NASDAQ' : market === 'HK' ? 'HKEX' : row.exchange === 'SH' ? 'SSE' : 'SZSE'
  const id = exchange + ':stock:' + symbol + ':' + row.currency
  return {
    id,
    symbol,
    exchange,
    market,
    kind: 'stock',
    category: '股票',
    sector: '科技',
    name: row.company ?? row.name,
    alias: market === 'HK' ? row.name : undefined,
    currency: market === 'US' ? 'USD' : market === 'HK' ? 'HKD' : 'CNY',
    ref:
      market === 'US'
        ? symbol
        : market === 'HK'
          ? symbol.slice(0, -3).padStart(5, '0')
          : (exchange === 'SSE' ? '1.' : '0.') + symbol.slice(0, 6),
    referenceShares: { source: 'AlphaDojo', date: row.date, count: row.totalShares! },
    quote: referenceQuote(id, row),
  }
}

// Keep the actual listing validation, event parser, transport and table cache.
// Only the network, quote master and four-column Parquet decoder are synthetic.
const columns = {
  event_type: catalog.map(() => '分红送转'),
  symbol: catalog.map((r) => r.symbol),
  notice_date: ['2026-09-23', '2026-09-23', '2026-05-13', '2026-09-15'],
  level1_content: [
    '2026中期分配10派2.49元(含税)，股权登记日2026-09-23，除权除息日2026-09-24',
    '2026中期分配10派3元(含税)，股权登记日2026-09-23，除权除息日2026-09-24',
    '2025年度末期每股派港币5.3元，除权除息日2026-05-15，派息日2026-06-01',
    '2026季度分配每1股派0.98美元股息，除权除息日2026-11-19，派息日2026-12-10',
  ],
}
const target =
  'https://us.aws.cdn.hf.co/xet-bridge-us/6a3141bad3d77f33c4a3f73a/' +
  'd'.repeat(64) +
  '?Policy=test&Signature=test&Expires=1900000000'
function fixture(rows: DojoRow[] = catalog) {
  const master: Snapshot = new Map(rows.map((r) => [r.symbol, r]))
  const peek = vi.spyOn(dojoQuotes, 'peek').mockResolvedValue(master)
  const size = 2097152
  const request = vi.fn<typeof fetch>(async (input, init) => {
    if (init?.method === 'HEAD')
      return new Response(null, {
        status: 302,
        headers: { location: target, 'x-linked-size': String(size) },
      })
    if (String(input) !== target) throw Error('unexpected host')
    const [a, b] = new Headers(init?.headers).get('Range')!.slice(6).split('-').map(Number)
    if (b - a > 24) throw Error('unbounded request')
    return new Response(new Uint8Array(b - a + 1), {
      status: 206,
      headers: { 'Content-Range': 'bytes ' + a + '-' + b + '/' + size },
    })
  })
  const count = BigInt(catalog.length)
  vi.mocked(parquetMetadataAsync).mockImplementation(async (file) => {
    await file.slice(size - 16, size)
    return {
      num_rows: count,
      row_groups: [
        {
          num_rows: count,
          columns: Object.keys(columns).map((key, i) => ({
            meta_data: {
              path_in_schema: [key],
              type: 'BYTE_ARRAY',
              codec: 'SNAPPY',
              num_values: count,
              total_compressed_size: 8n,
              total_uncompressed_size: 256n,
              data_page_offset: BigInt(4 + 8 * i),
            },
          })),
        },
      ],
    } as unknown as Awaited<ReturnType<typeof parquetMetadataAsync>>
  })
  vi.mocked(parquetRead).mockImplementation(async (options) => {
    const key = options.columns![0] as keyof typeof columns
    options.onPage?.({
      pathInSchema: [key],
      rowStart: 0,
      rowEnd: catalog.length,
      columnData: columns[key],
    })
  })
  return { master, peek, request, options: { request, now, eod: 'do-not-send' } }
}
afterEach(() => {
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

describe('单一市场的除息日历', () => {
  it('shares one bulk event table across three markets, individual lookups and repeat reads', async () => {
    const missing = { ...sh, symbol: '600125.SS' }
    const { request, options } = fixture([...catalog, missing])
    const q = item(sh),
      h = item(hk),
      u = item(us)
    q.quote = { ...q.quote!, source: '上交所 · 沪深快照', price: 11 }
    u.quote = { ...u.quote!, source: 'EODHD · 公开样本', price: 12 }
    const read = vi.spyOn(events, 'dividendCalendar')
    const [cn, usBatch, hkBatch, one] = await Promise.all([
      marketCalendars([item(sz), item(missing), q], { ...options, tushareWorld: true }),
      marketCalendars([u], options),
      marketCalendars([h], options),
      events.dividendCalendar(q, options),
    ])
    expect(cn.map((r) => r.id)).toEqual([item(sz).id, q.id])
    expect(cn[1]).toEqual(one)
    expect(cn[1].reminders[0]).toEqual({
      exDate: '2026-09-24',
      recordDate: '2026-09-23',
      perUnit: '0.249',
      currency: 'CNY',
    })
    expect(hkBatch[0].reminders).toEqual([
      { exDate: '2026-05-15', payDate: '2026-06-01', reported: { amount: '5.3', currency: 'HKD' } },
    ])
    expect(usBatch[0].reminders).toEqual([
      {
        exDate: '2026-11-19',
        payDate: '2026-12-10',
        reported: { amount: '0.98', currency: 'USD' },
      },
    ])
    expect(read.mock.calls.find(([i]) => i.id === h.id)?.[0].quote).toBe(h.quote)
    cn[1].reminders.length = 0
    expect(await marketCalendars([q], options)).toEqual([one])
    expect(request).toHaveBeenCalledTimes(6)
    expect(JSON.stringify(request.mock.calls)).not.toMatch(
      /do-not-send|600123|000001|ABCD|0123\.HK|甲乙科技/,
    )
  })
  it('refuses mixed markets, duplicates, oversized inputs, private data, sample and stale directories before event queries', async () => {
    const { request, peek, options } = fixture()
    const q = item(us)
    for (const items of [
      [],
      [q, item(hk)],
      [q, q],
      [q, { ...q, id: 'NYSE:stock:ABCD:USD', exchange: 'NYSE' }],
      [{ ...q, id: 'other' }],
      [{ ...q, ref: 'other' }],
      [{ ...q, usNonCommon: 'preferred' }],
      [{ ...q, usNonCommon: 'structured' }],
      [{ ...q, usNonCommon: 'trust' }],
      [{ ...q, name: 'Unrelated Issuer Inc.' }],
      [{ ...q, quote: { ...q.quote!, mode: 'live' } }],
      [{ ...q, quote: { ...q.quote!, id: item(hk).id } }],
      [{ ...q, referenceShares: undefined }],
      [{ ...q, referenceShares: { ...q.referenceShares!, date: '2026-09-01' } }],
      Array(20001).fill(q),
    ]) {
      await expect(marketCalendars(items, options)).rejects.toThrow('unsupported')
    }
    for (const source of [
      '本机文件 · 测试',
      'MarketParquet · 拆股复权收盘样本',
      '东方财富 · 美股快照',
      '上交所 · 沪深快照',
    ]) {
      await expect(
        marketCalendars([{ ...q, quote: { ...q.quote!, source } }], options),
      ).rejects.toThrow('unsupported')
    }
    for (const flags of [
      { eastmoney: true },
      { parquetSample: true },
      { marketHistory: true },
      { now: NaN },
    ]) {
      await expect(marketCalendars([q], { ...options, ...flags })).rejects.toThrow('unsupported')
    }
    peek.mockReturnValue(undefined)
    await expect(marketCalendars([q], options)).rejects.toThrow('unsupported')
    expect(request).not.toHaveBeenCalled()
  })
  it('skips an unverified listing but does not represent a missing market as zero dividends', async () => {
    const missing = { ...sh, symbol: '600125.SS' }
    const { options } = fixture([sh, { ...sz, listed: undefined }, missing])
    expect((await marketCalendars([item(sz), item(sh)], options)).map((x) => x.id)).toEqual([
      item(sh).id,
    ])
    await expect(marketCalendars([item(missing)], options)).rejects.toThrow('unsupported')
  })
  it('retains the separate HK no-volume identity without turning it into a quote', async () => {
    const { master, options } = fixture([])
    master.hkIndications = new Map([[hk.symbol, { ...hk, basis: 'noVolume' }]])
    const h = item(hk)
    h.quote = undefined
    h.hkIndication = { source: 'AlphaDojo', date, basis: 'noVolume', price: 10 }
    const result = await marketCalendars([h], options)
    expect(result[0].reminders[0]?.payDate).toBe('2026-06-01')
    expect(h.quote).toBeUndefined()
    h.hkIndication.price = 11
    await expect(marketCalendars([h], options)).rejects.toThrow('unsupported')
  })
  it('propagates provider failures, expired master references and changed event versions', async () => {
    const { options, peek, master } = fixture()
    const q = item(sh)
    const read = vi.spyOn(events, 'dividendCalendar')
    read.mockRejectedValueOnce(new ProviderError('throttled', 240000))
    await expect(marketCalendars([q], options)).rejects.toMatchObject({
      code: 'throttled',
      retryAfterMs: 240000,
    })
    const row = await events.dividendCalendar(q, options)
    for (const patch of [
      { id: item(sz).id },
      { referenceDate: '2026-12-01' },
      { checkedAt: new Date(now - 12 * 3600000).toISOString() },
    ]) {
      read.mockResolvedValueOnce({ ...row, ...patch })
      await expect(marketCalendars([q], options)).rejects.toThrow('offline')
    }
    read.mockResolvedValueOnce({ ...row, checkedAt: new Date(now - 1000).toISOString() })
    await expect(marketCalendars([q, item(sz)], options)).rejects.toThrow('offline')
    peek.mockResolvedValueOnce(master).mockResolvedValue(new Map(master))
    await expect(marketCalendars([q], options)).rejects.toThrow('unsupported')
  })
  it('returns no partial batch on a failed table read and observes the shared retry interval', async () => {
    const { options, request } = fixture()
    request.mockResolvedValueOnce(new Response(null, { status: 500 }))
    await expect(marketCalendars([item(sh), item(sz)], options)).rejects.toThrow('offline')
    await expect(marketCalendars([item(us)], { ...options, now: now + 55_000 })).rejects.toThrow(
      'offline',
    )
    expect(request).toHaveBeenCalledOnce()
    expect(await marketCalendars([item(us)], { ...options, now: now + 65_000 })).toHaveLength(1)
    expect(request).toHaveBeenCalledTimes(7)
  })
  it('bounds concurrency and yields to cancellation between batches even with a warm table', async () => {
    const rows = [
      sh,
      ...Array.from({ length: 150 }, (_, n) => ({ ...sh, symbol: String(601000 + n) + '.SS' })),
    ]
    const { request, options } = fixture(rows)
    const expected = await events.dividendCalendar(item(sh), options)
    const original = events.dividendCalendar
    let busy = 0,
      max = 0
    const calls = vi.spyOn(events, 'dividendCalendar').mockImplementation(async (...args) => {
      max = Math.max(max, ++busy)
      try {
        return await original(...args)
      } finally {
        busy--
      }
    })
    const controller = new AbortController()
    const pending = marketCalendars(rows.map(item), { ...options, signal: controller.signal })
    setImmediate(() => controller.abort())
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
    expect(calls.mock.calls.length).toBeLessThan(rows.length)
    expect(await marketCalendars(rows.map(item), options)).toEqual([expected])
    expect(max).toBeLessThanOrEqual(8)
    expect(request).toHaveBeenCalledTimes(6)
  })
})
