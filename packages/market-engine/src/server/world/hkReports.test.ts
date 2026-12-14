import { describe, expect, it, vi } from 'vitest'
import { strToU8, zipSync } from 'fflate'
import {
  hkIssuerBusiness,
  hkTemporaryCounter,
  HK_TABLE_HREF,
  supportsReferenceBars,
  calendarListing,
  type WorldItem,
} from '@marketverse/shared'
import { asiaHistory, completeHongKong, hkProvider, eastAsiaQuote } from './asia'
import { readHkCompanies } from './asiaIndustry'
import { applyHkBusinesses, protectHkCounter } from './hkReports'
import { hkClosing, parseHkList } from './hkex'
import { validIsin } from './usFinance'
import { applyHkDojo } from './hkDojo'
import { dojoHistory } from './dojoHistory'
import { dividendCalendar } from './dojoEvents'
import type { DojoRow } from './dojo'

const now = Date.parse('2026-12-13T04:00Z'),
  day = '2026-12-11'
const codes = [
  ['01312', 'Tongfang Kontafarma Holdings Limited', 'KYG8918D1088', '华控康泰'],
  ['01735', 'Central Holding Group Co. Ltd.', 'KYG2006G1313', '中环智算'],
  ['01830', 'Perfect Shape Medical Limited', 'KYG7013H1056', '完美医疗'],
  ['00032', 'The Cross-Harbour (Holdings) Limited', 'HK0032009356', '港通控股'],
  ['00977', 'KUXIN', 'CNE100008398', '酷芯'],
  ['01123', 'China-Hongkong Photo Products Holdings Limited', 'BMG2106Y1075', '中港照相'],
  ['02206', 'SICHUAN NEAUTUS TRADITION-H', 'CNE1000081J1', '新荷花'],
  ['02636', 'SHENZHEN TRANSSION HOLDI-H', 'CNE100007ZN0', '传音控股'],
  ['03275', 'CHANGZHOU MICROINTELLIGEN-H', 'CNE1000080R6', '微亿智造'],
  ['03364', 'YUEN KEE FOOD GROUP CO L-H', 'CNE100007X70', '袁记食品'],
  ['03707', 'SSI NEW MATERIAL ZHENJIAN-H', 'CNE1000082V4', '贝斯特材'],
  ['06113', 'BitStrat Holdings Limited', 'KYG9350R1002', '比特策略'],
  ['06915', 'JIANGXI BIO', 'CNE100007Q61', '江西生物'],
  ['06935', 'ADASPACE TECHNOLOGY CO L-H', 'CNE1000081W4', '国星宇航'],
  ['07672', 'JIANGSU XINDE SEMICONDUCT-H', 'CNE1000081K9', '芯德半导体'],
  ['08035', 'Janco Holdings Limited', 'KYG5017F1090', '骏高控股'],
  ['08222', 'E Lighting Group Holdings Limited', 'KYG3003A1013', '壹照明'],
]
function stock(ref: string, name = 'Example issuer', isin?: string): WorldItem {
  const symbol = ref.slice(1) + '.HK'
  return {
    ref,
    symbol,
    name,
    isin,
    id: 'HKEX:stock:' + symbol + ':HKD',
    market: 'HK',
    exchange: 'HKEX',
    kind: 'stock',
    category: '股票',
    currency: 'HKD',
    sector: '待分类',
  }
}
const listings = () => new Map(codes.map(([code, name, isin]) => [code, stock(code, name, isin)]))
const valid = () => listings().get('00977')!
const price = (id: string) => ({
  id,
  price: 10,
  timestamp: day + 'T00:00:00.000Z',
  mode: 'delayed' as const,
  source: 'AlphaDojo · 交易日参考价',
})
const shares = { count: 10000, date: day, source: 'AlphaDojo' as const }
describe('issuer-disclosed Hong Kong operations', () => {
  it('只更新经发行人文件核对的旧行业，保留新标签并遵守更名日', () => {
    const items = listings()
    const a = items.get('01312')!,
      b = items.get('01735')!,
      c = items.get('01830')!
    a.sector = '原材料'
    a.industry = '建筑材料'
    b.sector = '工业'
    b.industry = '建筑与工程'
    c.sector = '可选消费'
    c.industry = '上游新分类'
    applyHkBusinesses(items, Date.parse('2026-11-20T09:00:00Z'), true)
    expect(items.get('01312')).toMatchObject({ sector: '医疗健康', industryFromIssuer: true })
    expect(items.get('01735')).toBe(b)
    applyHkBusinesses(items, now, true)
    expect(items.get('01735')?.industry).toContain('光伏')
    expect(items.get('01830')).toBe(c)
  })
  it('binds a verifiable publication and identity page to each exact HKD listing', () => {
    const items = listings()
    expect(items.size).toBe(codes.length)
    for (const [code, , isin, alias] of codes) {
      const item = items.get(code)!
      const row = hkIssuerBusiness(item)!
      expect(row).toMatchObject({ isin, name: item.name, alias })
      expect(validIsin(row.isin)).toBe(true)
      expect(row.issuer).toContain('公司')
      expect(row.industry).toContain(' · ')
      expect(row.published).toMatch(/^2026-\d\d-\d\d$/)
      expect(new Date(row.published).toISOString().slice(0, 10)).toBe(row.published)
      expect(row.href.replaceAll('-', '')).toContain(row.published.replaceAll('-', ''))
      for (const href of [row.href, row.identityHref]) {
        expect(href).toMatch(
          /^https:\/\/(?:www1?\.hkexnews\.hk\/listedco\/listconews\/(?:gem|sehk)\/2026\/\d{4}\/\d{13}(?:_c)?\.pdf|static\.cninfo\.com\.cn\/finalpage\/2026-\d\d-\d\d\/\d{10}\.PDF)#page=[1-9]\d{0,2}$/,
        )
      }
      expect(hkIssuerBusiness({ ...item, alias })).toEqual(row)
      expect(hkIssuerBusiness(item)).not.toBe(row)
    }
    expect(applyHkBusinesses(items, now, true)).toEqual({
      supplemented: codes.length,
      regrouped: 0,
      temporary: 0,
    })
    for (const [code, , , alias] of codes) {
      const item = items.get(code)!
      expect(item).toMatchObject({
        alias,
        industryFromIssuer: true,
        industry: hkIssuerBusiness(item)?.industry,
      })
      expect(item.quote).toBeUndefined()
      expect(item.referenceShares).toBeUndefined()
      expect(item.hkIndication).toBeUndefined()
      expect(supportsReferenceBars(item)).toBe(false)
      expect(calendarListing(item, 'public')).toBe(false)
    }
    expect(applyHkBusinesses(items, now, true).supplemented).toBe(0)
  })
  it('does not use an alias, acronym, changed issuer, reused ISIN, or another trading currency as identity', () => {
    for (const change of [
      { name: 'KUXIN H' },
      { name: 'KUXIN ' },
      { alias: '其他' },
      { alias: '' },
      { isin: undefined },
      { isin: 'CNE1000081J1' },
      { market: 'US' },
      { exchange: 'HKG' },
      { ref: '0977' },
      { symbol: '00977.HK' },
      { currency: 'CNY' },
      { kind: 'etf' },
      { kind: 'security' },
      { category: '存托证券' },
      { id: 'HKEX:stock:0977.HK:USD' },
    ] as Partial<WorldItem>[]) {
      const item = { ...valid(), ...change }
      expect(hkIssuerBusiness(item)).toBeUndefined()
      expect(applyHkBusinesses(new Map([['00977', item]]), now, true).supplemented).toBe(0)
    }
    for (const change of [
      { name: 'kuxin' },
      { isin: valid().isin },
      { symbol: valid().symbol },
      { ref: valid().ref },
    ]) {
      const items = new Map([
        ['00977', valid()],
        ['01888', { ...stock('01888'), ...change }],
      ])
      expect(applyHkBusinesses(items, now, true).supplemented).toBe(0)
    }
    expect(applyHkBusinesses(new Map([['00600', valid()]]), now, true).supplemented).toBe(0)
  })
  it('keeps sources, publication dates and existing classification separate', () => {
    const items = listings()
    expect(applyHkBusinesses(items, now, false).supplemented).toBe(0)
    expect(applyHkBusinesses(items, NaN, true).supplemented).toBe(0)
    const ref = '00977',
      one = new Map([[ref, valid()]])
    expect(applyHkBusinesses(one, Date.parse('2026-11-29T15:59:00Z'), true).supplemented).toBe(0)
    expect(applyHkBusinesses(one, Date.parse('2026-11-30T05:00:00Z'), true).supplemented).toBe(1)
    const good = valid()
    for (const delta of [
      { sector: '消费' },
      { industry: '独立分类' },
      { industryFromIssuer: true as const },
    ]) {
      const item = { ...good, ...delta }
      expect(applyHkBusinesses(new Map([[ref, item]]), now, true).supplemented).toBe(0)
    }
    items.get('08035')!.sector = '金融'
    items.get('08222')!.sector = '工业'
    items.get('06113')!.sector = '工业'
    expect(applyHkBusinesses(items, now, true).regrouped).toBe(2)
    expect(items.get('08035')?.sector).toBe('工业')
    expect(items.get('08222')?.sector).toBe('可选消费')
    expect(items.get('06113')?.sector).toBe('工业')
  })
  it('never introduces an alias into already priced or indicated source rows and preserves quote references', () => {
    const item = valid(),
      q = price(item.id)
    for (const attrs of [
      { quote: q },
      { referenceShares: shares },
      {
        hkIndication: {
          price: 10,
          source: 'AlphaDojo' as const,
          date: day,
          basis: 'noVolume' as const,
        },
      },
    ]) {
      const before = { ...item, ...attrs }
      const items = new Map([['00977', before]])
      expect(applyHkBusinesses(items, now, true).supplemented).toBe(1)
      const after = items.get('00977')!
      expect(after.alias).toBeUndefined()
      expect(after.quote).toBe(before.quote)
      expect(after.referenceShares).toBe(before.referenceShares)
      expect(after.hkIndication).toBe(before.hkIndication)
      expect(before.industry).toBeUndefined()
    }
  })
})

const temp = stock('08551')
const raw: DojoRow = {
  symbol: temp.symbol,
  name: '示例控股',
  company: temp.name,
  date: day,
  exchange: 'hk',
  currency: 'HKD',
  venue: 'HKSE',
  kind: 'stock',
  price: 10,
  volume: 100,
  amount: 1000,
  totalShares: 10000,
  marketCap: 100000,
  sector: 'Industrials',
  industry: 'Engineering & Construction',
}
describe('reusable temporary Hong Kong counters', () => {
  it('uses only the three exact HKEX ranges, not the whole 85xx board', () => {
    expect(HK_TABLE_HREF).toBe(
      'https://www.hkex.com.hk/-/media/HKEX-Market/Products/Securities/Stock-Code-Allocation-Plan/scap.pdf',
    )
    for (const s of ['2900', '02900', '2999', '82900', '82999'])
      expect(hkTemporaryCounter(s + '.HK')).toBe('主板')
    for (const s of ['8551', '08551', '8586', '8600'])
      expect(hkTemporaryCounter(s + '.HK')).toBe('GEM')
    for (const s of [
      '2899.HK',
      '3000.HK',
      '8550.HK',
      '8601.HK',
      '82899.HK',
      '83000.HK',
      '8551',
      '8551.US',
      'X8551.HK',
      '85511.HK',
      '08551.HK-H',
    ])
      expect(hkTemporaryCounter(s)).toBeUndefined()
    expect(protectHkCounter(valid())).toEqual(valid())
    const unrelated = { ...temp, market: 'US' as const }
    expect(protectHkCounter(unrelated)).toBe(unrelated)
  })
  it('preserves old identifiers for lookup but strips price, indications, classification and issuer evidence', () => {
    const old = {
      ...temp,
      industryFromIssuer: true as const,
      industry: '历史行业',
      quote: price(temp.id),
      referenceShares: shares,
      hkIndication: {
        source: 'AlphaDojo' as const,
        basis: 'noVolume' as const,
        date: day,
        price: 10,
      },
    }
    const protectedItem = protectHkCounter(old)
    expect(protectedItem).toMatchObject({
      id: temp.id,
      ref: temp.ref,
      name: temp.name,
      symbol: temp.symbol,
      kind: 'security',
      category: '临时柜台',
      sector: '待分类',
      board: 'GEM 临时柜台',
    })
    for (const field of [
      'industry',
      'industryFromIssuer',
      'quote',
      'hkIndication',
      'referenceShares',
    ])
      expect(protectedItem).not.toHaveProperty(field)
    expect(supportsReferenceBars(protectedItem)).toBe(false)
    expect(calendarListing(protectedItem, 'public')).toBe(false)
    expect(old.quote).toEqual(price(temp.id))
    const items = new Map<string, WorldItem>([['08551', old]])
    expect(applyHkBusinesses(items, now, false).temporary).toBe(1)
    expect(items.get('08551')).toEqual(protectedItem)
    expect(protectHkCounter(stock('02901')).board).toBe('主板临时柜台')
  })
  it('guards both the open CSV and local exchange sheet before any prices can be joined', () => {
    const header =
      'symbol,name,summary,currency,sector,h5,industry,exchange,mic,h9,h10,h11,h12,h13,website,h15,isin,h17,h18,h19,h20,delisted'
    const line = (s: string) =>
      [
        s + '.HK',
        'Example',
        '',
        'HKD',
        'Industrials',
        '',
        'Food',
        'HKG',
        'XHKG',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        'HK0032009356',
        '',
        '',
        '',
        '',
        'False',
      ].join(',')
    const csv = readHkCompanies([header, line('8551'), line('8550')].join('\n'))
    expect(csv.get('08551')).toMatchObject({ id: temp.id, kind: 'security', category: '临时柜台' })
    expect(csv.get('08551')?.industry).toBeUndefined()
    expect(csv.get('08550')?.kind).toBe('stock')
    const cells = [
      '08551',
      '示例股本',
      '股本',
      '股本證券(創業板)',
      '100',
      'HK0032009356',
      ...Array(10).fill(''),
      'HKD',
    ]
      .map((v, i) => '<x:c r="' + String.fromCharCode(65 + i) + '4"><x:v>' + v + '</x:v></x:c>')
      .join('')
    const zip = zipSync({
      'xl/worksheets/sheet1.xml': strToU8(
        '<sheet>截 至 11/12/2026 股份代號 交易貨幣<x:row>' + cells + '</x:row></sheet>',
      ),
    })
    expect(parseHkList(zip, now).get('08551')).toMatchObject({
      id: temp.id,
      kind: 'security',
      category: '临时柜台',
    })
    const lines =
      'DATE: 11 DEC 2026\n<a name = "quotations">\n* 8551 DEMO HKD 20 20 21 1,500\n                         21 20 19 30,000\n 8551 EXAMPLE HKD TRADING SUSPENDED\n* 8550 DEMO HKD 20 20 21 1,500\n                         21 20 19 30,000\n<a name = "sales_all">'
    const suspended = new Set<string>()
    expect(hkClosing(lines, day, csv, suspended).map((x) => x.id)).toEqual([
      'HKEX:stock:8550.HK:HKD',
    ])
    expect(suspended.size).toBe(0)
  })
  it('prevents ordinary quote or CNI fallback logic from repopulating a temporary line', () => {
    const data = new Map([[temp.symbol, raw]])
    const items = new Map([['08551', temp]])
    expect(applyHkDojo(items, data).priced).toBe(0)
    const report = {
      date: '2026-06',
      tags: new Map([['08551', { name: raw.name, sector: '工业', industry: '建筑工程' }]]),
    }
    const none = new Map()
    expect(applyHkDojo(none, data, report, { reserved: new Set(), latest: day }).added).toBe(0)
    expect(none.size).toBe(0)
  })
  it('blocks old and protected identities at every externally reachable refresh, history and calendar boundary', async () => {
    const request = vi.fn<typeof fetch>(async () => {
      throw Error('must not contact network')
    })
    const options = { request, now, eastmoney: true }
    for (const item of [temp, protectHkCounter(temp)]) {
      const fake = { ...item, quote: price(item.id), referenceShares: shares }
      expect(
        eastAsiaQuote(item, { f2: 10, f124: Date.parse(day + 'T08:00Z') / 1000 }, now),
      ).toBeUndefined()
      expect(await hkProvider.quotes!([item], options)).toEqual([])
      expect(
        await completeHongKong(
          new Map([['08551', item]]),
          new Set(),
          options,
          () => now,
          () => {},
        ),
      ).toBe(0)
      await expect(asiaHistory(fake, options)).rejects.toMatchObject({ code: 'unsupported' })
      await expect(dojoHistory(fake, { request, now })).rejects.toMatchObject({
        code: 'unsupported',
      })
      await expect(dividendCalendar(fake, { request, now })).rejects.toMatchObject({
        code: 'unsupported',
      })
    }
    expect(request).not.toHaveBeenCalled()
  })
})
