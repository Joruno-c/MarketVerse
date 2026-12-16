import type { Quote } from '@marketverse/shared'

export type HkVendor = 'tushare' | 'eodhd'

export function hkVendorFor(row: Quote): HkVendor | undefined {
  if (row.market !== 'HK' || row.mode !== 'delayed') return
  if (row.source === 'Tushare · 港股日终') return 'tushare'
  if (row.source === 'EODHD · 延迟') return 'eodhd'
}

// Gateways predating the optional EODHD route only supported Tushare.
export function hkVendorTag(tag: unknown): HkVendor | undefined {
  if (tag === undefined || tag === 'tushare') return 'tushare'
  if (tag === 'eodhd') return 'eodhd'
}
