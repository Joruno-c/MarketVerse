import { afterEach, describe, expect, it, vi } from 'vitest'
import type { WorldItem } from '@marketverse/shared'
import { readHkCompanies } from './asiaIndustry'
import { applyHkBusinesses } from './hkReports'
import { applyHkDojo } from './hkDojo'
import { dojoRows, dojoQuotes } from './dojo'
import { dojoHistory } from './dojoHistory'
import { dividendCalendar } from './dojoEvents'
import { recheckHkStock } from './hkIdentity'

const now = Date.parse('2026-12-13T04:00:00Z'),
  day = '2026-12-11'
const reviewed = [
  [
    '0977',
    'KUXIN',
    'CNE100008398',
    '酷芯',
    '酷芯',
    'Hefei Kuxin Microelectronics Co., Ltd.',
    '2026-12-08',
  ],
  [
    '2206',
    'SICHUAN NEAUTUS TRADITION-H',
    'CNE1000081J1',
    '新荷花',
    'NEAUTUS',
    'Sichuan Neautus Traditional Chinese Medicine Co., Ltd.',
    '2026-11-11',
  ],
  [
    '2636',
    'SHENZHEN TRANSSION HOLDI-H',
    'CNE100007ZN0',
    '传音控股',
    'TRANSSION',
    'Shenzhen Transsion Holdings Co., Ltd.',
    '2026-10-15',
  ],
  [
    '3275',
    'CHANGZHOU MICROINTELLIGEN-H',
    'CNE1000080R6',
    '微亿智造',
    'MICROINTELLIGEN',
    'MICROINTELLIGEN',
    '2026-12-04',
  ],
  [
    '3364',
    'YUEN KEE FOOD GROUP CO L-H',
    'CNE100007X70',
    '袁记食品',
    '袁记食品',
    'Yuen Kee Food Group Co., Ltd.',
    '2026-12-07',
  ],
  [
    '6935',
    'ADASPACE TECHNOLOGY CO L-H',
    'CNE1000081W4',
    '国星宇航',
    'ADASPACE',
    'Adaspace Technology Co., Ltd.',
    '2026-11-13',
  ],
  [
    '7672',
    'JIANGSU XINDE SEMICONDUCT-H',
    'CNE1000081K9',
    '芯德半导体',
    'XINDE SEMI',
    'Jiangsu Xinde Semiconductor Technology Co., Ltd',
    '2026-11-10',
  ],
]
const header =
  'symbol,name,summary,currency,sector,h5,industry,exchange,mic,h9,h10,h11,h12,h13,website,h15,isin,h17,h18,h19,h20,delisted'
type Patch = Record<string, unknown>
type Options = {
  at?: number
  listing?: string[]
  item?: Partial<WorldItem>
  profile?: Patch
  others?: Patch[]
  tick?: Patch
  duplicate?: boolean
  prior?: Patch
  latest?: string
  hideEvidence?: boolean
  conflict?: boolean
}
function join(o: Options = {}) {
  const [ticker, name, isin, local, short_name, long_name, first_traded_date] =
    o.listing ?? reviewed[0]
  const symbol = ticker + '.HK',
    ref = '0' + ticker
  const line = [
    symbol,
    name,
    '',
    'HKD',
    '',
    '',
    '',
    'HKG',
    'XHKG',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    isin,
    '',
    '',
    '',
    '',
    'False',
  ].join(',')
  const reserved = new Set<string>()
  const equities = readHkCompanies([header, line].join('\n'), false, reserved)
  const items = new Map([[ref, { ...equities.get(ref)!, ...o.item }]])
  const profile = {
    ticker: symbol,
    short_name,
    long_name,
    market: 'hk',
    full_exchange_name: 'HKSE',
    quote_type: 'EQUITY',
    first_traded_date,
    website: null,
    zh_short_name: local,
    symbol: 'ALL_HK',
    isin: null,
    currency: 'HKD',
    delisted_at: null,
    is_delisted: false,
    ...o.profile,
  }
  const tick = {
    symbol,
    name: local,
    exchange: 'hk',
    pre_close: 8,
    open: 9,
    high: 11,
    low: 8,
    last_price: 10,
    volume: 100,
    amount: 950,
    avg_price: 9.5,
    total_shares: 10000,
    market_cap: 100000,
    change: 2,
    change_percent: 25,
    quote_time: new Date(day + 'T16:00:00Z'),
    ...o.tick,
  }
  const ticks = [tick]
  if (o.duplicate) ticks.push(tick)
  if (o.prior) ticks.push({ ...tick, quote_time: new Date('2026-12-10T16:00:00Z'), ...o.prior })
  const data = dojoRows([profile, ...(o.others ?? [])], ticks, o.at ?? now)
  const supplement = {
    reserved,
    equities,
    fundCodes: new Set(o.conflict ? [ref] : []),
    latest: o.latest ?? day,
  }
  const stats = applyHkDojo(items, data, undefined, o.hideEvidence ? undefined : supplement)
  return { item: items.get(ref)!, data, stats, row: data.get(symbol)!, supplement, items }
}
function missing(o: Options) {
  const { item, stats } = join(o)
  expect(stats.disclosed, JSON.stringify(o)).toBe(0)
  expect(item.quote).toBeUndefined()
  expect(item.referenceShares).toBeUndefined()
}

afterEach(() => vi.restoreAllMocks())
describe('additional issuer-verified H share prices', () => {
  it('按挂牌公告复核三只新股更完整的主档名称，要求同一批交易、上市日与发行人网站', () => {
    for (const [index, short_name, long_name, website] of [
      [0, 'KUXIN', 'Hefei Kuxin Microelectronics Co., Ltd.', 'https://www.artosyn.cn'],
      [
        3,
        'MICROINTELLIGEN',
        'Changzhou Microintelligence Co., Ltd',
        'https://www.microintelligence.com.cn',
      ],
      [4, 'YUEN KEE FOOD', 'Yuen Kee Food Group Co., Ltd.', 'https://www.yuanjiyunjiao.com.cn'],
    ] as const) {
      const profile = { short_name, long_name, website }
      const listing = reviewed[index]
      const options = {
        listing,
        profile,
        latest: '2026-12-18',
        at: Date.parse('2026-12-20T00:00:00Z'),
        tick: { quote_time: new Date('2026-12-18T16:00:00Z') },
      }
      const sample = join(options)
      expect(sample.stats.disclosed).toBe(1)
      expect(recheckHkStock(sample.item, sample.row, options.latest)).toBe(true)
      missing({ listing, profile })
      for (const patch of [
        { website: null },
        { website: 'https://another.example' },
        { short_name: 'OTHER' },
        { long_name: long_name + ' Group' },
        { first_traded_date: '2025-06-06' },
      ])
        missing({ ...options, profile: { ...profile, ...patch } })
    }
  })
  it('requires exact directory, master and transaction evidence before attaching any issuer category', () => {
    for (const listing of reviewed) {
      const { item, items, stats, row } = join({ listing })
      expect(stats).toMatchObject({ priced: 1, disclosed: 1, supplemental: 0, classified: 0 })
      expect(item).toMatchObject({
        alias: listing[3],
        quote: { price: 10, volume: 100, turnover: 950, marketCap: 100000 },
        referenceShares: { count: 10000, date: day },
      })
      expect(item.note).toContain('发行人披露')
      expect(recheckHkStock(item, row, day)).toBe(true)
      expect(item.industry).toBeUndefined()
      expect(applyHkBusinesses(items, now, true).supplemented).toBe(1)
      const updated = items.get(item.ref!)!
      expect(updated.industryFromIssuer).toBe(true)
      expect(updated.quote).toBe(item.quote)
      expect(recheckHkStock(updated, row, day)).toBe(true)
    }
  })
  it('refuses stale, duplicate, changed and cross-currency records even for a familiar issuer', () => {
    missing({ hideEvidence: true })
    missing({ conflict: true })
    missing({ duplicate: true })
    missing({ latest: '2026-12-14' })
    missing({ item: { name: 'KUXIN-H' } })
    missing({ item: { alias: '酷芯' } })
    missing({ item: { industryFromIssuer: true } })
    for (const profile of [
      { first_traded_date: '2026-12-07' },
      { delisted_at: undefined },
      { is_delisted: null },
      { isin: undefined },
      { isin: 'CNE1000081J1' },
      { short_name: 'KUXIN' },
      { long_name: 'Kuxin Microelectronics Ltd' },
      { zh_short_name: '酷芯旧' },
      { currency: 'USD' },
      { quote_type: 'ETF' },
      { market: 'CN' },
      { full_exchange_name: 'HKEX' },
      { website: 'https://wrong.invalid/list' },
    ])
      missing({ profile })
    missing({ profile: { isin: reviewed[0][2], short_name: 'BAD' } })
    missing({ profile: { zh_short_name: '假冒' }, tick: { name: '假冒' } })
    missing({ profile: { long_name: 'KUXIN' }, tick: { volume: 0 } })
    for (const field of ['long_name', 'short_name', 'zh_short_name']) {
      const other = {
        market: 'hk',
        ticker: '9998.HK',
        is_delisted: true,
        [field]: reviewed[0][field === 'long_name' ? 5 : 4],
      }
      missing({ others: [other] })
    }
    for (const tick of [
      { quote_time: new Date('2026-12-10T16:00Z') },
      { volume: 0, amount: 0, avg_price: 0, open: 10, low: 10, high: 10 },
      { high: 9.99 },
      { amount: 930 },
      { change: 2.01 },
      { change_percent: 27 },
      { market_cap: 150000 },
      { total_shares: 0 },
    ])
      missing({ tick })
  })
  it('does not turn a classification or indication into a new quote, or bridge missing prior sessions', () => {
    missing({
      listing: [
        '3707',
        'SSI NEW MATERIAL ZHENJIAN-H',
        'CNE1000082V4',
        '贝斯特材',
        '贝斯特材',
        'SSI New Materials Co., Ltd.',
        '2026-12-07',
      ],
    })
    missing({
      listing: [
        '6915',
        'JIANGXI BIO',
        'CNE100007Q61',
        '江西生物',
        'JIANGXI BIO',
        'Jiangxi Institute of Biological Products Inc.',
        '2026-06-30',
      ],
      tick: { high: 9.99 },
    })
    const { items, supplement, data } = join({ hideEvidence: true })
    expect(applyHkBusinesses(items, now, true).supplemented).toBe(1)
    expect(applyHkDojo(items, data, undefined, supplement).priced).toBe(0)
    const bad = join({ prior: { avg_price: 11 } })
    expect(bad.item.referenceShares?.previous).toBeUndefined()
    const valid = join({ prior: { total_shares: 9000, market_cap: 90000 } })
    expect(valid.item.referenceShares?.previous).toEqual([{ date: '2026-12-10', count: 9000 }])
    expect(recheckHkStock(valid.item, valid.row, day)).toBe(true)
    valid.item.referenceShares!.previous![0].count = 1
    expect(recheckHkStock(valid.item, valid.row, day)).toBe(false)
  })
  it('cannot restore the proof by copying the Chinese alias, note, source or quoted price', async () => {
    const { item, row, data } = join()
    expect(recheckHkStock(item, { ...row }, day)).toBe(false)
    expect(recheckHkStock({ ...item, alias: '错误' }, row, day)).toBe(false)
    expect(recheckHkStock(item, join().row, day)).toBe(true)
    expect(recheckHkStock(item, join({ profile: { short_name: 'OTHER' } }).row, day)).toBe(false)
    expect(recheckHkStock(item, row, '2026-12-14')).toBe(false)
    const request = vi.fn<typeof fetch>(async () => {
      throw Error('unexpected request')
    })
    vi.spyOn(dojoQuotes, 'peek').mockResolvedValue(data)
    for (const copy of [structuredClone(item), { ...structuredClone(item), note: undefined }]) {
      expect(recheckHkStock(copy, row, day)).toBe(false)
      await expect(dojoHistory(copy, { request, now })).rejects.toMatchObject({
        code: 'unsupported',
      })
      await expect(dividendCalendar(copy, { request, now })).rejects.toMatchObject({
        code: 'unsupported',
      })
    }
    for (const flag of [
      { tushareHKWorld: true },
      { hkLocal: { listing: new Uint8Array() } },
      { hkex: true },
      { hkEodBulk: true },
      { eastmoney: true },
    ]) {
      await expect(dojoHistory(item, { request, now, ...flag })).rejects.toMatchObject({
        code: 'unsupported',
      })
      await expect(dividendCalendar(item, { request, now, ...flag })).rejects.toMatchObject({
        code: 'unsupported',
      })
    }
    expect(request).not.toHaveBeenCalled()
  })
})
