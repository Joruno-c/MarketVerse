import { hkLiveQuote } from '@marketverse/market-engine'
import type { Quote } from '@marketverse/shared'

export type HkVendor = 'tushare' | 'eodhd' | 'live'

export function hkVendorFor(row: Quote): HkVendor | undefined {
  if (hkLiveQuote(row)) return 'live'
  if (row.market !== 'HK' || row.mode !== 'delayed') return
  if (row.source === 'Tushare · 港股日终') return 'tushare'
  if (row.source === 'EODHD · 延迟') return 'eodhd'
}

// Gateways predating the optional EODHD route only supported Tushare.
export function hkVendorTag(tag: unknown): HkVendor | undefined {
  if (tag === undefined || tag === 'tushare') return 'tushare'
  if (tag === 'eodhd' || tag === 'live') return tag
}
