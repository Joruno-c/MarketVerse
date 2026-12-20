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
import { reviewedDailyListing } from './usDailyEvidence'
import { newUSHistoryFloor } from './usNewListings'
import { usGapScan, type GapIdentity } from './usGapRows'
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
  it.each([
    {
      symbol: 'BIO',
      listing: 'Bio-Rad Laboratories, Inc. Class A Common Stock',
      company: 'Bio-Rad Laboratories, Inc.',
      short: 'Bio-Rad Laboratories, Inc.',
      label: 'Bio Rad实验室',
      listed: '1980-02-27',
      registered: 'BIO-RAD LABORATORIES, INC.',
      cik: 12208,
      category: '股票',
    },
    {
      symbol: 'TGS',
      listing: 'Transportadora de Gas del Sur SA TGS Common Stock',
      company: 'Transportadora de Gas del Sur S.A.',
      short: 'Transportadora de Gas del Sur S',
      label: "Transportadora De Gas Del Sur S.A Spons Ads Each Repr 5 Class'B'Ars1",
      listed: '1994-11-17',
      registered: 'GAS TRANSPORTER OF THE SOUTH INC',
      cik: 931427,
      category: '美国存托凭证',
    },
  ])('逐项核对 $symbol 的申报股类，不把同发行人的另一股类当作本股', async (v) => {
    const { symbol, listing } = v
    const i = {
      ...item,
      symbol,
      ref: symbol,
      id: 'NYSE:stock:' + symbol + ':USD',
      name: listing,
      board: '纽约证券交易所',
    }
    const data = source()
    const sec = {
      name: v.registered,
      exchange: 'NYSE',
      cik: v.cik,
      ...(symbol === 'BIO' ? { multiple: true as const } : {}),
    }
    data.records.exchange.set(symbol, sec)
    data.issuers.set(i.id, { listing, company: sec.name })
    const metadata = {
      ...profile,
      ticker: symbol,
      short_name: v.short,
      long_name: v.company,
      first_traded_date: v.listed,
    }
    const snapshot = { ...raw, name: v.label, symbol }
    const f = fixture([snapshot], [metadata], { ...book, items: [i] }, data)
    const candles = series([daily(17, { symbol }), daily(18, { symbol })])
    const priced = (await completeUSDaily(f.missing, f.master, data, options)).items[0]
    expect(priced.quote).toMatchObject({ source: usDailySource, price: 105, volume: 101 })
    expect(priced.category).toBe(v.category)
    expect(priced.id).toBe(i.id)
    expect(priced.referenceShares).toBeUndefined()
    expect(priced.quote?.marketCap).toBeUndefined()
    expect(f.missing.items[0].category).toBe('股票')
    vi.spyOn(dojo.dojoQuotes, 'peek').mockResolvedValue(f.master)
    expect((await usProvider.history!(priced, options)).bars?.at(-1)?.close).toBe(105)
    const changed = {
      ...f.missing,
      items: [{ ...f.missing.items[0], name: v.company + ' Class B Common Stock' }],
    }
    expect(await completeUSDaily(changed, f.master, data, options)).toBe(changed)
    const gap = f.missing.items[0].usGap
    const identity = usGapScan(f.master)?.signals.get(symbol)
    expect(typeof identity).toBe('object')
    if (typeof identity !== 'object') throw new Error('missing identity')
    const issuer = data.issuers.get(i.id)
    expect(reviewedDailyListing(i, identity, sec, issuer, undefined, '2027-04-01')).toBe(false)
    for (const trial of [
      fixture(
        [snapshot],
        [{ ...metadata, short_name: v.short + ' B' }],
        { ...book, items: [i] },
        data,
      ),
      fixture([snapshot], [{ ...metadata, currency: 'EUR' }], { ...book, items: [i] }, data),
      fixture(
        [snapshot],
        [{ ...metadata, first_traded_date: '2020-01-01' }],
        { ...book, items: [i] },
        data,
      ),
    ]) {
      expect(await completeUSDaily(trial.missing, trial.master, data, options)).toBe(trial.missing)
    }
    data.issuers.clear()
    expect(await completeUSDaily(f.missing, f.master, data, options)).toBe(f.missing)
    expect(f.missing.items[0].usGap).toEqual(gap)
    expect(candles).toHaveBeenCalledTimes(1)
    expect(request).not.toHaveBeenCalled()
  })

  it('前收不符时不跨日计算涨跌，已由发行人证实的特别除息只保留双重核实的当日收盘', async () => {
    const symbol = 'HAFN'
    const title = 'Hafnia Limited'
    const listing = title + ' Common Shares'
    const i = {
      ...item,
      symbol,
      ref: symbol,
      id: 'NYSE:stock:HAFN:USD',
      name: listing,
      board: '纽约证券交易所',
    }
    const data = source()
    const sec = { name: 'Hafnia Ltd', exchange: 'NYSE', cik: 1815779 }
    data.records.exchange.set(symbol, sec)
    data.issuers.set(i.id, { listing, company: sec.name })
    const metadata = {
      ...profile,
      ticker: symbol,
      short_name: title,
      long_name: title,
      first_traded_date: '2024-04-10',
    }
    const make = () =>
      fixture(
        [{ ...raw, name: title, symbol, pre_close: 95 }],
        [metadata],
        { ...book, items: [i] },
        data,
      )
    const f = make()
    const current = { symbol, open: 115, close: 102, high: 115, low: 90, vol: 100 }
    series([daily(17, { symbol, close: 105 }), daily(18, current)])
    const priced = (await completeUSDaily(f.missing, f.master, data, options)).items[0]
    expect(priced.quote?.price).toBe(102)
    expect(priced.quote?.volume).toBe(100)
    expect(priced.quote?.change).toBeUndefined()
    expect(priced.quote?.absoluteChange).toBeUndefined()
    expect(priced.note).toContain('特别除息')
    expect(supportsReferenceBars(priced)).toBe(false)
    expect(newUSHistoryFloor(priced)).toBe(Date.parse(date) / 1000)
    expect(newUSHistoryFloor({ ...priced, name: 'Different Issuer' })).toBeUndefined()
    await expect(usProvider.history!(priced, options)).rejects.toThrow('unsupported')
    for (const diff of [{ close: 103 }, { open: 114 }, { vol: 102 }, { low: 91 }]) {
      series([daily(17, { symbol, close: 105 }), daily(18, { ...current, ...diff })])
      const trial = make()
      expect(
        (await completeUSDaily(trial.missing, trial.master, data, options)).items[0].quote,
      ).toBeUndefined()
    }
    series([daily(17, { symbol, close: 105 }), daily(18, current)])
    data.records.exchange.set(symbol, { ...sec, cik: 999 })
    expect(
      (await completeUSDaily(f.missing, f.master, data, options)).items[0].quote,
    ).toBeUndefined()
    series()
    for (const pre_close of [0, 99.999, 106]) {
      const test = fixture([{ ...raw, pre_close }])
      expect(
        (await completeUSDaily(test.missing, test.master, test.s, options)).items[0].quote,
      ).toBeUndefined()
    }
  })

  it('复核过的存托份额须完全匹配证券名称、股类、发行人及有效期，不能沿用普通股股本', async () => {
    const title = 'Sony Group Corporation'
    const i: WorldItem = {
      ...item,
      id: 'NYSE:stock:SONY:USD',
      symbol: 'SONY',
      ref: 'SONY',
      name: title + ' American Depositary Shares',
      category: '美国存托凭证',
      board: '纽约证券交易所',
    }
    const metadata = {
      ...profile,
      ticker: 'SONY',
      short_name: title,
      long_name: title,
      first_traded_date: '1973-02-21',
    }
    const sec = { name: 'Sony Group Corp', exchange: 'NYSE', cik: 313838, multiple: true as const }
    const registered = source()
    registered.records.exchange.set('SONY', sec)
    const observation = { ...raw, symbol: 'SONY', name: '索尼' }
    const f = fixture([observation], [metadata], { ...book, items: [i] }, registered)
    series([daily(17, { symbol: 'SONY' }), daily(18, { symbol: 'SONY' })])
    const priced = (await completeUSDaily(f.missing, f.master, f.s, options)).items[0]
    expect(priced.quote?.source).toBe(usDailySource)
    expect(priced.quote?.marketCap).toBeUndefined()
    expect(priced.referenceShares).toBeUndefined()
    for (const diff of [
      { name: title + ' Common Stock' },
      { category: '股票' },
      { isin: 'US0378331005' },
    ]) {
      const changed = { ...f.missing, items: [{ ...f.missing.items[0], ...diff }] }
      expect(await completeUSDaily(changed, f.master, f.s, options)).toBe(changed)
    }
    for (const diff of [{ cik: 999 }, { name: 'Other Issuer' }, { exchange: 'NASDAQ' }]) {
      registered.records.exchange.set('SONY', { ...sec, ...diff })
      expect(await completeUSDaily(f.missing, f.master, f.s, options)).toBe(f.missing)
    }
  })

  it('NYSE American 须有完整申报、主档和上市资料，不将 NYSE 标签普遍视为同一交易所', () => {
    const i: WorldItem = {
      ...item,
      symbol: 'BKTI',
      ref: 'BKTI',
      exchange: 'NYSEAMERICAN',
      id: 'NYSEAMERICAN:stock:BKTI:USD',
      name: 'BK Technologies Corporation Common Stock',
      board: '纽交所美国板',
    }
    const owner = { name: 'BK Technologies Corp', exchange: 'NYSE', cik: 2186 }
    const evidence = { company: owner.name, listing: i.name }
    const g: GapIdentity = {
      symbol: i.symbol,
      date,
      listed: '1980-03-18',
      kind: 'stock',
      reason: 'openRange',
      company: 'BK Technologies Corporation',
      shortName: 'BK Technologies Corporation',
      name: 'Bk Technologies Corporation',
      currency: 'USD',
      venue: 'NYSE American',
      exchange: 'AM',
    }
    expect(reviewedDailyListing(i, g, owner, evidence, undefined, date)).toBe(true)
    expect(reviewedDailyListing(i, g, owner, undefined, undefined, date)).toBe(false)
    expect(reviewedDailyListing(i, g, owner, evidence, undefined, '2027-06-01')).toBe(false)
    for (const diff of [
      { venue: 'NYSE' },
      { company: 'Other Corp' },
      { listed: '2026-05-01' },
      { date: '2026-12-17' },
    ]) {
      expect(reviewedDailyListing(i, { ...g, ...diff }, owner, evidence, undefined, date)).toBe(
        false,
      )
    }
  })

  it('快照和完整日线分开核算量额，只展示复核后的独立日线价量', async () => {
    const snapshot = {
      ...raw,
      low: 98,
      high: 104,
      open: 96,
      last_price: 100.15,
      amount: 10012,
      avg_price: 100.12,
      change: 0.15,
      change_percent: 0.15,
    }
    const bar = { open: 96, low: 96, high: 104.1, close: 100.2, vol: 119 }
    series([daily(17), daily(18, bar)])
    const { master, missing, s } = fixture([snapshot])
    const result = await completeUSDaily(missing, master, s, options)
    const q = result.items[0].quote
    expect(q).toMatchObject({
      source: usDailySource,
      price: 100.2,
      volume: 119,
      change: expect.closeTo(0.2),
    })
    expect(q?.turnover).toBeUndefined()
    expect(q?.marketCap).toBeUndefined()
    expect(result.items[0].usGap).toBeUndefined()
    expect(missing.items[0].usGap?.reason).toBe('openRange')
    for (const diff of [
      { open: 95 },
      { avg_price: 102 },
      { change: -1 },
      { change_percent: 0.5 },
      { pre_close: 99, change: 1.15, change_percent: 1.16 },
      { last_price: 103, change: 3, change_percent: 3 },
    ]) {
      const test = fixture([{ ...snapshot, ...diff }])
      expect(
        (await completeUSDaily(test.missing, test.master, test.s, options)).items[0].quote,
      ).toBeUndefined()
    }
    for (const diff of [
      { close: 103 },
      { high: 103 },
      { high: 106 },
      { low: 95.95 },
      { vol: 126 },
      { vol: 85 },
    ]) {
      series([daily(17), daily(18, { ...bar, ...diff })])
      const test = fixture([snapshot])
      expect(
        (await completeUSDaily(test.missing, test.master, test.s, options)).items[0].quote,
      ).toBeUndefined()
    }
  })

  it('缺公司栏时需完整行情名称、发行人及上市记录同指一个股类', async () => {
    series([daily(17), daily(18, { close: 102 })])
    const observation = { ...raw, open: 100, change_percent: 2 }
    const metadata = { ...profile, long_name: '' }
    const { master, missing, s } = fixture([observation], [metadata])
    vi.spyOn(dojo.dojoQuotes, 'peek').mockResolvedValue(master)
    const result = await completeUSDaily(missing, master, s, options)
    expect(result.items[0].quote).toMatchObject({ price: 102, volume: 101 })
    expect(result.items[0].note).toContain('复核证券登记')
    expect((await usProvider.history!(result.items[0], options)).bars?.at(-1)?.close).toBe(102)
    const conflict = fixture([observation], [metadata])
    conflict.s.records.exchange.set(item.symbol, { ...owner, name: 'Other Company' })
    for (const test of [
      conflict,
      fixture([{ ...observation, name: '示例' }], [metadata]),
      fixture([{ ...observation, name: 'Example' }], [metadata]),
      fixture([{ ...observation, pre_close: 99 }], [metadata]),
      fixture([{ ...observation, volume: 200, amount: 20200 }], [metadata]),
      fixture([observation], [{ ...metadata, is_delisted: true }]),
      fixture([observation], [{ ...metadata, long_name: 'Different Co.' }]),
      fixture([observation], [{ ...metadata, short_name: 'Different Co.' }]),
      fixture([observation], [metadata, metadata]),
    ]) {
      expect(
        (await completeUSDaily(test.missing, test.master, test.s, options)).items[0].quote,
      ).toBeUndefined()
    }
  })

  it('SEC 注册地后缀不能掩盖发行人的差异', async () => {
    series()
    for (const registered of [owner.name + ' /DE/', 'Another Company /DE/']) {
      const data = source()
      data.records.exchange.set(item.symbol, { ...owner, name: registered })
      data.issuers.set(item.id, { ...issuer, company: registered })
      const test = fixture([raw], [profile], book, data)
      const result = await completeUSDaily(test.missing, test.master, test.s, options)
      expect(!!result.items[0].quote).toBe(registered.startsWith(owner.name))
    }
  })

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
