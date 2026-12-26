import {
  hkPilotIds,
  hkLiveSource,
  hkLiveQuote,
  marketSession,
  indicatorMinutes,
  minuteSeries,
  sameSeries,
} from '@marketverse/market-engine'
import type { MinuteBar, Quote, RecentMinutes } from '@marketverse/shared'

const minute = 60_000
const day = 1440 * minute
const hongKong = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Hong_Kong' })
const newYork = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York' })

function position(bars: MinuteBar[], time: number) {
  let lo = 0
  let hi = bars.length
  while (lo < hi) {
    const mid = (lo + hi) >>> 1
    if (bars[mid].start < time) lo = mid + 1
    else hi = mid
  }
  return lo
}

function merge(previous: RecentMinutes | undefined, q: Quote): RecentMinutes | undefined {
  const hk = hkLiveQuote(q)
  const venueDay = hk ? hongKong : newYork
  const crypto = q.market === 'CRYPTO' && q.source === 'Kraken'
  if (
    q.mode !== 'live' ||
    (!crypto && !hk && !(q.market === 'US' && q.source === 'Finnhub')) ||
    (q.splitFactor !== undefined && !(Number.isFinite(q.splitFactor) && q.splitFactor > 0))
  )
    return
  const end = Date.parse(q.timestamp)
  if (!Number.isFinite(end)) return
  const series = minuteSeries(q)
  const current = q.recent
  if (current && !sameSeries(current, series)) return
  const date = crypto ? Math.floor(end / day) : venueDay.format(end)
  const sameDay = (start: number) =>
    (crypto ? Math.floor(start / day) : venueDay.format(start)) === date
  const retained =
    previous &&
    sameSeries(previous, series) &&
    previous.bars.length &&
    sameDay(previous.bars[0].start)
      ? previous
      : undefined
  // Disconnection omits the window. Retain sealed bars but never fill the gap.
  const latest = retained?.bars.at(-1)
  let bars = retained?.bars ?? []
  function set(start: number, next?: MinuteBar) {
    const index = position(bars, start)
    const old = bars[index]?.start === start ? bars[index] : undefined
    if (old?.close === next?.close && old?.volume === next?.volume && old?.vwap === next?.vwap)
      return
    // Clone the day's array only on a new minute, a correction or withdrawal.
    if (bars === retained?.bars) bars = bars.slice()
    if (next) bars.splice(index, old ? 1 : 0, next)
    else if (old) bars.splice(index, 1)
  }
  if (q.invalidMinute !== undefined) set(q.invalidMinute)
  const incoming = current?.bars
  if (
    (!latest || latest.start + minute <= end) &&
    Array.isArray(incoming) &&
    incoming.length <= indicatorMinutes
  ) {
    const seen = new Set<number>()
    const duplicates = new Set<number>()
    for (const bar of incoming) {
      if (!bar) continue
      if (seen.has(bar.start)) duplicates.add(bar.start)
      seen.add(bar.start)
    }
    for (const bar of incoming) {
      if (!bar || !Number.isSafeInteger(bar.start)) continue
      const { start, close, volume, vwap } = bar
      if (
        start % minute ||
        start < end - 25 * 3600_000 ||
        start + minute > end ||
        start === q.invalidMinute ||
        (hk && marketSession('HK', start) !== 'Open') ||
        !sameDay(start)
      )
        continue
      if (
        duplicates.has(start) ||
        close === undefined ||
        !(close > 0 && close <= 1e12) ||
        !Number.isFinite(close)
      ) {
        set(start)
        continue
      }
      // Kraken sends complete replacements, including downward corrections.
      // A valid price remains useful if its independent quantity is missing.
      const next: MinuteBar = { start, close }
      if (volume !== undefined && Number.isFinite(volume) && volume >= 0 && volume <= 1e25)
        next.volume = volume
      if (vwap !== undefined && Number.isFinite(vwap) && vwap > 0 && vwap <= 1e12) next.vwap = vwap
      set(start, next)
    }
  }
  if (bars === retained?.bars) return retained
  return bars.length ? { ...series, bars } : undefined
}

/** Only replace q.recent on the chart's copy. Activity and indicators need the original 15-minute window. */
export function keepMinutes(
  prev: Map<string, RecentMinutes>,
  rows: Quote[],
): Map<string, RecentMinutes> {
  let next = prev
  for (const id of hkPilotIds) {
    if (prev.get(id)?.source !== hkLiveSource || rows.some((q) => q.id === id)) continue
    if (next === prev) next = new Map(prev)
    next.delete(id)
  }
  for (const q of rows) {
    const before = next.get(q.id)
    if (!before && !q.recent) continue
    const after = merge(before, q)
    if (before === after) continue
    if (next === prev) next = new Map(prev)
    if (after) next.set(q.id, after)
    else next.delete(q.id)
  }
  return next
}
