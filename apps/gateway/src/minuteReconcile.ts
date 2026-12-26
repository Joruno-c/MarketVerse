import type { FeedEvent } from '@marketverse/market-engine/server'
import type { Market, RealRow } from '@marketverse/shared'

// Rebuild independently, never consume MinuteCollector's quantity or revision
// until comparison. Limit retention to the current and preceding UTC minute.
const minute = 60000
type Bucket = { seen: Set<string>; volume?: number; invalid: boolean }
type Capture = { first: number; buckets: Map<number, Bucket> }
export class MinuteReconcile {
  private sources = new Map<string, Capture>()
  constructor(
    private readonly market: Market,
    private readonly source: string,
  ) {}
  observe(event: FeedEvent) {
    const { id, receivedAtMs: at, kind } = event
    if (kind === 'disconnect') {
      this.sources.delete(id)
      return
    }
    if (kind === 'request' || kind === 'ready' || kind === 'gap') {
      if (!this.sources.has(id) && this.sources.size >= 64) return
      const first = Math.ceil((at + (this.market === 'US' ? 5000 : 0)) / minute) * minute
      this.sources.set(id, { first, buckets: new Map() })
      return
    }
    if (kind !== 'trade' && kind !== 'ohlc' && kind !== 'correction') return
    const state = this.sources.get(id)
    if (!state || !Number.isSafeInteger(event.time)) return 'invalid'
    const now = Math.max(at, Math.min(at + 5000, event.time))
    const edge = Math.floor(now / minute) * minute
    const start = Math.floor(event.time / minute) * minute
    if (start < edge - minute || start > edge) return 'invalid'
    for (const t of state.buckets.keys()) if (t < edge - minute) state.buckets.delete(t)
    if (!state.buckets.has(start) && state.buckets.size >= 2) return 'invalid'
    const bucket =
      state.buckets.get(start) ?? ({ seen: new Set<string>(), invalid: false } as Bucket)
    state.buckets.set(start, bucket)
    if (kind === 'correction') {
      bucket.invalid = true
      return 'invalid'
    }
    const { volume } = event
    if (kind === 'ohlc') {
      if (this.market !== 'CRYPTO' || start !== event.time) return 'invalid'
      if (typeof volume !== 'number' || !Number.isFinite(volume) || volume < 0 || volume > 1e25) {
        bucket.invalid = true
        return 'invalid'
      }
      if (bucket.volume === volume && !bucket.invalid) return 'duplicate'
      bucket.volume = volume
      bucket.invalid = false
      return 'accepted'
    }
    if (this.market === 'CRYPTO') return 'invalid'
    if (bucket.seen.has(event.fingerprint)) return 'duplicate'
    if (
      typeof volume !== 'number' ||
      !Number.isFinite(volume) ||
      volume <= 0 ||
      volume > 1e12 ||
      event.fingerprint.length > 384 ||
      bucket.seen.size >= 65536 ||
      (bucket.volume ?? 0) + volume > Number.MAX_SAFE_INTEGER
    ) {
      bucket.invalid = true
      return 'invalid'
    }
    bucket.seen.add(event.fingerprint)
    bucket.volume = (bucket.volume ?? 0) + volume
    return 'accepted'
  }
  compare(row: RealRow, now: number) {
    const state = this.sources.get(row.id)
    const m = row.minutes
    if (
      !state ||
      !m ||
      row.source !== this.source ||
      row.mode !== 'live' ||
      m.source !== this.source ||
      m.market !== this.market ||
      m.id !== row.id ||
      m.unit !== (this.market === 'CRYPTO' ? 'base' : 'shares')
    )
      return 'missing'
    const { start, volume } = m.current
    if (
      start < state.first ||
      start % minute ||
      now - start < minute + 2000 ||
      now - start >= minute * 2
    )
      return 'missing'
    const bucket = state.buckets.get(start)
    if (!bucket || bucket.invalid || bucket.volume === undefined) return 'missing'
    return volume === bucket.volume ? 'match' : 'mismatch'
  }
}
