import { describe, expect, it, vi } from 'vitest'
import { calendarListing, filingListing, type WorldBook, type WorldItem } from '@marketverse/shared'
import { type DojoRow } from './dojo'
import { enrichFinanceUS } from './usFinance'
import { finishUSReviews } from './usPriceReview'
import { referenceQuote } from './referenceQuote'

vi.mock('node:timers/promises', () => ({ setTimeout: async () => {} }))
const latest = '2026-12-11'
const now = Date.parse('2026-12-14T08:15:00Z')
const name = 'Example Lamps, Inc.'
const id = 'NYSE:stock:XLMP:USD'
const symbol = 'XLMP'
const registry = { name: 'EXAMPLE LAMPS INC', exchange: 'NYSE', cik: 11 }
function sample() {
  const row: DojoRow = {
    symbol,
    name,
    shortName: name,
    kind: 'stock',
    currency: 'USD',
    exchange: 'N',
    venue: 'NYSE',
    date: latest,
    listed: '2024-06-04',
    price: 20,
    volume: 100,
    amount: 2000,
    totalShares: 500,
    marketCap: 10000,
    priorShares: [
      { date: '2026-12-10', count: 499 },
      { date: '2026-12-09', count: 499 },
    ],
  }
  const item: WorldItem = {
    id,
    symbol,
    ref: symbol,
    name: name + ' Common Stock',
    market: 'US',
    kind: 'stock',
    currency: 'USD',
    exchange: 'NYSE',
    category: '股票',
    sector: '工业',
    quote: referenceQuote(id, { ...row, marketCap: undefined, totalShares: undefined }),
  }
  const book: WorldBook = {
    market: 'US',
    source: '测试',
    notes: [],
    items: [item],
    asOf: latest + 'T22:00:00Z',
  }
  const jan = { company: registry.name, listing: item.name }
  const company = { ...registry }
  const identity = { isin: 'US0378331005', name: 'Example Lamps Inc.' }
  const inputs = {
    remaining: new Map(),
    issuers: new Map([[id, jan]]),
    profiles: new Map(),
    funds: new Map(),
    records: {
      exchangeDay: '2026-12-08',
      exchange: new Map([[symbol, company]]),
      fund: () => undefined,
    },
    capital: { master: new Map([[symbol, row]]), profiles: new Map([[id, identity]]) },
  }
  return {
    row,
    item,
    book,
    inputs,
    jan,
    company,
    identity,
    read: () => finishUSReviews(book, now, inputs),
  }
}

describe('公开普通股参考股本复核', () => {
  it('五个市场文件都有效、原始证券编号只出现一次，才可用于带股类的挂牌复核', async () => {
    const { item, book } = sample()
    const heading =
      'symbol,name,,currency,sector,industry_group,industry,exchange,mic,,country,,,,,,isin,,,,,delisted'
    const itemWithoutQuote = { ...item, quote: undefined, sector: '未分类' }
    const input = {
      ...book,
      items: ['NYSE', 'NASDAQ', 'NYSEAMERICAN'].map((exchange, index) => ({
        ...itemWithoutQuote,
        id: index ? exchange + ':stock:ZZ' + index + ':USD' : item.id,
        symbol: index ? 'ZZ' + index : item.symbol,
        ref: index ? 'ZZ' + index : item.ref,
        exchange,
      })),
    }
    for (const scenario of ['complete', 'partial', 'duplicate']) {
      const request = vi.fn<typeof fetch>(async (url) => {
        const file = /([A-Z]+)\.csv$/.exec(String(url))![1]
        if (scenario === 'partial' && file === 'NGM') return new Response(heading)
        const mic = file === 'NYQ' ? 'XNYS' : file === 'ASE' ? 'XASE' : 'XNAS'
        const primary = file === 'NYQ'
        const number =
          primary || (file === 'NMS' && scenario === 'duplicate') ? 'US0378331005' : 'US5949181045'
        const name = primary ? 'XLMP,Example Lamps Inc.' : 'OTHER,Other Corp.'
        const industry = primary ? 'Machinery' : 'Unknown'
        return new Response(
          [
            heading,
            name +
              ',,USD,Industrials,,' +
              industry +
              ',' +
              file +
              ',' +
              mic +
              ',,United States,,,,,,' +
              number +
              ',,,,,False',
          ].join('\n'),
        )
      })
      for (let repeat = 0; repeat < 2; repeat++) {
        const capital = new Map()
        await enrichFinanceUS(input, { now, request }, undefined, undefined, capital)
        expect(capital.get(id)?.isin).toBe('US0378331005')
        expect(capital.get(id)?.uniqueEquity).toBe(scenario === 'complete' ? true : undefined)
      }
      expect(request).toHaveBeenCalledTimes(5)
    }
  })
  it('挂牌日期可早于 1970 年，收盘和股本仍仅取最新已结束交易日', () => {
    const x = sample()
    x.row.listed = '1962-01-02'
    expect(x.read().items[0].referenceShares?.date).toBe(latest)
    x.row.listed = '1962-02-29'
    expect(x.read()).toBe(x.book)
  })
  it('原有报价和标识不变，独立复核的股本只作同一交易日市值口径说明', () => {
    const x = sample()
    const before = structuredClone(x.book)
    const next = x.read()
    const out = next.items[0]
    expect(out.referenceShares).toEqual({
      source: 'AlphaDojo',
      date: latest,
      count: 500,
      previous: x.row.priorShares,
    })
    expect(out).toEqual({ ...x.item, referenceShares: out.referenceShares })
    expect(out.isin).toBeUndefined()
    expect(out.quote).toBe(x.item.quote)
    expect(out.quote?.marketCap).toBeUndefined()
    expect(x.book).toEqual(before)
    expect(filingListing(x.item, 'public')).toBe(true)
    expect(calendarListing(out, 'public')).toBe(true)
    expect(calendarListing(out, 'file')).toBe(false)
    expect(finishUSReviews(next, now, x.inputs)).toBe(next)
  })

  it('无新报价路径，市场、股类、发行人、股本或整批任一条件不成立均不补', () => {
    const reject: ((x: ReturnType<typeof sample>) => void)[] = [
      (x) => {
        delete x.item.quote
      },
      (x) => x.inputs.issuers.clear(),
      (x) => x.inputs.records.exchange.clear(),
      (x) => x.inputs.capital.master.clear(),
      (x) => x.inputs.capital.profiles.clear(),
      (x) => {
        x.inputs.records.exchangeDay = '2026-10-20'
      },
      (x) => {
        x.inputs.records.exchangeDay = '2027-01-01'
      },
      (x) => {
        x.company.exchange = 'NASDAQ'
      },
      (x) => {
        x.company.cik = 0
      },
      (x) => {
        x.jan.company = 'Other Inc.'
      },
      (x) => {
        x.jan.listing = 'Other Inc. Common Stock'
      },
      (x) => {
        x.identity.isin = 'US0378331006'
      },
      (x) => {
        x.identity.isin = 'GB0002875804'
      },
      (x) => {
        x.identity.name = 'Example Lamps LLC'
      },
      (x) => {
        x.row.isin = 'US5949181045'
      },
      (x) => {
        x.row.shortName = 'Other Inc.'
      },
      (x) => {
        x.row.name = 'Other Inc.'
      },
      (x) => {
        x.row.listed = '2026-12-09'
      },
      (x) => {
        x.row.listed = '2023-02-31'
      },
      (x) => {
        x.row.totalShares = 501.1
      },
      (x) => {
        x.row.marketCap = 5000
      },
      (x) => {
        x.row.price = 20.01
      },
      (x) => {
        x.row.amount = 2001
      },
      (x) => {
        x.row.volume = 101
      },
      (x) => {
        x.row.date = '2026-12-10'
      },
      (x) => {
        x.row.priorShares![1].date = '2026-12-08'
      },
      (x) => {
        x.row.priorShares![1].count = 0
      },
      (x) => {
        x.item.quote!.turnover = 5
      },
      (x) => {
        x.item.quote!.mode = 'live'
      },
      (x) => {
        x.item.quote!.source = '其他来源'
      },
      (x) => {
        x.item.quote!.timestamp = '2026-12-10T00:00:00.000Z'
      },
      (x) => {
        x.item.quote!.marketCap = 10000
      },
      (x) => {
        x.item.exchange = 'NYSEAMERICAN'
      },
      (x) => {
        x.item.kind = 'etf'
      },
      (x) => {
        x.item.kind = 'security'
      },
      (x) => {
        x.item.category = '房地产投资信托'
      },
      (x) => {
        x.item.name = 'Example Lamps, Inc. Class A Common Stock'
      },
      (x) => {
        x.item.alias = 'Example Lamps ADR'
      },
      (x) => {
        x.item.usNonCommon = 'trust'
      },
      (x) => {
        x.item.nasdaqStatus = { code: 'Q', asOf: latest }
      },
      (x) => {
        x.item.note = '待核实'
      },
      (x) => {
        x.book.partial = true
      },
      (x) => {
        x.book.asOf = '2026-12-10T20:00:00Z'
      },
      (x) => {
        x.book.items.push({ ...x.item })
      },
      (x) => {
        x.book.items.push({ ...x.item, symbol: 'YLM', ref: 'YLM', id: 'NYSE:stock:YLM:USD' })
        x.inputs.records.exchange.set('YLM', { ...x.company })
      },
    ]
    for (const mutate of reject) {
      const x = sample()
      mutate(x)
      const before = structuredClone(x.book)
      expect(x.read(), String(mutate)).toBe(x.book)
      expect(x.book).toEqual(before)
    }
  })
  it('仅收集已读股票表内的美国普通公司，按原报价和证据范围隔离股票、ETF 及信托', async () => {
    const x = sample()
    const head =
      'symbol,name,,currency,sector,industry_group,industry,exchange,mic,,country,,,,,,isin,,,,,delisted'
    const line =
      'XLMP,Example Lamps Inc.,,USD,Industrials,,Machinery,NYQ,XNYS,,United States,,,,,,US0378331005,,,,,False'
    const base = { ...x.item, quote: undefined, sector: '未分类' }
    for (const [index, record] of [
      line,
      line.replace('United States', 'Canada'),
      line.replace('Machinery', 'Retail REITs'),
      line.replace('US0378331005', 'US0378331006'),
      line.replace('False', 'True'),
      line + '\n' + line,
    ].entries()) {
      const request = vi.fn<typeof fetch>(async () => new Response(head + '\n' + record))
      const profiles = new Map(),
        capital = new Map()
      const book = await enrichFinanceUS(
        { ...x.book, items: [base] },
        { now, request },
        undefined,
        profiles,
        capital,
      )
      expect(request).toHaveBeenCalledTimes(1)
      expect(capital.size).toBe(index === 0 ? 1 : 0)
      expect(profiles.size).toBe(0)
      expect(book.items[0].quote).toBeUndefined()
      expect(book.items[0].isin).toBeUndefined()
      expect(book.items[0].referenceShares).toBeUndefined()
    }
  })
})
