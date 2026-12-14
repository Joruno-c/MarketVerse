import { describe, expect, it } from 'vitest'
import {
  calendarListing,
  filingListing,
  supportsReferenceBars,
  type WorldBook,
  type WorldItem,
} from '@marketverse/shared'
import { usIndustries, type USIssuerNames } from './usIndustry'
import { issuerIndustries } from './usIssuerIndustries'
import { registeredIssuers } from './usRegistry'

const now = Date.parse('2026-12-14T11:00:00Z')
const cases = [
  ['XYZW', '认股权证', '- Warrants'],
  ['XYZU', '组合单位', '- Units'],
  ['XYZR', '认购权', '- Right'],
  ['XYZG', '债务证券', '6.75% Senior Notes Due 2031'],
  ['XYZ$B', '优先股及存托份额', 'Depositary Shares representing Preferred Stock Series B'],
] as const
function fixture(
  name = 'Example Systems Corporation',
  industry = 'Services-Prepackaged Software',
  sic = '7372',
) {
  const company = name.replace('Corporation', 'Corp').toUpperCase()
  const stock: WorldItem = {
    market: 'US',
    symbol: 'XYZ',
    ref: 'XYZ',
    kind: 'stock',
    currency: 'USD',
    exchange: 'NYSE',
    name: name + ' Class A Common Stock',
    id: 'NYSE:stock:XYZ:USD',
    category: '股票',
    sector: '未分类',
  }
  const list = cases.map(([symbol, category, term]): WorldItem => ({
    ...stock,
    id: 'NYSE:security:' + symbol.replace('$', '_') + ':USD',
    symbol,
    ref: symbol,
    kind: 'security',
    category,
    sector: '其他证券',
    name: name + ' ' + term,
  }))
  const names = new Map<string, USIssuerNames>()
  const csv = [
    'Ticker,Issuer Name,SEC Company Name,Exchange,Market Tier,Sector,Industry (SIC Description),SIC Code',
    ['XYZ', stock.name, company, 'NYSE', '', '', industry, sic].join(','),
  ].join('\n')
  const { items } = usIndustries([stock, ...list], csv, names)
  const book: WorldBook = {
    market: 'US',
    source: 'Nasdaq Trader + AlphaDojo',
    referenceBars: true,
    items,
    asOf: '2026-12-14T10:00:00Z',
    notes: [],
  }
  const exchange = registeredIssuers(
    JSON.stringify({
      fields: ['cik', 'name', 'ticker', 'exchange'],
      data: items.map((item) => [1234, company, item.symbol.replace('$', '-P'), 'NYSE']),
    }),
  )
  const records = { exchange, exchangeDay: '2026-12-08' }
  const read = () => issuerIndustries(book, names, records, now)
  return { book, stock: items[0], security: items[1], names, exchange, records, read }
}

describe('同发行人证券的行业信息只用于查阅', () => {
  it('五类证券均核对来源和行业原文，保留原价、证券身份和只读边界', () => {
    const { book, read, stock, security, names, records } = fixture()
    security.quote = {
      id: security.id,
      mode: 'delayed',
      timestamp: '2026-12-11T00:00:00Z',
      source: '测试快照',
      price: 2,
    }
    const before = structuredClone(book)
    const result = read()
    expect(book).toEqual(before)
    expect(result.items[0]).toBe(stock)
    expect(result.items[1].quote).toBe(security.quote)
    expect(result.notes.at(-1)).toContain('5 项')
    for (const [index, item] of result.items.slice(1).entries()) {
      const { industry, usBusiness, ...existing } = item
      expect(existing).toEqual(book.items[index + 1])
      expect(industry).toBe('Services-Prepackaged Software · SIC 7372')
      expect(usBusiness).toEqual({
        source: 'profiles',
        asOf: '2026-12-08',
        detail: '发行人行业 · 成品软件',
        cik: 1234,
        href: 'https://www.sec.gov/edgar/browse/?CIK=0000001234',
      })
      expect(item.referenceShares).toBeUndefined()
      expect(supportsReferenceBars(item)).toBe(false)
      expect(filingListing(item, 'public')).toBe(false)
      expect(calendarListing(item, 'public')).toBe(false)
    }
    expect(issuerIndustries(result, names, records, now)).toBe(result)
  })
  it('并购载体和候选标的的 SIC 不混用，行业代码和描述必须成对', () => {
    const a = fixture('Example Acquisition Corporation')
    expect(a.read()).toBe(a.book)
    const b = fixture('Example Acquisition Corporation', 'Blank Checks', '6770')
    expect(b.read().items[1].usBusiness?.detail).toBe('发行人行业 · 空白支票公司')
    const c = fixture('Example Trust', 'Blank Checks', '6798')
    expect(c.read()).toBe(c.book)
    const d = fixture('Example Trust', 'Real Estate Investment Trusts', '6798')
    expect(d.read().items[4].usBusiness?.detail).toBe('发行人行业 · 房地产投资信托')
  })
  it('没有同日有效公开目录、唯一普通股、对应发行人全名或独立挂牌资料时跳过', () => {
    const reject: ((x: ReturnType<typeof fixture>) => void)[] = [
      (x) => {
        x.book.market = 'HK'
      },
      (x) => {
        x.book.partial = true
      },
      (x) => {
        x.book.source = '文件'
      },
      (x) => {
        x.book.referenceBars = false
      },
      (x) => {
        x.book.asOf = '2026-12-15T00:00:00Z'
      },
      (x) => {
        x.book.asOf = '2026-11-28T00:00:00Z'
      },
      (x) => {
        x.records.exchangeDay = '2026-12-15'
      },
      (x) => {
        x.records.exchangeDay = '2026-11-30'
      },
      (x) => {
        x.records.exchangeDay = '2026-11-31'
      },
      (x) => {
        x.names.clear()
      },
      (x) => {
        x.names.get(x.stock.id)!.listing = 'Example Systems Corp'
      },
      (x) => {
        x.names.get(x.stock.id)!.company = 'Other Corp'
      },
      (x) => {
        x.stock.nasdaqStatus = { code: 'D', asOf: '2026-12-14' }
      },
      (x) => {
        x.stock.category = '美国存托凭证'
      },
      (x) => {
        x.stock.usNonCommon = 'trust'
      },
      (x) => {
        x.stock.industry = 'Other'
      },
      (x) => {
        x.stock.exchange = 'NASDAQ'
      },
      (x) => {
        x.exchange.delete('XYZ')
      },
      (x) => {
        x.exchange.get('XYZ')!.cik = 23
      },
      (x) => {
        x.exchange.get('XYZ')!.name = 'Other Corp'
      },
      (x) => {
        x.exchange.get('XYZ')!.exchange = 'NASDAQ'
      },
      (x) => {
        x.book.items.push({
          ...x.stock,
          symbol: 'XYZ.B',
          ref: 'XYZ.B',
          id: 'NYSE:stock:XYZ.B:USD',
          name: x.stock.name.replace('Class A', 'Class B'),
        })
      },
      (x) => {
        x.book.items.push({
          ...x.stock,
          symbol: 'XYZB',
          ref: 'XYZB',
          id: 'NYSE:stock:XYZB:USD',
          name: 'Other Common Stock',
        })
        x.exchange.set('XYZB', { ...x.exchange.get('XYZ')! })
      },
    ]
    for (const change of reject) {
      const x = fixture()
      change(x)
      expect(x.read(), String(change)).toBe(x.book)
    }
  })
  it('独立阻止子公司、多义代码、类别冲突和既有行业覆盖，不连带影响其余证券', () => {
    const reject: ((x: ReturnType<typeof fixture>) => void)[] = [
      (x) => {
        x.security.name = 'Example Systems Corporation Finance LLC - Warrants'
      },
      (x) => {
        x.security.name = 'Example Systems Corporation II - Warrant'
      },
      (x) => {
        x.security.name = 'Example Systems Corp - Warrants'
      },
      (x) => {
        x.security.exchange = 'NASDAQ'
      },
      (x) => {
        x.security.category = '组合单位'
      },
      (x) => {
        x.security.id = x.stock.id
      },
      (x) => {
        x.security.ref = x.stock.symbol
      },
      (x) => {
        x.security.currency = 'HKD'
      },
      (x) => {
        x.security.note = '待核'
      },
      (x) => {
        x.security.nasdaqStatus = { code: 'E', asOf: '2026-12-14' }
      },
      (x) => {
        x.security.industry = '保留'
      },
      (x) => {
        x.security.usBusiness = { source: 'registry', asOf: '2026-12-08', detail: '原有行业' }
      },
      (x) => {
        x.security.referenceShares = { source: 'AlphaDojo', date: '2026-12-11', count: 100 }
      },
      (x) => {
        x.exchange.delete('XYZW')
      },
      (x) => {
        x.exchange.get('XYZW')!.name = 'Other Corp'
      },
      (x) => {
        x.exchange.get('XYZW')!.cik = 25
      },
      (x) => {
        x.book.items.push({ ...x.security })
      },
    ]
    for (const change of reject) {
      const x = fixture()
      change(x)
      const result = x.read()
      expect(result.items[1], String(change)).toBe(x.security)
      expect(result.items[2].usBusiness?.cik).toBe(1234)
    }
  })
})
