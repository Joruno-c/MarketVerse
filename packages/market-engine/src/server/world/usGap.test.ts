import { afterEach, describe, it, expect, vi } from 'vitest'
import { supportsReferenceBars, type WorldItem, type WorldBook } from '@marketverse/shared'
import * as dojo from './dojo'
import * as catalog from './usCatalog'
import * as quotes from './usQuotes'
import * as finance from './usFinance'
import * as industry from './usIndustry'
import * as registry from './usRegistry'
import { attachUSReferences } from './referenceListings'
import { usProvider } from './us'
import { explainUSGaps } from './usGap'

const now = Date.parse('2026-12-13T18:00Z')
const date = '2026-12-11'
const at = (d: string) => new Date(d + 'T16:00Z')
const company = 'Example Medical Corporation'
function listed(
  symbol = 'EXM',
  kind: 'stock' | 'etf' | 'security' = 'stock',
  name = company + ' Common Stock',
): WorldItem {
  return {
    symbol,
    ref: symbol,
    id: 'NYSE:' + kind + ':' + symbol.replaceAll('$', '_') + ':USD',
    kind,
    market: 'US',
    exchange: 'NYSE',
    currency: 'USD',
    sector: '未分类',
    name,
    category: kind === 'etf' ? '交易所交易基金' : kind === 'stock' ? '股票' : '认股权证',
  }
}
const stock = listed()
const etf = listed('TECH', 'etf', 'Example Technology Index ETF')
const fund = { name: etf.name, isin: 'US0378331005' }
const warrant = listed('EXMW', 'security', company + ' - Warrant')
function profile(i = stock) {
  return {
    ticker: i.symbol,
    market: 'us',
    full_exchange_name: 'NYSE',
    currency: 'USD',
    symbol: 'ALL_US',
    is_delisted: false,
    first_traded_date: '2021-01-01',
    long_name: i.kind === 'etf' ? i.name : company,
    short_name: i.kind === 'etf' ? i.name : company,
    quote_type: i.kind === 'etf' ? 'ETF' : 'EQUITY',
    isin: i.kind === 'etf' ? fund.isin : undefined,
  }
}
function raw(i = stock) {
  return {
    symbol: i.symbol,
    exchange: 'N',
    quote_time: at(date),
    name: i.kind === 'etf' ? i.name : company,
    open: 10,
    low: 9,
    high: 11,
    last_price: 10,
    pre_close: 10,
    volume: 100,
    amount: 1000,
  }
}
const anchor = listed('OTHER')
function master(data: unknown[], profiles: unknown[] = [profile()]) {
  return dojo.dojoRows([profile(anchor), ...profiles], [raw(anchor), ...data], now)
}
const zero = { ...raw(), volume: 0, amount: 0 }
const outside = { ...raw(), open: 12 }
const sources = () => ({
  exchange: new Map([[stock.symbol, { cik: 100, name: company, exchange: 'NYSE' }]]),
  funds: new Map([[etf.id, fund]]),
  profiles: new Map(),
  issuers: new Map(),
})
function book(...items: WorldItem[]): WorldBook {
  return {
    market: 'US',
    source: '测试',
    items,
    notes: [],
    asOf: '2026-12-11T23:02:00Z',
    referenceBars: true,
  }
}
function reason(row: unknown, i = stock, p: unknown = profile(i), evidence = sources()) {
  return explainUSGaps(book(i), master([row], [p]), now, evidence).items[0].usGap?.reason
}
afterEach(() => {
  vi.restoreAllMocks()
})
describe('默认美股目录的缺价资料核对', () => {
  it('只给缺价项附加来源、交易日和原因，不改动原始快照或已有报价', () => {
    const other = listed('ABSENT')
    const data = master([outside])
    const base = attachUSReferences(book(anchor, stock, other), data, now)
    const before = JSON.stringify(base)
    expect(data.has(stock.symbol)).toBe(false)
    const out = explainUSGaps(base, data, now, sources())
    expect(JSON.stringify(base)).toBe(before)
    expect(out.items[0]).toBe(base.items[0])
    expect(out.items[0].quote?.price).toBe(10)
    expect(out.items[0].usGap).toBeUndefined()
    expect(out.items[1]).toEqual({
      ...stock,
      usGap: { source: 'AlphaDojo', reason: 'openRange', date },
    })
    expect(out.items[2].usGap?.reason).toBe('noRow')
    expect(supportsReferenceBars(out.items[1])).toBe(false)
    expect(data.has(stock.symbol)).toBe(false)
  })
  it('前一交易日参考价和独立来源报价原样保留', () => {
    const prior = master([{ ...raw(), quote_time: at('2026-12-10') }])
    const old = attachUSReferences(book(stock), prior, now)
    expect(old.items[0].quote?.timestamp).toBe('2026-12-10T00:00:00.000Z')
    expect(explainUSGaps(old, prior, now, sources())).toBe(old)
    const fallback = book({
      ...stock,
      quote: {
        id: stock.id,
        timestamp: at(date).toISOString(),
        mode: 'delayed',
        price: 13,
        source: '其他',
      },
    })
    expect(explainUSGaps(fallback, master([outside]), now, sources())).toBe(fallback)
    expect(explainUSGaps(book(stock), prior, now, sources()).items[0].usGap?.reason).toBe('noRow')
  })
  it('没有当日有效样本、终版或同一批证据就不推断整市缺行情', () => {
    const valid = master([zero]),
      base = book(stock)
    for (const data of [
      dojo.dojoRows([profile()], [zero], now),
      dojo.dojoRows([profile()], [{ ...raw(), quote_time: at('2026-12-10') }], now),
      new Map(valid),
    ])
      expect(explainUSGaps(base, data, now, sources())).toBe(base)
    for (const candidate of [
      { ...base, partial: true },
      { ...base, referenceBars: false },
      { ...base, asOf: '2026-12-10T21:00Z' },
      { ...base, asOf: 'invalid' },
    ])
      expect(explainUSGaps(candidate, valid, now, sources())).toBe(candidate)
    expect(explainUSGaps(base, valid, Date.parse('2026-12-14T22:00Z'), sources())).toBe(base)
  })
  it('零量要求量额同时明确为零，开盘异常要求其余价量有效', () => {
    expect(reason(zero)).toBe('noVolume')
    expect(reason({ ...zero, volume: 0n })).toBe('noVolume')
    expect(reason(outside)).toBe('openRange')
    for (const bad of [
      { ...zero, volume: undefined },
      { ...zero, amount: undefined },
      { ...zero, amount: 1 },
      { ...zero, volume: -1 },
      { ...outside, amount: NaN },
      { ...outside, volume: 3.5 },
      { ...outside, low: 13 },
      { ...outside, high: 0 },
      { ...outside, open: Infinity },
    ])
      expect(reason(bad)).toBe('terms')
  })
  it('缺少、重复、已失效或不同挂牌主档不得借用同代码数字', () => {
    for (const p of [
      undefined,
      { ...profile(), is_delisted: true },
      { ...profile(), currency: 'HKD' },
      { ...profile(), first_traded_date: '2027-01-01' },
    ])
      expect(
        explainUSGaps(book(stock), master([zero], [p]), now, sources()).items[0].usGap?.reason,
      ).toBe('master')
    expect(
      explainUSGaps(book(stock), master([outside], [profile(), profile()]), now, sources()).items[0]
        .usGap?.reason,
    ).toBe('master')
    expect(
      explainUSGaps(book(stock), master([outside, zero]), now, sources()).items[0].usGap?.reason,
    ).toBe('conflict')
    const rival = { ...stock, exchange: 'NASDAQ', id: 'NASDAQ:stock:EXM:USD' }
    expect(reason(zero, rival)).toBe('conflict')
    expect(
      explainUSGaps(book(stock, rival), master([zero]), now, sources()).items.map(
        (i) => i.usGap?.reason,
      ),
    ).toEqual(['conflict', 'conflict'])
    expect(reason(zero, { ...stock, id: 'other' })).toBeUndefined()
  })
  it('上市公司名、股类、风险、登记和票据均不允许松散匹配', () => {
    expect(reason({ ...zero, name: 'Different Company' })).toBe('terms')
    expect(reason(zero, { ...stock, name: company + ' Class B Common Stock' })).toBe('terms')
    expect(reason(zero, { ...stock, nasdaqStatus: { code: 'D', asOf: date } })).toBe('terms')
    expect(reason(zero, { ...stock, usNonCommon: 'trust' })).toBe('terms')
    expect(reason(zero, stock, { ...profile(), short_name: 'Example Class B' })).toBe('terms')
    const evidence = sources()
    evidence.exchange.clear()
    expect(reason(zero, stock, profile(), evidence)).toBe('terms')
    expect(reason(zero, stock, { ...profile(), quote_type: 'ETF' })).toBe('conflict')
    const special = listed('EXMA', 'security', company + ' 6% Notes due 2060')
    expect(reason({ ...zero, symbol: special.symbol }, { ...special, category: '债务证券' })).toBe(
      'terms',
    )
  })
  it('ETF 需要完整同名、双源 ISIN 及杠杆一致，已有冲突说明保留', () => {
    const data = { ...raw(etf), open: 14 }
    expect(reason(data, etf)).toBe('openRange')
    expect(reason(data, etf, { ...profile(etf), isin: undefined })).toBe('terms')
    expect(reason(data, etf, { ...profile(etf), isin: 'US5949181045' })).toBe('conflict')
    expect(reason({ ...data, name: 'Example Technology Index 2X ETF' }, etf)).toBe('terms')
    expect(
      reason({ ...data, name: 'Example Technology Index 2X ETF' }, etf, {
        ...profile(etf),
        short_name: 'Example Bear 2X ETF',
      }),
    ).toBe('conflict')
    const info = { ...etf, note: '原始资料有冲突', isin: 'US5949181045' }
    const out = explainUSGaps(book(info), master([raw(etf)], [profile(etf)]), now, sources())
    expect(out.items[0]).toEqual({
      ...info,
      usGap: { source: 'AlphaDojo', date, reason: 'conflict' },
    })
  })
  it('只读证券检查原证券名称、发行人、种类及到期日，不复用普通股', () => {
    const w = { ...zero, symbol: warrant.symbol, name: company + ' C/Wts 18/08/2029 (To Pur Com)' }
    expect(reason(w, warrant)).toBe('noVolume')
    expect(
      reason(w, warrant, { ...profile(warrant), short_name: 'Prior Acquisition Company' }),
    ).toBe('terms')
    expect(reason(w, warrant, { ...profile(warrant), short_name: company + ' Unit' })).toBe('terms')
    for (const name of [
      company,
      company + ' Unit',
      'Different Issuer C/Wts 18/08/2029',
      company + ' C/Wts 18/08/2020',
    ])
      expect(reason({ ...w, name }, warrant)).toBe('terms')
    expect(reason(w, listed('EXM.W', 'security'))).toBe('format')
    expect(reason(w, { ...listed('EXM$A'), usNonCommon: 'preferred' })).toBe('format')
  })
  it('只在默认公开终版加入原因，不新增请求或影响授权模式', async () => {
    const data = master([outside]),
      base = book(stock, anchor)
    vi.spyOn(catalog, 'usDirectory').mockResolvedValue({ ...base, referenceBars: undefined })
    vi.spyOn(industry, 'enrichUS').mockResolvedValue({ items: base.items, count: 0 })
    vi.spyOn(quotes, 'eodQuotes').mockResolvedValue([])
    vi.spyOn(finance, 'enrichFinanceUS').mockImplementation(async (b) => b)
    vi.spyOn(registry, 'activeReviewRecords').mockResolvedValue({
      exchange: sources().exchange,
      exchangeDay: date,
      fund: () => undefined,
    })
    const load = vi.spyOn(dojo, 'dojoQuotes').mockResolvedValue(data)
    const request = vi.fn<typeof fetch>()
    const early: WorldBook[] = []
    const final = await usProvider.book({ request, now, publish: (b) => early.push(b) })
    expect(early.length).toBeGreaterThan(0)
    expect(early.every((b) => b.items.every((i) => !i.usGap))).toBe(true)
    expect(final.items.map((i) => i.usGap?.reason)).toEqual(['openRange', undefined])
    const paid = await usProvider.book({ request, now, tencent: true })
    expect(paid.items.every((i) => !i.usGap)).toBe(true)
    expect(load).toHaveBeenCalledTimes(1)
    expect(request).not.toHaveBeenCalled()
  })
  it('公开、授权、失败和恢复按当次来源独立处理，不沿用旧提示', async () => {
    const base = book(stock, anchor)
    vi.spyOn(catalog, 'usDirectory').mockResolvedValue({ ...base, referenceBars: undefined })
    vi.spyOn(industry, 'enrichUS').mockResolvedValue({ items: base.items, count: 0 })
    const samples = vi.spyOn(quotes, 'eodQuotes').mockResolvedValue([])
    vi.spyOn(finance, 'enrichFinanceUS').mockImplementation(async (b) => b)
    vi.spyOn(registry, 'activeReviewRecords').mockResolvedValue({
      exchange: sources().exchange,
      exchangeDay: date,
      fund: () => undefined,
    })
    const load = vi.spyOn(dojo, 'dojoQuotes').mockResolvedValue(master([zero]))
    const request = vi.fn<typeof fetch>()
    const options = { now, request }
    const first = await usProvider.book(options)
    expect(first.items[0].usGap?.reason).toBe('noVolume')
    for (const authorized of [
      { full: true, eod: 'personal' },
      { tencent: true },
      { alpacaKey: 'key', alpacaSecret: 'secret' },
    ]) {
      const alternate = await usProvider.book({ ...options, ...authorized })
      expect(alternate.items.every((item) => !item.usGap)).toBe(true)
    }
    expect(load).toHaveBeenCalledTimes(1)
    load.mockRejectedValueOnce(new Error('missing snapshot'))
    const unavailable = await usProvider.book(options)
    expect(unavailable.partial).toBe(true)
    expect(unavailable.items.every((item) => !item.usGap)).toBe(true)
    samples.mockRejectedValueOnce(new Error('sample unavailable'))
    const partial = await usProvider.book(options)
    expect(partial.partial).toBe(true)
    expect(partial.items.every((item) => !item.usGap)).toBe(true)
    load.mockResolvedValueOnce(master([{ ...raw(), quote_time: at('2026-12-10') }]))
    const fallback = await usProvider.book(options)
    expect(fallback.items[0].quote?.timestamp).toBe('2026-12-10T00:00:00.000Z')
    expect(fallback.items[0].usGap).toBeUndefined()
    load.mockResolvedValueOnce(master([outside]))
    const latest = await usProvider.book(options)
    expect(latest.items[0].usGap?.reason).toBe('openRange')
    expect(first.items[0].usGap?.reason).toBe('noVolume')
    expect(base.items[0].usGap).toBeUndefined()
    expect(request).not.toHaveBeenCalled()
  })
})
