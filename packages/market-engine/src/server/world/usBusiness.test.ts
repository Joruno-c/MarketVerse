import { describe, expect, it, vi } from 'vitest'
import type { WorldBook, WorldItem } from '@marketverse/shared'
import type { DojoRow } from './dojo'
import { classifyUS } from './usBusiness'
import { businessLinks, reviewedBusiness } from './usBusinessEvidence'
import { parseUSDirectory } from './usCatalog'
import { enrichFinanceUS, type USCompanyProfile } from './usFinance'

vi.mock('node:timers/promises', () => ({ setTimeout: vi.fn() }))
const now = Date.parse('2026-12-13T17:00:00Z')
const asOf = '2026-12-11T23:02:00.000Z'
function stock(symbol: string, name: string, exchange = 'NYSE'): WorldItem {
  return {
    market: 'US',
    exchange,
    symbol,
    name,
    id: exchange + ':stock:' + symbol + ':USD',
    ref: symbol,
    category: '股票',
    sector: '未分类',
    currency: 'USD',
    kind: 'stock',
  }
}
const book = (...items: WorldItem[]): WorldBook => ({
  market: 'US',
  items,
  asOf,
  source: 'Nasdaq Trader',
  notes: [],
})
const trust = stock('CODI', 'D/B/A Compass Diversified Holdings Shares of Beneficial Interest')
const status = stock('TRLN', 'Treeline Biosciences, Inc.  - Common Stock', 'NASDAQ')
status.nasdaqStatus = { code: 'D', asOf: '2026-12-11' }
const listing = stock('PYPL', 'PayPal Holdings, Inc. - Common Stock', 'NASDAQ')
const company = 'PayPal Holdings, Inc.'
const profile: USCompanyProfile = {
  name: company,
  country: 'United States',
  sector: 'Financials',
  industry: 'Payments & Specialty Finance',
  isin: 'US70450Y1038',
}
const master: DojoRow = {
  name: 'Example',
  symbol: 'PYPL',
  currency: 'USD',
  kind: 'stock',
  venue: 'NasdaqGS',
  exchange: 'OQ',
  company,
  sector: 'Financial Services',
  industry: 'Credit Services',
  price: 12,
  date: '2026-12-11',
}
const registered = { name: company, cik: 1633917, exchange: 'NASDAQ' }
const item: WorldItem = {
  ...listing,
  sector: '工业',
  industry: 'Services-Business Services, NEC · SIC 7389',
  quote: {
    id: listing.id,
    source: 'AlphaDojo · 交易日参考价',
    timestamp: '2026-12-11T00:00:00.000Z',
    price: 12,
    mode: 'delayed',
  },
  referenceShares: { date: '2026-12-11', source: 'AlphaDojo', count: 123 },
}
function sources() {
  return {
    profiles: new Map([[item.id, profile]]),
    data: new Map([[item.symbol, master]]),
    issuers: new Map([[item.id, { listing: company, company }]]),
    registry: new Map([[item.symbol, registered]]),
  }
}
describe('美股业务复核与挂牌身份隔离', () => {
  it('完整挂牌名和市场均符合才标记信托，同名异所或代码复用不匹配', () => {
    const directory = (name: string, exchange = 'N') =>
      parseUSDirectory(
        [
          'Nasdaq Traded|Symbol|Security Name|Listing Exchange|Market Category|ETF|Round Lot Size|Test Issue|Financial Status|CQS Symbol|NASDAQ Symbol|NextShares',
          ['Y', 'CODI', name, exchange, '', 'N', '100', 'N', '', 'CODI', 'CODI', 'N'].join('|'),
          'File Creation Time: 1211202618:02|',
        ].join('\n'),
        now,
      )
    const parsed = directory(trust.name)
    expect(parsed.items[0]).toMatchObject({
      id: trust.id,
      kind: 'stock',
      usNonCommon: 'trust',
      category: '基金或信托证券',
    })
    const reviewed = classifyUS(parsed, now).items[0]
    expect(reviewed).toMatchObject({
      sector: '其他证券',
      industry: '多元控股信托受益份额',
      usBusiness: { source: 'issuer', cik: 1345126 },
    })
    expect(reviewed.usBusiness?.href).toBe(businessLinks.CODI)
    expect(reviewed.quote).toBeUndefined()
    expect(directory(trust.name, 'Q').items[0].usNonCommon).toBeUndefined()
    expect(directory(trust.name + ' Class B').items[0].usNonCommon).toBeUndefined()
    const expired = classifyUS(parsed, Date.parse('2027-06-01T04:00:00Z')).items[0]
    expect(expired).toMatchObject({ sector: '其他证券', usNonCommon: 'trust' })
    expect(expired.usBusiness).toBeUndefined()
  })
  it('按发行人公告纠正历史 REIT 描述，保留异常挂牌状态与独立的 BDC 身份', () => {
    const geo = {
      ...stock('GEO', 'Geo Group Inc (The) REIT'),
      category: '房地产投资信托',
      sector: '房地产',
    }
    const bdc = stock('PNNT', 'PennantPark Investment Corporation Common Stock')
    const items = classifyUS(book(geo, status, bdc), now).items
    expect(items[0]).toMatchObject({
      name: geo.name,
      category: '股票',
      sector: '工业',
      usBusiness: { cik: 923796, href: businessLinks.GEO },
    })
    expect(items[1]).toMatchObject({
      sector: '医疗健康',
      nasdaqStatus: status.nasdaqStatus,
      usBusiness: { cik: 1162194 },
    })
    expect(items[2]).toMatchObject({
      kind: 'stock',
      sector: '金融',
      industry: '业务发展公司',
      usBusiness: { source: 'registry', href: businessLinks.BDC },
    })
    expect(items[2].usNonCommon).toBeUndefined()
    expect(items.every((i) => !i.quote)).toBe(true)
    expect(
      classifyUS(book({ ...status, nasdaqStatus: undefined }), now).items[0].usBusiness,
    ).toBeUndefined()
    const conflict = sources()
    conflict.registry.set('GEO', { name: 'Unrelated', exchange: 'NYSE', cik: 923796 })
    expect(classifyUS(book(geo), now, conflict).items[0]).toBe(geo)
  })
  it('以纽约日期控制使用期限，目录重复、陈旧、部分读取和改名均不作行业推断', () => {
    const verified = book(status)
    for (const day of ['2026-12-11T05:00:00Z', '2027-06-01T03:59:59Z']) {
      expect(
        classifyUS({ ...verified, asOf: day }, Date.parse(day)).items[0].usBusiness?.asOf,
      ).toBe('2026-12-11')
    }
    for (const day of ['2026-12-11T04:59:59Z', '2027-06-01T04:00:00Z', 'invalid']) {
      expect(
        classifyUS({ ...verified, asOf: day }, Date.parse(day)).items[0].usBusiness,
      ).toBeUndefined()
    }
    for (const source of [
      book(status, status),
      book({ ...status, name: status.name + ' Class A' }),
      { ...verified, partial: true },
      { ...verified, asOf: '2026-12-15T00:00:00Z' },
    ]) {
      expect(classifyUS(source, now).items[0].usBusiness).toBeUndefined()
    }
    expect(classifyUS(verified, now + 15 * 86400000).items[0].usBusiness).toBeUndefined()
  })
  it('已有行业的调整保留原始 SIC、报价和股本，审批信息不进入 ISIN', () => {
    const checked = classifyUS(book(item), now, sources()).items[0]
    expect(checked).toMatchObject({
      sector: '金融',
      industry: item.industry,
      usBusiness: { source: 'profiles', detail: '支付与专业金融', cik: 1633917 },
    })
    expect(checked.usBusiness?.href).toBeUndefined()
    expect(checked.quote).toBe(item.quote)
    expect(checked.referenceShares).toBe(item.referenceShares)
    expect(checked.isin).toBeUndefined()
    expect(item.sector).toBe('工业')
  })
  it('名称、股类、存托凭证、SIC 或四方证据有变化就保留原分组', () => {
    const rejected: Partial<WorldItem>[] = [
      { name: item.name + ' Class B' },
      { symbol: 'PYPLX' },
      { ref: 'PYPLX' },
      { category: '美国存托凭证' },
      { nasdaqStatus: status.nasdaqStatus },
      { usNonCommon: 'preferred' },
      { note: '原报价复核记录' },
      { isin: 'US0378331005' },
      { industry: 'Other · SIC 7389' },
      { quote: undefined },
      { quote: { ...item.quote!, price: 13 } },
      { quote: { ...item.quote!, timestamp: '2026-12-10T00:00:00.000Z' } },
    ]
    for (const patch of rejected) {
      const altered = { ...item, ...patch }
      expect(classifyUS(book(altered), now, sources()).items[0]).toBe(altered)
    }
    const proof = sources()
    const fields = [
      { registry: new Map() },
      { issuers: new Map() },
      { data: new Map() },
      { profiles: new Map() },
      { registry: new Map([['PYPL', { ...registered, cik: 1 }]]) },
      { issuers: new Map([[item.id, { listing: company, company: 'Different issuer' }]]) },
      { profiles: new Map([[item.id, { ...profile, name: company + ' Class A' }]]) },
      { profiles: new Map([[item.id, { ...profile, industry: 'Credit Services' }]]) },
      { data: new Map([['PYPL', { ...master, venue: 'NYSE' }]]) },
      { data: new Map([['PYPL', { ...master, company: company + ' Class B' }]]) },
      { data: new Map([['PYPL', { ...master, sector: 'Technology' }]]) },
    ]
    for (const patch of fields)
      expect(classifyUS(book(item), now, { ...proof, ...patch }).items[0]).toBe(item)
    expect(classifyUS(book(item), Date.parse('2026-12-14T23:00:00Z'), proof).items[0]).toBe(item)
  })
  it('复用批量行业资料，不为已定类的股票追加请求，不把该 ISIN 传给报价逻辑', async () => {
    const cpf = stock('CPF', 'Central Pacific Financial Corp New')
    const rows = [
      [
        'symbol',
        'name',
        '',
        'currency',
        'sector',
        '',
        'industry',
        'exchange',
        'mic',
        '',
        'country',
        '',
        '',
        '',
        '',
        '',
        'isin',
        '',
        '',
        '',
        '',
        'delisted',
      ],
      [
        'CPF',
        'Central Pacific Financial Corp.',
        '',
        'USD',
        'Financials',
        '',
        'Banks',
        'NYQ',
        'XNYS',
        '',
        'United States',
        '',
        '',
        '',
        '',
        '',
        'US1547604090',
        '',
        '',
        '',
        '',
        'False',
      ],
    ]
    const request = vi.fn<typeof fetch>(
      async () => new Response(rows.map((row) => row.join(',')).join('\n')),
    )
    const profiles = new Map<string, USCompanyProfile>()
    await enrichFinanceUS(book(item), { now, request }, undefined, profiles)
    expect(request).not.toHaveBeenCalled()
    const result = await enrichFinanceUS(book(cpf), { now, request }, undefined, profiles)
    expect(request).toHaveBeenCalledTimes(1)
    expect(result.items[0]).toBe(cpf)
    const proof = sources()
    proof.registry.set('CPF', {
      name: 'CENTRAL PACIFIC FINANCIAL CORP',
      cik: 701347,
      exchange: 'NYSE',
    })
    const reviewed = classifyUS(result, now, { ...proof, profiles }).items[0]
    expect(reviewed).toMatchObject({
      sector: '金融',
      industry: '银行',
      usBusiness: { source: 'profiles', cik: 701347 },
    })
    expect(reviewed.isin).toBeUndefined()
    expect(reviewed.quote).toBeUndefined()
    expect(request).toHaveBeenCalledTimes(1)
  })
  it('原链仅来自固定证据目录，不含动态查询或跳转', () => {
    const trusted = ['www.sec.gov', 'goodvision.ai', 'gabelli.com', 'investors.geogroup.com']
    for (const entry of reviewedBusiness.values()) {
      expect(entry.digest).toMatch(/^[a-f0-9]{32}$/)
      expect(entry.detail).toMatch(/^[\p{Script=Han}、]{2,14}$/u)
      if (!entry.href) continue
      const url = new URL(entry.href)
      expect(trusted).toContain(url.hostname)
      expect(url.protocol).toBe('https:')
      expect(url.username + url.password + url.port + url.search + url.hash).toBe('')
    }
    for (const code of [
      'IBAC',
      'TRUP',
      'ASTC',
      'CRT',
      'EPD',
      'SBR',
      'SJT',
      'PRTH',
      'RSSS',
      'HGBL',
      'BKR',
    ])
      expect(reviewedBusiness.has(code)).toBe(false)
  })
})
