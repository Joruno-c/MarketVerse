import { it, describe, expect } from 'vitest'
import { supportsReferenceBars, type WorldBook, type WorldItem } from '@marketverse/shared'
import { attachUSReferences, attachFundReferences, attachCNReferences } from './referenceListings'
import { validIsin } from './usFinance'
import { mainlandAsset } from './mainland'
import type { DojoRow } from './dojo'

const now = Date.parse('2026-12-13T12:00:00Z')
const listing: WorldItem = {
  id: 'NASDAQ:stock:ABC.B:USD',
  ref: 'ABC.B',
  symbol: 'ABC.B',
  name: 'Example Class B Common Stock',
  exchange: 'NASDAQ',
  market: 'US',
  kind: 'stock',
  currency: 'USD',
  category: '股票',
  sector: '未分类',
}
const snapshot: DojoRow = {
  symbol: 'ABC-B',
  name: '示例公司',
  company: 'Example Inc.',
  kind: 'stock',
  exchange: 'OQ',
  venue: 'NasdaqGS',
  currency: 'USD',
  price: 55,
  previous: 50,
  change: 10,
  volume: 100,
  amount: 5100,
  totalShares: 500,
  marketCap: 27500,
  date: '2026-12-11',
  sector: 'Technology',
  industry: 'Example Industry',
}
const book = (item: WorldItem): WorldBook => ({
  items: [item],
  market: 'US',
  notes: [],
  source: '测试',
  asOf: new Date(now).toISOString(),
})
function stock(diff: Partial<DojoRow> = {}, item = listing) {
  return attachUSReferences(book(item), new Map([['ABC-B', { ...snapshot, ...diff }]]), now)
    .items[0]
}

describe('交易日参考价', () => {
  it('核对类别股、来源单位和日期，补充行业与中文搜索，不改变证券身份', () => {
    const i = stock()
    expect(i).toMatchObject({
      ...listing,
      sector: '信息技术',
      alias: '示例公司',
      industry: 'Example Industry',
    })
    expect(i.referenceShares).toEqual({ date: '2026-12-11', source: 'AlphaDojo', count: 500 })
    expect(stock({ marketCap: 27560 }).referenceShares).toBeUndefined()
    expect(stock({ totalShares: undefined }).referenceShares).toBeUndefined()
    expect(stock({ totalShares: 500.1 }).referenceShares).toBeUndefined()
    expect(i.quote).toEqual({
      id: i.id,
      mode: 'delayed',
      price: 55,
      source: 'AlphaDojo · 交易日参考价',
      timestamp: '2026-12-11T00:00:00.000Z',
      absoluteChange: 5,
      change: 10,
      marketCap: 27500,
      turnover: 5100,
      volume: 100,
    })
    expect(supportsReferenceBars(i)).toBe(true)
    expect(listing.quote).toBeUndefined()
    expect(stock({ amount: undefined, previous: undefined, totalShares: undefined }).quote).toEqual(
      {
        id: i.id,
        mode: 'delayed',
        price: 55,
        source: 'AlphaDojo · 交易日参考价',
        timestamp: i.quote!.timestamp,
      },
    )
  })
  it('拒绝名称前缀、跨交易所、跨股份类别、异币、过期日期、未收盘日和不一致的资产 ID', () => {
    for (const d of [
      { company: 'Example Technology Inc.' },
      { company: 'Example Class A Common Stock' },
      { company: undefined },
      { symbol: 'ABC-A' },
      { exchange: 'N' },
      { venue: 'NYSE' },
      { date: '2026-12-09' },
      { date: '2026-12-14' },
      { currency: 'CAD' },
      { kind: 'etf' as const },
    ]) {
      expect(stock(d)).toBe(listing)
    }
    expect(stock({}, { ...listing, id: 'NYSE:stock:ABC.B:USD' }).quote).toBeUndefined()
    expect(stock({}, { ...listing, ref: 'ABC.A' }).quote).toBeUndefined()
    expect(stock({}, { ...listing, currency: 'EUR' }).quote).toBeUndefined()
  })
  it('同一交易日早晚按美东区分，已知时点保留，前一交易日盘后可被更新', () => {
    const sample = {
      id: listing.id,
      mode: 'delayed' as const,
      source: 'EODHD · 公开样本',
      price: 52,
      timestamp: '2026-12-11T15:15:00Z',
    }
    expect(stock({}, { ...listing, quote: sample }).quote).toBe(sample)
    expect(
      stock({}, { ...listing, quote: { ...sample, timestamp: '2026-12-11T00:15:00Z' } }).quote
        ?.price,
    ).toBe(55)
  })
  it('仅允许身份明确的挂牌基金份额走只读路径', () => {
    const special: WorldItem = {
      ...listing,
      id: 'NASDAQ:security:FND:USD',
      symbol: 'FND',
      ref: 'FND',
      kind: 'security',
      name: 'Example Credit Fund Common Shares',
      category: '基金或信托证券',
    }
    const prices = new Map([
      ['FND', { ...snapshot, symbol: 'FND', company: 'Example Credit Fund' }],
    ])
    const row = attachUSReferences(book(special), prices, now).items[0]
    expect(row.quote?.price).toBe(55)
    expect(row.kind).toBe('security')
    expect(row.referenceShares).toBeUndefined()
    expect(supportsReferenceBars(row)).toBe(false)
    for (const category of ['优先股及存托份额', '债务证券', '认股权证', '合伙份额'])
      expect(
        attachUSReferences(book({ ...special, category }), prices, now).items[0].quote,
      ).toBeUndefined()
  })
  it('先等 ETF 主档再补价，ISIN 校验位正确才能代替名称，ISIN 冲突则保留空价', () => {
    const isin = 'US0378331005'
    expect(validIsin(isin)).toBe(true)
    expect(validIsin('US0378331006')).toBe(false)
    const fund: WorldItem = {
      ...listing,
      id: 'ARCA:etf:FUND:USD',
      symbol: 'FUND',
      ref: 'FUND',
      kind: 'etf',
      name: 'Test Example Market ETF',
      exchange: 'ARCA',
      sector: '指数基金',
      category: '交易所交易基金',
      isin,
    }
    const row: DojoRow = {
      ...snapshot,
      symbol: 'FUND',
      company: 'Example ETF Trust - Test Example Market ETF',
      exchange: 'AM',
      venue: 'NYSEArca',
      kind: 'etf',
    }
    const price = (r: DojoRow, i = fund) =>
      attachFundReferences(book(i), new Map([['FUND', r]]), now).items[0]
    expect(
      attachUSReferences(book(fund), new Map([['FUND', row]]), now).items[0].quote,
    ).toBeUndefined()
    expect(price(row).quote?.price).toBe(55)
    expect(price({ ...row, isin: 'US5949181045' }).quote).toBeUndefined()
    expect(price({ ...row, isin, company: undefined }).quote?.price).toBe(55)
    expect(price({ ...row, venue: 'Cboe US', isin }).quote).toBeUndefined()
    expect(
      price({ ...row, isin: 'US0378331006', company: undefined }, { ...fund, isin: 'US0378331006' })
        .quote,
    ).toBeUndefined()
  })
  it('沪深只为整批中断后的巨潮股票补价，交易所停牌或身份不符时不补价格', () => {
    const cn = mainlandAsset('sh', '600000', '示例公司')!
    const symbol = '600000.SS'
    const row = { ...snapshot, symbol, exchange: 'SH', venue: 'Shanghai', currency: 'CNY' }
    const apply = (i: WorldItem, d: Partial<DojoRow> = {}) => {
      const map = new Map([['600000', i]])
      attachCNReferences(map, new Map([[symbol, { ...row, ...d }]]), now)
      return map.get('600000')!
    }
    expect(apply({ ...cn, note: '当前批次没有有效价格' }).quote).toBeUndefined()
    const fallback = { ...cn, note: '巨潮公司目录 · 交易状态待核实' }
    expect(apply(fallback).quote?.price).toBe(55)
    expect(apply(cn).referenceShares?.count).toBe(500)
    expect(apply(cn, { name: '另一家示例公司' }).referenceShares).toBeUndefined()
    expect(apply(fallback, { name: '另一家示例公司' }).quote).toBeUndefined()
    expect(apply(fallback, { exchange: 'SZ' }).quote).toBeUndefined()
    expect(apply(fallback, { currency: 'USD' }).quote).toBeUndefined()
  })
})
