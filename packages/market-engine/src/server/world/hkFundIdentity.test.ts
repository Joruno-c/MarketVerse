import type { WorldItem } from '@marketverse/shared'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { readHkCompanies } from './asiaIndustry'
import { dojoRows, dojoQuotes } from './dojo'
import { dividendCalendar } from './dojoEvents'
import { dojoHistory } from './dojoHistory'
import { applyHkDojo } from './hkDojo'
import { recheckHkFund } from './hkFundIdentity'

const now = Date.parse('2026-12-13T04:00:00Z')
const day = '2026-12-11',
  symbol = '3012.HK',
  code = '03012'
const headers =
  'symbol,name,currency,summary,category_group,category,family,exchange,mic,isin,delisted'
const listing = {
  symbol,
  name: 'GX CN SEMICON',
  currency: 'HKD',
  summary: 'GX CN SEMICON is a fund, see https://example.org/other',
  group: 'Information Technology',
  category: 'Emerging Markets',
  family: 'Global X Funds',
  exchange: 'HKG',
  mic: 'XHKG',
  isin: 'HK0000637832',
  delisted: 'False',
}
const profile = {
  ticker: symbol,
  long_name: 'Global X ETF Series OFC - Global X China Semiconductor ETF',
  short_name: 'GX CN SEMICON',
  zh_short_name: 'GX中国半导',
  market: 'hk',
  full_exchange_name: 'HKSE',
  currency: 'HKD',
  quote_type: 'ETF',
  first_traded_date: '2020-08-06T00:00:00+00:00',
  isin: null,
  is_delisted: false,
  delisted_at: null,
  symbol: 'ALL_HK',
}
const quote = {
  symbol,
  exchange: 'hk',
  name: 'GX中国半导',
  last_price: 10,
  pre_close: 8,
  open: 9,
  high: 11,
  low: 8,
  change: 2,
  change_percent: 25,
  volume: 100,
  amount: 950,
  avg_price: 9.5,
  total_shares: 100000,
  market_cap: 1000000,
  quote_time: new Date(day + 'T16:00:00.000Z'),
}

type Patch = Record<string, unknown>
type Options = {
  entry?: Partial<typeof listing>
  master?: Patch
  trade?: Patch
  item?: Partial<WorldItem>
  others?: Partial<typeof listing>[]
  profiles?: Patch[]
  prior?: Patch[]
  header?: string
  equities?: string[]
  incomplete?: boolean
  latest?: string
  at?: number
}

function join(o: Options = {}) {
  const csv = (row: Partial<typeof listing>) =>
    Object.values({ ...listing, ...row })
      .map((s) => '"' + s.replaceAll('"', '""') + '"')
      .join(',')
  const fundCodes = new Set<string>()
  const raw = [o.header ?? headers, csv(o.entry ?? {}), ...(o.others ?? []).map(csv)].join('\n')
  const funds = readHkCompanies(raw, true, fundCodes)
  const items = new Map([[code, { ...funds.get(code)!, ...o.item }]])
  const data = dojoRows(
    [{ ...profile, ...o.master }, ...(o.profiles ?? [])],
    [{ ...quote, ...o.trade }, ...(o.prior ?? []).map((x) => ({ ...quote, ...x }))],
    o.at ?? now,
  )
  const supplement = {
    reserved: fundCodes,
    latest: o.latest ?? day,
    funds,
    fundCodes,
    equityCodes: new Set(o.equities),
  }
  const stats = applyHkDojo(items, data, undefined, o.incomplete ? undefined : supplement)
  return { items, item: items.get(code)!, data, stats, supplement }
}
function missing(o: Options) {
  const { stats, item } = join(o)
  expect(stats.supplementalFunds, JSON.stringify(o)).toBe(0)
  expect(item.quote).toBeUndefined()
  expect(item.referenceShares).toBeUndefined()
}

const oilTitle = 'Samsung S&P GSCI Crude Oil ER Futures ETF'
const oil: Options = {
  entry: {
    name: 'F Samsung Oil',
    summary: 'The ' + oilTitle + ' tracks a benchmark.',
    family: 'Samsung Asset Management',
    group: 'Commodities',
    category: '',
  },
  master: {
    short_name: 'F SAMSUNG OIL',
    long_name: 'Samsung ETFs Trust - ' + oilTitle,
    zh_short_name: 'F三星原油期',
  },
  trade: { name: 'F三星原油期' },
}
const cash: Options = {
  entry: {
    name: 'GLOBAL X USD MM ETF',
    summary: '',
    group: 'Cash',
    category: 'Money Market Instruments',
  },
  master: {
    short_name: 'A GX USD MM',
    long_name: 'Global X ETF Series - Global X USD Money Market ETF',
    zh_short_name: 'AGX美元',
  },
  trade: { name: 'AGX美元' },
}
afterEach(() => vi.restoreAllMocks())

describe('same-session, corroborated public HKD fund prices', () => {
  it('requires both original source objects and never retains descriptions or copies fund shares', () => {
    const { item, stats, supplement, data } = join()
    expect(stats).toMatchObject({
      priced: 1,
      supplementalFunds: 1,
      funds: 1,
      supplemental: 0,
      noVolume: 0,
      outsideRange: 0,
    })
    expect(item).toMatchObject({
      alias: quote.name,
      name: listing.name,
      isin: listing.isin,
      id: 'HKEX:etf:3012.HK:HKD',
      currency: 'HKD',
      quote: {
        timestamp: day + 'T00:00:00.000Z',
        price: 10,
        change: 25,
        absoluteChange: 2,
        mode: 'delayed',
        source: 'AlphaDojo · 交易日参考价',
      },
    })
    expect(item.note).toContain('港元柜台')
    expect(item.note).toContain('单位未核实')
    expect(item.quote?.volume).toBeUndefined()
    expect(item.quote?.turnover).toBeUndefined()
    expect(data.get(symbol)).toMatchObject({ volume: 100, amount: 950 })
    expect(item.quote?.marketCap).toBeUndefined()
    expect(item.referenceShares).toBeUndefined()
    expect(JSON.stringify([item, [...data], [...supplement.funds]])).not.toMatch(
      /example\.org|summary|https?:|family|Global X Funds/i,
    )
    const original = supplement.funds.get(code)!
    expect(original.quote).toBeUndefined()
    const target = new Map([[code, { ...original }]])
    expect(
      applyHkDojo(target, data, undefined, {
        ...supplement,
        funds: structuredClone(supplement.funds),
      }).priced,
    ).toBe(0)
    expect(applyHkDojo(target, structuredClone(data), undefined, supplement).priced).toBe(0)
    expect(
      applyHkDojo(target, data, undefined, { ...supplement, fundCodes: new Set() }).priced,
    ).toBe(0)
    expect(applyHkDojo(target, data, undefined, supplement).priced).toBe(1)
    expect(target.get(code)?.quote).not.toBe(item.quote)
    expect(recheckHkFund(target.get(code)!, data.get(symbol)!, day)).toBe(true)
    expect(recheckHkFund(item, data.get(symbol)!, day)).toBe(true)
  })
  it('validates numeric and trading counter markers, preserving the full strategy', () => {
    const entry = {
      name: 'Hang Seng S&P 500 Index HKD',
      summary: 'The Hang Seng S&P 500 Index ETF HKD Counter is a fund.',
      group: 'Equities',
      category: 'Large Cap',
      family: '',
    }
    const master = {
      short_name: 'HS S&P500',
      long_name: 'Hang Seng S&P 500 Index ETF',
      zh_short_name: '恒生标普五百',
    }
    const trade = { name: '恒生标普五百' }
    expect(join({ entry, master, trade }).stats.supplementalFunds).toBe(1)
    missing({ entry: { ...entry, name: 'Hang Seng S&P 50 Index HKD' }, master, trade })
    missing({ entry: { ...entry, summary: '' }, master, trade })
    missing({ entry: { ...entry, name: 'Hang Seng S&P 500 Index USD' }, master, trade })
    missing({ entry, master: { ...master, short_name: 'HS S&P100' }, trade })
    expect(
      join({ master: { short_name: 'ＧＸ   cn semicon', isin: listing.isin } }).stats
        .supplementalFunds,
    ).toBe(1)
  })
  it('uses a complete independent product title for a futures or an index fund', () => {
    expect(join(oil).stats.supplementalFunds).toBe(1)
    for (const summary of [
      '',
      'Fund ' + oilTitle + '.',
      oilTitle + ' (USD)',
      oilTitle + ' Class B',
      oilTitle + '-RMB',
      oilTitle + ' 2x',
      oilTitle.replace('Crude', 'Brent'),
    ])
      missing({ ...oil, entry: { ...oil.entry, summary } })
    missing({ ...oil, master: { ...oil.master, short_name: 'SAMSUNG OIL' } })
    missing({
      ...oil,
      master: { ...oil.master, zh_short_name: '三星原油期' },
      trade: { name: '三星原油期' },
    })
    missing({ ...oil, entry: { ...oil.entry, group: 'Equities', category: 'Emerging Markets' } })
    const title = 'ABF Hong Kong Bond Index Fund'
    const entry = {
      name: 'ABF HK IDX ETF',
      summary: title + ' invests in bonds.',
      group: 'Fixed Income',
      category: 'Government Bonds',
      family: 'HSBC Investment Funds',
    }
    const master = { short_name: entry.name, long_name: title, zh_short_name: 'ABF港债指数' }
    const trade = { name: 'ABF港债指数' }
    expect(join({ entry, master, trade }).stats.supplementalFunds).toBe(1)
    missing({ entry: { ...entry, summary: '' }, master, trade })
  })
  it('keeps the money market denomination separate from the trading currency', () => {
    expect(join(cash).item.currency).toBe('HKD')
    expect(join(cash).stats.supplementalFunds).toBe(1)
    missing({
      ...cash,
      entry: { ...cash.entry, currency: 'USD' },
      master: { ...cash.master, currency: 'USD' },
    })
    missing({ ...cash, entry: { ...cash.entry, name: 'GLOBAL X HKD MM ETF' } })
    missing({ ...cash, master: { ...cash.master, short_name: 'GX USD MM' } })
    missing({ ...cash, master: { ...cash.master, short_name: 'A GX HKD MM' } })
    missing({
      ...cash,
      master: { ...cash.master, zh_short_name: 'AGX港元' },
      trade: { name: 'AGX港元' },
    })
    missing({ ...cash, master: { ...cash.master, long_name: 'Global X HKD Money Market ETF' } })
  })
  it('respects the established fund price path and does not upgrade prior indications', () => {
    const primary = join({ entry: { name: 'Global X China Semiconductor ETF' }, incomplete: true })
    expect(primary.stats).toMatchObject({ priced: 1, funds: 1, supplementalFunds: 0 })
    expect(recheckHkFund(primary.item, primary.data.get(symbol)!, day)).toBeUndefined()
    const current = primary.item.quote!
    expect(current).toMatchObject({
      price: 10,
      change: 25,
      absoluteChange: 2,
      timestamp: day + 'T00:00:00.000Z',
    })
    expect(current.volume).toBeUndefined()
    expect(current.turnover).toBeUndefined()
    expect(primary.item.note).toContain('单位未核实')
    expect(primary.data.get(symbol)).toMatchObject({ volume: 100, amount: 950 })
    expect(join({ item: { quote: current } }).item.quote).toBe(current)
    missing({
      item: { hkIndication: { source: 'AlphaDojo', date: day, price: 10, basis: 'noVolume' } },
    })
    const { data, supplement } = join()
    data.hkIndications = new Map([[symbol, { ...data.get(symbol)!, basis: 'outsideRange' }]])
    const target = new Map([[code, { ...supplement.funds.get(code)! }]])
    expect(applyHkDojo(target, data, undefined, supplement).priced).toBe(0)
  })
})

describe('refuse conflicting or insufficient evidence', () => {
  it('rejects occupied, inactive, malformed and alternate counters, even if only one is priced', () => {
    const other = {
      symbol: '9012.HK',
      currency: 'USD',
      delisted: 'True',
      name: 'Other USD',
      isin: 'HK0001207874',
    }
    missing({ others: [{ ...other, isin: listing.isin }] })
    missing({ others: [{ ...other, symbol: '03012.HK' }] })
    missing({ others: [{ ...other, name: '  gx cn semicon ' }] })
    const prior = {
      ...profile,
      ticker: '9012.HK',
      currency: 'USD',
      is_delisted: true,
      short_name: 'OTHER',
      zh_short_name: '其他基金',
    }
    missing({ profiles: [{ ...prior, ticker: '03012.HK' }] })
    missing({ profiles: [{ ...prior, short_name: profile.short_name }] })
    missing({ profiles: [{ ...prior, zh_short_name: profile.zh_short_name }] })
    missing({ master: { isin: listing.isin }, profiles: [{ ...prior, isin: listing.isin }] })
    missing({ equities: [code] })
    missing({ incomplete: true })
    missing({ header: headers.replace('family', 'unexpected') })
    for (const isin of ['', 'HK0000637833', 'US0378331005']) missing({ entry: { isin } })
    for (const master of [
      { isin: 'US0378331005' },
      { isin: 'invalid' },
      { isin: undefined },
      { symbol: 'OTHER' },
      { market: 'us' },
      { full_exchange_name: 'HKEX' },
      { currency: 'USD' },
      { quote_type: 'EQUITY' },
      { is_delisted: true },
      { is_delisted: null },
      { delisted_at: day },
      { first_traded_date: '2026-12-12' },
      { first_traded_date: null },
      { first_traded_date: '2026-02-31' },
      { first_traded_date: '2026-12-11-extra' },
    ])
      missing({ master })
    for (const item of [
      { ref: '03013' },
      { id: 'HKEX:etf:3012.HK:USD' },
      { exchange: 'SSE' },
      { market: 'CN' },
      { category: 'REIT' },
      { kind: 'security' },
      { currency: 'CNY' },
      { alias: '来自其他柜台' },
      { note: '待核验' },
    ] as Partial<WorldItem>[])
      missing({ item })
  })
  it('requires a consistent issuer, brand, theme, category and strategy in every available field', () => {
    for (const entry of [
      { group: 'Cash' },
      { group: 'Equities' },
      { category: 'Trading' },
      { family: 'Samsung Asset Management' },
      { summary: 'The Global X China Biotech ETF trades in HKD.' },
      { name: 'GX CN SEMICON 30' },
      { name: 'GX CN SEMICON-U' },
      { name: 'GX CN SEMICON-R' },
    ])
      missing({ entry })
    for (const long_name of [
      'Other ETF Series OFC - Global X China Semiconductor ETF',
      'Global X China Biotech ETF',
      'Global X China Semiconductor 2x ETF',
      'Global X China Semiconductor Hedged ETF',
      'Global X China Semiconductor Class A ETF',
      'Global X China Semiconductor ETF - USD',
    ])
      missing({ master: { long_name } })
    for (const short_name of [
      'CSOP CN SEMICON',
      'GX SEMICON CN',
      'GX CN SEMICON-U',
      'GX CN SEMICON 2X',
      'GX CN 30 SEMICON',
    ])
      missing({ master: { short_name } })
    for (const name of [
      'GX中国生科',
      'GX中国半导-U',
      'GX中国半导-R',
      'GX中国半导反向',
      'GX中国半导旧',
      '三星中国半导',
      'GX中国半导备兑',
      'GX CHINA',
    ])
      missing({ master: { zh_short_name: name }, trade: { name } })
  })
  it('validates the latest completed session, unique quote, name, range, change, volume and average', () => {
    missing({ latest: '2026-12-14' })
    missing({ at: Date.parse(day + 'T06:30:00Z') })
    missing({ at: Date.parse(day + 'T09:00:00Z') })
    missing({ prior: [{}] })
    for (const trade of [
      { quote_time: new Date('2026-12-10T16:00:00Z') },
      { quote_time: new Date('2026-12-14T16:00:00Z') },
      { name: 'GX中国生科' },
      { pre_close: 0 },
      { open: 11.1 },
      { high: 9.9 },
      { low: 10.1 },
      { last_price: NaN },
      { exchange: 'SH' },
      { volume: 0, amount: 0, avg_price: 0, low: 10, high: 10, open: 10 },
      { volume: 0 },
      { volume: 100.1 },
      { amount: 0 },
      { amount: 1000 },
      { avg_price: NaN },
      { avg_price: 9.501 },
      { amount: 1200, avg_price: 12 },
      { change: 2.1 },
      { change_percent: 26 },
    ])
      missing({ trade })
  })
})

describe('fund history proof', () => {
  it('requires a current unchanged quote, verified master and in-memory provenance', () => {
    const { item, data } = join(),
      row = data.get(symbol)!
    expect(recheckHkFund(item, row, day)).toBe(true)
    expect(recheckHkFund({ ...item }, join().data.get(symbol)!, day)).toBe(true)
    expect(recheckHkFund(structuredClone(item), row, day)).toBe(false)
    expect(recheckHkFund(item, { ...row }, day)).toBe(false)
    for (const patch of [
      { alias: '其他基金' },
      { name: 'Other' },
      { note: undefined },
      { isin: 'HK0001207874' },
    ])
      expect(recheckHkFund({ ...item, ...patch }, row, day)).toBe(false)
    expect(recheckHkFund(item, row, '2026-12-14')).toBe(false)
    for (const o of [
      { master: { short_name: 'OTHER' } },
      { master: { zh_short_name: '其他基金' } },
      { master: { first_traded_date: '2001-01-01' } },
      { trade: { volume: 200, amount: 1900 } },
    ])
      expect(recheckHkFund(item, join(o).data.get(symbol)!, day)).toBe(false)
    expect(recheckHkFund(item, row, day)).toBe(true)
    item.quote!.volume = 101
    expect(recheckHkFund(item, row, day)).toBe(false)
  })
  it('denies history after a source switch or clone before any request, and never enables stock dividends', async () => {
    const { item, data } = join()
    const request = vi.fn<typeof fetch>(async () => {
      throw Error('no network')
    })
    const peek = vi.spyOn(dojoQuotes, 'peek').mockResolvedValue(data)
    const reject = { code: 'unsupported' }
    await expect(dividendCalendar(item, { now, request })).rejects.toMatchObject(reject)
    await expect(dojoHistory(structuredClone(item), { now, request })).rejects.toMatchObject(reject)
    for (const flag of [
      { hkex: true },
      { hkLocal: { listing: new Uint8Array() } },
      { tushareHKWorld: true },
      { hkEodBulk: true },
      { eastmoney: true },
      { parquetSample: true },
    ])
      await expect(dojoHistory(item, { now, request, ...flag })).rejects.toMatchObject(reject)
    await expect(
      dojoHistory(item, { now: Date.parse('2026-12-14T17:00:00Z'), request }),
    ).rejects.toMatchObject(reject)
    peek.mockResolvedValue(join({ master: { short_name: 'OTHER' } }).data)
    await expect(dojoHistory(item, { now, request })).rejects.toMatchObject(reject)
    expect(request).not.toHaveBeenCalled()
    peek.mockResolvedValue(data)
    await expect(dojoHistory(item, { now, request })).rejects.toMatchObject({ code: 'offline' })
    expect(request).toHaveBeenCalledTimes(1)
    expect(String(request.mock.calls[0][0])).toBe(
      'https://huggingface.co/datasets/AlphaDojo/dojo_stock_kline/resolve/main/data.parquet',
    )
  })
})
