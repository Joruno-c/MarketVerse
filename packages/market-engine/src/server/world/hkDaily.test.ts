import { describe, expect, it, vi } from 'vitest'
import type { WorldItem } from '@marketverse/shared'
import { readHkCompanies } from './asiaIndustry'
import { asiaHistory, eastAsiaQuote } from './asia'
import { applyHkDojo } from './hkDojo'
import { dojoRows } from './dojo'
import { recheckHkStock } from './hkIdentity'
import { recheckHkFund } from './hkFundIdentity'

const objectives = [
  [
    '7226.HK',
    'HK0000672946',
    'CSOP Hang Seng TECH Index Daily (2x) Leveraged Product',
    'Hang Seng TECH Index',
    2,
    '2020-12-10',
    'XL2CSOPHSTECH',
    '南方2倍做多恒科',
    1,
  ],
  [
    '7233.HK',
    'HK0000629656',
    'CSOP CSI 300 Index Daily (2x) Leveraged Product',
    'CSI 300 Index',
    2,
    '2020-07-24',
    'XL2CSOPCSI300',
    '南方2倍做多沪深300',
    2,
  ],
  [
    '7262.HK',
    'HK0001014262',
    'CSOP NIKKEI 225 2X LEV PRD',
    'Nikkei 225',
    2,
    '2024-06-03',
    'FL2 CSOP NIKKEI',
    '南方2倍做多日经',
    1,
  ],
  [
    '7266.HK',
    'HK0000604659',
    'CSOP NASDAQ-100 Index Daily (2x) Leveraged Product',
    'NASDAQ-100 Index',
    2,
    '2020-05-15',
    'FL2CSOPNASDAQ',
    '南方2倍做多纳指',
    2,
  ],
  [
    '7288.HK',
    'HK0000330164',
    'FL2 CSOP HSCEI',
    'Hang Seng China Enterprises Index',
    2,
    '2017-03-14',
    'FL2 CSOP HSCEI',
    '南方2倍做多国指',
    0,
  ],
  [
    '7300.HK',
    'HK0000330156',
    'FI CSOP HSI',
    'Hang Seng Index',
    -1,
    '2017-03-14',
    'FI CSOP HSI',
    'FI南方恒指',
    1,
  ],
  [
    '7500.HK',
    'HK0000503190',
    'FI2 CSOP HSI',
    'Hang Seng Index',
    -2,
    '2019-05-27',
    'FI2 CSOP HSI',
    '南方2倍做空恒指',
    1,
  ],
  [
    '7552.HK',
    'HK0000672953',
    'CSOP Hang Seng TECH Index Daily (-2x) Inverse Product',
    'Hang Seng TECH Index',
    -2,
    '2020-12-10',
    'XI2CSOPHSTECH',
    '南方2倍做空恒科',
    1,
  ],
  [
    '7568.HK',
    'HK0000528882',
    'CSOP NASDAQ-100 Index Daily (-2x) Inverse Product',
    'NASDAQ-100 Index',
    -2,
    '2019-09-19',
    'FI2CSOPNASDAQ',
    '南方2倍做空纳指',
    0,
  ],
  [
    '7588.HK',
    'HK0000330172',
    'FI2 CSOP HSCEI',
    'Hang Seng China Enterprises Index',
    -2,
    '2017-03-14',
    'FI2 CSOP HSCEI',
    '南方2倍做空国指',
    0,
  ],
] as const
const companies = [
  [
    '0527.HK',
    'KYG2118V1178',
    'China Ruifeng Renewable Energy Holdings Limited',
    'Ruifeng Green Energy AI Computing Holdings Limited',
    'RF GREEN EN AI',
    '瑞风绿能智算',
    '2006-06-09',
  ],
  [
    '0905.HK',
    'BMG3932X1231',
    'Global Mastermind Capital Limited',
    'Walnut Capital Limited',
    'WALNUT CAP',
    '胡桃资本',
    '2000-01-24',
  ],
  [
    '1196.HK',
    'BMG7403L1384',
    'Realord Group Holdings Limited',
    'Realord Technology Company Limited',
    'REALORD TECH',
    '伟禄科技股份',
    '2001-05-28',
  ],
  [
    '1489.HK',
    'KYG3774A1085',
    'GC Construction Holdings Limited',
    'Wisewin Innotech Group Limited',
    'WISEWIN INNOTEC',
    '智盈科创',
    '2022-10-10',
  ],
  [
    '1570.HK',
    'SG1CD6000000',
    'Weiye Holdings Limited',
    'DJSH International Holdings Limited',
    "DJSH INT'L",
    '鼎吉盛国际',
    '2016-04-06',
  ],
  [
    '1657.HK',
    'KYG8061B1077',
    'SG Group Holdings Limited',
    'Sefon Holdings Limited',
    'SEFON HOLDINGS',
    '四方伟业控股',
    '2017-03-21',
  ],
  [
    '1981.HK',
    'KYG1965A1013',
    'Cathay Media and Education Group Inc.',
    'Cathay Group Holdings Inc.',
    'CATHAY GP HLDGS',
    '华夏控股',
    '2020-07-15',
  ],
  [
    '0103.HK',
    'HK0001215935',
    'Shougang Concord Century Holdings Limited',
    'Shougang Century Holdings Limited',
    'SHOUGANG CENT',
    '首佳科技',
    '2000-01-04',
  ],
  [
    '0776.HK',
    'KYG4750S1131',
    'Imperium Group Global Holdings Limited',
    'Imperium Technology Group Limited',
    'IMPERIUM TEC GP',
    '帝国科技集团',
    '2005-10-13',
  ],
  [
    '1347.HK',
    'HK0000218211',
    'Hua Hong Semiconductor Limited',
    'Hua Hong Grace Semiconductor Limited',
    'HUA HONG GRACE',
    '华虹宏力',
    '2014-10-15',
  ],
  [
    '2175.HK',
    'KYG2124H1020',
    'China General Education Group Limited',
    'Trillion Holding Group Limited',
    'TRILLION HLDG',
    '万艺控股集团',
    '2021-07-16',
  ],
  [
    '6123.HK',
    'KYG9877D1051',
    'YTO Express (International) Holdings Limited',
    'YTO International Express and Supply Chain Technology Limited',
    'YTO INTL EXP',
    '圆通国际快递',
    '2014-07-11',
  ],
  [
    '8073.HK',
    'BMG215971026',
    'China Singyes New Materials Holdings Limited',
    'China Shuifa Singyes New Materials Holdings Limited',
    'SFSY NEW MAT',
    '水发兴业新材料',
    '2017-07-24',
  ],
  [
    '8087.HK',
    'KYG8442C1886',
    'China 33 Media Group Limited',
    'China 33 Group Limited',
    'CHINA 33 GROUP',
    '中国三三集团',
    '2011-02-28',
  ],
] as const
const day = '2026-12-11',
  now = Date.parse('2026-12-13T08:00:00Z')
const header =
  'symbol,name,summary,currency,sector,h5,industry,exchange,mic,h9,h10,h11,h12,h13,website,h15,isin,h17,h18,h19,h20,delisted'
const etf = 'symbol,name,currency,summary,category_group,category,family,exchange,mic,isin,delisted'
const csv = (x: string[]) => x.map((v) => '"' + v.replaceAll('"', '""') + '"').join(',')
type Change = Record<string, unknown>
type Identity = readonly [string, string, string, string, string, string, string]
type Input = {
  objective?: (typeof objectives)[number]
  product?: Identity
  rename?: Identity
  listing?: Partial<Record<number, string>>
  otherListing?: Partial<Record<number, string>>
  other?: Change
  master?: Change
  trade?: Change
  item?: Partial<WorldItem>
  latest?: string
  noProof?: boolean
  conflict?: boolean
  clone?: boolean
}
function testJoin(o: Input = {}) {
  const [s, i, n, index, k, d, en, cn, series] = o.objective ?? objectives[4]
  const title =
    (series === 0
      ? ''
      : 'CSOP Leveraged and Inverse Series' + (series === 2 ? ' II' : '') + ' - ') +
    'CSOP ' +
    index +
    ' Daily (' +
    k +
    'x) ' +
    (k > 0 ? 'Leveraged' : 'Inverse') +
    ' Product'
  const [symbol, isin, name, long_name, short_name, local, first_traded_date] = o.rename ??
    o.product ?? [s, i, n, title, en, cn, d]
  const ref = '0' + symbol.slice(0, 4),
    site = 'https://www.market-research.hk'
  const line = o.rename
    ? [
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
        site,
        '',
        isin,
        '',
        '',
        '',
        '',
        'False',
      ]
    : [
        symbol,
        name,
        'HKD',
        '',
        'Derivatives',
        'Trading',
        'CSOP Asset Management',
        'HKG',
        'XHKG',
        isin,
        'False',
      ]
  const rows = [o.rename ? header : etf, csv(Object.assign([...line], o.listing))]
  if (o.otherListing) rows.push(csv(Object.assign([...line], o.otherListing)))
  const codes = new Set<string>()
  const directory = readHkCompanies(rows.join('\n'), !o.rename, codes)
  const original = directory.get(ref)!
  const items = new Map<string, WorldItem>([[ref, { ...original, ...o.item }]])
  if (o.clone) directory.set(ref, { ...original })
  const master = {
    ticker: symbol,
    short_name,
    long_name,
    market: 'hk',
    full_exchange_name: 'HKSE',
    quote_type: o.rename ? 'EQUITY' : 'ETF',
    first_traded_date,
    website: site,
    zh_short_name: local,
    symbol: 'ALL_HK',
    isin: null,
    currency: 'HKD',
    delisted_at: null,
    is_delisted: false,
    ...o.master,
  }
  const trade = {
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
    ...o.trade,
  }
  const data = dojoRows([master, ...(o.other ? [{ ...master, ...o.other }] : [])], [trade], now)
  const conflict = new Set(o.conflict ? [ref] : [])
  const options = {
    reserved: codes,
    latest: o.latest ?? day,
    ...(o.rename
      ? { equities: directory, fundCodes: conflict }
      : { funds: directory, fundCodes: codes, equityCodes: conflict }),
  }
  const stats = applyHkDojo(items, data, undefined, o.noProof ? undefined : options)
  return { stats, item: items.get(ref)!, row: data.get(symbol)! }
}
function missing(o: Input) {
  const { stats, item } = testJoin(o)
  expect(stats.priced, JSON.stringify(o)).toBe(0)
  expect(item.quote).toBeUndefined()
  expect(item.referenceShares).toBeUndefined()
  expect(item.hkIndication).toBeUndefined()
}

describe('HK reviewed daily leverage and inverse products', () => {
  const summary = (name: string, code: string, csop = false) =>
    name +
    ' is an exchange-traded fund listed on the Hong Kong Stock Exchange under the ticker ' +
    code +
    ' and traded in HKD.' +
    (csop
      ? ' The fund is part of the CSOP Asset Management range. It is classified as Derivatives (Trading).'
      : '')
  it('仅用核对过的完整目录字段弥补管理人缺项与类别冲突', () => {
    const inputs: [Identity, string[], string][] = [
      [
        [
          '7200.HK',
          'HK0000330149',
          'FL2 CSOP HSI',
          'CSOP Leveraged and Inverse Series - CSOP Hang Seng Index Daily (2x) Leveraged Product',
          'FL2 CSOP HSI',
          '南方2倍做多恒指',
          '2017-03-14T00:00:00+00:00',
        ],
        ['', '', ''],
        '恒生指数 · 每日目标 +2 倍',
      ],
      [
        [
          '7515.HK',
          'HK0001014270',
          'CSOP NIKKEI 225 -2 INVR PRD',
          'CSOP Leveraged and Inverse Series - CSOP Nikkei 225 Daily (-2x) Inverse Product',
          'FI2 CSOP NIKKEI',
          '南方2倍做空日经',
          '2024-06-03T00:00:00+00:00',
        ],
        ['Equities', '', 'CSOP Asset Management'],
        '日经 225 指数 · 每日目标 -2 倍',
      ],
    ]
    for (const [product, [group, category, family], industry] of inputs) {
      const listing = {
        3: summary(product[2], product[0].slice(0, 4), !!family),
        4: group,
        5: category,
        6: family,
      }
      const input = { product, listing }
      expect(testJoin(input).item).toMatchObject({
        kind: 'security',
        industry,
        quote: { price: 10 },
      })
      for (const mismatch of [{ 5: 'Options' }, { 6: 'Other' }, { 3: listing[3] + ' changed' }]) {
        const item = testJoin({ ...input, listing: { ...listing, ...mismatch } }).item
        expect(item.sector).toBe('待分类')
        expect(item.quote).toBeUndefined()
      }
      missing({ ...input, trade: { volume: 0 } })
      missing({ ...input, master: { currency: 'USD' } })
      missing({ ...input, otherListing: { 0: '9700.HK' } })
      missing({ ...input, latest: '2026-12-14' })
    }
  })
  it('港元柜台与美元柜台必须各有一份主档，名称末尾的 USD 不能改变报价币种', () => {
    const product: Identity = [
      '7366.HK',
      'HK0001121224',
      'CSOP Tesla Daily (-2x) Inverse Product USD',
      'CSOP Leveraged and Inverse Series - CSOP Tesla Daily Max (-2x) Inverse Product',
      'XI2CSOPTSLA',
      '南方2倍做空特斯拉',
      '2025-04-14T00:00:00+00:00',
    ]
    const other = {
      ticker: '9366.HK',
      short_name: 'XI2CSOPTSLA-U',
      zh_short_name: '09366',
      currency: 'USD',
    }
    const input = { product, listing: { 3: summary(product[2], '7366', true) }, other }
    const item = testJoin(input).item
    expect(item).toMatchObject({
      currency: 'HKD',
      kind: 'security',
      industry: '特斯拉 · 每日反向上限 2 倍',
      quote: { price: 10 },
    })
    expect(item.note).toContain('本条为港元柜台')
    missing({ ...input, other: undefined })
    missing({ ...input, other: { ...other, zh_short_name: '09766' } })
    missing({ ...input, trade: { symbol: '9366.HK' } })
    missing({ ...input, master: { currency: 'USD' } })
  })
  it('旧主档中的三星反向产品须核对美元柜台的完整中文简称', () => {
    const product: Identity = [
      '7347.HK',
      'HK0001121364',
      'CSOP SS EL MAX -2X INV',
      'Csop Leveraged And Inverse Series - Csop Samsung Electronics Daily (-2x) Inverse Product',
      'XI2CSOPSMSN',
      '南方2倍做空三星',
      '2025-06-02T00:00:00+00:00',
    ]
    const other = {
      ticker: '9347.HK',
      short_name: 'XI2CSOPSMSN-U',
      zh_short_name: 'XI二南三星-U',
      currency: 'USD',
    }
    const input = { product, listing: { 3: summary(product[2], '7347', true) }, other }
    expect(testJoin(input).item).toMatchObject({
      industry: '三星电子 · 每日反向上限 2 倍',
      quote: { price: 10 },
    })
    missing({ ...input, other: { ...other, zh_short_name: '09347' } })
    missing({ ...input, other: { ...other, zh_short_name: 'XI二南三星' } })
    missing({ ...input, other: { ...other, ticker: '9747.HK' } })
  })
  it('即使收到看似完整的量价，管理人冲突及无主档的产品只能分类', () => {
    const products: [Identity, string, boolean][] = [
      [
        [
          '7234.HK',
          'HK0000828696',
          'XL2 BOS CHINEXT',
          'Bosera ProShares SZSE ChiNext Daily (2x) Leveraged Product',
          'XL2 BOS CHINEXT',
          '博时2倍做多创业板',
          '2022-05-12T00:00:00+00:00',
        ],
        '创业板指数 · 每日目标 +2 倍',
        true,
      ],
      [
        [
          '7772.HK',
          'HK0001374161',
          'XLQCSOPKIOXIA',
          'CSOP KIOXIA Daily Max (1.25x) Leveraged Product',
          'XLQCSOPKIOXIA',
          '铠侠产品',
          '2026-11-10T00:00:00+00:00',
        ],
        '铠侠 · 每日做多上限 1.25 倍',
        false,
      ],
    ]
    for (const [product, industry, conflict] of products) {
      const input = {
        product,
        listing: {
          3: summary(product[2], product[0].slice(0, 4), conflict),
          ...(conflict ? {} : { 4: '', 5: '', 6: '' }),
        },
      }
      expect(testJoin(input).item).toMatchObject({ kind: 'security', industry })
      missing(input)
    }
  })
  it('区分每日上限与固定目标，美元柜台仅作身份核对', () => {
    const name = 'CSOP COINBASE DAILY MAX -2X'
    const isin = 'HK0001121265'
    const description =
      name +
      ' is an exchange-traded fund listed on the Hong Kong Stock Exchange under the ticker 7311 and traded in HKD. ' +
      'The fund is part of the CSOP Asset Management range. It is classified as Derivatives (Trading).'
    const long_name =
      'CSOP Leveraged and Inverse Series  - CSOP Coinbase Daily Max (-2x) Inverse Product'
    const master = {
      ticker: '7311.HK',
      short_name: 'XI2CSOPCOIN',
      zh_short_name: '南方2倍做空Coinbase',
      long_name,
      first_traded_date: '2025-04-14T00:00:00+00:00',
      currency: 'HKD',
      market: 'hk',
      symbol: 'ALL_HK',
      full_exchange_name: 'HKSE',
      quote_type: 'ETF',
      is_delisted: false,
      delisted_at: null,
      isin: null,
    }
    const usd = {
      ...master,
      ticker: '9311.HK',
      short_name: 'XI2CSOPCOIN-U',
      zh_short_name: '09311',
      currency: 'USD',
    }
    const trade = {
      symbol: '7311.HK',
      name: master.zh_short_name,
      quote_time: new Date(day + 'T15:15:35Z'),
      exchange: 'hk',
      pre_close: 8,
      open: 9,
      high: 11,
      low: 8,
      last_price: 10,
      volume: 100,
      amount: 950,
      avg_price: 9.5,
      change: 2,
      change_percent: 25,
    }
    const join = (opts: { rows?: Change[]; trades?: Change[]; summary?: string } = {}) => {
      const codes = new Set<string>()
      const line = [
        '7311.HK',
        name,
        'HKD',
        opts.summary ?? description,
        'Derivatives',
        'Trading',
        'CSOP Asset Management',
        'HKG',
        'XHKG',
        isin,
        'False',
      ]
      const funds = readHkCompanies(etf + '\n' + csv(line), true, codes)
      const items = new Map(funds)
      const data = dojoRows(opts.rows ?? [master, usd], opts.trades ?? [trade], now)
      applyHkDojo(items, data, undefined, {
        reserved: codes,
        latest: day,
        funds,
        fundCodes: codes,
        equityCodes: new Set(),
      })
      return items.get('07311')!
    }
    const priced = join()
    expect(priced).toMatchObject({
      category: '每日反向产品',
      kind: 'security',
      industry: 'Coinbase · 每日反向上限 2 倍',
      quote: { price: 10, id: 'HKEX:etf:7311.HK:HKD' },
    })
    expect(priced.note).toContain('实际目标以当日公告为准')
    expect(priced.quote?.volume).toBeUndefined()
    expect(priced.referenceShares).toBeUndefined()
    expect(join({ summary: description + ' changed' }).sector).toBe('待分类')
    for (const rows of [
      [master],
      [master, usd, usd],
      [master, { ...usd, currency: 'CNY' }],
      [master, { ...usd, isin }],
      [master, { ...usd, is_delisted: true }],
      [master, { ...usd, long_name: 'Another product' }],
      [master, { ...usd, short_name: 'XI2CSOPCOIN' }],
      [{ ...master, long_name: long_name.replace(' Max', '') }, usd],
      [master, usd, { ...usd, ticker: '09311.HK', long_name: 'Other', short_name: 'OTHER' }],
    ])
      expect(join({ rows }).quote).toBeUndefined()
    for (const trades of [
      [trade, trade],
      [{ ...trade, volume: 0 }],
      [{ ...trade, symbol: '9311.HK' }],
      [{ ...trade, quote_time: new Date('2026-12-10T15:55:00Z') }],
    ])
      expect(join({ trades }).quote).toBeUndefined()
  })
  it('retains legacy IDs and checks all signed daily objectives without granting ETF permissions', () => {
    for (const objective of objectives) {
      const [symbol, , , , daily] = objective
      const { stats, item, row } = testJoin({ objective })
      expect(stats).toMatchObject({
        priced: 1,
        daily: 1,
        trusts: 0,
        funds: 0,
        supplementalFunds: 0,
      })
      expect(item).toMatchObject({
        kind: 'security',
        category: daily > 0 ? '每日杠杆产品' : '每日反向产品',
        id: 'HKEX:etf:' + symbol + ':HKD',
        currency: 'HKD',
        quote: { price: 10 },
      })
      expect(item.quote?.volume).toBeUndefined()
      expect(item.quote?.turnover).toBeUndefined()
      expect(item.note).toContain('多日累计回报')
      expect(item.note).toContain('数量单位未核实')
      expect(item.industry).toContain('每日目标 ' + (daily > 0 ? '+' : '') + daily + ' 倍')
      expect(item.quote?.marketCap).toBeUndefined()
      expect(item.referenceShares).toBeUndefined()
      expect(recheckHkFund(item, row, day)).not.toBe(true)
    }
  })
  it('rejects daily maximums, sign, index, issuer or currency changes, missing and reused evidence', () => {
    for (const listing of [
      { 3: 'CSOP Hang Seng China Enterprises Index Daily Max (2x)' },
      { 1: 'FI2 CSOP HSCEI' },
      { 4: 'Equities' },
      { 5: '' },
      { 6: 'Other' },
      { 6: '' },
      { 9: 'HK0000330172' },
      { 2: 'USD' },
    ])
      missing({ listing })
    const long = 'CSOP Hang Seng China Enterprises Index Daily (2x) Leveraged Product'
    for (const master of [
      { long_name: long.replace('Daily', 'Daily Max') },
      { long_name: long.replace('2x', '-2x') },
      { long_name: long.replace(' China Enterprises', '') },
      { short_name: 'FL2 CSOP HSI' },
      { zh_short_name: '南方2倍做空国指' },
      { first_traded_date: '2026-01-16' },
      { isin: 'HK0000330172' },
      { quote_type: 'EQUITY' },
      { currency: 'CNY' },
      { is_delisted: true },
    ])
      missing({ master })
    for (const o of [
      {
        other: { ticker: '8790.HK', short_name: 'Other', zh_short_name: '别的', is_delisted: true },
      },
      {
        other: {
          ticker: '8790.HK',
          short_name: 'Other',
          zh_short_name: '别的',
          long_name: 'Other',
          isin: 'HK0000330164',
        },
      },
      { other: { ticker: '8790.HK', is_delisted: true } },
      { otherListing: { 0: '7731.HK', 1: 'Changed fund' } },
      { noProof: true },
      { clone: true },
      { conflict: true },
      { item: { alias: '南方2倍做多国指' } },
      { latest: '2026-12-14' },
    ])
      missing(o)
    for (const trade of [
      { volume: 0 },
      { avg_price: 10 },
      { last_price: 12 },
      { amount: 0 },
      { change_percent: 12 },
      { change: 1.5 },
      { name: '南方2倍做空国指' },
    ])
      missing({ trade })
  })
  it('keeps unverified products and depositary receipts separate from ordinary shares', async () => {
    const { item } = testJoin({ listing: { 6: '' } })
    expect(item).toMatchObject({ kind: 'security', category: '产品待核' })
    const row = csv([
      '6228.HK',
      'MERDEKAGOLD-DRS',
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
      'US5889221124',
      '',
      '',
      '',
      '',
      'False',
    ])
    const receipt = readHkCompanies(header + '\n' + row).get('06228')!
    expect(receipt).toMatchObject({
      kind: 'security',
      category: '香港存托凭证',
      id: 'HKEX:stock:6228.HK:HKD',
    })
    const mislabeled = row
      .replace('6228.HK', '7288.HK')
      .replace('MERDEKAGOLD-DRS', 'Unknown')
      .replace('US5889221124', 'HK0000330164')
    expect(readHkCompanies(header + '\n' + mislabeled).get('07288')).toMatchObject({
      kind: 'security',
      category: '产品待核',
      id: 'HKEX:stock:7288.HK:HKD',
    })
    const request = vi.fn()
    for (const x of [item, receipt, testJoin().item]) {
      expect(eastAsiaQuote(x, { f2: 10, f124: Math.floor(now / 1000) }, now)).toBeUndefined()
      await expect(asiaHistory(x, { now, request, eastmoney: true })).rejects.toThrow()
    }
    expect(request).not.toHaveBeenCalled()
  })
})
describe('HK announcements that changed the public name', () => {
  it('只认可公告所载域名的先后顺序，拒绝名称正确但域名不符或被其他代码复用的记录', () => {
    const rows: [Identity, string, string][] = [
      [
        [
          '0412.HK',
          'BMG805AL1070',
          'China Shandong Hi-Speed Financial Group Limited',
          'Shandong Hi-Speed Holdings Group Limited',
          'SDHG',
          '山高控股',
          '2005-09-29',
        ],
        'http://www.csfg.com.hk',
        'https://www.sdhg.com.hk',
      ],
      [
        [
          '0952.HK',
          'BMG2118X1056',
          'China Tonghai International Financial Limited',
          'Quam Plus International Financial Limited',
          'QUAM PLUS FIN',
          '华富建业金融',
          '2005-09-29',
        ],
        'http://www.tonghaifinancial.com',
        'https://www.quamplus.com',
      ],
      [
        [
          '1253.HK',
          'KYG2119S1131',
          'China Greenland Broad Greenstate Group Company Limited',
          'China Green Broad Ecological Technology Company Limited',
          'GREEN BROAD',
          '绿博生态',
          '2014-07-21',
        ],
        'http://www.greenland-broadgreenstate.com.cn',
        'https://www.greenbroad-ecological.com.cn',
      ],
      [
        [
          '1312.HK',
          'KYG8918D1088',
          'Tongfang Kontafarma Holdings Limited',
          'Kontafarma China Holdings Limited',
          'KONTA CHINA',
          '华控康泰',
          '2012-01-18',
        ],
        'http://www.tfkf.com.hk',
        'https://www.kontafarma.com.hk',
      ],
      [
        [
          '1501.HK',
          'CNE100003NH7',
          'Shanghai Kindly Medical Instruments Co., Ltd.',
          'Shanghai INT Medical Instruments Co., Ltd.',
          'INT MEDICAL',
          '瑛泰医疗',
          '2019-11-08',
        ],
        'http://www.kdl-int.com',
        'https://int-medical.com',
      ],
      [
        [
          '1735.HK',
          'KYG2006G1313',
          'Central Holding Group Co. Ltd.',
          'Central AI Technology Group Limited',
          'CENTRAL AI',
          '中环智算',
          '2018-03-29',
        ],
        'https://www.centralenergy.cn',
        'https://www.centralenergy.cn',
      ],
      [
        [
          '1830.HK',
          'KYG7013H1056',
          'Perfect Shape Medical Limited',
          'Perfect Medical Health Management Limited',
          'PERFECT MEDICAL',
          '完美医疗',
          '2012-02-10',
        ],
        'http://www.psmedical.com.hk',
        'https://perfectmedical.com',
      ],
      [
        [
          '9677.HK',
          'CNE100004280',
          'Weihai City Commercial Bank Co., Ltd.',
          'Weihai Bank Co., Ltd.',
          'WEIHAI BANK',
          '威海银行',
          '2020-10-12',
        ],
        'http://www.whccb.com',
        'https://www.whccb.com',
      ],
    ]
    for (const [rename, oldSite, newSite] of rows) {
      const input = { rename, listing: { 14: oldSite }, master: { website: newSite } }
      const { stats, item, row } = testJoin(input)
      expect(stats.renamed).toBe(1)
      expect(recheckHkStock(item, row, day)).toBe(true)
      missing({ ...input, listing: { 14: 'https://www.unrelated.hk' } })
      missing({ ...input, master: { website: 'https://www.unrelated.hk' } })
      missing({ ...input, master: { website: newSite + '/page' } })
      missing({ ...input, trade: { volume: 0 } })
      missing({ ...input, trade: { market_cap: 100 } })
      missing({ ...input, other: { ticker: '2940.HK', is_delisted: true } })
      missing({ ...input, latest: '2026-12-14' })
      if (new URL(oldSite).hostname !== new URL(newSite).hostname) {
        missing({ ...input, listing: { 14: newSite }, master: { website: oldSite } })
        missing({ ...input, listing: { 14: newSite } })
      }
    }
  })
  it('checks exact old/new names, date, listing, ISIN, two matching domain fingerprints and share basis', () => {
    for (const rename of companies) {
      const { item, row, stats } = testJoin({ rename })
      expect(stats).toMatchObject({ renamed: 1, priced: 1, disclosed: 0, supplemental: 0 })
      expect(item).toMatchObject({
        kind: 'stock',
        alias: rename[5],
        quote: { price: 10, marketCap: 100000 },
        referenceShares: { count: 10000 },
      })
      expect(recheckHkStock(item, row, day)).toBe(true)
      expect(recheckHkStock({ ...item, quote: { ...item.quote! } }, row, day)).toBe(false)
      expect(
        recheckHkStock(
          {
            ...item,
            referenceShares: {
              ...item.referenceShares!,
              source: 'AlphaDojo',
              previous: [{ date: '2026-12-10', count: 1 }],
            },
          },
          row,
          day,
        ),
      ).toBe(false)
    }
  })
  it('vetoes reused listings, missing or inconsistent domains, stale and zero-volume records', () => {
    const rename = companies[0]
    for (const master of [
      { website: 'https://unrelated.hk' },
      { website: null },
      { website: 'https://market-research.hk/some-page' },
      { short_name: 'OTHER' },
      { long_name: rename[3] + ' Group' },
      { first_traded_date: '2026-10-03' },
      { isin: 'HK0000330172' },
    ])
      missing({ rename, master })
    for (const o of [
      { noProof: true },
      { clone: true },
      { conflict: true },
      { latest: '2026-12-14' },
      { trade: { volume: 0 } },
      { trade: { market_cap: 50 } },
      { otherListing: { 0: '0008.HK', 1: 'Other' } },
      { listing: { 1: 'Unrelated name' } },
      { listing: { 14: '' } },
      { other: { ticker: '2990.HK', is_delisted: true } },
    ])
      missing({ rename, ...o })
  })
})
