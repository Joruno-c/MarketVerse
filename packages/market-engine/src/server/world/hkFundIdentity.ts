import type { RealRow, WorldItem } from '@marketverse/shared'
import type { DojoRow } from './dojo'
import { referenceQuote } from './referenceQuote'
import {
  bindHkDaily,
  reviewedDailySymbol,
  exactHkDaily,
  reviewedDailyDescription,
  dailyCounter,
} from './hkDaily'
import { validIsin } from './usFinance'
import { record, safeLabel } from './usTransport'
import { reviewedEtf, exactDirectory, exactMaster, pairedDirectory } from './hkReviewedEtf'

const fold = (v: unknown, limit = 240) =>
  safeLabel(v, limit)?.normalize('NFKC').toUpperCase().replace(/\s+/g, ' ') ?? ''

// Even a delisted, foreign-currency or malformed record can signal a reused
// symbol or a second counter. Never infer uniqueness from priced rows alone.
class Counts {
  private counts = new Map<string, number>()
  add(symbol: unknown, name: unknown, isin: unknown, local?: unknown) {
    const raw = typeof symbol === 'string' && /^(\d{1,5})(?:\.HK)?$/i.exec(symbol.trim())
    const key = raw ? raw[1].padStart(5, '0') : ''
    for (const s of [
      'code:' + key,
      'name:' + fold(name),
      'isin:' + fold(isin),
      'local:' + fold(local),
    ])
      this.counts.set(s, 1 + (this.counts.get(s) ?? 0))
  }
  unusedIsin(isin: string) {
    return !this.counts.get('isin:' + isin)
  }
  pair(code: string, second: string, name: string, isin: string) {
    return (
      this.counts.get('code:' + code) === 1 &&
      this.counts.get('code:' + second) === 1 &&
      this.counts.get('name:' + name) === 2 &&
      this.counts.get('isin:' + isin) === 2
    )
  }
  unique(code: string, name: string, isin?: string, local?: string) {
    return (
      this.counts.get('code:' + code) === 1 &&
      !!name &&
      this.counts.get('name:' + name) === 1 &&
      (!isin || this.counts.get('isin:' + isin) === 1) &&
      (!local || this.counts.get('local:' + local) === 1)
    )
  }
}

type Listing = {
  symbol: string
  name: string
  isin: string
  family: string
  group: string
  title?: string
}
type Profile = { short: string; local: string; signature: string }
const listings = new WeakMap<WorldItem, Listing>()
const profiles = new WeakMap<DojoRow, Profile>()

// Retain a possible initial product title, never the source's descriptions
// or links. A prefix in a narrative, in isolation, is not issuer evidence.
export class HkFundDirectory {
  private pairs = new Set<string>()
  private counts = new Counts()
  private daily = new Set<string>()
  private fields = new Map<string, Listing>()
  add(cols: string[]) {
    const [symbol, name, , summary, group, category, family, , , isin] = cols
    this.counts.add(symbol, name, isin)
    const pair = pairedDirectory(cols)
    if (pair) this.pairs.add(pair)
    const fund = reviewedEtf(symbol)
    if (fund && !exactDirectory(cols, fund)) return
    if (
      cols.length === 11 &&
      reviewedDailySymbol(symbol) &&
      reviewedDailyDescription(symbol, summary, group, category, family) &&
      cols[2] === 'HKD' &&
      cols[7] === 'HKG' &&
      cols[8] === 'XHKG' &&
      cols[10] === 'False'
    )
      this.daily.add(symbol)
    if (
      cols.length !== 11 ||
      !/^HK[A-Z0-9]{9}\d$/.test(isin) ||
      !validIsin(isin) ||
      (family && !safeLabel(family, 100)) ||
      (!fund && !categories.get(fold(group))?.includes(fold(category))) ||
      (category && !safeLabel(category, 80)) ||
      (!safeLabel(group, 80) && !(fund?.theme && group === ''))
    )
      return
    const description = fold(summary, 4096)
    const heading = /^(?:THE )?([A-Z0-9&.() +-]{5,145}? (?:ETF|INDEX FUND))(?=$|[ ,(.-])/.exec(
      description,
    )
    // Do not mistake a different currency counter or share class with
    // the same initial title for an independent product-name match.
    if (
      heading &&
      !fund?.listedHkd &&
      /^[ ,(-]*(?:USD|CNY|RMB|EUR|CLASS|LISTED|UNLISTED|HEDGED?|INVERSE|LEVERAGED?|ACC(?:UMULATING)?|DIST(?:RIBUTING)?|[+-]?\d+(?:\.\d+)?[X×])\b/.test(
        description.slice(heading[0].length),
      )
    )
      return
    this.fields.set(symbol, {
      symbol,
      name: fold(name),
      isin,
      family: fold(family),
      group: fold(group),
      title: heading?.[1],
    })
  }
  bind(items: Map<string, WorldItem>) {
    for (const [code, item] of items) {
      if (
        this.daily.has(item.symbol) &&
        item.isin &&
        this.counts.unique(code, fold(item.name), item.isin)
      )
        items.set(code, bindHkDaily(item))
      const field = this.fields.get(item.symbol)
      const fund = reviewedEtf(item.symbol)
      if (
        field &&
        item.kind === 'etf' &&
        item.currency === 'HKD' &&
        item.isin === field.isin &&
        field.name === fold(item.name) &&
        (fund?.pairedSummary
          ? this.pairs.has(item.symbol) &&
            this.counts.pair(code, '8' + item.symbol.slice(0, 4), field.name, field.isin)
          : this.counts.unique(code, field.name, field.isin))
      )
        listings.set(item, field)
    }
  }
}

function signature(row: DojoRow) {
  return JSON.stringify([
    row.symbol,
    row.company,
    row.name,
    row.listed,
    row.isin,
    row.date,
    row.price,
    row.previous,
    row.change,
    row.volume,
    row.amount,
  ])
}

// This binder is invoked only after the current, complete HK session and all
// raw OHLC, turnover, average price and change tests in the snapshot reader.
export function hkFundMaster(rows: unknown[]) {
  const index = new Counts()
  const titles = new Map<string, number>()
  const active = new Map<string, { short: string; local: string }>()
  for (const r of rows) {
    if (
      !record(r) ||
      !(r.market === 'hk' || (typeof r.ticker === 'string' && /\.HK$/i.test(r.ticker.trim())))
    )
      continue
    index.add(r.ticker, r.short_name, r.isin, r.zh_short_name)
    const title = fold(r.long_name)
    if (title) titles.set(title, (titles.get(title) ?? 0) + 1)
    if (
      r.market !== 'hk' ||
      r.symbol !== 'ALL_HK' ||
      r.full_exchange_name !== 'HKSE' ||
      r.currency !== 'HKD' ||
      r.quote_type !== 'ETF' ||
      r.is_delisted !== false ||
      r.delisted_at !== null ||
      typeof r.ticker !== 'string' ||
      (!/^(?:28|3\d)\d{2}\.HK$/.test(r.ticker) && !reviewedDailySymbol(r.ticker)) ||
      (r.isin !== null && (typeof r.isin !== 'string' || !validIsin(r.isin))) ||
      typeof r.first_traded_date !== 'string' ||
      !/^(?:19|20)\d\d-\d\d-\d\d(?:T00:00:00(?:Z|\+00:00))?$/.test(r.first_traded_date)
    )
      continue
    const short = fold(r.short_name, 30),
      local = fold(r.zh_short_name, 40)
    const fund = reviewedEtf(r.ticker)
    if (
      fund &&
      (r.short_name !== fund.short ||
        r.zh_short_name !== fund.local ||
        r.long_name !== fund.company ||
        r.first_traded_date !== fund.listed + 'T00:00:00+00:00' ||
        (r.isin !== null && r.isin !== fund.isin))
    )
      continue
    if (short && /[\u3400-\u9fff]/.test(local)) active.set(r.ticker, { short, local })
  }
  return (row: DojoRow) => {
    const item = active.get(row.symbol)
    const fund = reviewedEtf(row.symbol)
    if (
      fund &&
      (!item ||
        (!row.isin && !index.unusedIsin(fund.isin)) ||
        !exactMaster(fund, rows, titles.get(fold(row.company)) ?? 0) ||
        (fund.usd &&
          !index.unique(
            fund.usd[0].slice(0, -3).padStart(5, '0'),
            fund.short + '-U',
            undefined,
            fund.theme ? fold((fund.siblingLocal ?? fund.local) + '-U') : undefined,
          )) ||
        (fund.cny &&
          !index.unique(
            fund.cny[0].slice(0, -3).padStart(5, '0'),
            fold(fund.cnyShort ?? fund.short + '-R'),
            undefined,
            fold((fund.siblingLocal ?? fund.local) + '-R'),
          )))
    )
      return
    const expected = reviewedDailySymbol(row.symbol)
    if (
      expected &&
      (!dailyCounter(row.symbol, rows, titles.get(fold(row.company)) ?? 0, (code, name) =>
        index.unique(code, name),
      ) ||
        (!row.isin && !index.unusedIsin(expected)))
    )
      return
    if (
      !item ||
      !row.company ||
      !row.listed ||
      row.listed > row.date ||
      !row.previous ||
      !row.volume ||
      !row.amount ||
      row.change === undefined ||
      fold(row.name) !== item.local ||
      !index.unique('0' + row.symbol.slice(0, 4), item.short, row.isin, item.local)
    )
      return
    profiles.set(row, { ...item, signature: signature(row) })
  }
}

// The legal issuer, its recognised short brand, the local name and any
// declared fund family must all point to the same manager. Do not guess
// an abbreviation by comparing a prefix or a subset of index terms.
const sponsors = [
  ['GLOBAL X', 'GX', 'GX', 'GLOBAL X FUNDS'],
  ['CSOP', 'CSOP', '南方', 'CSOP ASSET MANAGEMENT'],
  ['SAMSUNG', 'SAMSUNG', '三星', 'SAMSUNG ASSET MANAGEMENT'],
  ['CHINAAMC', 'CAM', '华夏', 'CHINAAMC'],
  ['HANG SENG', 'HS', '恒生', 'HANG SENG INVESTMENT MANAGEMENT'],
  ['PING AN', 'PA', '平安', 'PING AN'],
  ['VALUE PARTNERS', 'VP', '惠理', 'VALUE PARTNERS'],
  ['ABF', 'ABF', 'ABF', 'HSBC INVESTMENT FUNDS'],
] as const

const categories = new Map([
  ['EQUITIES', ['EMERGING MARKETS', 'DEVELOPED MARKETS', 'LARGE CAP']],
  ['INFORMATION TECHNOLOGY', ['EMERGING MARKETS']],
  ['HEALTH CARE', ['EMERGING MARKETS']],
  ['REAL ESTATE', ['REITS']],
  ['COMMODITIES', ['']],
  ['FIXED INCOME', ['GOVERNMENT BONDS']],
  ['CASH', ['MONEY MARKET INSTRUMENTS']],
])

const words = new Map([
  ['CN', 'CHINA'],
  ['HK', 'HONG KONG'],
  ['HS', 'HANG SENG'],
  ['HSI', 'HANG SENG INDEX'],
  ['IDX', 'INDEX'],
  ['S&P500', 'S&P 500'],
  ['GL', 'GLOBAL'],
  ['LEADER', 'LEADERS'],
  ['HIGHDV', 'HIGH DIVIDEND'],
  ['DIV', 'DIVIDEND'],
  ['MM', 'MONEY MARKET'],
  ['SEMICON', 'SEMICONDUCTOR'],
  ['EW', 'EAST-WEST'],
])
function expanded(s: string) {
  return s
    .split(' ')
    .map((x) => words.get(x) ?? x)
    .join(' ')
}

// No inferred currency, share class, maturity, leverage or option strategy.
// Active cash ETFs can show "A" on both short names without "ACTIVE" in
// their long name. A futures fund needs an exact title and both F markers.
const complex =
  /\b(?:LEV(?:ERAGED?)?|INVERSE|MAX|DAILY|SWAP|SYNTHETIC|HEDGED?|HDG|CNY|RMB|CLASS|DIST|DISTRIBUTING|INCOME|ACC|ACCUMULATING|COVERED|CALL|PUT|BITCOIN|ETHER|BTC|ETH|OPTIONS?|CC|COUNTER|INC)\b|[-+]?\d+(?:\.\d+)?\s*[X×]\b|^(?:F|X)[LI][Q2]?\b|-(?:[A-Z]|USD)$|做多|做空|杠杆|反向|倍|对冲|沽空|备兑|認購|认购|比特币|以太币|旧|舊|:\/\//
export const hkFundUnitNote = '快照与日线的数量单位未核实，隐藏快照成交量和成交额。'
const oldMarker = '已交叉核对基金品牌、完整名称或简称、港元柜台及当日成交。'
const marker = oldMarker + hkFundUnitNote
const counterMarker = '已核对发行人资料、ISIN、港元柜台及当日成交。' + hkFundUnitNote

// HK fund, trust and daily product snapshots can pass the price test even while their
// quantity differs from the daily bars by 100x. Keep raw evidence intact
// for identity and trade checks. Neither infer a multiplier nor mix series.
export function hkFundPrice(id: string, row: DojoRow) {
  const quote = referenceQuote(id, row)
  delete quote.volume
  delete quote.turnover
  return quote
}

// A stale local name can still equal the trade label. Require specific
// themes in either language to agree, even when the sponsor is unchanged.
const themes = [
  ['CHINA', '中国'],
  ['SEMICONDUCTOR', '半导'],
  ['BIOTECH', '生科'],
  ['HANG SENG INDEX', '恒指'],
  ['HIGH DIVIDEND', '高息'],
  ['S&P 500', '标普五百'],
  ['GLOBAL LEADERS', '全球领导'],
  ['ASIA', '亚洲'],
  ['REITS', '房托'],
  ['EAST-WEST', '东西'],
  ['OIL', '原油'],
  ['BOND', '债'],
  ['EQUITY', '股票'],
]

const numbers = (text: string) => text.match(/\d+(?:\.\d+)?/g)?.join('|') ?? ''

function sameTitle(listing: Listing, profile: Profile, company: string) {
  const { name, family, group, title } = listing
  const { short, local } = profile
  if (
    [name, short, local, company, title ?? ''].some((s) => complex.test(s)) ||
    ![name, short, company].every((s) => /^[A-Z0-9&.() +-]+$/.test(s)) ||
    name.length < 8 ||
    !/(?: ETF| INDEX FUND)$/.test(company)
  )
    return false
  const umbrella =
    /^(.+?) (?:ETF SERIES(?: I{1,3})?(?: OFC)?|EXCHANGE TRADED FUNDS SERIES(?: OFC)?|ETFS? TRUST(?: I{1,3})?|OF CHINA TRUST|ASSET MANAGEMENT(?: \(HONG KONG\))? LIMITED) *- *(.+)$/.exec(
      company,
    )
  const product = umbrella?.[2] ?? company
  const sponsor = sponsors.find(([brand]) => product.startsWith(brand + ' '))
  if (!sponsor) return false
  const [brand, abbrev, localBrand, manager] = sponsor
  if (
    (family && family !== manager) ||
    (umbrella && umbrella[1] !== brand) ||
    numbers(name) !== numbers(product) ||
    themes.some(
      ([phrase, chinese]) => product.includes(' ' + phrase + ' ') !== local.includes(chinese),
    ) ||
    (title && title !== name && title !== product)
  )
    return false
  const cash = product.endsWith(' MONEY MARKET ETF')
  const futures = product.includes(' FUTURES ')
  const fixed = /\b(?:BOND|TREASURY)\b/.test(product)
  if (
    cash !== (group === 'CASH') ||
    fixed !== (group === 'FIXED INCOME') ||
    (cash && (!/\b(?:HKD|USD)\b/.test(name) || !/\b(?:HKD|USD)\b/.test(short))) ||
    futures !== (group === 'COMMODITIES') ||
    (group === 'REAL ESTATE') !== product.includes(' REITS ') ||
    (group === 'INFORMATION TECHNOLOGY') !== product.includes(' SEMICONDUCTOR ') ||
    (group === 'HEALTH CARE') !== product.includes(' BIOTECH ') ||
    (product.includes(' USD ') && !cash) ||
    product.includes(' ACTIVE ')
  )
    return false
  const prefix = cash ? 'A' : futures ? 'F' : ''
  const shortBrand = (prefix ? prefix + ' ' : '') + abbrev + ' '
  if (
    !local.startsWith(prefix + localBrand) ||
    !short.startsWith(shortBrand) ||
    short.length <= shortBrand.length ||
    (cash &&
      (!local.includes(product.includes(' USD ') ? '美元' : '港元') ||
        (!product.includes(' USD ') && !product.includes(' HKD ')))) ||
    (futures && !local.includes('期'))
  )
    return false
  const exact = name === short
  const complete = title === product
  // Use only one exact, optional counter marker. Do not strip *underlying*
  // currencies such as USD in a USD money market ETF traded in HKD.
  const label = name.replace(/-HKD$|(?<= INDEX) HKD$/, '').replace(/ ETF$/, '')
  const base = prefix && exact ? label.slice(2) : label
  const issuer = [brand, abbrev].find((b) => base.startsWith(b + ' '))
  if (!issuer) return false
  const canonical = brand + ' ' + expanded(base.slice(issuer.length + 1)) + ' ETF'
  if (!exact && !complete && !family) return false
  // Keep every word and number from the trading abbreviation. A longer
  // title is usable only if independently spelled out by the directory.
  const full = product.slice(brand.length + 1).split(' ')
  let at = 0
  for (const token of expanded(short.slice(shortBrand.length)).split(' ')) {
    const next = full.indexOf(token, at)
    if (next < 0 && !(token === 'ETF' && product.endsWith(' INDEX FUND'))) return false
    at = next + 1
  }
  if (futures || product.endsWith(' INDEX FUND')) return exact && complete
  if (complete && exact) return true
  return canonical === product
}

function verified(item: WorldItem, row: DojoRow, listing: Listing, latest: string) {
  const p = profiles.get(row)
  const fund = reviewedEtf(item.symbol)
  return (
    !!p &&
    item.market === 'HK' &&
    item.exchange === 'HKEX' &&
    item.category === 'ETF' &&
    item.kind === 'etf' &&
    item.currency === 'HKD' &&
    item.ref === '0' + item.symbol.slice(0, 4) &&
    item.id === 'HKEX:etf:' + item.symbol + ':HKD' &&
    item.symbol === listing.symbol &&
    row.symbol === item.symbol &&
    !item.referenceShares &&
    !item.hkIndication &&
    row.totalShares === undefined &&
    row.marketCap === undefined &&
    listing.name === fold(item.name) &&
    item.isin === listing.isin &&
    row.currency === 'HKD' &&
    row.exchange === 'hk' &&
    row.venue === 'HKSE' &&
    row.kind === 'etf' &&
    (!row.isin || row.isin === listing.isin) &&
    row.date === latest &&
    p.signature === signature(row) &&
    (fund
      ? (!fund.verifiedFrom || latest >= fund.verifiedFrom) &&
        item.name === fund.name &&
        listing.isin === fund.isin &&
        row.company === fund.company &&
        row.name === fund.local &&
        row.listed === fund.listed &&
        p.short === fund.short &&
        p.local === fund.local
      : sameTitle(listing, p, fold(row.company)))
  )
}

const checks = new WeakMap<RealRow, { listing: Listing; profile: Profile }>()

// These reviewed securities do not acquire a fund proof, portfolio
// eligibility, share count, dividend access or a regular ETF history.
export function dailyHkQuote(item: WorldItem, original: WorldItem, row: DojoRow, latest: string) {
  const p = profiles.get(row)
  if (
    p &&
    p.signature === signature(row) &&
    exactHkDaily(item, original, row, latest, p.short, p.local)
  )
    return {
      ...item,
      alias: row.name,
      quote: hkFundPrice(item.id, row),
      note: (item.note ?? '') + hkFundUnitNote,
    }
}

export function supplementalHkFund(
  item: WorldItem,
  original: WorldItem,
  row: DojoRow,
  latest: string,
) {
  const listing = listings.get(original)
  if (
    !listing ||
    original.id !== item.id ||
    item.quote ||
    item.note ||
    item.alias ||
    !verified(item, row, listing, latest)
  )
    return
  const quote = hkFundPrice(item.id, row)
  const reviewed = reviewedEtf(item.symbol)
  checks.set(quote, { listing, profile: profiles.get(row)! })
  return {
    ...item,
    ...(reviewed?.theme ? { industry: reviewed.theme } : {}),
    quote,
    alias: row.name,
    note: reviewed ? counterMarker : marker,
  }
}

export function isSupplementalHkFund(item: WorldItem) {
  return (
    item.note === marker ||
    item.note === oldMarker ||
    item.note === counterMarker ||
    (!!item.quote && checks.has(item.quote))
  )
}

export function recheckHkFund(item: WorldItem, row: DojoRow, latest: string) {
  const q = item.quote,
    proof = q && checks.get(q)
  if (!proof || !q) return isSupplementalHkFund(item) ? false : undefined
  const reviewed = reviewedEtf(item.symbol)
  const profile = profiles.get(row)
  return (
    !!profile &&
    profile.short === proof.profile.short &&
    profile.signature === proof.profile.signature &&
    item.note === (reviewed ? counterMarker : marker) &&
    (!reviewed?.theme || item.industry === reviewed.theme) &&
    item.alias === row.name &&
    verified(item, row, proof.listing, latest) &&
    q.id === item.id &&
    q.price === row.price &&
    q.volume === undefined &&
    q.marketCap === undefined &&
    q.turnover === undefined &&
    q.change === row.change &&
    row.previous !== undefined &&
    q.absoluteChange === row.price - row.previous &&
    q.timestamp === latest + 'T00:00:00.000Z' &&
    q.mode === 'delayed' &&
    q.source === 'AlphaDojo · 交易日参考价'
  )
}
