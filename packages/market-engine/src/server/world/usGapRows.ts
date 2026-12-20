import type { DojoRow } from './dojo'
import { safeLabel } from './usTransport'

// These are not quote rows. A rejected open, last price or volume must
// never be available to a quote, chart, valuation or calendar.
export type GapIdentity = Pick<
  DojoRow,
  'symbol' | 'name' | 'date' | 'exchange' | 'venue' | 'kind' | 'company' | 'shortName' | 'isin'
> & { reason: 'openRange' | 'noVolume'; listed: string; currency: 'USD' }
type Signal = GapIdentity | 'master' | 'conflict' | 'terms'
type Profile = Pick<
  DojoRow,
  'currency' | 'exchange' | 'venue' | 'kind' | 'listed' | 'company' | 'shortName' | 'isin'
> & { market: string }
type Master = ReadonlyMap<string, DojoRow>
type Scan = { date: string; signals: ReadonlyMap<string, Signal> }
const scans = new WeakMap<Master, Scan>()
// The original session bounds and cash amount can veto a mismatched bar.
// They cannot supply or correct any value published for that bar.
const bounds = new WeakMap<GapIdentity, { low: number; high: number; amount: number }>()
export function consistentUSBar(row: GapIdentity, close: number, volume: number) {
  const range = bounds.get(row)
  if (!range || !Number.isSafeInteger(volume) || volume <= 0) return false
  const average = range.amount / volume
  return (
    close >= range.low &&
    close <= range.high &&
    average >= range.low * 0.995 &&
    average <= range.high * 1.005
  )
}
export function usGapScan(master: Master) {
  return scans.get(master)
}

// Exactly the most recent completed session. This side table cannot
// replace a quote or affect how the ordinary map selects a trading day.
export function observeUSGaps(date: string, now: number) {
  const stamp = Date.parse(date)
  const seen = new Set<string>(),
    signals = new Map<string, Signal>()
  return {
    read(r: Record<string, unknown>, code: string, time: number, info?: Profile) {
      if (!(time >= stamp && time < stamp + 86400000 && time <= now)) return
      if (info?.market !== 'US' && r.exchange !== 'N' && r.exchange !== 'OQ' && r.exchange !== 'AM')
        return
      if (!/^[A-Z0-9][A-Z0-9.-]{0,20}$/.test(code)) return
      if (seen.has(code)) {
        signals.set(code, 'conflict')
        return
      }
      seen.add(code)
      if (
        !info ||
        info.market !== 'US' ||
        info.currency !== 'USD' ||
        info.exchange !== r.exchange ||
        !info.listed ||
        info.listed > date
      ) {
        signals.set(code, 'master')
        return
      }
      const { open, high, low, volume, amount, last_price: price } = r
      if (
        typeof open !== 'number' ||
        typeof high !== 'number' ||
        typeof low !== 'number' ||
        typeof price !== 'number' ||
        !(open > 0 && open < 1e9 && low > 0 && low <= price && price <= high && high < 1e9)
      )
        return
      const qty = typeof volume === 'bigint' ? Number(volume) : volume
      const zero = qty === 0 && amount === 0
      if (
        !zero &&
        !(
          typeof qty === 'number' &&
          Number.isSafeInteger(qty) &&
          qty > 0 &&
          typeof amount === 'number' &&
          amount > 0 &&
          amount / qty >= low * 0.995 &&
          amount / qty <= high * 1.005 &&
          (open < low || open > high)
        )
      )
        return
      const name = safeLabel(r.name, 100)
      if (!name) return
      const { company, shortName, exchange, venue, kind, isin } = info
      const signal: GapIdentity = {
        symbol: code,
        reason: zero ? 'noVolume' : 'openRange',
        listed: info.listed,
        currency: info.currency,
        date,
        name,
        company,
        shortName,
        exchange,
        venue,
        kind,
        isin,
      }
      if (!zero && typeof amount === 'number') bounds.set(signal, { low, high, amount })
      signals.set(code, signal)
    },
    finish(master: Master) {
      let current = false
      for (const code of seen) {
        if (signals.has(code)) continue
        const row = master.get(code)
        if (row?.date === date && row.currency === 'USD') current = true
        else signals.set(code, 'terms')
      }
      // Empty or stale US slices must not generate market-wide "no row" claims.
      if (current) scans.set(master, { date, signals })
    },
  }
}
