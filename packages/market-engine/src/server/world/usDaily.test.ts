import { afterEach, describe, expect, it, vi } from 'vitest'
import { parquetRead } from 'hyparquet'
import {
  calendarListing,
  dateOnly,
  supportsReferenceBars,
  type WorldBook,
  type WorldItem,
} from '@marketverse/shared'
import * as dojo from './dojo'
import { dojoDailyBars } from './dojoHistory'
import * as catalog from './usCatalog'
import * as finance from './usFinance'
import * as industry from './usIndustry'
import * as registry from './usRegistry'
import * as quotes from './usQuotes'
import { completeUSDaily, usDailySource } from './usDaily'
import { usProvider } from './us'
import { explainUSGaps } from './usGap'

vi.mock('hyparquet', async (original) => ({
  ...(await original<typeof import('hyparquet')>()),
  parquetRead: vi.fn(),
}))

const date = '2026-12-18'
const now = Date.parse('2026-12-19T12:00:00Z')
const request = vi.fn<typeof fetch>(async () => {
  throw new Error('unexpected network')
})
const options = { now, request }
const company = 'Example Instruments Inc.'
const item: WorldItem = {
  id: 'NYSE:stock:EXM:USD',
  symbol: 'EXM',
  ref: 'EXM',
  market: 'US',
  kind: 'stock',
  currency: 'USD',
  exchange: 'NYSE',
  sector: '工业',
  category: '股票',
  name: company + ' Common Stock',
}
const book: WorldBook = {
  market: 'US',
  items: [item],
  source: 'Nasdaq Trader + AlphaDojo',
  referenceBars: true,
  asOf: '2026-12-18T23:00:00Z',
  notes: [],
}
const profile = {
  ticker: item.symbol,
  market: 'us',
  symbol: 'ALL_US',
  full_exchange_name: 'NYSE',
  long_name: company,
  short_name: company,
  is_delisted: false,
  first_traded_date: '2017-11-01',
  quote_type: 'EQUITY',
  currency: 'USD',
}
const raw = {
  symbol: item.symbol,
  name: company,
  exchange: 'N',
  quote_time: new Date(date + 'T21:00Z'),
  low: 90,
  high: 110,
  open: 115,
  last_price: 102,
  pre_close: 100,
  volume: 100,
  amount: 10100,
}
const owner = { exchange: 'NYSE', cik: 100, name: 'EXAMPLE INSTRUMENTS INC' }
const issuer = { listing: item.name, company: owner.name }
function source() {
  return {
    records: { exchange: new Map([['EXM', owner]]), exchangeDay: date, fund: () => undefined },
    issuers: new Map([[item.id, issuer]]),
    profiles: new Map<string, finance.USCompanyProfile>(),
  }
}
function fixture(snapshots = [raw], profiles = [profile], base = book, s = source()) {
  const master = dojo.dojoRows(
    [{ ...profile, ticker: 'ANCHOR' }, ...profiles],
    [{ ...raw, symbol: 'ANCHOR', open: 100 }, ...snapshots],
    now,
  )
  const missing = explainUSGaps(base, master, now, {
    ...s,
    exchange: s.records.exchange,
    funds: new Map(),
  })
  return { missing, master, s }
}

type Bar = Record<string, unknown>
const daily = (n: number, extra: Bar = {}): Bar => ({
  symbol: item.symbol,
  kline_t: '1D',
  exchange: null,
  name: null,
  bar_time: Date.UTC(2026, 11, n),
  open: 100,
  high: 108,
  low: 92,
  close: n === 18 ? 105 : 100,
  vol: 101,
  adj_factor_cum: 1,
  splits: 0,
  dividends: 0,
  ...extra,
})
function series(rows = [daily(17), daily(18)]) {
  const archive = vi.spyOn(dojo, 'dojoArchive').mockResolvedValue({
    metadata: { num_rows: BigInt(rows.length) },
    rowStart: 0,
    columns: Object.keys(daily(18)),
  } as Awaited<ReturnType<typeof dojo.dojoArchive>>)
  vi.mocked(parquetRead).mockImplementation(async (o) => {
    for (const name of o.columns ?? [])
      o.onChunk!({
        rowStart: 0,
        rowEnd: rows.length,
        columnName: name,
        columnData: rows.map((r) => r[name]),
      })
  })
  return archive
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

describe('美股公开版图按交易日核实独立日线', () => {
  it('只用独立日线补价和计算相邻涨跌，复用行情与图表的同批读取', async () => {
    const { missing, master, s } = fixture()
    const archive = series()
    vi.spyOn(dojo.dojoQuotes, 'peek').mockResolvedValue(master)
    expect(missing.items[0].usGap?.reason).toBe('openRange')
    const [one, two] = await Promise.all([
      completeUSDaily(missing, master, s, options),
      completeUSDaily(missing, master, s, options),
    ])
    const priced = one.items[0]
    expect(two.items[0]).toEqual(priced)
    expect(priced.quote).toEqual({
      id: item.id,
      price: 105,
      volume: 101,
      absoluteChange: 5,
      change: expect.closeTo(5, 8),
      source: usDailySource,
      mode: 'delayed',
      timestamp: date + 'T00:00:00.000Z',
    })
    expect(dateOnly(usDailySource)).toBe(true)
    expect(priced.referenceShares).toBeUndefined()
    expect(priced.usGap).toBeUndefined()
    expect(priced.note).toContain('开盘越界')
    expect(calendarListing(priced, 'public')).toBe(false)
    expect(supportsReferenceBars(priced)).toBe(true)
    expect(supportsReferenceBars({ ...priced, market: 'HK' })).toBe(false)
    expect(supportsReferenceBars({ ...priced, kind: 'etf' })).toBe(false)
    expect(missing.items[0].quote).toBeUndefined()
    expect(master.has(item.symbol)).toBe(false)
    const history = await usProvider.history!(priced, options)
    expect(history.points.map((p) => p.value)).toEqual([100, 105])
    expect(history.bars?.[1]).toMatchObject({
      open: 100,
      high: 108,
      low: 92,
      close: 105,
      volume: 101,
    })
    expect(archive).toHaveBeenCalledTimes(1)
    expect(request).not.toHaveBeenCalled()
  })

  it('接受 1970 年以前已挂牌且本次身份仍相符的股票', async () => {
    series()
    const { missing, master, s } = fixture([raw], [{ ...profile, first_traded_date: '1964-01-02' }])
    const result = await completeUSDaily(missing, master, s, options)
    expect(result.items[0].quote?.price).toBe(105)
  })

  it('公开入口保留目录和已核实价格，完全隔离授权源', async () => {
    const { master, s } = fixture()
    const archive = series()
    vi.spyOn(catalog, 'usDirectory').mockResolvedValue({
      ...book,
      source: 'Nasdaq Trader',
      referenceBars: undefined,
    })
    vi.spyOn(industry, 'enrichUS').mockImplementation(async (items, _o, map) => {
      map?.set(item.id, issuer)
      return { items, count: 1 }
    })
    vi.spyOn(quotes, 'eodQuotes').mockResolvedValue([])
    vi.spyOn(finance, 'enrichFinanceUS').mockImplementation(async (b) => b)
    vi.spyOn(registry, 'activeReviewRecords').mockResolvedValue(s.records)
    const snapshot = vi.spyOn(dojo, 'dojoQuotes').mockResolvedValue(master)
    const early: WorldBook[] = []
    const result = await usProvider.book({
      ...options,
      eod: 'example',
      publish: (b) => early.push(b),
    })
    expect(result.items[0].quote?.source).toBe(usDailySource)
    expect(early.at(-1)?.items[0].quote).toBeUndefined()
    expect(early.at(-1)?.notes.at(-1)).toContain('独立日线')
    for (const extra of [
      { eod: 'example', full: true },
      { tencent: true },
      { alpacaKey: 'key', alpacaSecret: 'secret' },
    ]) {
      const authorized = await usProvider.book({ ...options, ...extra })
      expect(authorized.items[0].quote).toBeUndefined()
    }
    expect(snapshot).toHaveBeenCalledTimes(1)
    expect(archive).toHaveBeenCalledTimes(1)
    expect(request).not.toHaveBeenCalled()
  })

  it('不跨日、不补空缺或零成交，不把错误的高低价、异名、复权变化或重复行拿来补价', async () => {
    for (const rows of [
      [daily(16), daily(17)],
      [daily(18)],
      [daily(16), daily(18)],
      [daily(17), daily(18), daily(18)],
      ...[
        { vol: 0 },
        { vol: 300 },
        { vol: 1.5 },
        { open: 112 },
        { close: 112, high: 113 },
        { close: 112 },
        { symbol: 'OTHER' },
        { exchange: 'OQ' },
        { name: 'Other Issuer' },
        { dividends: 1 },
        { splits: 2 },
        { adj_factor_cum: 2 },
        { kline_t: '1H' },
        { bar_time: Date.parse(date) + 1 },
      ].map((b) => [daily(17), daily(18, b)]),
    ]) {
      series(rows)
      const { missing, master, s } = fixture()
      const result = await completeUSDaily(missing, master, s, options)
      expect(result.items).toEqual(missing.items)
    }
  })

  it('主档、持有人身份、交易所、股类和注册日的冲突均在读日线前否决', async () => {
    const archive = series()
    const candidates = [
      fixture([raw, raw]),
      fixture([{ ...raw, amount: 0, volume: 0 }]),
      fixture([]),
      fixture([raw], [profile, profile]),
      fixture([raw], [{ ...profile, long_name: 'Other Company' }]),
      fixture([raw], [{ ...profile, short_name: 'Other Company' }]),
      fixture([{ ...raw, name: 'Other Company' }]),
      fixture([raw], [{ ...profile, first_traded_date: '2026-12-19' }]),
      fixture([raw], [profile], { ...book, items: [item, item] }),
      ...[
        { usNonCommon: 'preferred' as const },
        { name: company + ' Class B Common Stock' },
        { name: company + ' American Depositary Shares' },
        { note: '过渡' },
        { nasdaqStatus: { code: 'D' as const, asOf: date } },
        {
          quote: {
            id: item.id,
            price: 20,
            mode: 'live' as const,
            source: '已有报价',
            timestamp: new Date(now).toISOString(),
          },
        },
      ].map((diff) => fixture([raw], [profile], { ...book, items: [{ ...item, ...diff }] })),
    ]
    const badDate = fixture()
    badDate.s.records.exchangeDay = '2026-11-01'
    const noIssuer = fixture()
    noIssuer.s.issuers.clear()
    const other = fixture()
    other.s.records.exchange.set('EXM', { ...owner, exchange: 'NASDAQ' })
    for (const { missing, master, s } of [...candidates, badDate, noIssuer, other]) {
      expect(await completeUSDaily(missing, master, s, options)).toBe(missing)
    }
    expect(archive).not.toHaveBeenCalled()
  })

  it('图表拒绝跨批引用、拷贝的行情和已过期的日线', async () => {
    const { missing, master, s } = fixture()
    series()
    const read = vi.spyOn(dojo.dojoQuotes, 'peek').mockResolvedValue(master)
    const current = (await completeUSDaily(missing, master, s, options)).items[0]
    for (const copy of [structuredClone(current), { ...current, name: 'Other Company' }])
      await expect(usProvider.history!(copy, options)).rejects.toThrow('unsupported')
    await expect(
      usProvider.history!(current, { ...options, now: Date.parse('2026-12-22') }),
    ).rejects.toThrow('unsupported')
    read.mockResolvedValue(fixture().master)
    await expect(usProvider.history!(current, options)).rejects.toThrow('unsupported')
    expect(request).not.toHaveBeenCalled()
  })

  it('读取失败保留缺价原因，取消时退出，禁止自动切换其他来源', async () => {
    const { missing, master, s } = fixture()
    series().mockRejectedValue(new Error('offline'))
    const result = await completeUSDaily(missing, master, s, options)
    expect(result.items).toBe(missing.items)
    expect(result.notes.at(-1)).toContain('暂不可用')
    const controller = new AbortController()
    controller.abort()
    await expect(
      completeUSDaily(missing, master, s, { ...options, signal: controller.signal }),
    ).rejects.toMatchObject({ name: 'AbortError' })
    expect(request).not.toHaveBeenCalled()
  })

  it('共享日线仅接受当日港股有效成交的区间异常记录', async () => {
    const symbol = '0123.HK'
    series([daily(17, { symbol }), daily(18, { symbol })])
    const hk: dojo.HkIndicationRow = {
      symbol,
      currency: 'HKD',
      kind: 'stock',
      name: '测试',
      price: 109,
      volume: 100,
      basis: 'outsideRange',
      date,
      venue: 'HKSE',
      exchange: 'hk',
      listed: '2026-01-02',
    }
    for (const diff of [
      {},
      { archive: true as const },
      { basis: 'noVolume' as const },
      { date: '2026-12-17' },
      { volume: 0 },
    ]) {
      const master = Object.assign(new Map<string, dojo.DojoRow>(), {
        hkIndications: new Map([[symbol, { ...hk, ...diff }]]),
      })
      const bars = (await dojoDailyBars(master, options)).get(symbol)
      expect(bars?.length).toBe(Object.keys(diff).length ? undefined : 2)
    }
  })
})
