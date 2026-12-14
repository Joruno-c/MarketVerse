import { afterEach, describe, expect, it, vi } from 'vitest'
import { supportsReferenceBars, type WorldBook, type WorldItem } from '@marketverse/shared'
import * as dojo from './dojo'
import { dojoHistory } from './dojoHistory'
import { type USIssuerNames, usIndustries } from './usIndustry'
import * as sec from './usRegistry'
import { completeUSRegistry, registryCandidate, recheckUSRegistry } from './usRegistryIdentity'
import { finishUSReferences } from './usSecurities'

const latest = '2026-12-11',
  now = Date.parse('2026-12-13T12:00:00Z')
const issuer = 'Example Securities Holdings Corporation'
const stock: WorldItem = {
  symbol: 'EXAM',
  ref: 'EXAM',
  id: 'NYSE:stock:EXAM:USD',
  exchange: 'NYSE',
  kind: 'stock',
  market: 'US',
  currency: 'USD',
  name: issuer + ' Common Stock',
  sector: '金融',
  category: '股票',
}
const names = { listing: stock.name, company: 'EXAMPLE SECURITIES HOLDINGS CORP.' }
const equity: dojo.DojoRow = {
  symbol: stock.symbol,
  name: issuer,
  shortName: issuer.slice(0, 31),
  exchange: 'N',
  venue: 'NYSE',
  kind: 'stock',
  currency: 'USD',
  volume: 2000,
  amount: 50000,
  price: 25,
  date: latest,
  listed: '2020-01-08',
  totalShares: 3000,
  marketCap: 75000,
}
const note: WorldItem = {
  ...stock,
  kind: 'security',
  id: 'NYSE:security:EXAN:USD',
  symbol: 'EXAN',
  ref: 'EXAN',
  name: issuer + ' 7.250% Fixed-Rate Reset Junior Subordinated Debentures due 2064',
  category: '债务证券',
}
const bond: dojo.DojoRow = {
  ...equity,
  symbol: note.symbol,
  name: issuer + ' 7.25% Fxd Rate Rst Jr Sub Deb Due 2064',
}
const preferred: WorldItem = {
  ...note,
  id: 'NYSE:security:EXA_A:USD',
  symbol: 'EXA$A',
  ref: 'EXA$A',
  category: '优先股及存托份额',
  name:
    issuer +
    ' Depositary Shares, each representing a 1/1,000th interest in a share of 6.250% Non-Cumulative Class B Preferred Stock, Series A',
}
const deposit: dojo.DojoRow = {
  ...equity,
  company: issuer,
  symbol: 'EXA-PA',
  name: issuer + ' 6.25% Dep Shs Rep 1/1000Th Non Cum Cl B Ser A',
}
const fund: WorldItem = {
  ...stock,
  kind: 'etf',
  id: 'NYSE:etf:FOO:USD',
  symbol: 'FOO',
  ref: 'FOO',
  name: 'Example Growth 10 ETF',
  category: '交易所交易基金',
}
const other = { name: fund.name, isin: 'US0378331005' }
const etf: dojo.DojoRow = {
  ...equity,
  kind: 'etf',
  symbol: fund.symbol,
  name: fund.name,
  shortName: fund.name,
}
const changed = { ...etf, name: 'Example Value 10 ETF', company: 'Example Value 10 ETF' }
const check = (i: WorldItem, row: dojo.DojoRow) =>
  registryCandidate(i, row, latest, i.kind === 'etf' ? other : undefined, names)
const book = (...items: WorldItem[]): WorldBook => ({
  market: 'US',
  items,
  source: '测试',
  notes: [],
  asOf: '2026-12-11T23:00:00Z',
})
const request = vi.fn<typeof fetch>(async () => {
  throw Error('unexpected request')
})
const registry: sec.USRegistry = {
  exchangeDay: '2026-12-08',
  exchange: new Map(
    [equity, bond, deposit].map((row) => [row.symbol, { name: names.company, exchange: 'NYSE' }]),
  ),
  funds: new Map([[fund.symbol, { before: fund.name, after: changed.name }]]),
}
afterEach(() => {
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

describe('剩余候选的严格身份门槛', () => {
  it('普通股只接受挂牌全称、完整日线名、独立行业资料和对应主档短名', () => {
    expect(check(stock, equity)?.type).toBe('exchange')
    expect(registryCandidate(stock, equity, latest)).toBeUndefined()
    for (const patch of [
      { name: issuer + ' Class A Common Stock' },
      { category: '美国存托凭证' },
      { name: issuer + ' - Preferred Shares' },
      { usNonCommon: 'trust' as const },
      { nasdaqStatus: { code: 'D' as const, asOf: latest } },
      { id: 'NYSE:stock:OTHER:USD' },
      { ref: 'OTHER' },
      { note: '身份待核对' },
      { currency: 'CNY' as const },
    ])
      expect(check({ ...stock, ...patch }, equity)).toBeUndefined()
    for (const patch of [
      { name: issuer + ' (CA)' },
      { name: issuer.replace('Holdings', 'Hold') },
      { shortName: issuer.slice(0, 29) },
      { company: 'Other Corp.' },
      { listed: '2020-02-31' },
      { listed: '2026-12-12' },
      { date: '2026-12-10' },
      { volume: 0 },
      { volume: 0.8 },
      { amount: 500 },
      { price: Infinity },
      { currency: 'EUR' },
      { exchange: 'AM' },
      { venue: 'NYSEArca' },
      { symbol: 'XXXX' },
      { kind: 'etf' as const },
    ])
      expect(check(stock, { ...equity, ...patch })).toBeUndefined()
    expect(
      registryCandidate(stock, equity, latest, undefined, {
        ...names,
        listing: issuer + ' Class A',
      }),
    ).toBeUndefined()
    expect(
      registryCandidate(stock, equity, latest, undefined, { ...names, company: issuer + ' LP' }),
    ).toBeUndefined()
  })
  it('行业资料必须使用可辨认的三列名称和唯一代码，不直接拿 SIC 或模糊名称作为证据', () => {
    const header =
      'Ticker,Issuer Name,SEC Company Name,Exchange,Market Tier,Sector,Industry (SIC Description),SIC Code\n'
    const line = 'EXAM,' + names.listing + ',' + names.company + ',NYSE,,Finance,Services,6000\n'
    const entries = new Map<string, USIssuerNames>()
    for (const csv of [
      header + line + line,
      header.replace('Issuer Name', 'Alias') + line,
      header + line.replace('NYSE', 'NASDAQ'),
    ]) {
      usIndustries([stock], csv, entries)
      expect(entries.size).toBe(0)
    }
    usIndustries([stock], header + line, entries)
    expect(entries.get(stock.id)).toEqual(names)
  })
  it('债券必须核对清偿顺位、重置条款、票息、债种、年份和日期，不能仅核发行人', () => {
    expect(check(note, bond)?.type).toBe('exchange')
    expect(check(note, { ...bond, name: bond.name.replace('2064', '29/02/64 USD25') })?.type).toBe(
      'exchange',
    )
    for (const [key, value] of [
      ['7.25%', '7.2%'],
      ['7.25%', '7.25% 7.25%'],
      ['Fxd Rate Rst', 'Floating'],
      ['Jr Sub', 'Sub'],
      ['Jr Sub', 'Sr'],
      ['Deb', 'Nts'],
      ['2064', '2066'],
      ['2064', '31/02/64'],
      ['2064', '64'],
      ['2064', '2064 CAD25'],
      ['Holdings', 'Partners'],
    ])
      expect(check(note, { ...bond, name: bond.name.replace(key, value) })).toBeUndefined()
    expect(
      check(
        { ...note, name: note.name.replace('2064', '2026') },
        { ...bond, name: bond.name.replace('2064', '2026') },
      ),
    ).toBeUndefined()
  })
  it('优先证券要求明确的票息、存托比例、系列和同步类别，拒绝累计性质冲突与可转换份额', () => {
    expect(check(preferred, deposit)?.type).toBe('exchange')
    for (const [key, value] of [
      ['6.25', '6.125'],
      ['1/1000', '1/100'],
      ['Non Cum', 'Cum'],
      ['Ser A', 'Ser A-1'],
      ['Ser A', 'Ser B'],
      ['Ser A', ''],
      ['Cl B', 'Cl A'],
      ['Cl B', ''],
      ['Dep Shs', 'Notes'],
      ['Dep Shs', 'Non Cum Dep Shs'],
      ['Holdings', 'Partners'],
    ])
      expect(
        check(preferred, { ...deposit, name: deposit.name.replace(key, value) }),
      ).toBeUndefined()
    for (const [key, value] of [
      ['1/1,000', '1/10,00'],
      ['Series A', 'Series A Series A'],
      ['6.250%', '106.250%'],
      ['Preferred', 'Mandatory Convertible Preferred'],
    ])
      expect(
        check({ ...preferred, name: preferred.name.replace(key, value) }, deposit),
      ).toBeUndefined()
  })
  it('ETF 全名与登记历史的两个方向分别取证，杠杆、年份、股类或 ISIN 不明时放弃', () => {
    expect(check(fund, etf)?.type).toBe('direct')
    expect(
      check(fund, { ...etf, company: 'Example Exchange Traded Fund IV - ' + fund.name })?.type,
    ).toBe('direct')
    expect(check(fund, changed)).toEqual({
      type: 'funds',
      before: fund.name.toLowerCase(),
      after: changed.name.toLowerCase(),
    })
    const reverse = registryCandidate(fund, { ...etf, company: changed.name }, latest, {
      ...other,
      name: changed.name,
    })
    expect(reverse).toEqual({
      type: 'funds',
      before: changed.name.toLowerCase(),
      after: fund.name.toLowerCase(),
    })
    for (const extra of ['Inverse ', '2x ', 'Short ', 'Daily ', 'Class B ', '-3 ']) {
      const name = extra + changed.name
      expect(check(fund, { ...changed, name, company: name })).toBeUndefined()
    }
    for (const patch of [
      { isin: 'US5949181045' },
      { name: '其他基金' },
      { listed: '2025-06-03' },
      { company: 'Other ETF' },
      { shortName: 'Other ETF' },
      { company: 'Example Value 20 ETF', name: 'Example Value 20 ETF' },
    ])
      expect(check(fund, { ...changed, ...patch })).toBeUndefined()
    const legal = 'Example Sleeve (R) 2029 Municipal Bond ETF'
    const name = 'Example Exchange Traded Self Idx Ft Sleeve 2029 Mun Bd ETF'
    const item = { ...fund, name: legal.replace(' (R)', '') }
    const title = { ...etf, company: legal, isin: other.isin, shortName: item.name, name }
    const evidence = { ...other, name: legal }
    expect(registryCandidate(item, title, latest, evidence)?.type).toBe('direct')
    expect(
      registryCandidate(item, { ...title, name: name.replace('2029', '2030') }, latest, evidence),
    ).toBeUndefined()
    expect(registryCandidate(item, { ...title, isin: undefined }, latest, evidence)).toBeUndefined()
  })
})

describe('增量只读参考价与日线证据', () => {
  it('无登记增量不请求 SEC，重复行情身份与既有拒绝项不能回流', async () => {
    const pending = new Map<string, dojo.DojoRow>()
    const raw = new Map([[fund.symbol, etf]])
    const funds = new Map([[fund.id, other]])
    finishUSReferences(
      book(fund, { ...fund, id: 'NASDAQ:etf:FOO:USD', exchange: 'NASDAQ' }),
      raw,
      now,
      funds,
      pending,
    )
    expect(pending.size).toBe(0)
    const b = finishUSReferences(book(fund), raw, now, funds, pending)
    const full = await completeUSRegistry(b, pending, funds, new Map(), { request, now })
    expect(full.items[0].quote?.price).toBe(25)
    expect(request).not.toHaveBeenCalled()
    expect(fund.quote).toBeUndefined()
  })
  it('公开登记或任一维度不匹配则不补价，失败保留已有条目', async () => {
    const rows = new Map([
      [stock.id, equity],
      [fund.id, changed],
    ])
    const original = {
      ...stock,
      id: 'NYSE:stock:SAVED:USD',
      symbol: 'SAVED',
      ref: 'SAVED',
      quote: {
        id: 'NYSE:stock:SAVED:USD',
        price: 32,
        timestamp: latest + 'T00:00:00.000Z',
        source: '测试',
        mode: 'delayed' as const,
      },
    }
    const load = async () =>
      completeUSRegistry(
        book(stock, fund, original),
        rows,
        new Map([[fund.id, other]]),
        new Map([[stock.id, names]]),
        { request, now },
      )
    const check = vi.spyOn(sec, 'usRegistry')
    for (const result of [
      {},
      { exchange: registry.exchange, exchangeDay: '2019-01-01' },
      {
        exchangeDay: latest,
        exchange: new Map([[equity.symbol, { exchange: 'NYSE', name: issuer + ' (AK)' }]]),
      },
      {
        exchangeDay: latest,
        exchange: new Map([[equity.symbol, { exchange: 'NASDAQ', name: issuer }]]),
      },
      { funds: new Map([[fund.symbol, { before: changed.name, after: fund.name }]]) },
    ]) {
      check.mockResolvedValueOnce(result)
      expect((await load()).items).toEqual([stock, fund, original])
    }
  })
  it('只补参考价，证明绑定当批行情。复制报价、改发行人或切换主档都不能触发图表请求', async () => {
    vi.spyOn(sec, 'usRegistry').mockResolvedValue(registry)
    const publish = vi.fn()
    const rows = new Map([
      [stock.id, equity],
      [note.id, bond],
      [preferred.id, deposit],
      [fund.id, changed],
    ])
    const result = await completeUSRegistry(
      book(stock, note, preferred, fund),
      rows,
      new Map([[fund.id, other]]),
      new Map([[stock.id, names]]),
      { request, now, publish },
    )
    expect(publish.mock.calls[0][0].items.every((i: WorldItem) => !i.quote)).toBe(true)
    for (const item of result.items) {
      expect(item.quote).toMatchObject({
        id: item.id,
        price: 25,
        volume: 2000,
        turnover: 50000,
        source: 'AlphaDojo · 交易日参考价',
        mode: 'delayed',
      })
      expect(item.quote?.marketCap).toBeUndefined()
      expect(item.referenceShares).toBeUndefined()
      expect(supportsReferenceBars(item)).toBe(item.kind !== 'security')
      if (item.kind !== 'security') {
        const row = rows.get(item.id)!
        expect(recheckUSRegistry(item, row, latest)).toBe(true)
        expect(recheckUSRegistry(item, { ...row }, latest)).toBe(false)
        expect(recheckUSRegistry({ ...item, ref: 'OTHER' }, row, latest)).toBe(false)
        expect(recheckUSRegistry(item, row, '2026-12-14')).toBe(false)
      }
    }
    const entry = result.items[3]
    const archive = vi.spyOn(dojo, 'dojoArchive')
    vi.spyOn(dojo.dojoQuotes, 'peek').mockResolvedValue(new Map([[fund.symbol, changed]]))
    for (const item of [
      { ...entry, quote: { ...entry.quote! } },
      { ...entry, name: changed.name },
      { ...entry, note: undefined },
      { ...entry, isin: other.isin },
      { ...entry, quote: { ...entry.quote!, volume: 2001 } },
      result.items[1],
    ])
      await expect(dojoHistory(item, { now, request })).rejects.toMatchObject({
        code: 'unsupported',
      })
    expect(archive).not.toHaveBeenCalled()
    expect(request).not.toHaveBeenCalled()
  })
})
