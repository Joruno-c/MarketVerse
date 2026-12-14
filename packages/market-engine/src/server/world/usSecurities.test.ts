import { describe, expect, it } from 'vitest'
import { supportsReferenceBars, type WorldBook, type WorldItem } from '@marketverse/shared'
import type { DojoRow } from './dojo'
import type { USFundIdentity } from './usFinance'
import { finishUSReferences } from './usSecurities'

const now = Date.parse('2026-12-13T12:00:00Z')
const listing = (symbol: string, category: string, name: string): WorldItem => ({
  id: 'NYSE:security:' + symbol.replace('$', '_') + ':USD',
  ref: symbol,
  symbol,
  name,
  exchange: 'NYSE',
  market: 'US',
  kind: 'security',
  currency: 'USD',
  category,
  sector: '其他证券',
})
const preferred = listing(
  'XYZ$D',
  '优先股及存托份额',
  'Example Group Inc. Depositary Shares, each representing a 1/1,000th interest in 6.375% Series DD Cumulative Preferred Stock',
)
const quote: DojoRow = {
  symbol: 'XYZ-PD',
  company: 'Example Group, Inc.',
  name: 'Example Group Inc 6.375% Dep Shs 1/1000 Cum Pfd Ser DD',
  exchange: 'N',
  venue: 'NYSE',
  kind: 'stock',
  currency: 'USD',
  price: 12,
  amount: 1200,
  volume: 100,
  marketCap: 1_200_000,
  totalShares: 100_000,
  date: '2026-12-11',
}
function match(item: WorldItem, diff: Partial<DojoRow> = {}, identity?: USFundIdentity) {
  const book: WorldBook = {
    items: [item],
    market: 'US',
    source: '测试',
    asOf: new Date(now).toISOString(),
    notes: [],
  }
  const code = item.symbol.replace('$', '-P')
  const data = new Map([[code, { ...quote, symbol: code, ...diff }]])
  return finishUSReferences(book, data, now, new Map(identity ? [[item.id, identity]] : []))
    .items[0]
}

describe('美股特殊品种只读参考价', () => {
  it('独立核对交易所代码与优先股系列，保留只读身份，不套用发行人市值', () => {
    const result = match(preferred)
    expect(result).toMatchObject({
      ...preferred,
      quote: {
        id: preferred.id,
        price: 12,
        mode: 'delayed',
        volume: 100,
        turnover: 1200,
        timestamp: '2026-12-11T00:00:00.000Z',
        source: 'AlphaDojo · 交易日参考价',
      },
    })
    expect(result.quote?.marketCap).toBeUndefined()
    expect(result.referenceShares).toBeUndefined()
    expect(supportsReferenceBars(result)).toBe(false)
    expect(preferred.quote).toBeUndefined()
    expect(match(result, { price: 44 })).toBe(result)
  })
  it('拒绝同发行人不同系列、票息、存托比例和累积属性及报价描述错配', () => {
    for (const name of [
      quote.name.replace('DD', 'D'),
      quote.name.replace('DD', 'DD-1'),
      quote.name.replace('DD', 'DD Series B'),
      quote.name.replace('6.375', '6.37'),
      quote.name.replace('1/1000', '1/100'),
      quote.name.replace('Cum', 'Non-Cum'),
      quote.name.replace('Pfd', 'Notes'),
      quote.name.replace('Group', 'Group Holdings'),
      quote.name.replace('Ser DD', ''),
      'Example Group Inc Common Stock',
    ])
      expect(match(preferred, { name }).quote, name).toBeUndefined()
  })
  it('拒绝错所、错币、错码、过期或未来、缺成交和主档冲突，不回退到普通股', () => {
    for (const change of [
      { symbol: 'XYZ' },
      { symbol: 'XYZ-PE' },
      { exchange: 'OQ' },
      { venue: 'NYSEArca' },
      { currency: 'EUR' },
      { date: '2026-12-10' },
      { date: '2026-12-14' },
      { listed: '2026-12-14' },
      { amount: undefined },
      { volume: -10 },
      { price: NaN },
      { company: 'Example Group LLC' },
      { company: undefined },
    ])
      expect(match(preferred, change).quote).toBeUndefined()
    for (const change of [
      { id: 'NYSE:security:XYZ:USD' },
      { ref: 'XYZ' },
      { isin: 'US0378331005' },
    ])
      expect(match({ ...preferred, ...change }).quote).toBeUndefined()
  })
  it('同一报价代码出现多个挂牌身份时拒绝补充，不改写共用行情表', () => {
    const data = new Map([[quote.symbol, quote]])
    const other = listing('XYZ-PD', '债务证券', 'Example Group Inc. Senior Notes')
    const result = finishUSReferences(
      {
        items: [preferred, other],
        market: 'US',
        source: '测试',
        asOf: new Date(now).toISOString(),
        notes: [],
      },
      data,
      now,
      new Map(),
    )
    expect(result.items).toEqual([preferred, other])
    expect(data.get(quote.symbol)).toBe(quote)
  })
  it('权证、组合单位和认购权须在挂牌名与报价描述中分别体现', () => {
    const warrant = listing('XYZW', '认股权证', 'Example Group Inc. - Warrants')
    const unit = listing('XYZU', '组合单位', 'Example Group Inc. - Unit')
    const rights = listing('XYZR', '认购权', 'Example Group Inc. - Rights')
    const w = { name: 'Example Group Inc C/Wts 30/01/2028 (To Pur Com)' }
    const u = { name: 'Example Group Inc Unit 1 Ord Cl A & 1/2 Wt' }
    const r = { name: 'Example Group Inc Ord USD0.0001 Cl A (Subs/Rts)' }
    expect(match(warrant, w).quote?.price).toBe(12)
    expect(match(unit, u).quote?.price).toBe(12)
    expect(match(rights, r).quote?.price).toBe(12)
    expect(match(warrant, u).quote).toBeUndefined()
    expect(match(unit, w).quote).toBeUndefined()
    expect(match(rights, { name: 'Example Group Inc Ord USD0.0001 Cl A' }).quote).toBeUndefined()
    expect(
      match({ ...warrant, name: 'Example Group Inc. - Tranche 2 Warrants' }, w).quote,
    ).toBeUndefined()
    for (const date of ['30/01/2025', '31/02/2029', '2025-01-30']) {
      expect(match(warrant, { name: w.name.replace('30/01/2028', date) }).quote).toBeUndefined()
    }
  })
  it('债务要求发行人、非零票息和未到期年份一致', () => {
    const item = listing('XYZN', '债务证券', 'Example Group Inc. - 9.250% Senior Notes due 2029')
    const title = 'Example Group Inc 9.25% Sr Nts 01/02/2029 USD25'
    expect(match(item, { name: title }).quote?.price).toBe(12)
    for (const name of [
      title.replace('9.25', '9.26'),
      title.replace('2029', '2028'),
      title.replace('9.25%', ''),
      title.replace('Sr', 'Sub'),
      title.replace('Nts', 'Pfd'),
    ])
      expect(match(item, { name }).quote).toBeUndefined()
  })
  it('封闭基金和有限合伙份额不能只看代码或发行人前缀', () => {
    const fund = listing('XYZ', '基金或信托证券', 'Example Group Inc. - Closed End Fund')
    const lp = listing(
      'XYL',
      '合伙份额',
      'Example Partners L.P. - Common Units Representing Limited Partnership Interests',
    )
    const company = 'Example Partners LP'
    expect(match(fund, { name: 'Example Group Inc.' }).quote?.price).toBe(12)
    expect(match(fund).quote).toBeUndefined()
    expect(match(lp, { name: company, company }).quote?.price).toBe(12)
    expect(match(lp, { name: company, company: 'Example Partners II LP' }).quote).toBeUndefined()
  })
})

describe('美国基金与交易所交易票据的身份', () => {
  const isin = 'US0378331005'
  const name = 'Example Short Term Bond ETF'
  const fund: WorldItem = {
    ...listing('XYZ', '交易所交易基金', name),
    id: 'NYSE:etf:XYZ:USD',
    kind: 'etf',
  }
  const row: Partial<DojoRow> = { kind: 'etf', name: '示例基金', company: 'Example Bond', isin }
  const identity = { name: 'Example Short Term Bond Index Fund ETF Shares', isin }
  it('仅允许同一产品名、同 ISIN 的 ETF 法律后缀差异，不删除策略、杠杆或类别词', () => {
    const result = match(fund, row, identity)
    expect(result).toMatchObject({ ...fund, isin, quote: { price: 12 } })
    expect(supportsReferenceBars(result)).toBe(true)
    for (const extra of ['Short', 'Long', 'Class A', '-2x', 'Active'])
      expect(
        match(fund, row, { name: identity.name.replace('Bond', extra + ' Bond'), isin }).quote,
      ).toBeUndefined()
    expect(match(fund, { ...row, isin: undefined }, identity).quote).toBeUndefined()
    expect(
      match(fund, { ...row, isin: 'US0378331006' }, { ...identity, isin: 'US0378331006' }).quote,
    ).toBeUndefined()
    expect(
      match(fund, { ...row, company: name }, { ...identity, isin: 'US5949181045' }).note,
    ).toContain('ISIN')
    expect(
      match(fund, { ...row, company: name }, { ...identity, isin: 'US5949181045' }).quote,
    ).toBeUndefined()
  })
  it('ETN 必须有两份有效相同 ISIN 和相同题名，保持只读', () => {
    const etn = listing('XYZ', '交易所交易票据', 'Example -3x Inverse Index ETN')
    const evidence = { name: etn.name, isin }
    const result = match(etn, row, evidence)
    expect(result).toMatchObject({ ...etn, quote: { price: 12 } })
    expect(supportsReferenceBars(result)).toBe(false)
    expect(match(etn, row).quote).toBeUndefined()
    expect(match(etn, row, { name: etn.name.replace('-', ''), isin }).quote).toBeUndefined()
    expect(match(etn, { ...row, isin: 'US5949181045' }, evidence).quote).toBeUndefined()
    expect(match(etn, { ...row, kind: 'stock' }, evidence).quote).toBeUndefined()
  })
})
