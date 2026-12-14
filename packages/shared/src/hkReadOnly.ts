import type { WorldItem } from './world'
import { hkTemporaryCounter } from './hkReports'

// Retain old open-directory identifiers. Ranges can deny ordinary holdings,
// never prove a strategy or justify an exchange quote. In particular, 74xx
// and 76xx include ordinary companies and must not be filtered as products.
export function hkRestrictedId(id: string): boolean {
  const m = /^HKEX:(stock|etf|security):(\d{4,5}\.HK):[A-Z]{3}$/.exec(id)
  if (!m) return false
  return (
    !!hkTemporaryCounter(m[2]) || (m[1] !== 'security' && /^0?(?:7[2357]\d\d|6228)\.HK$/.test(m[2]))
  )
}

export function hkRestrictedCounter(item: Pick<WorldItem, 'market' | 'symbol' | 'id'>): boolean {
  return item.market === 'HK' && (!!hkTemporaryCounter(item.symbol) || hkRestrictedId(item.id))
}
