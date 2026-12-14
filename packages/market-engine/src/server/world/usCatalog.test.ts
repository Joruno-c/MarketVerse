import { describe, expect, it } from 'vitest'
import {
  calendarListing,
  filingListing,
  supportsReferenceBars,
  type WorldBook,
} from '@marketverse/shared'
import { parseUSDirectory } from './usCatalog'
import { attachUSReferences } from './referenceListings'
import type { DojoRow } from './dojo'

const header =
  'Nasdaq Traded|Symbol|Security Name|Listing Exchange|Market Category|ETF|Round Lot Size|Test Issue|Financial Status|CQS Symbol|NASDAQ Symbol|NextShares'
const now = Date.parse('2026-12-13T12:00:00Z')
function record(name: string, status = 'N', symbol = 'TEST', market = 'Q') {
  return ['Y', symbol, name, market, 'G', 'N', '100', 'N', status, '', symbol, 'N'].join('|')
}
function directory(lines: string[], head = header, date = '1211202623:45', current = now) {
  return parseUSDirectory(
    [head, ...lines, 'File Creation Time: ' + date + '|||||'].join('\r\n'),
    current,
  )
}
const ordinary = 'Example Company - Common Stock'

describe('挂牌目录中的 Nasdaq 财务状态', () => {
  it('识别七种状态，按目录生成时的纽约日期标记，不用 UTC 次日或当前时间', () => {
    for (const code of ['D', 'E', 'Q', 'G', 'H', 'J', 'K']) {
      const book = directory([record(ordinary, code)])
      expect(book.asOf).toBe('2026-12-12T04:45:00.000Z')
      expect(book.items[0].nasdaqStatus).toEqual({ code, asOf: '2026-12-11' })
    }
    const summer = directory(
      [record(ordinary, 'H')],
      header,
      '0710202623:30',
      Date.parse('2026-07-12'),
    )
    expect(summer.asOf).toBe('2026-07-11T03:30:00.000Z')
    expect(summer.items[0].nasdaqStatus).toEqual({ code: 'H', asOf: '2026-07-10' })
  })
  it('拒绝同列未知值、非 Nasdaq 挂牌、错位表头和重复挂牌的状态，不取消报价资格', () => {
    const listed = record(ordinary, 'D')
    for (const code of ['N', ' ', '', 'Y', 'h', 'DD', 'N/D']) {
      expect(directory([record(ordinary, code)]).items[0].nasdaqStatus).toBeUndefined()
    }
    for (const market of ['N', 'A', 'Z', 'P', 'M', 'F', 'U']) {
      expect(
        directory([record(ordinary, 'D', 'TEST', market)]).items[0].nasdaqStatus,
      ).toBeUndefined()
    }
    expect(
      directory([listed], header.replace('Financial Status', 'Trade Status')).items[0].nasdaqStatus,
    ).toBeUndefined()
    expect(directory([listed, record(ordinary)]).items[0].nasdaqStatus).toBeUndefined()
    expect(reference(directory([listed]), 'Example Company')).toMatchObject({
      nasdaqStatus: { code: 'D' },
      quote: { price: 10 },
      referenceShares: { count: 500 },
    })
  })
})

const snapshot: DojoRow = {
  symbol: 'TEST',
  name: 'Example Company',
  company: 'Example Company',
  kind: 'stock',
  exchange: 'OQ',
  venue: 'NasdaqGM',
  currency: 'USD',
  price: 10,
  volume: 100,
  amount: 1000,
  totalShares: 500,
  marketCap: 5000,
  date: '2026-12-11',
  priorShares: [{ date: '2026-12-10', count: 450 }],
}
function reference(book: WorldBook, company: string) {
  return attachUSReferences(book, new Map([['TEST', { ...snapshot, company, name: company }]]), now)
    .items[0]
}
describe('美股历史编号与证券品种', () => {
  it('保留特殊证券的 stock 编号，按明确的存托、系列和结构化证券描述分类', () => {
    for (const [symbol, name, flag, category] of [
      ['TEST', 'Example Holdings, Inc. - Depositary Shares', 'preferred', '优先股及存托份额'],
      [
        'TEST$F',
        'Example Corporation Depositary shares, each representing a 1/4,000th ownership interest in a share of Fixed-to-Floating Rate Non-Cumulative',
        'preferred',
        '优先股及存托份额',
      ],
      ['TEST$F', 'Example Holdings Inc 6.95% Series F', 'preferred', '优先股及存托份额'],
      [
        'TEST',
        'Synthetic Fixed-Income Securities Inc 6.375% (STRATS) Cl A-1',
        'structured',
        '结构化证券',
      ],
      [
        'TEST',
        'Synthetic Fixed-Income Securities, Inc. Floating Rate Structured Repackaged Asset-Backed Trust Securities Certificates, Series 2006-3',
        'structured',
        '结构化证券',
      ],
      [
        'TEST',
        'Example ABS 3.50% Adjustable Corp Backed Tr Certs GS Cap I',
        'structured',
        '结构化证券',
      ],
      [
        'TEST',
        'Structured Products Corp 8.205% Corporate Backed Trust Securities (CorTS)',
        'structured',
        '结构化证券',
      ],
    ]) {
      const book = directory([record(name, 'N', symbol)])
      expect(book.items[0]).toMatchObject({
        id: 'NASDAQ:stock:' + symbol.replace('$', '_') + ':USD',
        kind: 'stock',
        symbol,
        category,
        usNonCommon: flag,
      })
      const applied = reference(book, name)
      expect(applied.referenceShares).toBeUndefined()
      expect(applied.quote).toBeUndefined()
      const old = {
        ...book.items[0],
        category: '股票',
        name: ordinary,
        referenceShares: { source: 'AlphaDojo' as const, date: '2026-12-11', count: 500 },
      }
      expect(calendarListing(old, 'public')).toBe(false)
      expect(filingListing(old, 'public')).toBe(false)
    }
  })
  it('期限、市政和黄金信托保留原交易日价格及历史资格，剔除普通股股本和市值', () => {
    for (const [base, suffix] of [
      ['Example Term Trust', 'Common Shares of Beneficial Interest'],
      ['Example Municipal Opportunities Trust', 'Shares of Beneficial Interest'],
      ['Example Municipal Income Opportunities Trust', 'Common Stock'],
      ['Example Municipal Trust', 'Common Stock'],
      ['Example Gold Trust', 'Shares of Beneficial Interest'],
    ]) {
      const book = directory([record(base + ' ' + suffix)])
      const priced = reference(book, base)
      expect(priced).toMatchObject({
        id: 'NASDAQ:stock:TEST:USD',
        kind: 'stock',
        usNonCommon: 'trust',
        category: '基金或信托证券',
        quote: { price: 10, volume: 100, turnover: 1000 },
      })
      expect(priced.quote?.marketCap).toBeUndefined()
      expect(priced.referenceShares).toBeUndefined()
      expect(supportsReferenceBars(priced)).toBe(true)
      expect(filingListing(priced, 'public')).toBe(false)
      const stale = {
        ...priced,
        quote: {
          ...priced.quote!,
          marketCap: 5000,
          price: 11,
          timestamp: '2026-12-11T20:00:00.000Z',
        },
        referenceShares: { source: 'AlphaDojo' as const, date: '2026-12-11', count: 500 },
      }
      expect(calendarListing(stale, 'public')).toBe(false)
      const old = { ...stale, category: '股票', name: ordinary }
      expect(calendarListing(old, 'public')).toBe(false)
      expect(filingListing(old, 'public')).toBe(false)
      const next = reference({ ...book, items: [stale] }, base)
      expect(next.quote?.price).toBe(11)
      expect(next.referenceShares).toBeUndefined()
      expect(next.quote?.marketCap).toBeUndefined()
      expect(stale.quote.marketCap).toBe(5000)
    }
  })
  it('拒绝按单独的信托、受益权、证券代码后缀、存托凭证或系列字样猜测品种', () => {
    for (const name of [
      'Example Trust Common Stock',
      'Example Real Estate Investment Trust Common Stock',
      'Example Bank and Trust Inc. Common Stock',
      'Example Common Shares of Beneficial Interest',
      'Example Municipal Savings Trust Common Stock',
      'Example Ltd. American Depositary Shares',
      'Example Corporation Global Depositary Shares',
      'Example Corporation - Series A Common Stock',
      'Example Corporation 6.95% Series A',
      'Synthetic Fixed-Income Securities Inc Common Stock',
    ])
      expect(directory([record(name, 'N', 'TEST$F')]).items[0].usNonCommon, name).toBeUndefined()
  })
})
