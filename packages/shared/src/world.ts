import type { Quote, RealPoint, RealRow } from './index'
import { hkRestrictedCounter } from './hkReadOnly'
import { restrictedUSCounter } from './usReadOnly'

/** Catalogue identity independent from a transient quote. All volume fields
 * on equity quotes are shares/units, never lots. Dates of trades stay UTC. */
export type Instrument = Pick<
  Quote,
  'id' | 'symbol' | 'name' | 'exchange' | 'market' | 'sector' | 'currency' | 'industry'
> & {
  kind: 'stock' | 'etf' | 'crypto'
  category: string
  /** Supplier identity, resolved against a server-side book before use. */
  ref?: string
  isin?: string
  board?: string
}

// Non-equity instruments and extra trading currencies are read-only map
// entries. Never silently value an EUR bond, for example, as a HKD stock.
export type WorldItem = Omit<Instrument, 'currency' | 'kind'> & {
  kind: Instrument['kind'] | 'security'
  currency: Instrument['currency'] | 'EUR' | 'GBP' | 'AUD' | 'JPY' | 'SGD'
  alias?: string
  /** Fallback from an issuer disclosure. Never override an existing source. */
  industryFromIssuer?: true
  /** Dated US listing review, never used as a quote or a ledger field. */
  usBusiness?: {
    source: 'issuer' | 'registry' | 'profiles'
    asOf: string
    detail: string
    cik?: number
    href?: string
  }
  /** Label from a public exchange name, not an assertion about holdings. */
  fundTheme?: string
  /** CoinLore token units from the dated directory, independent of quote refreshes. */
  cryptoSupply?: {
    asOf: string
    circulating?: string
    total?: string
    max?: string
  }
  /** Matched, same-row changes from a directory snapshot. Never mixed with later quotes. */
  cryptoMoves?: {
    asOf: string
    hour?: number
    week?: number
  }
  /** Curated project label, detached from price and ledger inputs. */
  cryptoLabel?: {
    source: 'ARC' | 'CoinSpectrum' | 'SI' | 'Tribulnation'
    sourceId: string
    tag: string
  }
  /** Third-party platform labels may include bridges. Not an industry or a contract identity. */
  cryptoPlatforms?: {
    source: 'ARC' | 'CoinSpectrum' | 'SI'
    sourceId: string
    date: string
    labels: readonly string[]
  }
  /** Overlapping source labels for exploration, never a price, chain or ledger identity. */
  cryptoTopics?: readonly {
    source: 'CoinLore' | 'CoinPaprika' | 'ARC' | 'CoinSpectrum' | 'SI' | 'Tribulnation'
    sourceId: string
    date: string
    labels: readonly string[]
  }[]
  /** Pre-open cross-check only. Never a current quote or portfolio input. */
  cnPrevious?: { date: string; price: number; asOf: string }
  /** Status from a dated Nasdaq Trader directory. Absence is unknown. */
  nasdaqStatus?: { code: 'D' | 'E' | 'Q' | 'G' | 'H' | 'J' | 'K'; asOf: string }
  /** Legacy listing ID is preserved, ordinary-share data is excluded. */
  usNonCommon?: 'preferred' | 'structured' | 'trust'
  usGap?: {
    source: 'AlphaDojo'
    date: string
    reason: 'format' | 'noRow' | 'master' | 'noVolume' | 'openRange' | 'conflict' | 'terms'
  }
  /** Provider-reported market-cap denominator or total shares. Map inspection only. */
  referenceShares?:
    | {
        date: string
        count: number
        source: 'AlphaDojo' | 'Tushare'
        /** At most two contiguous preceding sessions. Observations, never actions. */
        previous?: { date: string; count: number }[]
      }
    | {
        source: 'BSE'
        date: string
        count: number
        /** Exchange-reported tradable shares. Not a free-float adjustment. */
        tradable: number
        previous?: never
      }
  /** SZSE cash bond daily sheet. Trade count is not the volume in units.
   * Retain the report's exact decimal amount in tens of thousands of CNY. */
  szDaily?: {
    trades: number
    amountWan: string
    weighted: number
    open: number
    high: number
    low: number
    previous?: number
  }
  /** Prior completed BSE session from MoneyTree, never current or used for valuation. */
  bjArchive?: { date: string; close: number; volume: number; turnover: number }
  /** Daily HK vendor field with no validated trade. Map inspection only, never a quote. */
  hkIndication?: {
    /** No current session in this entire feed. Historical reference only. */
    archive?: true
    source: 'AlphaDojo'
    date: string
    price: number
    basis: 'noVolume' | 'outsideRange'
    /** Earlier positive turnover, not interchangeable with today's last_price. */
    priorTrade?: {
      date: string
      price: number
      volume: number
      amount: number
      totalShares?: number
    }
  }
  quote?: RealRow
  note?: string
}

/** Single-project exchange observations. Never valuation or history inputs. */
export interface CryptoVenueReport {
  id: string
  checkedAt: string
  quality?: {
    asOf: string
    status: 'ok' | 'warning' | 'stale' | 'unknown'
    stale: boolean
    level?: 'high' | 'medium' | 'low' | 'very_low' | 'none'
    exchanges?: number
    pairs?: number
  }
  markets?: {
    name: string
    quote: string
    price: number
    usd: number
    volumeUsd?: number
    time: string
  }[]
}

export interface WorldBook {
  market: Instrument['market']
  items: WorldItem[]
  source: string
  asOf: string
  /** Listing count according to the source, only if reported. */
  expected?: number
  /** Optional per-symbol capabilities in the default exchange views. */
  referenceBars?: boolean
  refreshSymbols?: string[]
  notes: string[]
  /** True for a known page or source failure. No assumption of global completeness. */
  partial?: boolean
}

export type WorldSource =
  'public' | 'east' | 'sample' | 'file' | 'bonds' | 'szbonds' | 'kraken' | 'paprika'
/** Map groups include instrument types such as bonds, not just issuer industries. */
export function classified(item: Pick<WorldItem, 'sector'>) {
  return !!item.sector && !/待分类|待核|未知|其他加密资产|^其他$|未分类/.test(item.sector)
}
export function bondDirectory(source: WorldSource): source is 'bonds' | 'szbonds' {
  return source === 'bonds' || source === 'szbonds'
}
export interface WorldBatch extends WorldBook {
  /** Connection state for an explicitly selected streaming venue. */
  stream?: 'connecting' | 'live' | 'retrying'
  cursor: number
  reset: boolean
  loading: boolean
  count: number
  priced: number
  classified: number
  canRefresh: boolean
  canHistory: boolean
  /** Explicit, user-triggered single-symbol lookup. Never includes a credential. */
  personalQuote?: 'Finnhub' | 'EODHD'
  /** HK daily bars are unavailable while the current session is partial. */
  intradayOnly?: boolean
  /** Session checked by the local gateway, not the browser's calendar date. */
  stockDay?: string
  paid?: boolean
}
/** Only a conflicting observation for the very same trading date can veto a new print. */
export function zeroTurnoverOn(item: WorldItem, day: string) {
  const hk = item.hkIndication,
    us = item.usGap
  return (
    (item.market === 'HK' && hk?.basis === 'noVolume' && hk.date === day) ||
    (item.market === 'US' && us?.reason === 'noVolume' && us.date === day)
  )
}
/** Both ends require an unambiguous, listed counter in the provider's symbol format. */
export function supportsPersonalQuote(i: WorldItem) {
  if (i.kind !== 'stock' || i.usNonCommon || restrictedUSCounter(i) || hkRestrictedCounter(i))
    return false
  if (i.market === 'US' && i.currency === 'USD')
    return (
      matchesInstrument({ ...i, currency: i.currency, kind: i.kind }) &&
      i.ref === i.symbol &&
      ['NASDAQ', 'NYSE', 'NYSEAMERICAN'].includes(i.exchange) &&
      /^[A-Z][A-Z0-9]{0,8}$/.test(i.symbol)
    )
  return (
    i.market === 'HK' &&
    i.currency === 'HKD' &&
    matchesInstrument({ ...i, currency: i.currency, kind: i.kind }) &&
    /^\d{4}\.HK$/.test(i.symbol) &&
    i.symbol !== '0000.HK' &&
    i.ref === '0' + i.symbol.slice(0, 4)
  )
}
/** An explicit extension request reads only the stock directory. No account or portfolio. */
export type MarketCheck = {
  market: 'US' | 'HK'
  cursor: number
  day: string
  rows: RealRow[]
  eligible: number
  attempted: number
  partial: boolean
}
export function canCheckSnapshot(item: WorldItem, day: string) {
  return (
    supportsPersonalQuote(item) &&
    !zeroTurnoverOn(item, day) &&
    !(item.usGap?.reason === 'conflict' && item.usGap.date === day) &&
    !(item.market === 'HK' && (!item.isin || /停牌|暂停交易/.test(item.note ?? '')))
  )
}
export function supportsReferenceBars(item: WorldItem) {
  if (hkRestrictedCounter(item) || restrictedUSCounter(item)) return false
  if (item.kind !== 'stock' && item.kind !== 'etf') return false
  const source = item.quote?.source
  if (item.market === 'CN' && item.exchange === 'BSE')
    return (
      item.kind === 'stock' &&
      item.currency === 'CNY' &&
      /^92\d{4}\.BJ$/.test(item.symbol) &&
      item.id === 'BSE:stock:' + item.symbol + ':CNY' &&
      item.ref === '0.' + item.symbol.slice(0, 6) &&
      source === 'MoneyTree · 交易日参考价' &&
      !!item.quote?.volume &&
      !!item.quote.turnover
    )
  if (item.market === 'CN' && item.exchange !== 'BSE' && item.currency === 'CNY')
    return (
      source === '上交所 · 沪深快照' ||
      source === 'AlphaDojo · 交易日参考价' ||
      (source === 'MoneyTree · 交易日参考价' &&
        item.kind === 'stock' &&
        matchesInstrument({ ...item, kind: 'stock', currency: 'CNY' }) &&
        item.ref === (item.exchange === 'SSE' ? '1.' : '0.') + item.symbol.slice(0, 6) &&
        !!item.quote?.volume &&
        !!item.quote.turnover)
    )
  if (source === 'AlphaDojo · 港股日线核验收盘')
    return item.market === 'HK' && item.currency === 'HKD' && item.kind === 'stock'
  if (source === 'AlphaDojo · 美股独立日线收盘')
    return (
      Number.isFinite(item.quote?.change) &&
      item.market === 'US' &&
      item.currency === 'USD' &&
      item.kind === 'stock' &&
      !item.usNonCommon
    )
  return (
    source === 'AlphaDojo · 交易日参考价' &&
    ((item.market === 'US' && item.currency === 'USD') ||
      (item.market === 'HK' && item.currency === 'HKD'))
  )
}
export interface StockGroup {
  results: StockSnapshot[]
  gaps: { id: string; reason: 'empty' | 'range' | 'day' | 'zero' | 'unverified' }[]
}
export interface StockSnapshot {
  quote: RealRow
  history: WorldHistory
  /** The US source repeated the last completed price range under a not-yet-open date. */
  ignoredUnopened?: true
  /** Provider's percentage, not a decimal return. The denominator is not specified. */
  turnoverPct?: number
  day: string
}
/** Open, high, low and close for a completed trading date, in the same units as the close series. */
export type PriceBar = {
  time: number
  open: number
  high: number
  low: number
  close: number
}
/** A complete bar with source-specific volume. Price-only data never gets a zero placeholder. */
export type WorldBar = PriceBar & { volume: number }
export interface WorldHistory {
  points: RealPoint[]
  /** A contiguous suffix of points, matching their UTC seconds and closes. */
  bars?: WorldBar[]
  /** Optional longer suffix of verified OHLC prices from a public stock snapshot. */
  priceBars?: PriceBar[]
  source: string
  daily?: boolean
}

/** Enforce the same immutable ID in a local quotation and a backup. */
export function matchesInstrument(
  i: Pick<Instrument, 'id' | 'market' | 'exchange' | 'kind' | 'symbol' | 'currency'>,
) {
  if (i.market === 'CRYPTO')
    return (
      i.kind === 'crypto' &&
      i.exchange === 'COINLORE' &&
      i.currency === 'USD' &&
      /^COINLORE:crypto:C[1-9]\d{0,14}:USD$/.test(i.id)
    )
  if (
    i.kind === 'crypto' ||
    i.id !== [i.exchange, i.kind, i.symbol.replaceAll('$', '_'), i.currency].join(':')
  )
    return false
  if (i.market === 'HK') return i.exchange === 'HKEX' && /^(?:\d{4}|[1-9]\d{4})\.HK$/.test(i.symbol)
  if (i.market === 'CN')
    return (
      i.currency === 'CNY' &&
      ((i.exchange === 'SSE' && /^\d{6}\.SH$/.test(i.symbol)) ||
        (i.exchange === 'SZSE' && /^\d{6}\.SZ$/.test(i.symbol)) ||
        (i.exchange === 'BSE' && /^\d{6}\.BJ$/.test(i.symbol)))
    )
  return (
    i.currency === 'USD' &&
    /^[A-Z0-9][A-Z0-9.$-]{0,30}$/.test(i.symbol) &&
    /^(NASDAQ|NYSE|NYSEAMERICAN|ARCA|BATS|IEX|TXSE|NYSETEXAS|USTAPE[A-Z])$/.test(i.exchange)
  )
}

// Some upstream "timestamps" encode a calendar date, not a time of day.
// Display the same date in every time zone, including historical snapshots.
export function dateOnly(source: string) {
  return (
    source.startsWith('AShareAPI') ||
    source === 'EODHD · 交易日收盘' ||
    source === 'EODHD · 单股收盘' ||
    source === 'AlphaDojo · 美股独立日线收盘' ||
    source === 'AlphaDojo · 交易日参考价' ||
    source === 'MoneyTree · 交易日参考价' ||
    source === 'AlphaDojo · 港股日线核验收盘' ||
    source === 'AlphaDojo · 港股名义收市参考' ||
    source === '深交所 · 现券日汇总' ||
    source.startsWith('Global X')
  )
}

/** Only listings matched to a same-source reference can use the event calendar.
 * Keep it unavailable in the user's own price file, even for identical tickers. */
export function calendarListing(item: WorldItem, source: WorldSource) {
  const ref = item.referenceShares
  if (
    source !== 'public' ||
    item.kind !== 'stock' ||
    ref?.source !== 'AlphaDojo' ||
    !Number.isSafeInteger(ref.count) ||
    ref.count <= 0 ||
    !/^\d{4}-\d{2}-\d{2}$/.test(ref.date)
  )
    return false
  if (item.market === 'US') return ordinaryListing(item, source)
  if (item.market === 'HK' && item.currency === 'HKD')
    return (
      !hkRestrictedCounter(item) && matchesInstrument({ ...item, currency: 'HKD', kind: 'stock' })
    )
  return (
    item.market === 'CN' &&
    item.currency === 'CNY' &&
    item.exchange !== 'BSE' &&
    matchesInstrument({ ...item, currency: 'CNY', kind: 'stock' })
  )
}

function ordinaryListing(item: WorldItem, source: WorldSource) {
  return (
    source === 'public' &&
    item.kind === 'stock' &&
    item.market === 'US' &&
    !restrictedUSCounter(item) &&
    item.currency === 'USD' &&
    !item.usNonCommon &&
    item.category === '股票' &&
    item.ref === item.symbol &&
    /^(?:NASDAQ|NYSE|NYSEAMERICAN)$/.test(item.exchange) &&
    /^[A-Z]{1,6}(?:\.[A-Z])?$/.test(item.symbol) &&
    !/\b(?:deposit[ao]ry|ADRs?|ADSs?|preferred|preference|funds?|ETF|warrants?|rights?|units?|partnership|bonds?|notes?|REITs?|beneficial interests?|trust shares?)\b/i.test(
      item.name,
    ) &&
    !/\b(?:ADR|ADS|ETF|REIT)s?\b|存托凭证|优先股|认股权证/i.test(item.alias ?? '') &&
    matchesInstrument({ ...item, currency: 'USD', kind: 'stock' })
  )
}
/** Issuer-level filing facts cannot be attributed to a specific share class. */
export function filingListing(item: WorldItem, source: WorldSource) {
  return (
    ordinaryListing(item, source) &&
    /^[A-Z]{1,6}$/.test(item.symbol) &&
    !/\b(?:class|series)\s+[a-z0-9]+\b|\bETNs?\b/i.test(item.name)
  )
}

export interface FilingCapitalReport {
  id: string
  periodMonth: string
  filed: string
  form: '10-K' | '10-Q'
  cik: string
  accession: string
  issued: number
  outstanding: number
  issuer: string
  quarter: string
}
