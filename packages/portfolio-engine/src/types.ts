import type { Currency, Quote, Instrument } from '@marketverse/shared'

export type Operation =
  'set' | 'buy' | 'sell' | 'deposit' | 'withdrawal' | 'dividend' | 'fee' | 'split'
export interface SplitRecord {
  id: string
  factor: string
  quantityAdjusted: boolean
  mode: 'demo' | 'market'
}
export interface Transaction {
  split?: SplitRecord
  id: string
  timestamp: string
  type: Operation
  /** For a dividend this is the optional, explicitly recorded source of the payment. */
  assetId?: string
  currency: Currency
  quantity: string
  price: string
  fee: string
  fxRate: string
}
/** Payloads are append-only local observations. size addresses the original array, not sort order. */
export interface CitySnapshot {
  at: string
  size: number
  mode: 'demo' | 'market'
  total: number
  marks: (Pick<Quote, 'id' | 'price' | 'mode' | 'source' | 'timestamp'> & {
    change?: number
    rvol?: number
  })[]
  rates: { USD: 1; CNY?: number; HKD?: number }
  fxDate?: string
  fxSource?: string
  layout: Record<string, { x: number; z: number }>
  thresholds: number[]
}

export interface Portfolio {
  /** Identity-only records for assets outside the bundled catalogue. Never a valuation mark. */
  instruments?: Instrument[]
  snapshots?: CitySnapshot[]
  id: string
  name: string
  transactions: Transaction[]
  manual: boolean
  layout: Record<string, { x: number; z: number }>
  thresholds: number[]
}
export interface Holding {
  quote: Quote
  quantity: string
  avgPrice: string
  avgFx: string
  cost: number
  value: number
  unrealized: number
  fx: number
}
export interface Summary {
  holdings: Holding[]
  cash: number
  total: number
  contributions: number
  withdrawals: number
  realized: number
  unrealized: number
  dividends: number
  fees: number
  fx: number
  profit: number
}
