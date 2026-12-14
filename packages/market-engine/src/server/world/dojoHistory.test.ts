import { afterEach, describe, expect, it, vi } from 'vitest'
import { parquetMetadataAsync, parquetRead } from 'hyparquet'
import type { WorldItem } from '@marketverse/shared'
import * as dojo from './dojo'
import { dojoHistory } from './dojoHistory'
import { referenceQuote } from './referenceQuote'
import { finishUSReferences } from './usSecurities'
import type { WorldOptions } from './types'

vi.mock('node:timers/promises', () => ({ setTimeout: vi.fn() }))
vi.mock('hyparquet', async (importOriginal) => ({
  ...(await importOriginal<typeof import('hyparquet')>()),
  parquetRead: vi.fn(),
  parquetMetadataAsync: vi.fn(),
}))

const now = Date.parse('2026-12-13T12:00:00Z')
const day = (n: number) => Date.UTC(2026, 11, n)
const hk: dojo.DojoRow = {
  symbol: '0123.HK',
  name: '测试电子',
  company: 'Sample Electronics Limited',
  exchange: 'hk',
  venue: 'HKSE',
  kind: 'stock',
  currency: 'HKD',
  price: 100,
  date: '2026-12-11',
}
const us: dojo.DojoRow = { ...hk, symbol: 'SAM-B', exchange: 'N', venue: 'NYSE', currency: 'USD' }
const cn: dojo.DojoRow = {
  ...hk,
  symbol: '600123.SS',
  exchange: 'SH',
  venue: 'Shanghai',
  currency: 'CNY',
}
function listing(row: dojo.DojoRow): WorldItem {
  const symbol = row.symbol.replace(/\.SS$/, '.SH').replace(/-B$/, '.B')
  const market = row.currency === 'USD' ? 'US' : row.currency === 'HKD' ? 'HK' : 'CN'
  const exchange = market === 'US' ? 'NYSE' : market === 'HK' ? 'HKEX' : 'SSE'
  const id = [exchange, row.kind, symbol, row.currency].join(':')
  const item: WorldItem = {
    id,
    symbol,
    market,
    exchange,
    kind: row.kind,
    currency: market === 'US' ? 'USD' : market === 'HK' ? 'HKD' : 'CNY',
    ref: market === 'US' ? symbol : market === 'HK' ? '00123' : '1.600123',
    sector: '待分类',
    category: '股票',
    name: market === 'CN' ? row.name : 'Sample Electronics Ltd.',
    quote: referenceQuote(id, row),
  }
  if (market === 'CN')
    item.quote = {
      id,
      price: 101,
      mode: 'delayed',
      timestamp: '2026-12-11T07:00:00.000Z',
      volume: 100,
      source: '上交所 · 沪深快照',
    }
  return item
}

type Bar = Record<string, unknown>
function bar(n: number, extra: Bar = {}): Bar {
  return {
    symbol: hk.symbol,
    kline_t: '1D',
    bar_time: day(n),
    close: n === 11 ? 100.5 : 98,
    vol: 900,
    adj_factor_cum: 1,
    dividends: 0,
    splits: 0,
    exchange: null,
    name: null,
    ...extra,
  }
}
const fields = Object.keys(bar(11))
const fullFields = [...fields.slice(0, 3), 'open', 'high', 'low', ...fields.slice(3)]
function candle(n: number, extra: Bar = {}) {
  return bar(n, { open: 99, high: 104, low: 94, vol: 100 + n, ...extra })
}
const request = vi.fn<typeof fetch>(async () => {
  throw Error('unexpected network')
})
const options: WorldOptions = { now, request }
const stock = listing(hk)
function setup(bars: Bar[], rows = [hk], missingPage: boolean | string = false) {
  vi.restoreAllMocks()
  const master = new Map(rows.map((r) => [r.symbol, r]))
  vi.spyOn(dojo.dojoQuotes, 'peek').mockResolvedValue(master)
  const start = 710
  const archive = vi.spyOn(dojo, 'dojoArchive').mockResolvedValue({
    metadata: { num_rows: BigInt(start + bars.length) },
    rowStart: start,
    columns: bars.some((b) => 'open' in b) ? fullFields : fields,
  } as Awaited<ReturnType<typeof dojo.dojoArchive>>)
  vi.mocked(parquetRead).mockImplementation(async (o) => {
    for (const col of o.columns ?? fields) {
      const values = bars.map((b) => b[col])
      // Different columns have different page lengths and absolute offsets.
      const step = col === 'close' ? 3 : col === 'low' ? 1 : 2
      for (let i = 0; i < values.length; i += step) {
        if (i === 0 && (missingPage === col || (missingPage === true && col === 'vol'))) continue
        const columnData = values.slice(i, i + step)
        o.onChunk!({
          rowStart: start + i,
          rowEnd: start + i + columnData.length,
          columnName: col,
          columnData,
        })
      }
    }
  })
  return { master, archive }
}
afterEach(() => {
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

describe('独立日线的身份与来源', () => {
  it('补价的美股系列在日线查询时必须仍由完整标题和发行人共同确认', async () => {
    const company = 'Example Communications Group, Inc.'
    const name = company + ' - Series C Media Group'
    const row: dojo.DojoRow = {
      ...us,
      symbol: 'EXMPL',
      company,
      name,
      shortName: name.slice(0, 31),
      listed: '2024-07-22',
      volume: 900,
      amount: 90000,
      totalShares: 500,
      marketCap: 50000,
    }
    const item = { ...listing(row), name: name + ' Common Stock', quote: undefined }
    const priced = finishUSReferences(
      { items: [item], market: 'US', source: '测试', notes: [], asOf: '2026-12-11T23:00:00Z' },
      new Map([[row.symbol, row]]),
      now,
      new Map(),
    ).items[0]
    expect(priced.quote?.price).toBe(100)
    expect(priced.quote?.marketCap).toBeUndefined()
    expect(priced.referenceShares).toBeUndefined()
    const bars = [bar(10, { symbol: row.symbol }), bar(11, { symbol: row.symbol })]
    setup(bars, [row])
    expect((await dojoHistory(priced, options)).points).toHaveLength(2)
    for (const diff of [
      { name: name.replace('Series C', 'Series A') },
      { name: name.replace('Media', 'Live') },
      { shortName: company + ' - Series A' },
      { company: 'Other Holdings, Inc.' },
      { amount: 9000000 },
    ]) {
      const { archive } = setup(bars, [{ ...row, ...diff }])
      await expect(dojoHistory(priced, options)).rejects.toThrow('unsupported')
      expect(archive).not.toHaveBeenCalled()
    }
  })
  it('美股新代码的日线与量价图不跨过证券转换日', async () => {
    const id = 'NASDAQ:stock:AVRX:USD'
    const company = 'Avere Therapeutics, Inc.'
    for (const date of ['2026-12-14', '2026-12-15']) {
      const row: dojo.DojoRow = {
        ...us,
        symbol: 'AVRX',
        company,
        name: company,
        exchange: 'OQ',
        venue: 'NasdaqGM',
        date,
      }
      const item: WorldItem = {
        ...listing(row),
        exchange: 'NASDAQ',
        id,
        name: company + ' - Common Stock',
        quote: referenceQuote(id, row),
      }
      const days = date === '2026-12-14' ? [10, 11, 14] : [10, 11, 14, 15]
      setup(
        days.map((n) => candle(n, { symbol: row.symbol })),
        [row],
      )
      const result = dojoHistory(item, { ...options, now: Date.parse(date + 'T23:00:00Z') })
      if (date === '2026-12-14') await expect(result).rejects.toThrow('unsupported')
      else {
        const history = await result
        expect(history.points.map((i) => i.time)).toEqual([day(14) / 1000, day(15) / 1000])
        expect(history.bars?.map((i) => i.time)).toEqual([day(14) / 1000, day(15) / 1000])
      }
    }
  })
  it('原来可查的信托仍以同一证券编号核对日线', async () => {
    const company = 'Example Municipal Trust'
    const row: dojo.DojoRow = { ...us, symbol: 'MUN', company, name: company }
    const item: WorldItem = {
      ...listing(row),
      name: company + ' Common Stock',
      category: '基金或信托证券',
      usNonCommon: 'trust',
    }
    setup([bar(10, { symbol: row.symbol }), bar(11, { symbol: row.symbol })], [row])
    expect((await dojoHistory(item, options)).points).toHaveLength(2)
  })
  it('用相同的美股补充名称条件复核日线，短名冲突不请求图表', async () => {
    const row: dojo.DojoRow = {
      ...us,
      symbol: 'SAM',
      company: undefined,
      shortName: 'Sample Electronics Ltd.',
      name: 'Sample Electronics Ltd.',
      volume: 900,
      amount: 90000,
      listed: '2026-01-02',
    }
    const item: WorldItem = {
      ...listing(row),
      name: 'Sample Electronics Ltd. - Ordinary Shares',
      quote: undefined,
    }
    const priced = finishUSReferences(
      {
        items: [item],
        market: 'US',
        source: '测试',
        notes: [],
        asOf: '2026-12-11T23:00:00Z',
      },
      new Map([[row.symbol, row]]),
      now,
      new Map(),
    ).items[0]
    expect(priced.quote?.price).toBe(100)
    const bars = [bar(10, { symbol: row.symbol }), bar(11, { symbol: row.symbol })]
    setup(bars, [row])
    expect((await dojoHistory(priced, options)).points).toHaveLength(2)
    for (const change of [
      { shortName: 'Sample Electronics Ltd. Class B' },
      { name: 'Another Ltd.' },
      { company: 'Another Ltd.' },
      { amount: undefined },
    ]) {
      const { archive } = setup(bars, [{ ...row, ...change }])
      await expect(dojoHistory(priced, options)).rejects.toThrow('unsupported')
      expect(archive).not.toHaveBeenCalled()
    }
  })
  it('美股 ETF 即使识别码一致，旧票据或反向杠杆的行情也不能请求日线', async () => {
    const company = 'Example 2X Bull ETF',
      isin = 'US0378331005'
    const row: dojo.DojoRow = { ...us, symbol: 'SAM', kind: 'etf', company, isin }
    const item = { ...listing(row), name: company, isin, category: '交易所交易基金' }
    for (const name of ['Example 2X Bull ETN', 'Example 2X Bear ETF', '3倍做多示例ETF']) {
      const { archive } = setup([], [{ ...row, name }])
      await expect(dojoHistory(item, options)).rejects.toThrow('unsupported')
      expect(archive).not.toHaveBeenCalled()
    }
  })
  it('never downloads on missing quotes, invalid identity, alternate sources or an expired public directory', async () => {
    const notAllowed: WorldItem[] = [
      { ...stock, quote: undefined },
      { ...stock, ref: '123' },
      { ...stock, id: 'wrong' },
      { ...stock, kind: 'security' },
      { ...stock, currency: 'USD' },
      { ...stock, market: 'CN' },
      { ...stock, quote: { ...stock.quote!, id: 'other' } },
      { ...stock, quote: { ...stock.quote!, source: '本机文件 · AlphaDojo · 交易日参考价' } },
      { ...stock, quote: { ...stock.quote!, price: 0 } },
      { ...stock, quote: { ...stock.quote!, timestamp: '2026-12-14T00:00:00.000Z' } },
      { ...stock, quote: { ...stock.quote!, timestamp: '2026-12-09T00:00:00.000Z' } },
      { ...stock, quote: { ...stock.quote!, timestamp: '2026-12-11T01:00:00.000Z' } },
      stock,
    ]
    for (const item of notAllowed)
      await expect(dojoHistory(item, options)).rejects.toThrow('unsupported')
    for (const flags of [{ eastmoney: true }, { parquetSample: true }, { marketHistory: true }])
      await expect(dojoHistory(stock, { ...options, ...flags })).rejects.toThrow('unsupported')
    expect(request).not.toHaveBeenCalled()
  })
  it('rejects venue, company, kind, currency, ISIN, and quote conflicts before a chart request', async () => {
    for (const bad of [
      { exchange: 'N' },
      { venue: 'NYSE' },
      { company: 'Other Electronics Limited' },
      { kind: 'etf' as const },
      { currency: 'CNY' },
      { isin: 'HK0000000002' },
      { date: '2026-12-10' },
      { price: 90 },
    ]) {
      const { archive } = setup([bar(10), bar(11)], [{ ...hk, ...bad }])
      await expect(dojoHistory({ ...stock, isin: 'HK0000000001' }, options)).rejects.toThrow(
        'unsupported',
      )
      expect(archive).not.toHaveBeenCalled()
    }
  })
  it('uses the independent close for HK and classes of US shares, never attaching the current reference price', async () => {
    const { archive } = setup(
      [bar(11), bar(10, { symbol: us.symbol }), bar(10), bar(11, { symbol: us.symbol })],
      [hk, us],
    )
    const result = await Promise.all([
      dojoHistory(stock, options),
      dojoHistory(listing(us), options),
    ])
    expect(result[0]).toEqual(result[1])
    expect(result[0]).toMatchObject({
      source: 'AlphaDojo · 独立日线（复权口径未明）',
      daily: true,
      points: [
        { time: day(10) / 1000, value: 98 },
        { time: day(11) / 1000, value: 100.5 },
      ],
    })
    expect(stock.quote!.price).toBe(100)
    result[0].points[0].value = 7
    expect((await dojoHistory(stock, options)).points[0].value).toBe(98)
    expect(archive).toHaveBeenCalledOnce()
    expect(archive.mock.calls[0][0]).toBe('dojo_stock_kline')
    await dojoHistory(stock, { ...options, now: now + 900000 })
    expect(archive).toHaveBeenCalledTimes(2)
  })
  it('accepts a second verified name or a validated ETF ISIN, but rejects another counter or a bad checksum', async () => {
    const item = { ...stock, name: 'Renamed Issuer Ltd.', alias: hk.name }
    setup([bar(10), bar(11)])
    expect((await dojoHistory(item, options)).points).toHaveLength(2)
    const id = 'HKEX:stock:0123.HK:USD'
    await expect(
      dojoHistory({ ...item, currency: 'USD', id, quote: { ...item.quote!, id } }, options),
    ).rejects.toThrow('unsupported')
    for (const isin of ['US0000000002', 'US0000000007']) {
      const fund: dojo.DojoRow = {
        ...us,
        symbol: 'FND',
        kind: 'etf',
        isin,
        company: 'Indexed Fund',
      }
      setup([bar(10, { symbol: fund.symbol }), bar(11, { symbol: fund.symbol })], [fund])
      const read = dojoHistory({ ...listing(fund), isin }, options)
      if (isin.endsWith('2')) expect((await read).points).toHaveLength(2)
      else await expect(read).rejects.toThrow('unsupported')
    }
  })
  it('requires same-issuer evidence and valid volume for mainland snapshots and excludes Beijing', async () => {
    const { master, archive } = setup(
      [bar(10, { symbol: cn.symbol }), bar(11, { symbol: cn.symbol })],
      [cn],
    )
    const read = vi.spyOn(dojo, 'dojoQuotes').mockResolvedValue(master)
    const item = listing(cn)
    const bj = 'BSE:stock:920123.BJ:CNY'
    for (const bad of [
      { ref: '0.600123' },
      { quote: { ...item.quote!, volume: 0 } },
      {
        id: bj,
        quote: { ...item.quote!, id: bj },
        ref: '0.920123',
        exchange: 'BSE',
        symbol: '920123.BJ',
      },
    ])
      await expect(dojoHistory({ ...item, ...bad }, options)).rejects.toThrow('unsupported')
    expect(read).not.toHaveBeenCalled()
    await expect(dojoHistory({ ...item, name: '另一家公司' }, options)).rejects.toThrow(
      'unsupported',
    )
    expect(archive).not.toHaveBeenCalled()
    expect((await dojoHistory(item, options)).points.at(-1)?.value).toBe(100.5)
    expect(item.quote!.price).toBe(101)
    const mixed = { ...item, quote: { ...item.quote!, price: 123 } }
    await expect(dojoHistory(mixed, options)).rejects.toThrow('unsupported')
    // The mid-session price for a later trading day is not a daily close.
    const current = {
      ...item,
      quote: { ...item.quote!, price: 123, timestamp: '2026-12-14T03:31:00.000Z' },
    }
    const lunch = await dojoHistory(current, {
      ...options,
      now: Date.parse('2026-12-14T04:00:00Z'),
    })
    expect(lunch.points.at(-1)).toEqual({ time: day(11) / 1000, value: 100.5 })
  })
})
describe('日线完整性与公司行动', () => {
  it('bounds the number of consecutive points, ignores weekend rows and requires an unambiguous end date', async () => {
    const rows = Array.from({ length: 60 }, (_, idx) => bar(11 - idx))
    setup(rows)
    const { points } = await dojoHistory(stock, options)
    expect(points).toHaveLength(30)
    expect(
      points.every((p, n) => {
        const date = new Date(p.time * 1000)
        return date.getUTCDay() > 0 && date.getUTCDay() < 6 && (!n || p.time > points[n - 1].time)
      }),
    ).toBe(true)
    setup(rows.slice(1))
    await expect(dojoHistory(stock, options)).rejects.toThrow('unsupported')
  })
  it('omits closed-market days, uncompleted sessions, other intervals, old listings and days after the reference date', async () => {
    const row = { ...hk, listed: '2026-12-08', date: '2026-12-10' }
    setup(
      [
        bar(6),
        bar(7),
        bar(8),
        bar(10),
        bar(9),
        bar(9, { kline_t: '1h' }),
        bar(11),
        bar(12),
        bar(14),
      ],
      [row],
    )
    const seen = await dojoHistory(listing(row), {
      ...options,
      now: Date.parse('2026-12-11T04:00:00Z'),
    })
    expect(seen.points.map((p) => p.time)).toEqual([8, 9, 10].map((n) => day(n) / 1000))
  })
  it('invalidates gaps, duplicates, zero-volume suspensions, malformed values and mismatching rows', async () => {
    for (const bad of [
      { vol: 0 },
      { vol: 1.5 },
      { vol: Infinity },
      { vol: 2 ** 54 },
      { close: NaN },
      { close: -1 },
      { close: 1e9 },
      { bar_time: day(9) + 1 },
      { adj_factor_cum: 0 },
      { dividends: -1 },
      { name: '另一家公司' },
      { exchange: 'NYSE' },
      { kline_t: '1m' },
      { symbol: '0010.HK' },
    ]) {
      setup([bar(8), bar(9, bad), bar(10), bar(11)])
      expect((await dojoHistory(stock, options)).points.map((p) => p.time)).toEqual([
        day(10) / 1000,
        day(11) / 1000,
      ])
    }
    for (const last of [[bar(11), bar(11)], [bar(11, { vol: 0 })], [], [bar(11, { close: 106 })]]) {
      setup([bar(9), bar(10), ...last])
      await expect(dojoHistory(stock, options)).rejects.toThrow('unsupported')
      expect(stock.quote!.price).toBe(100)
    }
  })
  it('keeps the exact 5% boundary, removes earlier observations across splits, dividends and factor steps', async () => {
    for (const flags of [{ splits: 3 }, { dividends: 0.2 }, {}]) {
      setup([
        bar(9, { adj_factor_cum: Object.keys(flags).length ? 1 : 2 }),
        bar(10, flags),
        bar(11, { close: 105 }),
      ])
      expect((await dojoHistory(stock, options)).points.map((p) => p.value)).toEqual([98, 105])
    }
    setup([bar(9), bar(10), bar(11, { splits: 0.1 })])
    await expect(dojoHistory(stock, options)).rejects.toThrow('unsupported')
  })
  it('refuses misaligned columns and will not retry immediately', async () => {
    const { archive } = setup([bar(9), bar(10), bar(11)], [hk], true)
    await expect(dojoHistory(stock, options)).rejects.toThrow('offline')
    await expect(dojoHistory(stock, options)).rejects.toThrow('offline')
    expect(archive).toHaveBeenCalledOnce()
  })
})

describe('独立日线的连续开高低收与同源量', () => {
  it('pairs different column page boundaries by physical row and shares one immutable cache', async () => {
    const rows = [
      candle(10, { symbol: us.symbol, open: 95, vol: 600 }),
      candle(11),
      candle(10, { open: 98, high: 98, low: 98 }),
      candle(11, { symbol: us.symbol, vol: 1200, close: 100 }),
      candle(9),
    ]
    const { archive } = setup(rows, [hk, us])
    const [a, b] = await Promise.all([
      dojoHistory(stock, options),
      dojoHistory(listing(us), options),
    ])
    expect(archive).toHaveBeenCalledOnce()
    expect(a.bars).toEqual([
      { time: day(9) / 1000, open: 99, high: 104, low: 94, close: 98, volume: 109 },
      { time: day(10) / 1000, open: 98, high: 98, low: 98, close: 98, volume: 110 },
      { time: day(11) / 1000, open: 99, high: 104, low: 94, close: 100.5, volume: 111 },
    ])
    expect(b.bars).toEqual([
      { time: day(10) / 1000, open: 95, high: 104, low: 94, close: 98, volume: 600 },
      { time: day(11) / 1000, open: 99, high: 104, low: 94, close: 100, volume: 1200 },
    ])
    a.bars![0].volume = 0
    a.bars![2].close = 1
    const again = await dojoHistory(stock, options)
    expect(again.bars![0].volume).toBe(109)
    expect(again.bars![2].close).toBe(again.points[2].value)
    expect(again.bars![2].close).not.toBe(stock.quote!.price)
    expect(archive).toHaveBeenCalledOnce()
  })
  it('uses the independent mainland close, keeps share units unlabelled, and checks the correct end value', async () => {
    const { master } = setup(
      [10, 11].map((n) => candle(n, { symbol: cn.symbol })),
      [cn],
    )
    vi.spyOn(dojo, 'dojoQuotes').mockResolvedValue(master)
    const item = listing(cn)
    const history = await dojoHistory(item, options)
    expect(history.bars?.at(-1)).toMatchObject({ close: 100.5, volume: 111 })
    expect(item.quote).toMatchObject({ price: 101, volume: 100 })
    await expect(
      dojoHistory({ ...item, quote: { ...item.quote!, price: 120 } }, options),
    ).rejects.toThrow('unsupported')
  })
  it('withholds invalid prices without shortening the pre-existing close line or bridging a gap', async () => {
    for (const invalid of [
      { open: 0 },
      { open: 105 },
      { open: 93 },
      { open: NaN },
      { open: Infinity },
      { open: null },
      { open: '99' },
      { high: 98 },
      { high: 1e9 },
      { high: null },
      { high: NaN },
      { high: Infinity },
      { high: 97, low: 103 },
      { low: -1 },
      { low: 0 },
      { low: 98.0000000001 },
      { low: NaN },
      { low: -Infinity },
      { low: '94' },
    ]) {
      setup([candle(8), candle(9, invalid), candle(10), candle(11)])
      const h = await dojoHistory(stock, options)
      expect(h.points).toHaveLength(4)
      expect(h.bars?.map(({ time, close }) => ({ time, value: close }))).toEqual(h.points.slice(-2))
    }
    for (const latest of [10, 11]) {
      setup([8, 9, 10, 11].map((n) => candle(n, n === latest ? { high: 97 } : {})))
      const h = await dojoHistory(stock, options)
      expect(h.points).toHaveLength(4)
      expect(h).not.toHaveProperty('bars')
    }
  })
  it('applies listing dates, split, dividend, adjustment, duplicate and trading-day boundaries equally', async () => {
    const boundaries = [
      [candle(9), candle(10, { splits: 3 })],
      [candle(9), candle(10, { dividends: 0.33 })],
      [candle(9, { adj_factor_cum: 2 }), candle(10)],
      [candle(9, { vol: 0 }), candle(10)],
      [candle(9), candle(9), candle(10)],
      [candle(8), candle(10)],
    ]
    for (const earlier of boundaries) {
      setup([...earlier, candle(11), candle(12), candle(14)])
      const h = await dojoHistory(stock, options)
      expect(h.bars?.map((x) => x.time)).toEqual([day(10) / 1000, day(11) / 1000])
      expect(h.bars?.map(({ time, close }) => ({ time, value: close }))).toEqual(h.points)
    }
    const row = { ...hk, listed: '2026-12-09', date: '2026-12-10' }
    setup(
      [8, 9, 10, 11].map((n) => candle(n)),
      [row],
    )
    expect((await dojoHistory(listing(row), options)).bars?.map((x) => x.time)).toEqual([
      day(9) / 1000,
      day(10) / 1000,
    ])
  })
  it('keeps close-only results for absent, incomplete or undecodable optional pages without refetching', async () => {
    for (const missing of ['open', 'high', 'low']) {
      setup([candle(10), candle(11)], [hk], missing)
      const h = await dojoHistory(stock, options)
      expect(h.points).toHaveLength(2)
      expect(h.bars).toBeUndefined()
    }
    setup([bar(10), bar(11)])
    expect((await dojoHistory(stock, options)).bars).toBeUndefined()
    const { archive } = setup([candle(10), candle(11)])
    const read = vi.mocked(parquetRead).getMockImplementation()!
    let latePage = () => {}
    vi.mocked(parquetRead)
      .mockImplementationOnce(async (o) => {
        latePage = () =>
          o.onChunk!({ columnName: 'close', columnData: [1], rowStart: 710, rowEnd: 711 })
        throw Error('optional open page')
      })
      .mockImplementationOnce(async (o) => {
        // An in-flight page from the failed parser cannot poison its replacement.
        latePage()
        await read(o)
      })
    const h = await dojoHistory(stock, options)
    expect(h.bars).toBeUndefined()
    expect(h.points.map((x) => x.value)).toEqual([98, 100.5])
    expect(vi.mocked(parquetRead).mock.calls.at(-1)![0].columns).toEqual(fields)
    expect(archive).toHaveBeenCalledOnce()
  })
  it('does not spend another decode on cancellation or let an aborted load poison the next chart', async () => {
    const { archive } = setup([candle(10), candle(11)])
    const controller = new AbortController()
    vi.mocked(parquetRead).mockImplementationOnce(async () => {
      controller.abort()
      throw Error('cancelled')
    })
    await expect(dojoHistory(stock, { ...options, signal: controller.signal })).rejects.toThrow()
    expect(parquetRead).toHaveBeenCalledOnce()
    expect((await dojoHistory(stock, options)).bars).toHaveLength(2)
    expect(archive).toHaveBeenCalledTimes(2)
  })
  it('withholds the entire chart on malformed mandatory data even when optional prices look valid', async () => {
    const { archive } = setup([candle(10), candle(11)], [hk], true)
    await expect(dojoHistory(stock, options)).rejects.toThrow('offline')
    await expect(dojoHistory(stock, options)).rejects.toThrow('offline')
    expect(archive).toHaveBeenCalledOnce()
  })
})

function transport() {
  const target =
    'https://us.aws.cdn.hf.co/xet-bridge-us/6a31414a6667d46eaf0ee22b/' +
    'd'.repeat(64) +
    '?Policy=fake&Signature=test&Expires=1900000000'
  const size = 100000000
  return vi.fn<typeof fetch>(async (url, init) => {
    if (init?.method === 'HEAD')
      return new Response(null, {
        status: 302,
        headers: { Location: target, 'x-linked-size': String(size) },
      })
    if (String(url) !== target || init?.redirect !== 'error') throw Error('unexpected URL')
    const range = new Headers(init.headers).get('Range')!
    const [start, end] = range.slice(6).split('-').map(Number)
    if (end - start >= 500) throw Error('unexpected transfer size')
    return new Response(new Uint8Array(end - start + 1), {
      status: 206,
      headers: { 'Content-Range': 'bytes ' + start + '-' + end + '/' + size },
    })
  })
}
function metadata(span = 8, selected = fields, changes: Record<string, Bar> = {}, pad = 0) {
  const cols = selected.map((name, index) => ({
    meta_data: {
      path_in_schema: [name],
      codec: 'SNAPPY',
      type: 'DOUBLE',
      num_values: 3n,
      total_uncompressed_size: 12n,
      total_compressed_size: BigInt(8 + (name === 'open' ? pad : 0)),
      data_page_offset: BigInt(200 + index * span + (index > 3 ? pad : 0)),
      ...changes[name],
    },
  }))
  vi.mocked(parquetMetadataAsync).mockResolvedValue({
    num_rows: 5003n,
    row_groups: [
      { num_rows: 5000n, columns: [] },
      { num_rows: 3n, columns: cols },
    ],
  } as unknown as Awaited<ReturnType<typeof parquetMetadataAsync>>)
}
describe('日线读取范围', () => {
  it('reads the optional OHLC columns inside the existing price range, never adding a request', async () => {
    metadata(8, fullFields)
    const request = transport()
    const data = await dojo.dojoArchive('dojo_stock_kline', { request, now })
    expect(data.columns).toEqual(fullFields)
    expect(request).toHaveBeenCalledTimes(4)
    expect(
      request.mock.calls.slice(1).map(([, init]) => new Headers(init?.headers).get('Range')),
    ).toEqual(['bytes=200-223', 'bytes=224-263', 'bytes=264-303'])
  })
  it('allows the precise 40 MiB opt-in boundary but never retries a refused data range', async () => {
    const pad = 40 * 1024 * 1024 - fullFields.length * 8
    metadata(8, fullFields, { open: { total_uncompressed_size: 40n * 1024n * 1024n } }, pad)
    const request = transport()
    const ok = request.getMockImplementation()!
    // Verify the requested byte range without allocating a large body.
    request
      .mockImplementationOnce(ok)
      .mockImplementationOnce(ok)
      .mockResolvedValueOnce(new Response(null, { status: 400 }))
    await expect(dojo.dojoArchive('dojo_stock_kline', { request, now })).rejects.toThrow('offline')
    expect(request).toHaveBeenCalledTimes(3)
    expect(new Headers(request.mock.calls[2][1]?.headers).get('Range')).toBe(
      'bytes=224-' + (263 + pad),
    )
  })
  it('skips missing, duplicated, incompatible or oversized optional columns', async () => {
    const variants = [
      () =>
        metadata(
          8,
          fullFields.filter((x) => x !== 'low'),
        ),
      () => metadata(8, [...fullFields, 'high']),
      () => metadata(8, fullFields, { low: { codec: 'unsupported' } }),
      () => metadata(8, fullFields, { high: { data_page_offset: 228n } }),
      () => metadata(8, fullFields, { open: { type: 'BYTE_ARRAY' } }),
      () => metadata(8, fullFields, { low: { num_values: 0n } }),
      () => metadata(8, fullFields, { high: { total_uncompressed_size: undefined } }),
      () =>
        metadata(8, fullFields, {
          high: { total_uncompressed_size: 40n * 1024n * 1024n },
          open: { total_uncompressed_size: 28n * 1024n * 1024n },
        }),
      () => metadata(8, fullFields, {}, 40 * 1024 * 1024 - fullFields.length * 8 + 1),
    ]
    for (const shape of variants) {
      shape()
      const request = transport()
      const data = await dojo.dojoArchive('dojo_stock_kline', { request, now })
      expect(data.columns).toEqual(fields)
      expect(request).toHaveBeenCalledTimes(4)
      const range = new Headers(request.mock.calls[2][1]?.headers).get('Range')!
      const [a, b] = range.slice(6).split('-').map(Number)
      expect(b - a + 1).toBe(16)
    }
  })
  it('rejects a server returning a full file or an unrelated partial range without following new redirects', async () => {
    for (const status of [200, 206, 302]) {
      metadata()
      const request = transport()
      const head = request.getMockImplementation()!
      request.mockImplementationOnce(head).mockResolvedValueOnce(
        new Response(new Uint8Array(24), {
          status,
          headers: { 'content-range': 'bytes 0-23/100000000', location: 'https://invalid.test/' },
        }),
      )
      await expect(dojo.dojoArchive('dojo_stock_kline', { request, now })).rejects.toThrow(
        'offline',
      )
      expect(request).toHaveBeenCalledTimes(2)
    }
  })
  it('requests only three bounded blocks in the last group and does not send a stock symbol, keys or portfolio data', async () => {
    metadata()
    const request = transport()
    const data = await dojo.dojoArchive('dojo_stock_kline', { request, now, eod: 'private-test' })
    expect(data.rowStart).toBe(5000)
    expect(data.columns).toEqual(fields)
    expect(request).toHaveBeenCalledTimes(4)
    expect(
      request.mock.calls.slice(1).map(([, init]) => new Headers(init?.headers).get('Range')),
    ).toEqual(['bytes=200-223', 'bytes=224-239', 'bytes=240-279'])
    expect(JSON.stringify(request.mock.calls)).not.toContain('private-test')
    expect(() => data.file.slice(0, 50)).toThrow('offline')
  })
  it('rejects an oversized or overlapping set of ranges before fetching any group data', async () => {
    for (const span of [4000000, 2]) {
      metadata(span)
      const request = transport()
      await expect(dojo.dojoArchive('dojo_stock_kline', { now, request })).rejects.toThrow(
        'offline',
      )
      expect(request).toHaveBeenCalledOnce()
    }
  })
  it('does not let the wider OHLC budget relax mandatory close limits', async () => {
    // The close-only columns have 3 + 2 + 5 fields. Spanning these blocks
    // would require (2 + 1 + 4) * 3 MB even though each page is small.
    metadata(3000000, fullFields)
    const request = transport()
    await expect(dojo.dojoArchive('dojo_stock_kline', { now, request })).rejects.toThrow('offline')
    expect(request).toHaveBeenCalledOnce()
  })
})
