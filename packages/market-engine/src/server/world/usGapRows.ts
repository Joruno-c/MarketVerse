import type { DojoRow } from './dojo'
import type { WorldBar } from '@marketverse/shared'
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
// These private checks can veto a mismatched bar. They cannot supply or
// correct any value published for that bar.
type TradeCheck = {
  previous: number
  open: number
  price: number
  volume: number
  verified: boolean
}
const bounds = new WeakMap<
  GapIdentity,
  {
    low: number
    high: number
    amount: number
    trade?: TradeCheck
  }
>()

function verifiedTrade(
  raw: Record<string, unknown>,
  open: number,
  price: number,
  volume: number,
  amount: number,
) {
  const { pre_close: previous, avg_price: average, change, change_percent: ratio } = raw
  if (typeof previous !== 'number' || !(previous > 0 && previous < 1e9)) return
  const verified =
    typeof average === 'number' &&
    average > 0 &&
    Math.abs(amount / volume - average) <= 0.005001 &&
    typeof change === 'number' &&
    Math.abs(price - previous - change) <= 0.005001 &&
    typeof ratio === 'number' &&
    ratio > -100 &&
    Math.abs((price / previous - 1) * 100 - ratio) <= 0.015
  return { previous, open, price, volume, verified }
}

export function consistentUSBar(
  row: GapIdentity,
  prior: WorldBar,
  last: WorldBar,
  distribution = false,
) {
  const range = bounds.get(row)
  const { close, volume, open, low, high } = last
  const t = range?.trade
  if (!range || !t || !Number.isSafeInteger(volume) || volume <= 0) return false
  if (!(close >= range.low && close <= range.high)) return false
  // A verified distribution permits today's matching close only. The
  // differing previous closes never enter a return, adjustment or chart.
  if (distribution)
    return (
      open === t.open &&
      close === t.price &&
      low <= range.low &&
      high >= range.high &&
      Math.abs(volume / t.volume - 1) <= 0.005
    )
  if (prior.close !== t.previous) return false
  const average = range.amount / volume
  if (average >= range.low * 0.995 && average <= range.high * 1.005) return true
  // A snapshot and a completed bar can include different volumes. In that
  // case check the snapshot's own price/volume/amount and require matching
  // open, prior close and enclosing day range. Never calculate a blended VWAP.
  if (
    !t.verified ||
    open !== t.open ||
    volume < t.volume ||
    volume > t.volume * 1.25 ||
    Math.abs(close / t.price - 1) > 0.005
  )
    return false
  const bottom = Math.min(open, range.low)
  const top = Math.max(open, range.high)
  return (
    (low === bottom || high === top) &&
    low <= bottom &&
    low >= bottom * 0.995 &&
    high >= top &&
    high <= top * 1.005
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
      if (!zero && typeof amount === 'number' && typeof qty === 'number')
        bounds.set(signal, { low, high, amount, trade: verifiedTrade(r, open, price, qty, amount) })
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
