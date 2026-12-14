import { it, expect } from 'vitest'
import { readHkCompanies } from './asiaIndustry'
import { applyHkDojo } from './hkDojo'
import { recheckHkFund } from './hkFundIdentity'
import { dojoRows } from './dojo'
import { reviewedEtf } from './hkReviewedEtf'

const now = Date.parse('2026-12-14T04:00Z'),
  latest = '2026-12-11'
const full =
  'Global X Exchange Traded Funds Series OFC - Global X Asia USD Investment Grade Bond ETF'
const symbol = '3075.HK',
  name = 'GX ASUSD BOND',
  isin = 'HK0000945664',
  local = 'GX亚洲美债'
const summary =
  name +
  ' is an exchange-traded fund listed on the Hong Kong Stock Exchange under the ticker 3075 and traded in HKD. The fund is part of the Global X Funds range. It is classified as Fixed Income (Corporate Bonds).'
const directory = [
  symbol,
  name,
  'HKD',
  summary,
  'Fixed Income',
  'Corporate Bonds',
  'Global X Funds',
  'HKG',
  'XHKG',
  isin,
  'False',
]
const base = {
  ticker: symbol,
  symbol: 'ALL_HK',
  market: 'hk',
  full_exchange_name: 'HKSE',
  is_delisted: false,
  delisted_at: null,
  quote_type: 'ETF',
  first_traded_date: '2023-10-11T00:00:00+00:00',
  isin: null,
  short_name: name,
  long_name: full,
  zh_short_name: local,
  currency: 'HKD',
}
const other = {
  ...base,
  ticker: '9075.HK',
  short_name: name + '-U',
  zh_short_name: local + '-U',
  currency: 'USD',
}
const quote = {
  symbol,
  name: local,
  exchange: 'hk',
  quote_time: new Date(latest + 'T15:35:00Z'),
  open: 10,
  high: 11,
  low: 10,
  pre_close: 10,
  last_price: 11,
  volume: 500,
  amount: 5200,
  avg_price: 10.4,
  change: 1,
  change_percent: 10,
}
type Patch = Record<string, unknown>
function check(
  change: {
    meta?: Patch
    usd?: Patch | null
    extra?: Patch[]
    trade?: Patch
    dir?: string[]
    alias?: string
    stock?: boolean
  } = {},
) {
  const text = [
    'symbol,name,currency,summary,category_group,category,family,exchange,mic,isin,delisted',
    (change.dir ?? directory).join(','),
  ].join('\n')
  const fundCodes = new Set<string>()
  const funds = readHkCompanies(text, true, fundCodes)
  const data = dojoRows(
    [
      { ...base, ...change.meta },
      ...(change.usd === null ? [] : [{ ...other, ...change.usd }]),
      ...(change.extra ?? []),
    ],
    [{ ...quote, ...change.trade }],
    now,
  )
  const items = new Map([['03075', { ...funds.get('03075')!, alias: change.alias }]])
  const stats = applyHkDojo(items, data, undefined, {
    reserved: fundCodes,
    fundCodes,
    equityCodes: new Set(change.stock ? ['03075'] : []),
    funds,
    latest,
  })
  return { item: items.get('03075')!, stats, row: data.get(symbol)! }
}
it('区分港元与美元柜台，保留价格及涨跌，隐藏两张表单位不明的成交数', () => {
  const { item, row, stats } = check()
  expect(stats.supplementalFunds).toBe(1)
  expect(item).toMatchObject({
    id: 'HKEX:etf:3075.HK:HKD',
    alias: local,
    quote: { price: 11, change: 10, absoluteChange: 1 },
  })
  expect(item.quote?.volume).toBeUndefined()
  expect(item.quote?.turnover).toBeUndefined()
  expect(item.referenceShares).toBeUndefined()
  expect(item.note).toContain('单位未核实')
  expect(row.volume).toBe(500)
  expect(recheckHkFund(item, row, latest)).toBe(true)
  expect(recheckHkFund(structuredClone(item), row, latest)).toBe(false)
  item.quote!.volume = 500
  expect(recheckHkFund(item, row, latest)).toBe(false)
})
it('缺失另一柜台、冒用同一 ISIN、主档改名、杠杆或其他策略均不接受', () => {
  for (const meta of [
    { currency: 'USD' },
    { short_name: name + '-U' },
    { zh_short_name: local + '-U' },
    { long_name: full + ' Daily -2x', isin },
    { long_name: full + ' Inverse' },
    { first_traded_date: '2023-10-12' },
    { isin: 'HK0000756236' },
    { quote_type: 'EQUITY' },
    { is_delisted: true },
  ])
    expect(check({ meta }).stats.priced).toBe(0)
  for (const usd of [
    null,
    { ticker: '9876.HK' },
    { currency: 'HKD' },
    { long_name: full + ' T' },
    { short_name: name },
    { is_delisted: true },
  ])
    expect(check({ usd }).stats.priced).toBe(0)
  for (const extra of [
    [other],
    [base],
    [{ ...other, ticker: '9100.HK' }],
    [{ ...other, ticker: '9200.HK', long_name: 'Other', isin }],
  ])
    expect(check({ extra }).stats.priced).toBe(0)
  for (const [index, value] of [
    [1, name + ' INVERSE'],
    [3, summary + ' LEVERAGED'],
    [4, 'Derivatives'],
    [5, 'Trading'],
    [6, 'Other'],
    [9, 'HK0000756236'],
  ] as const) {
    const dir = directory.slice()
    dir[index] = value
    expect(check({ dir }).stats.priced).toBe(0)
  }
  expect(check({ stock: true }).stats.priced).toBe(0)
  expect(check({ alias: local }).stats.priced).toBe(0)
})
it('零成交、异常均价、跨日时间与中英文简称冲突保留缺价', () => {
  for (const trade of [
    { volume: 0, amount: 0, avg_price: 0 },
    { amount: 0 },
    { low: 12 },
    { change: -1 },
    { avg_price: 10.6 },
    { name: local + '-U' },
    { name: 'GX亚洲债' },
    { quote_time: new Date('2026-12-10T15:00:00Z') },
  ])
    expect(check({ trade }).stats.priced).toBe(0)
})

function reviewed(
  number: number,
  change: {
    family?: string
    meta?: Patch
    sibling?: Patch
    cny?: Patch | null
    extra?: Patch[]
    description?: string
    trade?: Patch
    date?: string
  } = {},
) {
  const code = '0' + number,
    ticker = number + '.HK',
    day = change.date ?? latest
  const r = reviewedEtf(ticker)!
  const description =
    change.description ??
    r.name +
      ' is an exchange-traded fund listed on the Hong Kong Stock Exchange under the ticker ' +
      number +
      ' and traded in HKD.' +
      (r.family ? ' The fund is part of the ' + r.family + ' range.' : '') +
      (number === 3440
        ? ' It is classified as Cash (Money Market Instruments).'
        : number === 3476
          ? ' It is classified as Alternatives (Blend).'
          : r.category
            ? ' It is classified as ' + r.group + ' (' + r.category + ').'
            : '')
  const fundCodes = new Set<string>()
  const funds = readHkCompanies(
    [
      'symbol,name,currency,summary,category_group,category,family,exchange,mic,isin,delisted',
      [
        ticker,
        r.name,
        'HKD',
        description,
        r.group,
        r.category,
        change.family ?? r.family,
        'HKG',
        'XHKG',
        r.isin,
        'False',
      ].join(','),
    ].join('\n'),
    true,
    fundCodes,
  )
  const profile = {
    ...base,
    ticker,
    short_name: r.short,
    zh_short_name: r.local,
    long_name: r.company,
    first_traded_date: r.listed + 'T00:00:00+00:00',
  }
  const data = dojoRows(
    [
      { ...profile, ...change.meta },
      ...(r.usd
        ? [
            {
              ...profile,
              ticker: r.usd[0],
              currency: 'USD',
              short_name: r.short + '-U',
              zh_short_name: (r.siblingLocal ?? r.local) + '-U',
              first_traded_date: r.usd[1] + 'T00:00:00+00:00',
              ...change.sibling,
            },
          ]
        : []),
      ...(r.cny && change.cny !== null
        ? [
            {
              ...profile,
              ticker: r.cny[0],
              currency: 'CNY',
              short_name: r.cnyShort ?? r.short + '-R',
              zh_short_name: (r.siblingLocal ?? r.local) + '-R',
              first_traded_date: r.cny[1] + 'T00:00:00+00:00',
              ...change.cny,
            },
          ]
        : []),
      ...(change.extra ?? []),
    ],
    [
      {
        ...quote,
        symbol: ticker,
        name: r.local,
        quote_time: new Date(day + 'T15:35:00Z'),
        ...change.trade,
      },
    ],
    day === latest ? now : Date.parse(day + 'T16:00:00Z'),
  )
  const items = new Map(funds)
  applyHkDojo(items, data, undefined, {
    reserved: fundCodes,
    fundCodes,
    equityCodes: new Set(),
    funds,
    latest: day,
  })
  return { item: items.get(code)!, row: data.get(ticker)! }
}

it('固定港元 ETF 的发行人及目录空字段，分别核对同类产品的标的、期限及柜台', () => {
  for (const code of [
    3064, 3076, 3132, 3139, 3186, 3419, 3436, 3444, 3456, 3472, 3486, 3519, 3589,
  ]) {
    const { item, row } = reviewed(code)
    expect(item.quote, String(code)).toMatchObject({ price: 11, change: 10 })
    expect(item.quote?.volume).toBeUndefined()
    expect(item.quote?.turnover).toBeUndefined()
    expect(item.referenceShares).toBeUndefined()
    expect(recheckHkFund(item, row, latest)).toBe(true)
    expect(reviewed(code, { family: 'Other' }).item.quote).toBeUndefined()
  }
  expect(reviewed(3132, { family: '' }).item.quote).toBeUndefined()
  expect(reviewed(3436, { meta: { short_name: 'HSCMS 7-10Y UST' } }).item.quote).toBeUndefined()
  expect(
    reviewed(3519, { meta: { long_name: reviewedEtf('3589.HK')!.company } }).item.quote,
  ).toBeUndefined()
  expect(reviewed(3472, { sibling: { currency: 'HKD' } }).item.quote).toBeUndefined()
  expect(reviewed(3472, { sibling: { ticker: '9473.HK' } }).item.quote).toBeUndefined()
  expect(reviewed(3472, { trade: { name: 'A华夏美元数-U' } }).item.quote).toBeUndefined()
  expect(reviewed(3132, { trade: { amount: 0 } }).item.quote).toBeUndefined()
  expect(reviewed(3132, { trade: { amount: 5400 } }).item.quote).toBeUndefined()
  const earlier = reviewed(3132, { date: '2026-12-10' })
  expect(earlier.row.date).toBe('2026-12-10')
  expect(earlier.item.quote).toBeUndefined()
  for (const ticker of [
    '9440.HK',
    '9483.HK',
    '83483.HK',
    '9472.HK',
    '41533.HK',
    '2800.HK',
    '2836.HK',
  ])
    expect(reviewedEtf(ticker)).toBeUndefined()
})
it('核对发行文件确定的份额类别、期限和主题，目录冲突只能匹配复核过的整条记录', () => {
  for (const number of [
    3003, 3039, 3169, 3410, 3435, 3440, 3441, 3442, 3457, 3471, 3473, 3476, 3483, 3488, 3533, 3535,
  ]) {
    const { item, row } = reviewed(number)
    expect(item.quote, String(number)).toMatchObject({ price: 11, change: 10 })
    expect(item.industry).toContain(' · ')
    expect(item.quote?.volume).toBeUndefined()
    expect(item.quote?.turnover).toBeUndefined()
    expect(item.referenceShares).toBeUndefined()
    expect(recheckHkFund(item, row, latest)).toBe(true)
    expect(recheckHkFund({ ...item, industry: '其他' }, row, latest)).toBe(false)
    expect(reviewed(number, { description: 'changed' }).item.quote).toBeUndefined()
    expect(reviewed(number, { family: 'Other' }).item.quote).toBeUndefined()
    expect(reviewed(number, { date: '2026-12-10' }).item.quote).toBeUndefined()
    expect(reviewed(number, { trade: { volume: 0 } }).item.quote).toBeUndefined()
  }
  expect(reviewed(3435).item.industry).toContain('7 至 10 年期')
  expect(reviewed(3440).item.industry).toContain('0 至 3 个月')
  expect(reviewed(3483).item.industry).toBe('权益 · 亚太高股息')
  expect(reviewed(3533, { sibling: { ticker: '9533.HK' } }).item.quote).toBeUndefined()
  expect(reviewed(3435, { meta: { short_name: 'HSCMS 1-3Y UST' } }).item.quote).toBeUndefined()
})
it('三个交易柜台逐项核对，仅用港元柜台本身的量价', () => {
  for (const cny of [
    null,
    { currency: 'USD' },
    { isin: 'HK0001176731' },
    { short_name: 'EFUND APAC HD-U' },
    { zh_short_name: '易方达高股息-U' },
    { first_traded_date: '2025-12-09T00:00:00+00:00' },
    { is_delisted: true },
  ])
    expect(reviewed(3483, { cny }).item.quote).toBeUndefined()
  for (const sibling of [
    { currency: 'CNY' },
    { ticker: '9484.HK' },
    { zh_short_name: '易方达高股息-R' },
  ])
    expect(reviewed(3483, { sibling }).item.quote).toBeUndefined()
  expect(
    reviewed(3483, { extra: [{ ...base, ticker: '83483.HK', is_delisted: true }] }).item.quote,
  ).toBeUndefined()
  expect(reviewed(3483, { trade: { symbol: '83483.HK' } }).item.quote).toBeUndefined()
  expect(reviewed(3483, { trade: { name: '易方达高股息-U' } }).item.quote).toBeUndefined()
  expect(reviewed(3483, { trade: { amount: 5800 } }).item.quote).toBeUndefined()
})
