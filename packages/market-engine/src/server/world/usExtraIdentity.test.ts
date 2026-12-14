import { describe, expect, it } from 'vitest'
import {
  dateOnly,
  supportsReferenceBars,
  type WorldBook,
  type WorldItem,
} from '@marketverse/shared'
import type { DojoRow } from './dojo'
import { conflictingUSFund, extraUSNameMatch } from './usExtraIdentity'
import { finishUSReferences } from './usSecurities'

const day = '2026-12-11'
const ticker: WorldItem = {
  symbol: 'EXMP',
  ref: 'EXMP',
  id: 'NYSE:stock:EXMP:USD',
  name: 'Example Goods, Inc. - Common Stock',
  market: 'US',
  exchange: 'NYSE',
  category: '股票',
  sector: '未分类',
  kind: 'stock',
  currency: 'USD',
}
const row: DojoRow = {
  symbol: 'EXMP',
  kind: 'stock',
  name: 'Example Goods, Inc.',
  shortName: 'EXAMPLE GOODS, INC.',
  exchange: 'N',
  venue: 'NYSE',
  currency: 'USD',
  price: 25,
  amount: 25000,
  volume: 1000,
  listed: '2024-07-22',
  date: day,
}
const stock = (name = ticker.name, diff: Partial<DojoRow> = {}, item: Partial<WorldItem> = {}) =>
  extraUSNameMatch({ ...ticker, name, ...item }, { ...row, ...diff }, day)

describe('挂牌明细与英文行情标题的逐字核对', () => {
  it('发行人长名和交易标题分别完整确认系列、投票权或登记地', () => {
    const company = 'Example Communications Corporation'
    for (const [descriptor, ending] of [
      [' - Series 1', ' Common Stock'],
      [' - Series A Communications Group', ' Common Stock'],
      [' - Series C Example Communications Group', ' Common Stock'],
      [' - Voting', ' Common Stock'],
      [' (DE)', ' Common Stock'],
      [' (Delaware)', ' Common Stock'],
      [' (Canada)', ' Common Shares'],
    ]) {
      const title = company + descriptor
      const listing = title + ending
      const profile = { name: title, shortName: title.slice(0, 31), company }
      expect(stock(listing, profile), listing).toBe(true)
      expect(stock(listing, { ...profile, shortName: company })).toBe(true)
      for (const change of [
        { company: undefined },
        { company: company + ' Holdings' },
        { name: company },
        { name: '示例公司' },
        { name: title + ' ADR' },
        { shortName: undefined },
        { shortName: title.slice(0, 30) },
        { shortName: company + ' (NJ)' },
        { volume: 1 },
        { amount: 250 },
        { amount: 2500000 },
      ])
        expect(stock(listing, { ...profile, ...change }), listing).toBe(false)
      expect(stock(listing, profile, { usNonCommon: 'trust' })).toBe(false)
      expect(stock(listing, profile, { category: '美国存托凭证' })).toBe(false)
      expect(stock(listing, profile, { note: '身份有冲突' })).toBe(false)
    }
  })
  it('英文定冠词或公司法律后缀只接受有独立证据的特定写法', () => {
    const article = 'Eastern Company (The)'
    const plc = 'Example plc'
    for (const [title, company, ending] of [
      [article, 'The Eastern Company', ' - Common Stock'],
      [plc, 'Example Public Limited Company', ' - Ordinary Shares'],
    ]) {
      const profile = { name: title, shortName: title, company }
      expect(stock(title + ending, profile)).toBe(true)
      expect(stock(title + ending, { ...profile, company: 'Example Company' })).toBe(false)
      expect(stock(title + ending, { ...profile, shortName: 'Other plc' })).toBe(false)
      expect(stock(title + ending, { ...profile, name: company })).toBe(false)
    }
  })
  it('拒绝混用同一发行人的不同组别、区域、基金和权证', () => {
    const base = 'Example Holdings, Inc.'
    const a = base + ' - Series A First Group'
    const listing = a + ' Common Stock'
    for (const alt of [
      'Series C First Group',
      'Series A Second Group',
      'Series A',
      'Series A First Group New',
      'Series A Ordinary Shares',
      'Voting',
      'Non-Voting',
      'Series A First Group ETF',
    ]) {
      const title = base + ' - ' + alt
      expect(stock(listing, { company: base, name: title, shortName: title })).toBe(false)
      expect(stock(listing, { company: base, name: a, shortName: title })).toBe(false)
    }
    for (const bad of [
      'Example ETF',
      'Example Trust',
      'Class B',
      'ADR',
      'ETF',
      'ETN',
      'Preferred',
      'Fund',
      'Warrants',
      'Notes',
    ]) {
      const company = bad + ' Corporation',
        title = company + ' - Series A First Group'
      expect(stock(title + ' Common Stock', { company, name: title, shortName: title })).toBe(false)
    }
    for (const place of ['New', 'ZZ', 'DE, NY', 'Canada (DE)']) {
      const title = base + ' (' + place + ')'
      expect(stock(title + ' Common Stock', { company: base, name: title, shortName: title })).toBe(
        false,
      )
    }
    expect(
      stock(base + ' (DE) Common Stock', { company: base, name: base + ' (MD)', shortName: base }),
    ).toBe(false)
  })
})

describe('美股补充身份凭据', () => {
  it('仅在长名缺失、主档短名和行情英文名都等于完整发行人时接受普通股', () => {
    expect(stock()).toBe(true)
    expect(stock('Example Goods, Inc. Ordinary Shares')).toBe(true)
    for (const key of ['shortName', 'name', 'company']) {
      for (const wrong of [
        'Example Goods, Inc',
        'Example Goods',
        'Example Goods, Incorporated',
        'Example Goods Holdings, Inc.',
        'Café Inc.',
      ])
        expect(stock(undefined, { [key]: wrong }), key + ' ' + wrong).toBe(false)
    }
    expect(stock(undefined, { shortName: undefined })).toBe(false)
    expect(stock(undefined, { name: '示例集团' })).toBe(false)
    expect(
      stock('Example Goods Common Stock', { shortName: 'Example Goods', name: 'Example Goods' }),
    ).toBe(false)
  })
  it('不去除股份类别、权证、受益凭证和系列', () => {
    for (const s of [
      'Class A Common Stock',
      'Class B Common Stock',
      'Series II Common Stock',
      'ADS',
      'Sponsored ADR',
      'Subordinate Voting Shares',
      'Common Shares of Beneficial Interest',
      'Ordinary Shares, no par value',
      'Ordinary Shares (New)',
      'Preferred Stock',
      'Common Stock and Warrants',
    ])
      expect(stock('Example Goods, Inc. - ' + s), s).toBe(false)
    for (const marker of [
      'Class A',
      'Series 1',
      'Pfd',
      'ADR',
      'Depositary Receipts',
      'Units',
      'Warrants',
    ]) {
      const issuer = 'Example ' + marker + ' Inc.'
      expect(stock(issuer + ' Common Stock', { shortName: issuer, name: issuer })).toBe(false)
    }
    expect(stock(undefined, {}, { category: '美国存托凭证' })).toBe(false)
    expect(stock(undefined, {}, { kind: 'security' })).toBe(false)
  })
  it('登记州必须在独立短名中逐字重复，且长名无异议', () => {
    const name = 'Example Goods, Inc. (DE) - Common Stock'
    const example = { company: row.name, shortName: 'Example Goods, Inc. (DE)', name: '示例集团' }
    expect(stock(name, example)).toBe(true)
    for (const shortName of [
      undefined,
      row.name,
      'Example Goods, Inc. (NJ)',
      'Example Goods, Inc. (Delaware)',
      'Other Goods, Inc. (DE)',
    ])
      expect(stock(name, { ...example, shortName })).toBe(false)
    expect(stock(name, { ...example, company: 'Example Goods, Inc. (MD)' })).toBe(false)
    expect(stock(name, { ...example, name: 'Other Goods, Inc.' })).toBe(false)
    expect(stock(name, { ...example, name: '示例集团 (NJ)' })).toBe(false)
    expect(
      stock(name.replace('DE', 'ZZ'), { ...example, shortName: 'Example Goods, Inc. (ZZ)' }),
    ).toBe(false)
  })
  it('表决权限定必须由完整行情英文名确认，拒绝仅有相同发行人的存托凭证', () => {
    const name = 'Example Goods, Inc. Subordinate Voting Shares'
    const profile = { company: row.name, name, shortName: row.name }
    expect(stock(name, profile)).toBe(true)
    expect(stock(name, { ...profile, name: row.name })).toBe(false)
    expect(stock(name, { ...profile, name: '示例集团' })).toBe(false)
    expect(stock(name, { ...profile, shortName: 'Example Goods, Inc. Cl B' })).toBe(false)
    for (const suffix of [
      'Class B Subordinate Voting Shares',
      'Class A Ordinary Shares',
      'Sponsored ADR',
      'ADS',
      'Warrants',
      'Series A Preferred Stock',
    ]) {
      const full = row.name + ' ' + suffix
      expect(stock(full, { ...profile, name: full, shortName: full })).toBe(false)
    }
  })
  it('REIT 后缀需要第二处明确凭据且类别正确', () => {
    const name = row.name + ' REIT Common Stock'
    const title = { company: row.name, name: '示例信托', shortName: row.name + ' REIT' }
    const item = { category: '房地产投资信托' }
    expect(stock(name, title, item)).toBe(true)
    expect(stock(name, { ...title, shortName: row.name }, item)).toBe(false)
    expect(stock(name, title)).toBe(false)
  })
  it('拒绝错码、异币、跨市场、过期、上市前、证券编号和 ISIN 冲突', () => {
    for (const item of [
      { symbol: 'OTHER' },
      { id: 'NYSE:etf:EXMP:USD' },
      { ref: 'XYZ' },
      { market: 'HK' as const },
      { currency: 'HKD' as const },
      { isin: 'US0378331006' },
    ])
      expect(stock(undefined, {}, item)).toBe(false)
    for (const change of [
      { symbol: 'XYZ' },
      { venue: 'NYSEArca' },
      { exchange: 'OQ' },
      { kind: 'etf' as const },
      { currency: 'CNY' },
      { date: '2026-12-10' },
      { listed: undefined },
      { listed: '2026-12-12' },
      { price: 0 },
      { amount: undefined },
      { volume: 0 },
      { price: NaN },
      { volume: 1.2 },
      { amount: Infinity },
      { isin: 'US0378331006' },
    ])
      expect(stock(undefined, change)).toBe(false)
    expect(stock(undefined, { isin: 'US0378331005' }, { isin: 'US5949181045' })).toBe(false)
    expect(extraUSNameMatch(ticker, row, undefined)).toBe(false)
  })
})

const fund: WorldItem = {
  ...ticker,
  id: 'NYSE:etf:EXMP:USD',
  kind: 'etf',
  category: '交易所交易基金',
  name: 'Example Global 100 Index Fund',
}
const fundRow: DojoRow = {
  ...row,
  kind: 'etf',
  company: 'Example Global 100 ETF',
  shortName: fund.name,
  name: '示例全球100基金',
}
const etf = (diff: Partial<DojoRow> = {}, item: Partial<WorldItem> = {}) =>
  extraUSNameMatch({ ...fund, ...item }, { ...fundRow, ...diff }, day)

describe('美股 ETF 产品名核对', () => {
  it('长名仅有法律尾缀差异，短名或英文行情必须完整重复挂牌名', () => {
    expect(etf()).toBe(true)
    expect(etf({ shortName: undefined, name: fund.name })).toBe(true)
    expect(etf({ shortName: undefined })).toBe(false)
    expect(etf({ company: undefined, name: fund.name })).toBe(false)
    expect(etf({ company: 'Example Global 100 Fund' })).toBe(false)
    expect(etf({ shortName: 'Example Global 100 Index', name: fund.name })).toBe(false)
    expect(etf({ name: 'Example Global 200 Fund' })).toBe(false)
    expect(etf({ name: '示例全球200基金' })).toBe(false)
  })
  it('保留基准、日期、系列、范围、类别与符号差异', () => {
    for (const base of [
      'Example Global 100 ETF Class',
      'Example Global 100 Series A ETF',
      'Example Global 100 ESG ETF',
      'Example Global 1.00 ETF',
      'Example Global 110 ETF',
      'Example Global 100 2031 ETF',
      'Example Global 100+ ETF',
      'Example Global 100-A ETF',
      'Another Global 100 ETF',
      'Example Glob?l 100 ETF',
    ])
      expect(etf({ company: base }), base).toBe(false)
    expect(etf({ kind: 'stock' })).toBe(false)
    expect(etf({ isin: 'US0378331005' }, { isin: 'US5949181045' })).toBe(false)
    expect(etf({ isin: 'CH0109916244' })).toBe(false)
  })
  it('即使三处同名也不通过此路径匹配杠杆、反向和交易所交易票据', () => {
    for (const term of [
      '2x',
      '3X',
      '2 ×',
      '-2x',
      '1.5x',
      '+2X',
      '−2x',
      'Daily',
      'Inverse',
      'UltraShort',
      'Bull',
      'Bear',
      'Triple',
      'Long',
      'Short',
      'Leveraged',
      'Class A',
      'Series A',
      'ETN',
      'ADR',
      'Pfd',
    ]) {
      const base = 'Example Global 100 ' + term
      expect(
        etf(
          { name: base + ' Fund', shortName: base + ' Fund', company: base + ' ETF' },
          { name: base + ' Fund' },
        ),
        term,
      ).toBe(false)
    }
    for (const name of ['2倍做多示例', '示例反向ETF', '示例杠杆', '示例优先股'])
      expect(etf({ name }), name).toBe(false)
  })
})

function book(...items: WorldItem[]): WorldBook {
  return { items, market: 'US', source: '测试', notes: [], asOf: '2026-12-11T23:00:00.000Z' }
}
const now = Date.parse('2026-12-13T12:00:00.000Z')
describe('公开美股补充价格次序', () => {
  it('只作交易日参考，保持持仓身份，已有时间点和共用行情不变', () => {
    const data = new Map([[row.symbol, { ...row, marketCap: 250000, totalShares: 10000 }]])
    const initial = book(ticker)
    const result = finishUSReferences(initial, data, now, new Map())
    const priced = result.items[0]
    expect(priced).toMatchObject({
      ...ticker,
      quote: {
        id: ticker.id,
        source: 'AlphaDojo · 交易日参考价',
        mode: 'delayed',
        timestamp: day + 'T00:00:00.000Z',
        price: 25,
        volume: 1000,
        turnover: 25000,
      },
    })
    expect(dateOnly(priced.quote!.source)).toBe(true)
    expect(supportsReferenceBars(priced)).toBe(true)
    expect(priced.quote?.marketCap).toBeUndefined()
    expect(priced.referenceShares).toBeUndefined()
    expect(data.get(row.symbol)?.marketCap).toBe(250000)
    expect(ticker.quote).toBeUndefined()
    const same = { ...priced, quote: { ...priced.quote!, price: 27, source: '原有来源' } }
    expect(finishUSReferences(book(same), data, now, new Map()).items[0]).toBe(same)
    expect(finishUSReferences(book(ticker, ticker), data, now, new Map()).items).toEqual([
      ticker,
      ticker,
    ])
    expect(
      finishUSReferences(initial, data, Date.parse('2026-12-11T11:00:00Z'), new Map()).items[0],
    ).toBe(ticker)
  })
  it('基金复核在第二份主档公布后进行，拒绝第三份名称异议及 ISIN 冲突', () => {
    const isin = 'US0378331005'
    const data = new Map([[fundRow.symbol, { ...fundRow, isin }]])
    const fill = (name: string, id = isin) =>
      finishUSReferences(book(fund), data, now, new Map([[fund.id, { name, isin: id }]])).items[0]
    const priced = fill(fund.name)
    expect(priced.quote?.price).toBe(25)
    expect(supportsReferenceBars(priced)).toBe(true)
    expect(fill('Other Global 100 Index Fund').quote).toBeUndefined()
    expect(fill(fund.name, 'US5949181045').quote).toBeUndefined()
    expect(fill('Example Global 100 2X Index Fund').quote).toBeUndefined()
    expect(fill(fund.name, 'US0378331006').quote).toBeUndefined()
  })
  it('两份相同的 ISIN 不能覆盖原始行情名称中的旧票据、杠杆倍数或方向冲突', () => {
    const isin = 'US0378331005',
      item = { ...fund, isin, name: 'Example Daily Gold Bull 2X ETF' }
    const base = { ...fundRow, company: item.name, shortName: item.name, isin }
    const fill = (name: string) =>
      finishUSReferences(book(item), new Map([[base.symbol, { ...base, name }]]), now, new Map())
        .items[0]
    for (const title of [
      '3倍做多黄金ETN-旧品牌',
      '2倍做多黄金ETN',
      '3倍做多黄金ETF',
      '2倍做空黄金ETF',
      'Example Daily Gold -2X ETF',
      'Example Daily Gold Bear 2x ETF',
      'Example Daily Gold 1.5x ETF',
    ]) {
      const result = fill(title)
      expect(result.quote, title).toBeUndefined()
      expect(result.note).toContain('品种或杠杆')
    }
    expect(fill('2倍做多黄金ETF').quote?.price).toBe(25)
    const short = { ...item, name: 'Example 2X Short Basket ETF' }
    expect(
      conflictingUSFund(short, {
        ...base,
        name: '2倍做空组合ETF',
        company: short.name,
        shortName: 'Example 2X',
      }),
    ).toBe(false)
    expect(
      conflictingUSFund(short, {
        ...base,
        name: '2倍做空组合ETF',
        company: short.name,
        shortName: 'Example 3X',
      }),
    ).toBe(true)
  })
})
