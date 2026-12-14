import { describe, expect, it, vi } from 'vitest'
import {
  calendarListing,
  matchesInstrument,
  supportsReferenceBars,
  type WorldItem,
} from '@marketverse/shared'
import { asiaHistory } from './asia'
import type { DojoRow } from './dojo'
import { applyHkDojo } from './hkDojo'
import { hkCompanies, readHkCompanies } from './asiaIndustry'

const day = '2026-12-11'
const ref = '03123'
const listing: WorldItem = {
  id: 'HKEX:etf:3123.HK:HKD',
  ref,
  symbol: '3123.HK',
  name: 'Example 20+ Year Bond ETF (HKD)',
  market: 'HK',
  exchange: 'HKEX',
  kind: 'etf',
  category: 'ETF',
  currency: 'HKD',
  sector: '指数基金',
  isin: 'HK0000000007',
}
const fund: DojoRow = {
  symbol: listing.symbol,
  company: 'Example ETF Series II - Example 20+ Year Bond ETF',
  name: '示例长债',
  date: day,
  price: 10,
  volume: 20,
  amount: 200,
  exchange: 'hk',
  venue: 'HKSE',
  kind: 'etf',
  currency: 'HKD',
}
const data = (row: DojoRow) => new Map([[row.symbol, row]])
const report = (name: string, sector = '房地产', code = ref, date = '2026-06') => ({
  date,
  tags: new Map([[code, { name, sector, industry: '已核实细分行业' }]]),
})

describe('港股柜台和基金完整名称', () => {
  const join = (row: DojoRow, item = listing) =>
    applyHkDojo(new Map([[item.ref!, item]]), data(row)).priced

  it('accepts one legal umbrella prefix and a matching trading currency only', () => {
    for (const suffix of ['-HKD', ' HKD', ' (HKD)', '']) {
      expect(join(fund, { ...listing, name: 'EXAMPLE 20+ Year Bond ETF' + suffix })).toBe(1)
    }
    expect(
      join({ ...fund, company: 'Example 20+ Year Bond ETF' }, { ...listing, name: fund.company! }),
    ).toBe(1)
    expect(
      join(
        { ...fund, company: 'Example Limited Asset Management - EL Test Fund ETF' },
        { ...listing, name: 'EL Test Fund ETF' },
      ),
    ).toBe(0)
    expect(
      join(
        {
          ...fund,
          company:
            'Example Test Capital Corporation Hong Kong Asset Management - ETCC Test Fund ETF',
        },
        { ...listing, name: 'ETCC Test Fund ETF' },
      ),
    ).toBe(1)
  })
  it('keeps the full benchmark title and manager when resolving a missing Index or ETF suffix', () => {
    const index = { ...listing, name: 'iShares Core CSI 300 ETF' }
    const title = 'iShares Asia Trust - iShares Core CSI 300 Index ETF'
    expect(join({ ...fund, company: title }, index)).toBe(1)
    for (const company of [
      title.replace('300', '500'),
      title.replace('Core ', ''),
      title.replace('Index', 'ESG Index'),
      title.replace('ETF', 'ETF USD'),
      title.replace('iShares Asia', 'Other'),
    ]) {
      expect(join({ ...fund, company }, index)).toBe(0)
    }
    const manager = { ...listing, name: 'Global X Example Theme' }
    expect(
      join({ ...fund, company: 'Global X ETF Series - Global X Example Theme ETF' }, manager),
    ).toBe(1)
    expect(
      join(
        { ...fund, company: 'Global X ETF Series - Global X Example Theme Active ETF' },
        manager,
      ),
    ).toBe(0)
  })
  it('keeps numbers, signs, share classes, manager names and inverse products distinct', () => {
    for (const company of [
      'Example ETF Series II - Example 20 Year Bond ETF',
      'Example ETF Series II - Example 20+ Year Bond ETF Class B',
      'Example ETF Series II - Example 20+ Year Bond ETF USD',
      'Example ETF Series II - Example 20+ Year Bond ETF Hedged',
      'Example ETF Series II - Example 20+ Year Bond ETF - Example 20+ Year Bond ETF',
      'Other ETF Series - Example 20+ Year Bond ETF',
      'Example Ordinary Stock - Example 20+ Year Bond ETF',
    ])
      expect(join({ ...fund, company })).toBe(0)
    const leveraged = 'Example Daily (-2x) Inverse Product'
    expect(
      join(
        { ...fund, company: 'Example Leveraged and Inverse Series - ' + leveraged },
        { ...listing, name: leveraged },
      ),
    ).toBe(1)
    expect(
      join({ ...fund, company: leveraged.replace('-2x', '2x') }, { ...listing, name: leveraged }),
    ).toBe(0)
  })
  it('does not override an ISIN, currency, identity or counter mismatch', () => {
    for (const change of [
      { name: '示例长债-R' },
      { name: '示例长债-U' },
      { currency: 'USD' },
      { isin: 'HK0000000015' },
    ]) {
      expect(join({ ...fund, ...change })).toBe(0)
    }
    for (const change of [
      { isin: undefined },
      { isin: 'HK0000000000' },
      { ref: '03124' },
      { id: 'HKEX:stock:3123.HK:HKD' },
    ]) {
      expect(join(fund, { ...listing, ...change })).toBe(0)
    }
    const cny = {
      ...listing,
      id: 'HKEX:etf:83123.HK:CNY',
      symbol: '83123.HK',
      ref: '83123',
      currency: 'CNY' as const,
    }
    const other = { ...fund, symbol: cny.symbol, currency: cny.currency, name: '示例长债-R' }
    expect(join(other, cny)).toBe(0)
    const items = new Map([[cny.ref, { ...cny, name: 'Example 20+ Year Bond ETF CNY' }]])
    expect(applyHkDojo(items, data(other)).priced).toBe(1)
    const priced = items.get(cny.ref)!
    expect(priced.quote?.price).toBe(10)
    expect(priced.quote?.volume).toBeUndefined()
    expect(priced.quote?.turnover).toBeUndefined()
    expect(priced.note).toContain('数量单位未核实')
  })
  it('requires an exact independent Chinese name before expanding a Hang Seng abbreviation', () => {
    const short = { ...listing, name: 'Example HS Tech', alias: '示例恒生科技' }
    const row = {
      ...fund,
      name: short.alias,
      company: 'Example ETF Series - Example Hang Seng TECH Index ETF',
    }
    expect(join(row, short)).toBe(1)
    expect(join({ ...row, name: '示例恒生' }, short)).toBe(0)
    expect(
      join(
        { ...row, company: 'Example ETF Series - Example Hang Seng Tech Covered Call Index ETF' },
        short,
      ),
    ).toBe(0)
  })
})

describe('香港房地产信托', () => {
  const trust: WorldItem = {
    ...listing,
    id: 'HKEX:security:3123.HK:HKD',
    kind: 'security',
    category: 'REIT',
    sector: '房地产',
    name: 'Example Real Estate Investment Trust',
  }
  const row: DojoRow = {
    ...fund,
    name: '示例房托',
    company: trust.name,
    sector: 'Real Estate',
    industry: 'REIT - Office',
  }

  it('keeps a confirmed trust read-only with its original ID and no stock share reference', async () => {
    const items = new Map([[ref, trust]])
    expect(applyHkDojo(items, data(row), report(row.name))).toMatchObject({
      priced: 1,
      trusts: 1,
      funds: 0,
    })
    const priced = items.get(ref)!
    expect(priced).toMatchObject({
      id: trust.id,
      kind: 'security',
      category: 'REIT',
      alias: row.name,
      quote: { id: trust.id, price: 10 },
    })
    expect(priced.referenceShares).toBeUndefined()
    expect(priced.quote?.volume).toBeUndefined()
    expect(priced.quote?.turnover).toBeUndefined()
    expect(priced.note).toContain('数量单位未核实')
    expect(supportsReferenceBars(priced)).toBe(false)
    expect(calendarListing(priced, 'public')).toBe(false)
    const request = vi.fn<typeof fetch>()
    await expect(asiaHistory(priced, { request, now: Date.parse(day) })).rejects.toThrow()
    expect(request).not.toHaveBeenCalled()
    expect(applyHkDojo(items, data({ ...row, price: 20 }), report(row.name)).priced).toBe(0)
  })
  it('rejects lost corroboration, stale records and contradictions even with a matching name', () => {
    const join = (source: DojoRow, r?: ReturnType<typeof report>) =>
      applyHkDojo(new Map([[ref, trust]]), data(source), r).priced
    for (const r of [
      undefined,
      report('原示例房托'),
      report(row.name, '金融'),
      report(row.name, '房地产', '003123'),
      report(row.name, '房地产', ref, '2024-12'),
    ]) {
      expect(join(row, r)).toBe(0)
    }
    for (const change of [
      { company: 'Example 2 Real Estate Investment Trust' },
      { industry: undefined },
      { isin: 'HK0000000015' },
      { currency: 'CNY' },
    ]) {
      expect(join({ ...row, ...change }, report(row.name))).toBe(0)
    }
  })
})

describe('国证与港元主柜台补充目录', () => {
  const row: DojoRow = {
    ...fund,
    symbol: '0856.HK',
    kind: 'stock',
    name: '示例科技-W',
    company: 'Example Technology Limited',
    industry: 'Semiconductors',
    sector: 'Technology',
    marketCap: 10000,
    totalShares: 1000,
  }
  const code = '00856'
  const local = report(row.name, '信息技术', code)
  const check = { latest: day, reserved: new Set<string>() }

  it('keeps CNY counter values separate from the HKD stock with the same ISIN', () => {
    const company: WorldItem = {
      ...listing,
      id: 'HKEX:stock:0856.HK:HKD',
      symbol: row.symbol,
      ref: code,
      name: row.company!,
      kind: 'stock',
      category: '股票',
      sector: '信息技术',
    }
    const counter: WorldItem = {
      ...company,
      id: 'HKEX:stock:80856.HK:CNY',
      symbol: '80856.HK',
      ref: '80856',
      currency: 'CNY',
    }
    const items = new Map([
      [code, company],
      ['80856', counter],
    ])
    const sources = data(row)
    sources.set(counter.symbol, {
      ...row,
      symbol: counter.symbol,
      name: '示例科技-WR',
      currency: 'CNY',
      price: 9,
      amount: 180,
      marketCap: 9000,
    })
    expect(applyHkDojo(items, sources, local, check)).toMatchObject({ added: 0, priced: 2 })
    expect(items.get(code)?.quote).toMatchObject({ id: company.id, price: 10, marketCap: 10000 })
    const matched = items.get('80856')!
    expect(matched.quote).toMatchObject({ id: counter.id, price: 9, marketCap: 9000 })
    expect(matched.referenceShares?.count).toBe(1000)
    expect(matched.note).toContain('请勿相加')
    expect(calendarListing(matched, 'public')).toBe(false)
    expect(supportsReferenceBars(matched)).toBe(false)
  })

  it('uses a standard stable stock identifier, never a temporary security ID', () => {
    const items = new Map<string, WorldItem>()
    expect(applyHkDojo(items, data(row), local, check)).toMatchObject({ added: 1, priced: 1 })
    const item = items.get(code)!
    expect(item).toMatchObject({
      id: 'HKEX:stock:0856.HK:HKD',
      kind: 'stock',
      alias: row.name,
      sector: '信息技术',
      quote: { id: item.id, price: 10 },
    })
    expect(matchesInstrument({ ...item, kind: 'stock', currency: 'HKD' })).toBe(true)
    expect(applyHkDojo(items, data(row), local, check).added).toBe(0)
  })
  it('requires two directories, an exact Hong Kong code and name, and an active primary counter', () => {
    const test = (source: DojoRow, r = local) =>
      applyHkDojo(new Map(), data(source), r, check).added
    expect(applyHkDojo(new Map(), data(row), local).added).toBe(0)
    expect(applyHkDojo(new Map(), data(row), undefined, check).added).toBe(0)
    for (const change of [
      { date: '2026-12-10' },
      { name: '示例科技' },
      { isin: 'HK0000000007' },
      { company: undefined },
      { volume: undefined },
      { kind: 'etf' as const },
      { currency: 'CNY' },
      { sector: 'Industrials' },
      { marketCap: undefined },
    ]) {
      expect(test({ ...row, ...change })).toBe(0)
    }
    for (const [symbol, ref] of [
      ['2955.HK', '02955'],
      ['80856.HK', '80856'],
      ['0856.HK', '000856'],
    ]) {
      expect(test({ ...row, symbol }, report(row.name, '信息技术', ref))).toBe(0)
    }
    const duplicate = report(row.name, '信息技术', code)
    duplicate.tags.set('00123', duplicate.tags.get(code)!)
    expect(test(row, duplicate)).toBe(0)
    const conflict = data(row)
    conflict.set('1234.HK', { ...row, symbol: '1234.HK' })
    expect(applyHkDojo(new Map(), conflict, local, check).added).toBe(0)
  })

  it('reserves even rejected CSV codes and retains those protections on a cache hit', async () => {
    const header =
      'symbol,name,currency,summary,category_group,category,family,exchange,mic,isin,delisted'
    const active = Array.from(
      { length: 50 },
      (_, i) => 3000 + i + '.HK,Example ETF,HKD,,,,,HKG,XHKG,,False',
    )
    const csv = [
      header,
      ...active,
      '0856.HK,Old,HKD,,,,,HKG,XHKG,,True',
      '0857.HK,Wrong,EUR,,,,,HKG,XHKG,,False',
      active[0],
    ].join('\n')
    const reserved = new Set<string>()
    const parsed = readHkCompanies(csv, true, reserved)
    expect(parsed.has('03000')).toBe(false)
    expect(reserved).toContain('03000')
    expect(reserved).toContain('00857')
    expect(applyHkDojo(new Map(), data(row), local, { ...check, reserved }).added).toBe(0)
    const request = vi.fn<typeof fetch>(async () => new Response(csv.replace('3000.HK', '3999.HK')))
    const o = { request, now: Date.parse(day) }
    await hkCompanies(o, true)
    const again = new Set<string>()
    await hkCompanies(o, true, again)
    expect(request).toHaveBeenCalledTimes(1)
    expect(again).toContain(code)
  })
})
