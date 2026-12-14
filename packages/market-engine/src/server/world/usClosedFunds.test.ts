import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  calendarListing,
  filingListing,
  supportsReferenceBars,
  type WorldBook,
  type WorldItem,
} from '@marketverse/shared'
import { classifyUS } from './usBusiness'
import { reviewDigest } from './usBusinessEvidence'
import { finishUSReviews } from './usPriceReview'
import { finishUSReferences } from './usSecurities'
import type { DojoRow } from './dojo'

const fund = vi.hoisted(() => new Map<string, { digest: string; detail: string }>())
const prices = vi.hoisted(() => new Map<string, string>())
vi.mock('./usClosedFunds', () => ({ closedFunds: fund, closedFundPrices: prices }))
const now = Date.parse('2026-12-14T10:35Z')
const category = '基金或信托证券'

function fixture() {
  const item: WorldItem = {
    id: 'NYSE:security:EXFD:USD',
    symbol: 'EXFD',
    ref: 'EXFD',
    market: 'US',
    kind: 'security',
    exchange: 'NYSE',
    currency: 'USD',
    sector: '其他证券',
    category: '债务证券',
    name: 'Example Bond Trust Common Shares of Beneficial Interest',
  }
  const issuer = { cik: 123, exchange: 'NYSE', name: 'EXAMPLE BOND TRUST' }
  const row: DojoRow = {
    symbol: item.symbol,
    name: 'Example Bond Trust',
    company: 'Example Bond Trust',
    shortName: 'Example Bond Trust',
    date: '2026-12-11',
    listed: '2001-05-01',
    exchange: 'N',
    venue: 'NYSE',
    currency: 'USD',
    kind: 'stock',
    price: 12,
    volume: 100,
    amount: 1200,
    previous: 10,
    change: 20,
    totalShares: 1000,
    marketCap: 12000,
  }
  const book: WorldBook = {
    market: 'US',
    source: '目录',
    asOf: '2026-12-14T08:01Z',
    items: [item],
    notes: [],
  }
  const registry = new Map([[item.symbol, issuer]])
  const sources = {
    registry,
    issuers: new Map(),
    profiles: new Map(),
    data: new Map([[item.symbol, row]]),
  }
  const records = { exchange: registry, exchangeDay: '2026-12-08', fund: () => undefined }
  fund.set(item.symbol, {
    detail: '债券类封闭式基金',
    digest: reviewDigest([
      item.id,
      item.name,
      item.category,
      issuer.cik,
      issuer.name,
      issuer.exchange,
    ]),
  })
  prices.set(
    item.symbol,
    reviewDigest([
      item.id,
      item.name,
      category,
      row.symbol,
      row.exchange,
      row.venue,
      row.name,
      row.company,
      row.shortName,
      row.listed,
      issuer.cik,
      issuer.name,
    ]),
  )
  function run() {
    const remaining = new Map<string, DojoRow>()
    const complete = finishUSReferences(book, sources.data, now, new Map(), remaining)
    const labeled = classifyUS(complete, now, sources)
    return finishUSReviews(labeled, now, { ...sources, remaining, records, funds: new Map() })
      .items[0]
  }
  return { item, issuer, row, book, registry, records, run }
}
afterEach(() => {
  fund.clear()
  prices.clear()
})
describe('封闭式基金与同一发行人的其他证券', () => {
  it('分类和价格使用独立的身份摘要', async () => {
    const { closedFunds, closedFundPrices } =
      await vi.importActual<typeof import('./usClosedFunds')>('./usClosedFunds')
    expect(closedFunds.size).toBe(41)
    expect(closedFundPrices.size).toBe(28)
    const digests = [...closedFunds.values()]
      .map((e) => e.digest)
      .concat([...closedFundPrices.values()])
    expect(new Set(digests).size).toBe(digests.length)
    for (const k of closedFundPrices.keys()) expect(closedFunds.has(k)).toBe(true)
  })
  it('债券基金普通份额保留原只读编号，只用当日价量', () => {
    const { item, row, run } = fixture()
    const i = run()
    expect(i).toMatchObject({
      id: item.id,
      kind: 'security',
      category,
      industry: '债券类封闭式基金',
      usBusiness: { source: 'registry', cik: 123, asOf: '2026-12-14' },
      quote: { price: 12, volume: 100, turnover: 1200 },
    })
    expect(item.category).toBe('债务证券')
    expect(i.referenceShares).toBeUndefined()
    expect(i.quote?.marketCap).toBeUndefined()
    expect(
      calendarListing(i, 'public') || filingListing(i, 'public') || supportsReferenceBars(i),
    ).toBe(false)
    row.price = 11
    row.change = 10
    row.amount = 1100
    expect(run().quote?.price).toBe(11)
    prices.clear()
    expect(run()).toMatchObject({ category })
    expect(run().quote).toBeUndefined()
  })
  it('整表缺失、证券条款变更、重号或登记冲突时不改分类与价格', () => {
    const cases: ((x: ReturnType<typeof fixture>) => void)[] = [
      (x) => x.registry.clear(),
      (x) => x.issuer.cik++,
      (x) => (x.issuer.exchange = 'NASDAQ'),
      (x) => (x.item.name += ' 5% Notes due 2030'),
      (x) => (x.item.category = '优先股及存托份额'),
      (x) => x.book.items.push({ ...x.item }),
      (x) => (x.book.partial = true),
      (x) => (x.book.asOf = '2026-12-10T22:00Z'),
      () => fund.clear(),
    ]
    for (const change of cases) {
      const x = fixture()
      change(x)
      expect(x.run(), String(change)).toBe(x.item)
    }
  })
  it('独立价量和日期核验失败时保留已核实的基金品种', () => {
    const cases: ((x: ReturnType<typeof fixture>) => void)[] = [
      (x) => (x.row.date = '2026-12-10'),
      (x) => (x.row.volume = 0),
      (x) => (x.row.amount = 1120),
      (x) => (x.row.change = -20),
      (x) => (x.row.previous = 0),
      (x) => (x.row.shortName += ' II'),
      (x) => (x.row.name += ' Preferred'),
      (x) => (x.row.company += ' Series A'),
      (x) => (x.records.exchangeDay = '2026-12-15'),
      (x) => (x.row.currency = 'CNY'),
    ]
    for (const change of cases) {
      const x = fixture()
      change(x)
      const next = x.run()
      expect(next.category, String(change)).toBe(category)
      expect(next.quote, String(change)).toBeUndefined()
    }
  })
})
