import type { Market, MinutePoint, MinuteWindow, RealRow, MinuteBar } from '@marketverse/shared'
import { minuteSeries } from '../activity'
import { marketSession, MINUTE } from '../session'
import { indicatorMinutes } from '../indicators'

function minute(t: number) {
  return Math.floor(t / MINUTE) * MINUTE
}
type Bucket = MinutePoint & {
  seen?: Set<string>
  invalid?: boolean
  close?: number
  lastTrade?: number
  notional?: number
  vwap?: number
  fromSnapshot?: boolean
}
type CandleDetails = { close: unknown; vwap: unknown; snapshot: boolean }
function price(v: unknown) {
  return typeof v === 'number' && Number.isFinite(v) && v > 0 && v <= 1e12 ? v : undefined
}
const maxTrades = 65_536

/** Only report the last sealed minute of a continuous subscription.
 * Buckets are temporary. On reconnect the partially observed minute is lost. */
export class MinuteCollector {
  private readonly pending = new Map<string, Map<number, Bucket>>()
  private firstStart = Infinity
  constructor(private readonly market: Market) {}
  connect(now: number) {
    this.pending.clear()
    this.firstStart = Math.ceil(now / MINUTE) * MINUTE
  }
  interrupt() {
    this.pending.clear()
    this.firstStart = Infinity
  }
  private get(id: string, start: number, now: number, snapshot = false): Bucket | undefined {
    const edge = minute(now)
    const existing = this.pending.get(id)?.get(start)
    if (
      !Number.isSafeInteger(start) ||
      start % MINUTE ||
      !Number.isFinite(this.firstStart) ||
      (start < this.firstStart && !snapshot && !existing?.fromSnapshot) ||
      start < edge - (snapshot ? indicatorMinutes : 1) * MINUTE ||
      start > edge
    )
      return
    let points = this.pending.get(id)
    if (!points) {
      points = new Map()
      this.pending.set(id, points)
    }
    if (!existing) {
      for (const [time, b] of points) {
        if (time < edge - (indicatorMinutes + 1) * MINUTE) points.delete(time)
        else if (time < edge - MINUTE) delete b.seen
      }
    }
    let bucket = existing
    if (!bucket) {
      if (marketSession(this.market, start) !== 'Open') return
      bucket = { start, volume: 0, revision: 0 }
      points.set(start, bucket)
    }
    return bucket
  }
  // Kraken sends the full running candle volume each time, including revisions.
  // New updates replace prior values, even when the corrected volume is lower.
  candle(id: string, start: number, volume: number, now: number, details?: CandleDetails) {
    const snapshot = details?.snapshot === true && this.market === 'CRYPTO'
    const p = this.get(id, start, now, snapshot)
    if (!p) return
    if (snapshot) {
      if (p.revision) return
      p.fromSnapshot = true
    }
    p.close = price(details?.close)
    p.vwap = price(details?.vwap)
    if (!Number.isFinite(volume) || volume < 0 || volume > 1e25) {
      p.invalid = true
      return
    }
    if (p.revision && p.volume === volume && !p.invalid) return
    p.invalid = false
    p.volume = volume
    p.revision = (p.revision ?? 0) + 1
  }
  // For feeds without a trade identifier the adapter supplies a stable fingerprint.
  // Ignore exact replays, and invalidate the minute instead of silently truncating it.
  trade(
    id: string,
    time: number,
    volume: unknown,
    event: string,
    now: number,
    tradePrice?: number,
  ) {
    if (!Number.isSafeInteger(time) || time > now + 1000) return
    const p = this.get(id, minute(time), now)
    if (!p || p.invalid) return
    const seen = (p.seen ??= new Set())
    if (seen.has(event)) return
    if (
      seen.size >= maxTrades ||
      typeof volume !== 'number' ||
      !Number.isFinite(volume) ||
      volume < 0 ||
      volume > 1e12 ||
      p.volume + volume > Number.MAX_SAFE_INTEGER
    ) {
      p.invalid = true
      return
    }
    seen.add(event)
    p.volume += volume
    p.revision = seen.size
    if (volume > 0) {
      const value = price(tradePrice)
      if (!value) {
        p.notional = NaN
        p.vwap = undefined
        return
      }
      p.notional = (p.notional ?? 0) + value * volume
      p.vwap = price(p.notional / p.volume)
      if (time >= (p.lastTrade ?? 0)) {
        p.close = value
        p.lastTrade = time
      }
    }
  }
  attach(row: RealRow, now: number): RealRow {
    const edge = minute(now)
    const settling = now - edge < 2000
    // Keep the previous stamped rolling window while the newest bar settles.
    // This avoids a transient switch to the 24 h ticker VWAP each minute.
    const start = edge - (settling ? 2 : 1) * MINUTE
    if (!settling && this.pending.get(row.id)?.get(start)?.invalid)
      return { ...row, invalidMinute: start }
    const minutes = this.sealed(row, now)
    const bars: MinuteBar[] = []
    const points = this.pending.get(row.id)
    if (points) {
      for (let i = 0; i < indicatorMinutes; i++) {
        const p = points.get(start - i * MINUTE)
        if (!p?.revision || p.invalid) break
        bars.unshift({ start: p.start, volume: p.volume, close: p.close, vwap: p.vwap })
      }
    }
    const result = minutes ? { ...row, minutes } : row
    return bars.length
      ? { ...result, recent: { ...minuteSeries({ ...row, market: this.market }), bars } }
      : result
  }
  sealed(row: RealRow, now: number): MinuteWindow | undefined {
    const start = minute(now) - MINUTE
    const point = this.pending.get(row.id)?.get(start)
    // Allow two seconds for in-flight prints and refuse a missing minute as zero.
    if (
      start < this.firstStart ||
      !point ||
      point.invalid ||
      !point.revision ||
      now - start < MINUTE + 2000
    )
      return
    return {
      ...minuteSeries({ ...row, market: this.market }),
      current: { start, volume: point.volume, revision: point.revision },
      history: [],
    }
  }
}
