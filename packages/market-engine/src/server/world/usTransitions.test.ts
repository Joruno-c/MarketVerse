import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  calendarListing,
  filingListing,
  matchesInstrument,
  restrictedUSCounter,
  supportsReferenceBars,
  type Instrument,
  type WorldBook,
  type WorldItem,
} from '@marketverse/shared'
import { investable, instrumentOf } from '../../instruments'
import { fetchCorporate } from '../corporate'
import { dividendCalendar } from './dojoEvents'
import { filingReports } from './filingCapital'
import { marketCalendars } from './marketEvents'
import * as catalog from './usCatalog'
import * as dojo from './dojo'
import * as finance from './usFinance'
import * as industry from './usIndustry'
import * as registry from './usRegistry'
import * as quotes from './usQuotes'
import { usProvider } from './us'
import { isolateUSTransitions } from './usTransitions'

const now = Date.parse('2026-12-14T02:00Z')
const lines = [
  'Nasdaq Traded|Symbol|Security Name|Listing Exchange|Market Category|ETF|Round Lot Size|Test Issue|Financial Status|CQS Symbol|NASDAQ Symbol|NextShares',
  'Y|NXTC|Avere Therapeutics, Inc. - Common Stock|Q|G|N|100|N|D||NXTC|N',
  'Y|EXM|Example Software, Inc. - Common Stock|Q|Q|N|100|N|N||EXM|N',
  'Y|RYET|Formind Group Inc. - Class A Ordinary Shares|Q|S|N|100|N|D||RYET|N',
  'File Creation Time: 1213202620:42|',
]
const directory = () => catalog.parseUSDirectory(lines.join('\n'), now)
const [first, normal, last] = directory().items
const gap = { source: 'AlphaDojo', date: '2026-12-11', reason: 'terms' } as const
const prior = (item: WorldItem) => ({
  ...item,
  name:
    item.symbol === 'NXTC'
      ? 'NextCure, Inc. - Common Stock'
      : 'Ruanyun Edai Technology Inc. - Class A Ordinary Shares',
})
const next = (item: WorldItem) => {
  const symbol = item.symbol === 'NXTC' ? 'AVRX' : 'FMND'
  return { ...item, symbol, ref: symbol, id: 'NASDAQ:stock:' + symbol + ':USD' }
}
const stale = (item: WorldItem): WorldItem => ({
  ...item,
  referenceShares: { source: 'AlphaDojo', date: gap.date, count: 2000 },
  quote: {
    id: item.id,
    source: 'AlphaDojo · 交易日参考价',
    timestamp: '2026-12-11T00:00:00Z',
    mode: 'delayed',
    price: 10,
  },
})
afterEach(() => {
  vi.restoreAllMocks()
})
describe('美股代码与名称处于不同变更阶段', () => {
  it.each([first, last])('只限制完整混合身份 $symbol，保留历史身份与未来独立代码', (i) => {
    expect(restrictedUSCounter(i)).toBe(true)
    expect(investable(i)).toBe(false)
    expect(matchesInstrument(i as Instrument)).toBe(true)
    for (const other of [prior(i), next(i), { ...i, name: 'Other, Inc. - Common Stock' }]) {
      expect(restrictedUSCounter(other)).toBe(false)
      expect(investable(other)).toBe(true)
      expect(quotes.plain(other)).toBe(true)
    }
    for (const patch of [
      { kind: 'etf' },
      { exchange: 'NYSE' },
      { id: i.id + 'x' },
      { market: 'HK' },
      { currency: 'HKD' },
      { name: i.name + ' - Warrant' },
    ] as Partial<WorldItem>[])
      expect(restrictedUSCounter({ ...i, ...patch })).toBe(false)
  })
  it.each([first, last])('在可能产生费用或读取旧股本前拦截 $symbol', async (i) => {
    const request = vi.fn<typeof fetch>()
    const row = stale(i)
    expect(supportsReferenceBars(row)).toBe(false)
    expect(calendarListing(row, 'public')).toBe(false)
    expect(filingListing(row, 'public')).toBe(false)
    await expect(dividendCalendar(row, { request, now })).rejects.toThrow()
    await expect(marketCalendars([row], { request, now })).rejects.toThrow()
    await expect(filingReports([row], { request, now })).resolves.toEqual([])
    for (const mode of [
      {},
      { eod: 'example', full: true },
      { alpacaKey: 'key', alpacaSecret: 'secret' },
      { eastmoney: true },
      { tencent: true },
      { parquetSample: true, marketHistory: true },
    ]) {
      const options = { ...mode, request, now }
      await expect(usProvider.quotes!([row], options)).resolves.toEqual([])
      await expect(usProvider.history!(row, options)).rejects.toThrow()
    }
    await expect(
      fetchCorporate(instrumentOf(i as Instrument), {
        now,
        request,
        eod: 'example',
        corporateEod: true,
        eastmoney: true,
      }),
    ).rejects.toThrow()
    expect(request).not.toHaveBeenCalled()
  })
  it('完整公开扫描才显示业务，阶段性和授权请求都不查询混合身份', async () => {
    const original = directory()
    const request = vi.fn<typeof fetch>()
    const master = dojo.dojoRows(
      original.items.map((i) => ({
        ticker: i.symbol,
        market: 'us',
        currency: 'USD',
        symbol: 'ALL_US',
        is_delisted: false,
        full_exchange_name: 'NasdaqGS',
        quote_type: 'EQUITY',
        first_traded_date: '2021-01-01',
        long_name: i.name,
        short_name: i.name,
      })),
      original.items.map((i) => ({
        name: i.name,
        symbol: i.symbol,
        exchange: 'OQ',
        quote_time: new Date('2026-12-11T16:00Z'),
        open: 10,
        low: 9,
        high: 11,
        last_price: 10,
        pre_close: 10,
        volume: 100,
        amount: 1000,
      })),
      now,
    )
    vi.spyOn(catalog, 'usDirectory').mockResolvedValue(original)
    vi.spyOn(industry, 'enrichUS').mockImplementation(async (items) => ({ items, count: 0 }))
    vi.spyOn(finance, 'enrichFinanceUS').mockImplementation(async (book) => book)
    vi.spyOn(registry, 'activeReviewRecords').mockResolvedValue({
      exchange: new Map(),
      exchangeDay: gap.date,
      fund: () => undefined,
    })
    vi.spyOn(dojo, 'dojoQuotes').mockResolvedValue(master)
    const sample = vi.spyOn(quotes, 'eodQuotes').mockResolvedValue([])
    const paid = vi.spyOn(quotes, 'alpacaQuotes').mockResolvedValue([])
    const early: WorldBook[] = []
    const options = { now, request, publish: (b: WorldBook) => early.push(b) }
    const result = await usProvider.book(options)
    const second = await usProvider.book({
      ...options,
      alpacaScan: true,
      alpacaKey: 'key',
      alpacaSecret: 'secret',
    })
    expect(sample.mock.calls[0][0]).toEqual([normal])
    expect(paid.mock.calls[0][0]).toEqual([normal])
    expect(early.length).toBeGreaterThan(0)
    for (const b of [...early, second, result]) {
      expect(b.items.map((i) => i.symbol)).toEqual(['NXTC', 'EXM', 'RYET'])
      for (const i of [b.items[0], b.items[2]]) {
        expect(i.quote).toBeUndefined()
        expect(i.referenceShares).toBeUndefined()
        expect(i.note).toContain('仅供查阅')
        if (b !== result) {
          expect(i.usBusiness).toBeUndefined()
          expect(i.usGap).toBeUndefined()
        }
      }
    }
    expect(result.items.map((i) => i.usGap)).toEqual([gap, undefined, gap])
    expect(result.items.map((i) => i.usBusiness?.cik)).toEqual([1661059, undefined, 1873454])
    expect(result.items[0].note).toContain('AVRX')
    expect(result.items[2].note).toContain('FMND')
    expect(original).toEqual(directory())
    expect(request).not.toHaveBeenCalled()
  })
  it('状态日期、板块、冲突、缺价证据或有效期变化时保留只读身份，不沿用业务核对', () => {
    function check(row = first, extra: WorldItem[] = [], at = now) {
      const {
        directory: active,
        restore,
        review,
      } = isolateUSTransitions({ ...directory(), items: [row, ...extra] })
      const book = restore({ ...active, referenceBars: true })
      book.items[0] = { ...book.items[0], usGap: gap }
      return review(book, at).items[0]
    }
    for (const item of [
      check({ ...first, board: '其他板块' }),
      check({ ...first, nasdaqStatus: undefined }),
      check({ ...first, nasdaqStatus: { code: 'D', asOf: '2026-12-11' } }),
      check({ ...first, isin: 'US0378331005' }),
      check(first, [first]),
      check(first, [next(first)]),
      check(stale(first)),
      check(first, [], Date.parse('2026-12-15T05:00Z')),
    ]) {
      expect(item.usBusiness).toBeUndefined()
      expect(item.note).not.toContain('AVRX')
      expect(item.quote).toBeUndefined()
      expect(item.referenceShares).toBeUndefined()
      expect(restrictedUSCounter(item)).toBe(true)
    }
    expect(check(first, [], Date.parse('2026-12-15T04:59:59Z')).usBusiness).toBeDefined()
  })
})
