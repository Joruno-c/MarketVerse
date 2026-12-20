import type { MinuteWindow, MarketStatus, RecentMinutes, AdjustedDaily } from './feed'

export type Market = 'US' | 'HK' | 'CN' | 'CRYPTO'
export type Currency = 'USD' | 'HKD' | 'CNY'
export type AssetKind = 'stock' | 'etf' | 'crypto' | 'cash'
export type DataMode = 'demo' | 'delayed' | 'live'

export interface Quote {
  /** History requests for catalogue quotes must use the gateway's full, venue-qualified ID. */
  worldQuote?: true
  id: string
  symbol: string
  name: string
  market: Market
  exchange: string
  kind: AssetKind
  currency: Currency
  sector: string
  industry?: string
  category?: string
  board?: string
  price: number
  change: number
  absoluteChange?: number
  marketCap: number
  volume: number
  turnover: number
  turnover24h?: number
  vwap24h?: number
  recent?: RecentMinutes
  dailyAdjusted?: AdjustedDaily
  rvol: number
  timestamp: string
  source: string
  mode: DataMode
  /** Raw share price × verified cumulative split factor = comparable price. */
  splitFactor?: number
  marketStatus?: MarketStatus
  minutes?: MinuteWindow
  invalidMinute?: number
}
export type FxRates = Record<Currency, number>
export type * from './feed'
export * from './dottie'
export * from './dottieChart'
export * from './community'
export type * from './world'
export { datedBulletin, issuerBusiness } from './mainlandReports'
export { hkIssuerBusiness, hkTemporaryCounter, HK_TABLE_HREF } from './hkReports'
export { hkRestrictedCounter, hkRestrictedId } from './hkReadOnly'
export { restrictedUSCounter } from './usReadOnly'
export type * from './corporate'

export {
  bondDirectory,
  classified,
  calendarListing,
  filingListing,
  dateOnly,
  matchesInstrument,
  supportsReferenceBars,
  supportsPersonalQuote,
  canCheckSnapshot,
  zeroTurnoverOn,
} from './world'
