import { afterEach, describe, expect, it, vi } from 'vitest'
import type { WorldBook, WorldItem } from '@marketverse/shared'
import type { DojoRow } from './dojo'
import { usProvider } from './us'
import { reviewDigest } from './usBusinessEvidence'
import { finishUSReviews } from './usPriceReview'
import { finishUSReferences } from './usSecurities'
import { registeredIssuers } from './usRegistry'

const reviewed = vi.hoisted(() => new Map<string, string>())
vi.mock('./usSecurityEvidence', () => ({ securityReviews: reviewed }))
const preferred = vi.hoisted(() => new Map<string, string>())
vi.mock('./usPreferredEvidence', () => ({ preferredReviews: preferred }))
const now = Date.parse('2026-12-14T04:00Z')
const day = '2026-12-11'

function fixture() {
  // The exchange suffix deliberately differs from the legal series.
  const item: WorldItem = {
    market: 'US',
    id: 'NYSE:security:EXAM_D:USD',
    ref: 'EXAM$D',
    symbol: 'EXAM$D',
    name: 'Example Bank Depositary Shares, 1/400th of 5.25% Non-Cumulative Preferred Stock Series GG',
    exchange: 'NYSE',
    kind: 'security',
    sector: '其他证券',
    category: '优先股及存托份额',
    currency: 'USD',
  }
  const row: DojoRow = {
    symbol: 'EXAM-PD',
    name: 'Example Bank 5.25% Dep Shs 1/400 Pfd GG',
    company: 'Example Bank',
    shortName: 'Example Bank Depositary Shares',
    date: day,
    listed: '2021-02-02',
    currency: 'USD',
    kind: 'stock',
    exchange: 'N',
    venue: 'NYSE',
    price: 24,
    volume: 100,
    amount: 2400,
    marketCap: 4800000,
    totalShares: 200000,
  }
  const company = { cik: 1234, name: 'EXAMPLE BANK', exchange: 'NYSE' }
  const book: WorldBook = {
    market: 'US',
    source: '目录',
    notes: [],
    items: [item],
    asOf: day + 'T22:00:00Z',
  }
  const records = {
    exchange: new Map([[row.symbol, company]]),
    exchangeDay: '2026-12-10',
    fund: () => undefined,
  }
  const inputs = {
    remaining: new Map([[item.id, row]]),
    profiles: new Map(),
    funds: new Map(),
    issuers: new Map(),
    records,
  }
  reviewed.set(
    item.symbol,
    reviewDigest([
      item.id,
      item.name,
      item.category,
      row.symbol,
      row.exchange,
      row.venue,
      row.name,
      row.company,
      row.shortName,
      row.listed,
      company.cik,
      company.name,
    ]),
  )
  return {
    item,
    row,
    book,
    inputs,
    records,
    company,
    run: () => finishUSReviews(book, now, inputs),
  }
}

afterEach(() => {
  reviewed.clear()
  preferred.clear()
})

describe('美股只读证券的限期条款复核', () => {
  it('只存代码和不可互换的身份摘要', async () => {
    const { securityReviews } =
      await vi.importActual<typeof import('./usSecurityEvidence')>('./usSecurityEvidence')
    const { preferredReviews } =
      await vi.importActual<typeof import('./usPreferredEvidence')>('./usPreferredEvidence')
    expect(securityReviews.size).toBe(42)
    expect(preferredReviews.size).toBe(78)
    const merged = new Map([...securityReviews, ...preferredReviews])
    expect(merged.size).toBe(120)
    expect(new Set(merged.values()).size).toBe(merged.size)
    for (const [symbol, digest] of merged) {
      expect(symbol).toMatch(/^[A-Z]{1,6}(?:\$[A-Z]{1,2})?$/)
      expect(digest).toMatch(/^[a-f0-9]{32}$/)
    }
    // Conflicting stated rates, ambiguous numeric series and when-issued rows.
    for (const symbol of ['AGM$E', 'SPG$J', 'MS$I', 'FHN$H']) expect(merged.has(symbol)).toBe(false)
    expect(preferredReviews.get('BML$G')).not.toBe(preferredReviews.get('BML$H'))
  })

  it('补充的优先证券必须按本期成交单独报价，不取前收或反推现价', () => {
    const { item, row, run, book, records } = fixture()
    preferred.set(item.symbol, reviewed.get(item.symbol)!)
    reviewed.clear()
    row.previous = 25
    row.change = -4
    const result = run().items[0]
    expect(result.kind).toBe('security')
    expect(result.quote?.price).toBe(24)
    expect(result.quote?.marketCap).toBeUndefined()
    expect(result.referenceShares).toBeUndefined()
    row.change = 4
    expect(run()).toBe(book)
    row.change = undefined
    row.amount = 2250 // Within the legacy 10% bound but outside the narrower 5% bound.
    expect(run()).toBe(book)
    row.amount = 2400
    expect(run().items[0].quote?.price).toBe(24)
    row.previous = 0
    expect(run()).toBe(book)
    row.previous = 25
    records.exchangeDay = '2026-12-14' // The fixture is still Dec 13 in New York.
    expect(run()).toBe(book)
    records.exchangeDay = day
    row.name = row.name.replace('GG', 'HH')
    expect(run()).toBe(book)
  })

  it('即使重新登记摘要，也不放过发行人、短名及类别不一致的候选', () => {
    const v = fixture()
    const { row, item, company, book, run } = v
    reviewed.clear()
    row.previous = 24
    const sign = () => {
      preferred.set(
        item.symbol,
        reviewDigest([
          item.id,
          item.name,
          item.category,
          row.symbol,
          row.exchange,
          row.venue,
          row.name,
          row.company,
          row.shortName,
          row.listed,
          company.cik,
          company.name,
        ]),
      )
      return run()
    }
    company.name = 'EXAMPLE BANK /DE/'
    expect(sign().items[0].quote?.volume).toBe(100)
    company.name = 'EXAMPLE BANK HOLDINGS'
    expect(sign()).toBe(book)
    company.name = 'EXAMPLE BANK'
    row.shortName = 'Another Bank'
    expect(sign()).toBe(book)
    row.shortName = 'Example Bank'
    item.name = 'Example Bankers Depositary Shares'
    expect(sign()).toBe(book)
    item.name = 'Example Bank Depositary Shares'
    item.category = '债务证券'
    expect(sign()).toBe(book)
  })

  it('仅使用本证券当日原值，保留只读编号，不出股本、市值和日线', async () => {
    const { item, row, run } = fixture()
    row.price = 25
    row.amount = 2500
    const result = run()
    const next = result.items[0]
    expect(next).toMatchObject({
      ...item,
      quote: {
        id: item.id,
        price: 25,
        volume: 100,
        turnover: 2500,
        timestamp: day + 'T00:00:00.000Z',
        source: 'AlphaDojo · 交易日参考价',
      },
    })
    expect(item.quote).toBeUndefined()
    expect(next.referenceShares).toBeUndefined()
    expect(next.quote?.marketCap).toBeUndefined()
    expect(row.totalShares).toBe(200000)
    expect(result.notes).toHaveLength(1)
    const request = vi.fn<typeof fetch>()
    await expect(usProvider.history!(next, { now, request })).rejects.toMatchObject({
      code: 'unsupported',
    })
    expect(request).not.toHaveBeenCalled()
  })

  it('即使代码相同，任一身份、条款或来源异常仍留空', () => {
    const reject: ((v: ReturnType<typeof fixture>) => void)[] = [
      (v) => v.inputs.remaining.clear(),
      (v) => v.records.exchange.clear(),
      (v) => (v.records.exchangeDay = '2026-11-20'),
      (v) => v.company.cik++,
      (v) => (v.company.name += ' INC'),
      (v) => (v.company.exchange = 'NASDAQ'),
      (v) => (v.item.name = v.item.name.replace('1/400', '1/40')),
      (v) => (v.item.name = v.item.name.replace('GG', 'D')),
      (v) => (v.item.name = v.item.name.replace('Non-', '')),
      (v) => (v.item.category = '债务证券'),
      (v) => (v.item.kind = 'stock'),
      (v) => (v.item.exchange = 'NASDAQ'),
      (v) => (v.item.ref = 'EXAM'),
      (v) => (v.item.currency = 'HKD'),
      (v) => (v.item.nasdaqStatus = { code: 'D', asOf: day }),
      (v) => (v.item.note = '条款冲突'),
      (v) => (v.item.isin = 'US0378331005'),
      (v) => (v.item.referenceShares = { date: day, source: 'AlphaDojo', count: 10 }),
      (v) => (v.row.name = v.row.name.replace('5.25', '5.125')),
      (v) => (v.row.company = 'Example Bank Holding Co.'),
      (v) => (v.row.shortName += ' CC'),
      (v) => (v.row.listed = '2021-02-03'),
      (v) => (v.row.venue = 'NasdaqGM'),
      (v) => (v.row.symbol = 'EXAM-PG'),
      (v) => (v.row.kind = 'etf'),
      (v) => (v.row.isin = 'US0378331005'),
      (v) => (v.row.date = '2026-12-10'),
      (v) => (v.row.price = NaN),
      (v) => (v.row.volume = 0),
      (v) => (v.row.amount = 100),
      (v) => (v.book.partial = true),
      (v) => (v.book.asOf = '2026-12-10T22:00Z'),
      () => reviewed.clear(),
    ]
    for (const change of reject) {
      const v = fixture()
      change(v)
      expect(v.run(), String(change)).toBe(v.book)
    }
  })

  it('到期后即使最新挂牌与交易日一致也不再采用', () => {
    const { book, row, inputs, records } = fixture()
    const next = Date.parse('2027-01-01T14:00Z')
    row.date = '2026-12-31'
    book.asOf = '2026-12-31T23:00Z'
    records.exchangeDay = row.date
    expect(
      finishUSReviews(book, Date.parse('2027-01-01T04:00Z'), inputs).items[0].quote,
    ).toBeDefined()
    expect(finishUSReviews(book, next, inputs)).toBe(book)
  })

  it('已报价、登记有重复或代码转换冲突均不能借助摘要覆盖', () => {
    const { item, row, book, inputs, run, records } = fixture()
    const priced = run().items[0]
    expect(priced.quote).toBeDefined()
    book.items = [priced]
    expect(run()).toBe(book)
    book.items = [item]
    const saved = records.exchange
    records.exchange = registeredIssuers(
      JSON.stringify({
        fields: ['cik', 'name', 'ticker', 'exchange'],
        data: [
          [1234, 'EXAMPLE BANK', 'EXAM-PD', 'NYSE'],
          [1234, 'EXAMPLE BANK', 'EXAM-PD', 'NYSE'],
        ],
      }),
    )
    expect(run()).toBe(book)
    records.exchange = saved
    inputs.remaining.clear()
    const collision = {
      ...item,
      id: 'NYSE:security:EXAM-PD:USD',
      symbol: 'EXAM-PD',
      ref: 'EXAM-PD',
    }
    finishUSReferences(
      { ...book, items: [item, collision] },
      new Map([[row.symbol, row]]),
      now,
      new Map(),
      inputs.remaining,
    )
    expect(inputs.remaining.size).toBe(0)
    expect(run()).toBe(book)
  })
})
