import { createHash } from 'node:crypto'
import { hkRestrictedCounter, type WorldItem } from '@marketverse/shared'
import type { DojoRow } from './dojo'
import { validIsin } from './usFinance'
import { record } from './usTransport'

// Review evidence in WORLD_ASIA. Never download disclosure or directory links.
// Keep an issuer's variable upper bound separate from a fixed daily target.
// These are the objectives in the issuer's registered titles, not returns.
const indexNames = {
  'Hang Seng TECH Index': '恒生科技指数',
  'CSI 300 Index': '沪深 300 指数',
  'NASDAQ-100 Index': '纳斯达克 100 指数',
  'Nikkei 225': '日经 225 指数',
  'Hang Seng Index': '恒生指数',
  'Hang Seng China Enterprises Index': '恒生中国企业指数',
} as const
type Product = {
  isin: string
  daily: -2 | -1 | 2 | 1.25
  name: string
  warning?: string
  directory?: [group: string, category: string, family: string]
} & (
  | { target: string; variable: boolean; hash: string; catalogueOnly: true }
  | ({ short: string; local: string; first: string } & (
      | { index: keyof typeof indexNames; series: 0 | 1 | 2 }
      | {
          target: string
          title: string
          variable: boolean
          dual: boolean
          usdLocal?: string
          hash: string
        }
    ))
)
const reviewed = new Map<string, Product>([
  // Exact directory snapshots with separately reviewed issuer evidence.
  // Known conflicting labels never become general aliases for later records.
  [
    '7200.HK',
    {
      isin: 'HK0000330149',
      name: 'FL2 CSOP HSI',
      hash: '33bc2d67a002978a7664504640b0472a26e69545d039d9ac2b1b62f49f5fa456',
      target: '恒生指数',
      daily: 2,
      variable: false,
      short: 'FL2 CSOP HSI',
      local: '南方2倍做多恒指',
      first: '2017-03-14',
      title:
        'CSOP Leveraged and Inverse Series - CSOP Hang Seng Index Daily (2x) Leveraged Product',
      dual: false,
      directory: ['', '', ''],
    },
  ],
  [
    '7234.HK',
    {
      isin: 'HK0000828696',
      name: 'XL2 BOS CHINEXT',
      hash: '86e45fd5e81bf006085841c96996e165faf87cbe510479f4d2283b21e7402fec',
      target: '创业板指数',
      daily: 2,
      variable: false,
      catalogueOnly: true,
      warning: '博时产品。开放目录中的管理人资料与发行文件冲突，暂不展示参考价。',
    },
  ],
  [
    '7261.HK',
    {
      isin: 'HK0000306594',
      name: 'ChinaAMC NASDAQ-100 Index Daily (2x) Leveraged Product',
      hash: 'bd0886b27d554008c7cfec340191c052f6c8abaf64df5f19090d7eb24b9943f5',
      target: '纳斯达克 100 指数',
      daily: 2,
      variable: false,
      short: 'FL2CAMNDQ100',
      local: '华夏2倍做多纳指',
      first: '2016-09-27',
      title:
        'ChinaAMC Leveraged/Inverse Series - ChinaAMC Direxion NASDAQ-100 Daily (2x) Leveraged Product',
      dual: false,
      warning: '华夏产品。Direxion 为历史名称的一部分。',
      directory: ['Derivatives', 'Trading', 'Direxion Funds'],
    },
  ],
  [
    '7347.HK',
    {
      isin: 'HK0001121364',
      name: 'CSOP SS EL MAX -2X INV',
      hash: 'a57e256ee4f09d6582262effed24c68b0be1fcec9f5583594f947c0314f8c4e8',
      target: '三星电子',
      daily: -2,
      variable: true,
      short: 'XI2CSOPSMSN',
      local: '南方2倍做空三星',
      first: '2025-06-02',
      title:
        'Csop Leveraged And Inverse Series - Csop Samsung Electronics Daily (-2x) Inverse Product',
      dual: true,
      usdLocal: 'XI二南三星-U',
    },
  ],
  [
    '7366.HK',
    {
      isin: 'HK0001121224',
      name: 'CSOP Tesla Daily (-2x) Inverse Product USD',
      hash: 'cb63349b9ecb18ff79d9dcc4bc0b7d7a07e503c54c3cb4bb4c44783ed5e2e8b8',
      target: '特斯拉',
      daily: -2,
      variable: true,
      short: 'XI2CSOPTSLA',
      local: '南方2倍做空特斯拉',
      first: '2025-04-14',
      title: 'CSOP Leveraged and Inverse Series - CSOP Tesla Daily Max (-2x) Inverse Product',
      dual: true,
      warning: '名称中的 USD 不代表交易币种。本条为港元柜台，美元柜台只作身份核对。',
    },
  ],
  [
    '7515.HK',
    {
      isin: 'HK0001014270',
      name: 'CSOP NIKKEI 225 -2 INVR PRD',
      hash: 'd3b1ccfe4030e8c728c38309e4b0880b7af4549668af914adcd039b726ba9cb6',
      target: '日经 225 指数',
      daily: -2,
      variable: false,
      short: 'FI2 CSOP NIKKEI',
      local: '南方2倍做空日经',
      first: '2024-06-03',
      title: 'CSOP Leveraged and Inverse Series - CSOP Nikkei 225 Daily (-2x) Inverse Product',
      dual: false,
      directory: ['Equities', '', 'CSOP Asset Management'],
    },
  ],
  [
    '7522.HK',
    {
      isin: 'HK0000525649',
      name: 'ChinaAMC NASDAQ-100 Daily (-2x) Inverse Product',
      hash: '17c62b048df9c63470533d923c2a29bc813e3c204cd0f6d8f0feac61057802e9',
      target: '纳斯达克 100 指数',
      daily: -2,
      variable: false,
      short: 'FI2CAMNDQ100',
      local: '华夏2倍做空纳指',
      first: '2019-09-05',
      title: 'Chinaamc Direxion NASDAQ--100 Daily (-2X) Inverse Product',
      dual: false,
      warning: '华夏产品。Direxion 为历史名称的一部分。',
      directory: ['Derivatives', 'Trading', 'Direxion Funds'],
    },
  ],
  [
    '7711.HK',
    {
      isin: 'HK0001121240',
      name: 'CSOP Coinbase Daily (2x) Leveraged Product USD',
      hash: '1ee31242ab29c826c5198f8e4335742e46b85d3923446a6f0d785094d0a6b978',
      target: 'Coinbase',
      daily: 2,
      variable: true,
      short: 'XL2CSOPCOIN',
      local: '南方2倍做多Coinbase',
      first: '2025-05-05',
      title: 'CSOP Leveraged and Inverse Series - CSOP Coinbase Daily Max (2x) Leveraged Product',
      dual: true,
      warning: '名称中的 USD 不代表交易币种。本条为港元柜台，美元柜台只作身份核对。',
    },
  ],
  [
    '7766.HK',
    {
      isin: 'HK0001121208',
      name: 'CSOP Tesla Daily (2x) Leveraged Product USD',
      hash: 'e0dfeb01b64b2061ea651164188945ab9725b3a6e2666dda329889059b25aa7a',
      target: '特斯拉',
      daily: 2,
      variable: true,
      short: 'XL2CSOPTSLA',
      local: '南方2倍做多特斯拉',
      first: '2025-04-14',
      title: 'Csop Leveraged and Inverse Series - CSOP Tesla Daily Max (2x) Leveraged Product',
      dual: true,
      warning: '名称中的 USD 不代表交易币种。本条为港元柜台，美元柜台只作身份核对。',
    },
  ],
  [
    '7772.HK',
    {
      isin: 'HK0001374161',
      name: 'XLQCSOPKIOXIA',
      hash: '06bb0c5835c97fcdb1fbe0008014c6998740c19c836071e5f084563bffd3fa35',
      target: '铠侠',
      daily: 1.25,
      variable: true,
      catalogueOnly: true,
      warning: '仅按发行人公告列出产品。缺少已核对的行情主档，暂不展示参考价。',
      directory: ['', '', ''],
    },
  ],
  [
    '7299.HK',
    {
      isin: 'HK0000612744',
      name: 'CSOP Gold Futures Daily',
      short: 'FL2CSOPGOLD',
      local: '南方2倍做多黄金',
      first: '2020-06-05',
      title: 'Csop Asset Management Limited- CSOP Gold Futures Daily (2x) Leveraged Product ETF',
      hash: '0fce63a895783460a164a0f7fd2659ed101fde66cc69ea1d85a82bc8113ed389',
      target: '黄金期货',
      daily: 2,
      variable: false,
      dual: false,
    },
  ],
  [
    '7311.HK',
    {
      isin: 'HK0001121265',
      name: 'CSOP COINBASE DAILY MAX -2X',
      short: 'XI2CSOPCOIN',
      local: '南方2倍做空Coinbase',
      first: '2025-04-14',
      title: 'CSOP Leveraged and Inverse Series  - CSOP Coinbase Daily Max (-2x) Inverse Product',
      hash: 'e14551f787a1c22d2d5baef6bd053a604b5468d8c65e8c2a926b00a50489d583',
      target: 'Coinbase',
      daily: -2,
      variable: true,
      dual: true,
    },
  ],
  [
    '7376.HK',
    {
      isin: 'HK0001028825',
      name: 'CSOP BTC FUTURES (-1X) INVR',
      short: 'FI CSOP BTC',
      local: 'FI南方比特币',
      first: '2024-07-22',
      title: 'Csop Leveraged And Inverse Series - Csop Bitcoin Futures Daily (-1X) Inverse Product',
      hash: '4c8b5c928ab5d68f36728733fa3faee9d88153c7f57212aa2f13c57e5fb3e91e',
      target: '比特币期货',
      daily: -1,
      variable: false,
      dual: false,
    },
  ],
  [
    '7388.HK',
    {
      isin: 'HK0001121182',
      name: 'CSOP NVIDIA Daily (-2x) Inverse Product',
      short: 'XI2CSOPNVDA',
      local: '南方2倍做空英伟达',
      first: '2025-04-22',
      title: 'Csop Leveraged And Inverse Series - CSOP NVIDIA Daily Max (-2x) Inverse Product',
      hash: '602c80a4d1033e6ae4e851caf4cd61cb848d14672f3265fc8604bf9fcb727300',
      target: '英伟达',
      daily: -2,
      variable: true,
      dual: true,
    },
  ],
  [
    '7399.HK',
    {
      isin: 'HK0001121307',
      name: 'CSOP MICROSTRATEGY MAX -2X',
      short: 'XI2CSOPMSTR',
      local: '南方2倍做空MSTR',
      first: '2025-04-14',
      title:
        'CSOP Leveraged and Inverse Series - CSOP MicroStrategy Daily Max (-2x) Inverse Product',
      hash: '5f9f4563c5779db0f870400e903ecaebd34503129a3345882a9a7f66fe848710',
      target: 'MicroStrategy',
      daily: -2,
      variable: true,
      dual: true,
    },
  ],
  [
    '7709.HK',
    {
      isin: 'HK0001205258',
      name: 'CSOP SK HYNIX DAILY (2X) LEVERAGED PRODUCT',
      short: 'XL2CSOPHYNIX',
      local: '南方每日最多2倍做多海力士',
      first: '2025-11-10',
      title: 'Csop Leveraged And Inverse Series - CSOP SK Hynix Daily Max (2x) Leveraged Product',
      hash: '7bbb8a35405627049ed270d7752da36c643765680b6ad02aa938a57eb7067af1',
      target: 'SK 海力士',
      daily: 2,
      variable: true,
      dual: false,
    },
  ],
  [
    '7747.HK',
    {
      isin: 'HK0001121349',
      name: 'CSOP SS EL MAX 2X LEV',
      short: 'XL2CSOPSMSN',
      local: '南方2倍做多三星',
      first: '2025-06-02',
      title:
        'CSOP Leveraged and Inverse Series - CSOP Samsung Electronics Daily Max (2x) Leveraged Product',
      hash: 'e3f4a7f9a0de8af2a9b9fd877c52bbfd4b847acab0b7dd1a39a9ab82f5428abb',
      target: '三星电子',
      daily: 2,
      variable: true,
      dual: true,
    },
  ],
  [
    '7777.HK',
    {
      isin: 'HK0001121323',
      name: 'CSOP BERKSHIRE DAILY MAX 2X',
      short: 'XL2CSOPBRKB',
      local: '南方2倍做多伯克希尔',
      first: '2025-03-31',
      title: 'CSOP Leveraged and Inverse Series - CSOP Berkshire Daily Max (2x) Leveraged Product',
      hash: '3f2b866d43afc3e3621cd3d7f1b492d1162411caae85c378fcb4e42cebb45260',
      target: '伯克希尔',
      daily: 2,
      variable: true,
      dual: true,
    },
  ],
  [
    '7788.HK',
    {
      isin: 'HK0001121166',
      name: 'CSOP NVIDIA Daily (2x) Leveraged Product',
      short: 'XL2CSOPNVDA',
      local: '南方2倍做多英伟达',
      first: '2025-04-22',
      title: 'Csop Leveraged And Inverse Series - CSOP NVIDIA Daily Max (2x) Leveraged Product',
      hash: '32eeb7853527d18799ffc83c2273ede38212bd965ef7166c4d531a107af6f8cc',
      target: '英伟达',
      daily: 2,
      variable: true,
      dual: true,
    },
  ],
  [
    '7799.HK',
    {
      isin: 'HK0001121281',
      name: 'CSOP MICROSTRATEGY MAX 2X',
      short: 'XL2CSOPMSTR',
      local: '南方2倍做多MSTR',
      first: '2025-04-14',
      title:
        'CSOP Leveraged and Inverse Series - CSOP MicroStrategy Daily Max (2x) Leveraged Product',
      hash: 'f5c1d3f94841779160a264f0d01c10a4ea4cba4fec342de4809e191b5e809e65',
      target: 'MicroStrategy',
      daily: 2,
      variable: true,
      dual: true,
    },
  ],
  [
    '7226.HK',
    {
      isin: 'HK0000672946',
      index: 'Hang Seng TECH Index',
      daily: 2,
      series: 1,
      name: 'CSOP Hang Seng TECH Index Daily (2x) Leveraged Product',
      short: 'XL2CSOPHSTECH',
      local: '南方2倍做多恒科',
      first: '2020-12-10',
    },
  ],
  [
    '7233.HK',
    {
      isin: 'HK0000629656',
      index: 'CSI 300 Index',
      daily: 2,
      series: 2,
      name: 'CSOP CSI 300 Index Daily (2x) Leveraged Product',
      short: 'XL2CSOPCSI300',
      local: '南方2倍做多沪深300',
      first: '2020-07-24',
    },
  ],
  [
    '7262.HK',
    {
      isin: 'HK0001014262',
      index: 'Nikkei 225',
      daily: 2,
      series: 1,
      name: 'CSOP NIKKEI 225 2X LEV PRD',
      short: 'FL2 CSOP NIKKEI',
      local: '南方2倍做多日经',
      first: '2024-06-03',
    },
  ],
  [
    '7266.HK',
    {
      isin: 'HK0000604659',
      index: 'NASDAQ-100 Index',
      daily: 2,
      series: 2,
      name: 'CSOP NASDAQ-100 Index Daily (2x) Leveraged Product',
      short: 'FL2CSOPNASDAQ',
      local: '南方2倍做多纳指',
      first: '2020-05-15',
    },
  ],
  [
    '7288.HK',
    {
      isin: 'HK0000330164',
      index: 'Hang Seng China Enterprises Index',
      daily: 2,
      series: 0,
      name: 'FL2 CSOP HSCEI',
      short: 'FL2 CSOP HSCEI',
      local: '南方2倍做多国指',
      first: '2017-03-14',
    },
  ],
  [
    '7300.HK',
    {
      isin: 'HK0000330156',
      index: 'Hang Seng Index',
      daily: -1,
      series: 1,
      name: 'FI CSOP HSI',
      short: 'FI CSOP HSI',
      local: 'FI南方恒指',
      first: '2017-03-14',
    },
  ],
  [
    '7500.HK',
    {
      isin: 'HK0000503190',
      index: 'Hang Seng Index',
      daily: -2,
      series: 1,
      name: 'FI2 CSOP HSI',
      short: 'FI2 CSOP HSI',
      local: '南方2倍做空恒指',
      first: '2019-05-27',
    },
  ],
  [
    '7552.HK',
    {
      isin: 'HK0000672953',
      index: 'Hang Seng TECH Index',
      daily: -2,
      series: 1,
      name: 'CSOP Hang Seng TECH Index Daily (-2x) Inverse Product',
      short: 'XI2CSOPHSTECH',
      local: '南方2倍做空恒科',
      first: '2020-12-10',
    },
  ],
  [
    '7568.HK',
    {
      isin: 'HK0000528882',
      index: 'NASDAQ-100 Index',
      daily: -2,
      series: 0,
      name: 'CSOP NASDAQ-100 Index Daily (-2x) Inverse Product',
      short: 'FI2CSOPNASDAQ',
      local: '南方2倍做空纳指',
      first: '2019-09-19',
    },
  ],
  [
    '7588.HK',
    {
      isin: 'HK0000330172',
      index: 'Hang Seng China Enterprises Index',
      daily: -2,
      series: 0,
      name: 'FI2 CSOP HSCEI',
      short: 'FI2 CSOP HSCEI',
      local: '南方2倍做空国指',
      first: '2017-03-14',
    },
  ],
])

// A reserved range only guards an open-directory ETF from being handled as
// a conventional holding. It cannot assign an objective or approve a quote.
const range = /^0?7[2357]\d\d\.HK$/
const restricted = '该柜台的品种或策略尚未核实。仅供查阅，暂不按普通股票或 ETF 处理。'
const caution = '南方东英产品的每日目标不代表多日累计回报。仅供查阅。'
const verified = new WeakSet<WorldItem>()

export function protectHkProduct(item: WorldItem): WorldItem {
  if (item.market !== 'HK' || item.exchange !== 'HKEX') return item
  const receipt =
    item.kind === 'stock' && (item.isin === 'US5889221124' || /-DRS?$/i.test(item.name))
  if (!receipt && !hkRestrictedCounter(item)) return item
  const { id, ref, symbol, exchange, market, name, currency, isin } = item
  const base: WorldItem = {
    id,
    ref,
    symbol,
    exchange,
    market,
    name,
    currency,
    isin,
    kind: 'security',
    category: '产品待核',
    sector: '待分类',
    note: restricted,
  }
  // The ratio at offering is not a current share count or an FX rate.
  // https://www1.hkexnews.hk/listedco/listconews/sehk/2026/0827/2026082702369.pdf#page=11
  if (
    receipt &&
    symbol === '6228.HK' &&
    isin === 'US5889221124' &&
    ref === '06228' &&
    currency === 'HKD' &&
    name === 'MERDEKAGOLD-DRS' &&
    id === 'HKEX:stock:6228.HK:HKD'
  ) {
    return {
      ...base,
      category: '香港存托凭证',
      sector: '原材料',
      industry: '黄金开采',
      note: '港元存托凭证。不得将印尼原股的价格、股数或股息直接用于这个柜台。',
    }
  }
  return base
}

export function reviewedDailySymbol(symbol: string) {
  return reviewed.get(symbol)?.isin
}

export function reviewedDailyDescription(
  symbol: string,
  summary: string,
  group: string,
  category: string,
  family: string,
) {
  const product = reviewed.get(symbol)
  if (!product) return false
  const expected = product.directory ?? ['Derivatives', 'Trading', 'CSOP Asset Management']
  if (group !== expected[0] || category !== expected[1] || family !== expected[2]) return false
  return 'hash' in product
    ? createHash('sha256').update(summary).digest('hex') === product.hash
    : !/\bDaily\s+Max(?:imum)?\b/i.test(summary)
}

// A dual counter must have exactly one *other* profile, the named USD
// counter. It can only confirm product identity, never supply its price.
export function dailyCounter(
  symbol: string,
  rows: unknown[],
  count: number,
  unique: (code: string, name: string) => boolean,
) {
  const p = reviewed.get(symbol)
  if (!p) return
  if ('catalogueOnly' in p) return false
  if (!('title' in p)) return count === 1
  const usd = '9' + symbol.slice(1)
  if (count !== (p.dual ? 2 : 1)) return false
  if (p.dual && !unique('0' + usd.slice(0, 4), p.short + '-U')) return false
  let found = false,
    other = false
  for (const r of rows) {
    if (!record(r) || (r.ticker !== symbol && r.ticker !== usd)) continue
    const second = r.ticker === usd
    if (
      (second ? !p.dual || other : found) ||
      r.market !== 'hk' ||
      r.symbol !== 'ALL_HK' ||
      r.full_exchange_name !== 'HKSE' ||
      r.quote_type !== 'ETF' ||
      r.currency !== (second ? 'USD' : 'HKD') ||
      r.long_name !== p.title ||
      r.short_name !== p.short + (second ? '-U' : '') ||
      r.zh_short_name !== (second ? (p.usdLocal ?? '0' + usd.slice(0, 4)) : p.local) ||
      r.first_traded_date !== p.first + 'T00:00:00+00:00' ||
      r.is_delisted !== false ||
      r.delisted_at !== null ||
      r.isin !== null
    )
      return false
    if (second) other = true
    else found = true
  }
  return found && other === p.dual
}

const variableCaution =
  '产品名称标注每日倍数上限，实际目标以当日公告为准，不代表多日累计回报。仅供查阅。'
const dailyNote = (p: Product) =>
  (p.warning ?? '') +
  ('variable' in p && p.variable
    ? variableCaution
    : p.warning
      ? '每日目标不代表多日累计回报。仅供查阅。'
      : caution)

// Called only after checking code, title and ISIN uniqueness over all rows,
// including delisted and invalid rows.
export function bindHkDaily(item: WorldItem): WorldItem {
  const p = reviewed.get(item.symbol)
  if (
    !p ||
    !range.test(item.symbol) ||
    item.kind !== 'security' ||
    item.category !== '产品待核' ||
    item.note !== restricted ||
    item.currency !== 'HKD' ||
    item.name !== p.name ||
    item.isin !== p.isin ||
    !validIsin(p.isin) ||
    item.ref !== '0' + item.symbol.slice(0, 4) ||
    item.id !== 'HKEX:etf:' + item.symbol + ':HKD'
  )
    return item
  const next: WorldItem = {
    ...item,
    category: p.daily > 0 ? '每日杠杆产品' : '每日反向产品',
    sector: '杠杆及反向产品',
    industry:
      ('target' in p ? p.target : indexNames[p.index]) +
      ('variable' in p && p.variable
        ? (p.daily > 0 ? ' · 每日做多上限 ' : ' · 每日反向上限 ') + Math.abs(p.daily)
        : ' · 每日目标 ' + (p.daily > 0 ? '+' : '') + p.daily) +
      ' 倍',
    note: dailyNote(p),
  }
  verified.add(next)
  return next
}

// The title must match including umbrella, underlying, sign and daily reset.
// A number in the short code alone could also be a variable upper limit.
export function exactHkDaily(
  item: WorldItem,
  original: WorldItem,
  row: DojoRow,
  latest: string,
  short: string,
  local: string,
) {
  const p = reviewed.get(item.symbol)
  if (
    !p ||
    'catalogueOnly' in p ||
    !verified.has(original) ||
    item.kind !== 'security' ||
    item.market !== 'HK' ||
    item.exchange !== 'HKEX' ||
    item.id !== 'HKEX:etf:' + item.symbol + ':HKD' ||
    item.ref !== '0' + item.symbol.slice(0, 4) ||
    item.currency !== 'HKD' ||
    item.name !== p.name ||
    item.isin !== p.isin ||
    item.quote ||
    item.alias ||
    item.referenceShares ||
    item.hkIndication ||
    item.note !== dailyNote(p) ||
    original.kind !== 'security' ||
    original.note !== dailyNote(p) ||
    original.ref !== item.ref ||
    original.currency !== 'HKD' ||
    original.id !== item.id ||
    original.isin !== item.isin ||
    original.name !== item.name ||
    original.category !== item.category ||
    original.industry !== item.industry ||
    original.sector !== item.sector ||
    row.symbol !== item.symbol ||
    row.currency !== 'HKD' ||
    row.exchange !== 'hk' ||
    row.venue !== 'HKSE' ||
    row.kind !== 'etf' ||
    (row.isin && row.isin !== p.isin) ||
    row.date !== latest ||
    row.listed !== p.first ||
    short !== p.short ||
    local !== p.local.toUpperCase() ||
    row.name !== p.local ||
    !row.previous ||
    row.change === undefined ||
    !row.volume ||
    !row.amount ||
    row.totalShares !== undefined ||
    row.marketCap !== undefined
  )
    return false
  if ('title' in p) return latest >= '2026-12-04' && row.company === p.title
  const prefix =
    p.series === 0
      ? ''
      : 'CSOP Leveraged and Inverse Series' + (p.series === 2 ? ' II' : '') + ' - '
  return (
    row.company ===
    prefix +
      'CSOP ' +
      p.index +
      ' Daily (' +
      p.daily +
      'x) ' +
      (p.daily > 0 ? 'Leveraged' : 'Inverse') +
      ' Product'
  )
}
