import type { FxRates, Market } from './index'
export type MarketStatus = 'Open' | 'Auction' | 'Break' | 'Closed' | 'Halted' | 'Unknown'
export type ConnectionStatus = 'Connected' | 'Reconnecting' | 'Offline'
export type FieldQuality = 'Fresh' | 'Stale' | 'Missing' | 'Invalid'
export interface ActivityInfo {
  mode: 'Demo' | 'Live' | 'Delayed'
  marketStatus: MarketStatus
  connection: ConnectionStatus
  priceQuality: FieldQuality
  volumeQuality: FieldQuality
  provider: string
  coverage: string
  priceTime?: string
  volumeTime?: string
  volume?: number
  unit: string
  samples: number
  mean?: number
  rvol?: number
  activity?: number
  reason?: string
  /** One observed session, display only. Never a minute sample or a street signal. */
  daily?: {
    measure: 'volume' | 'turnover'
    value: number
    unit: string
    period: string
  }
}
/** UTC minute START in milliseconds. Volume always belongs to just that minute. */
export type MinutePoint = { start: number; volume: number; revision?: number }
export interface MinuteSeries {
  id: string
  market: Market
  source: string
  unit: 'base' | 'shares'
  coverage: string
  basis: string
}
export interface MinuteWindow extends MinuteSeries {
  current: MinutePoint
  history: MinutePoint[]
}
/** Price and quantity are kept separate so an invalid amount does not
 * manufacture a zero-volume observation or erase independently valid closes. */
export type MinuteBar = {
  start: number
  close?: number
  volume?: number
  vwap?: number
}
export interface RecentMinutes extends MinuteSeries {
  bars: MinuteBar[]
}
export interface IndicatorInfo {
  source: string
  unit: string
  /** Ratios are fractions, not percentage points. */
  volatility?: {
    frequency: string
    window: string
    value: number
    samples: number
    from: string
    to: string
  }
  vwap?: {
    from: string
    to: string
    price: number
    approximate: boolean
    deviation: number
    method: string
  }
  turnover?: {
    period: string
    basis: 'float' | 'total'
    rate: number
    shares: number
    volume: number
  }
  volatilityReason?: string
  vwapReason?: string
  turnoverReason?: string
}
export interface IndicatorOptions {
  info?: ActivityInfo
  now?: number
  afterSplit?: string
  /** Demo targets in percentage points. Ignored for Live and Delayed. */
  volatilityPct?: number
  vwapDeviationPct?: number
  turnoverPct?: number
}
export type RealPoint = { time: number; value: number } // UTC seconds
export interface AdjustedDaily {
  id: string
  source: 'EODHD'
  basis: 'splits-and-dividends'
  points: RealPoint[]
}
export interface RealRow {
  id: string
  price: number
  timestamp: string // ISO UTC
  source: string
  mode: 'live' | 'delayed'
  change?: number
  absoluteChange?: number
  volume?: number
  marketCap?: number
  turnover?: number
  turnover24h?: number
  vwap24h?: number
  recent?: RecentMinutes
  rvol?: number
  splitFactor?: number
  marketStatus?: MarketStatus
  minutes?: MinuteWindow
  /** UTC start of a completed minute discarded due to a malformed update. */
  invalidMinute?: number
}
export interface FxSnapshot {
  source: string
  asOf: string // YYYY-MM-DD
  rates: FxRates
}
export type FeedName = Market | 'FX'
/** Present only on a local diagnostic snapshot. Never stored on a Quote. */
export interface FeedUpdate {
  id: string
  source: string
  price: number
  timestamp: string
  receivedAtMs: number
  seq: number
  generation: number
}
export interface FeedSummary {
  requested: number
  confirmed: number
  active: number
  confirmationRate: number | null
  tradeCoverage: number | null
  snapshotOnly: number
  noPermission: number
  noTrades: number
  unknown: number
  duplicates: number
  rejected: number
  disconnects: number
  ohlc: number
  snapshots: number
  trades: number
  tickers: number
}
export interface FeedDiagnosticsPayload {
  session: string
  startedAtMs: number
  summary: FeedSummary
  updates: FeedUpdate[]
}
