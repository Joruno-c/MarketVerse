import { z } from 'zod'
import type { RealRow } from '@marketverse/shared'
import { hkLiveSource, hkPilotCounter, hkPilotIds, hkTradeSegment } from '../hkLiveIdentity'
import { quotes } from '../demo'
import { ProviderError } from '../provider'
import { MINUTE } from '../session'
import { MinuteCollector } from './minutes'
import type { FeedObserver } from './feedEvent'

// Internal events for a reviewed adapter, never a claim about a vendor's wire format.
// No URL, credential or production transport is bundled.
export { hkLiveSource }
export type HkListing = Readonly<{
  id: string
  symbol: string
  currency: string
  /** Verified shares per board lot for this exact counter, if available. */
  lot?: number
}>
export const hkPilotListings: readonly HkListing[] = Object.freeze(
  quotes
    .filter(hkPilotCounter)
    .map(({ id, symbol, currency }) => Object.freeze({ id, symbol, currency })),
)

export type HkTransport = (receive: (normalized: unknown) => void) => {
  subscribe: (symbols: readonly string[]) => void
  unsubscribe: (symbols: readonly string[]) => void
  close: () => void
}
const identity = {
  symbol: z.string().max(20),
  market: z.literal('HK'),
  currency: z.literal('HKD'),
  kind: z.literal('stock'),
}
const event = {
  ...identity,
  time: z.int().positive(),
  tradeId: z.string().min(1).max(128),
}
const frame = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('heartbeat') }),
  z.strictObject({ type: z.literal('disconnect') }),
  z.strictObject({ type: z.literal('throttled'), retryAfterMs: z.int().positive().max(86400000) }),
  z.strictObject({ ...identity, type: z.literal('subscribed'), complete: z.boolean() }),
  z.strictObject({ ...identity, type: z.literal('denied') }),
  z.strictObject({ ...event, type: z.enum(['cancel', 'correction']) }),
  z.strictObject({
    ...event,
    type: z.literal('trade'),
    price: z.number().positive().max(1e9),
    unit: z.unknown().optional(),
    size: z.unknown().optional(),
  }),
])
type State = {
  since: number
  complete: boolean
  minutes: MinuteCollector
  mark?: { row: RealRow; tradeId: string; time: number }
  seen: Map<number, Map<string, string>>
}
const limit = 65_536
type Retractions = {
  day: number
  ids: Set<string>
  // No sequence number distinguishes simultaneous prints after a withdrawal.
  withdrawnThrough: number
  blocked: boolean
}
function shares(lot: number | undefined, size: unknown, unit: unknown) {
  const factor = unit === 'shares' ? 1 : unit === 'lots' ? lot : undefined
  if (
    !factor ||
    typeof size !== 'number' ||
    !Number.isSafeInteger(size) ||
    size <= 0 ||
    size * factor > 1e12
  )
    return
  return size * factor
}

export class HkLive {
  observer?: FeedObserver
  private readonly bySymbol = new Map<string, HkListing>()
  private readonly symbols: readonly string[]
  private readonly active = new Map<string, State>()
  // Never let a reconnect revive a cancelled trade. IDs are scoped to one
  // counter and Hong Kong trading date, with a hard cap and no silent eviction.
  private readonly retractions = new Map<string, Retractions>()
  private readonly denied = new Set<string>()
  private stream?: ReturnType<HkTransport>
  private generation = 0
  private lastRead = 0
  private heartbeat = 0
  private opened = 0
  private timer?: ReturnType<typeof setInterval>
  private retryAt = 0
  private failures = 0
  private reason: ProviderError['code'] = 'offline'

  constructor(
    private readonly connect?: HkTransport,
    private readonly clock = Date.now,
    listings: readonly HkListing[] = hkPilotListings,
  ) {
    if (!listings.length || listings.length > hkPilotIds.length)
      throw new ProviderError('unsupported')
    for (const q of listings) {
      if (
        !hkPilotListings.some(
          (entry) =>
            entry.id === q.id && entry.symbol === q.symbol && entry.currency === q.currency,
        ) ||
        this.bySymbol.has(q.symbol) ||
        (q.lot !== undefined && (!Number.isSafeInteger(q.lot) || q.lot < 1 || q.lot > 1e9))
      )
        throw new ProviderError('unsupported')
      this.bySymbol.set(q.symbol, { ...q })
    }
    this.symbols = Object.freeze([...this.bySymbol.keys()])
  }
  close() {
    const stream = this.stream
    ++this.generation
    this.stream = undefined
    clearInterval(this.timer)
    this.active.clear()
    this.denied.clear()
    if (!stream) return
    const receivedAtMs = this.clock()
    for (const { id } of this.bySymbol.values())
      this.observer?.({ kind: 'disconnect', id, receivedAtMs })
    try {
      stream.unsubscribe(this.symbols)
    } catch {
      /* A broken transport may not accept unsubscribe. */
    }
    try {
      stream.close()
    } catch {
      /* Never forward transport diagnostics. */
    }
  }
  private pause(problem: ProviderError) {
    const wait =
      problem.retryAfterMs ||
      (problem.code === 'unconfigured'
        ? 300000
        : Math.min(60000, 3000 * 2 ** Math.min(this.failures++, 5)))
    this.reason = problem.code
    this.retryAt = this.clock() + wait
    this.close()
  }
  private stale(now: number) {
    return (
      now < this.heartbeat ||
      now - this.heartbeat > 15000 ||
      (!this.active.size && now - this.opened > 15000)
    )
  }
  private start(now: number) {
    if (!this.connect) throw new ProviderError('unsupported')
    const generation = ++this.generation
    try {
      this.stream = this.connect((value) => {
        if (this.stream && generation === this.generation) this.receive(value)
      })
      this.heartbeat = this.opened = now
      for (const { id } of this.bySymbol.values())
        this.observer?.({ kind: 'request', id, receivedAtMs: now })
      this.timer = setInterval(() => {
        const time = this.clock()
        if (time - this.lastRead > 25000) this.close()
        else if (this.stale(time)) this.pause(new ProviderError('offline'))
      }, 1000)
      this.timer.unref()
      this.stream.subscribe(this.symbols)
    } catch (error) {
      this.pause(error instanceof ProviderError ? error : new ProviderError('offline'))
    }
  }
  private receive(value: unknown) {
    const now = this.clock()
    if (this.stale(now)) return this.pause(new ProviderError('offline'))
    const result = frame.safeParse(value)
    if (!result.success) {
      const symbol = value && typeof value === 'object' && 'symbol' in value ? value.symbol : null
      const listing = typeof symbol === 'string' ? this.bySymbol.get(symbol) : undefined
      if (listing) this.observer?.({ kind: 'reject', id: listing.id, receivedAtMs: now })
      return
    }
    const data = result.data
    if (data.type === 'throttled')
      return this.pause(new ProviderError('throttled', data.retryAfterMs))
    if (data.type === 'disconnect') return this.pause(new ProviderError('offline'))
    if (data.type === 'heartbeat') {
      this.heartbeat = now
      return
    }
    const listing = this.bySymbol.get(data.symbol)
    if (!listing) return
    const { id } = listing
    const note = { id, receivedAtMs: now }
    this.heartbeat = now
    if (data.type === 'denied') {
      this.observer?.({ ...note, kind: 'denied' })
      this.active.delete(id)
      this.denied.add(id)
      if (this.denied.size === this.symbols.length) this.pause(new ProviderError('unconfigured'))
      return
    }
    if (this.denied.has(id)) return
    if (data.type === 'subscribed') {
      if (this.active.has(id)) return
      const minutes = new MinuteCollector('HK')
      if (data.complete) minutes.connect(now)
      this.active.set(id, { minutes, since: now, complete: data.complete, seen: new Map() })
      this.observer?.({ ...note, kind: 'ready' })
      this.observer?.({ ...note, kind: 'confirm' })
      return
    }
    const state = this.active.get(id)
    const { time, tradeId } = data
    const segment = hkTradeSegment(time)
    const day = Math.floor((now + 8 * 60 * MINUTE) / (1440 * MINUTE))
    if (
      !state ||
      time > now ||
      time < state.since ||
      segment === undefined ||
      Math.floor(segment / 2) !== day
    )
      return this.observer?.({ ...note, kind: 'reject' })
    const priorLedger = this.retractions.get(id)
    if (priorLedger && priorLedger.day > day) return this.observer?.({ ...note, kind: 'reject' })
    if (priorLedger && priorLedger.day < day) state.mark = undefined
    const cancelled =
      priorLedger?.day === day
        ? priorLedger
        : { day, ids: new Set<string>(), withdrawnThrough: 0, blocked: false }
    this.retractions.set(id, cancelled)
    if (cancelled.blocked || cancelled.ids.has(tradeId))
      return this.observer?.({ ...note, kind: 'reject' })
    const start = Math.floor(time / MINUTE) * MINUTE
    const edge = Math.floor(now / MINUTE) * MINUTE
    for (const t of state.seen.keys()) if (t < edge - MINUTE) state.seen.delete(t)
    const invalidate = () => {
      if (cancelled.ids.size >= limit) {
        cancelled.blocked = true
        state.mark = undefined
        state.minutes.interrupt()
        this.observer?.({ ...note, kind: 'gap' })
        return
      }
      cancelled.ids.add(tradeId)
      const affected = new Set([start])
      for (const [t, seen] of state.seen) if (seen.has(tradeId)) affected.add(t)
      if (state.mark?.tradeId === tradeId) {
        const last = state.mark.time
        affected.add(Math.floor(last / MINUTE) * MINUTE)
        cancelled.withdrawnThrough = Math.max(cancelled.withdrawnThrough, last)
        state.mark = undefined
      }
      for (const t of affected) {
        // Outside the reconstruction window a correction can affect rolling
        // VWAP. Drop that session's window, without poisoning a later session.
        if (t < edge - MINUTE) {
          if (hkTradeSegment(t) === hkTradeSegment(now)) {
            if (state.complete) state.minutes.connect(now)
            this.observer?.({ ...note, kind: 'gap' })
          }
          continue
        }
        const when = t === start ? time : t
        if (state.complete) state.minutes.trade(id, when, undefined, 'invalid', now)
        this.observer?.({ ...note, kind: 'correction', time: when })
      }
    }
    if (data.type !== 'trade') return invalidate()
    if (start < edge - MINUTE || segment !== hkTradeSegment(now))
      return this.observer?.({ ...note, kind: 'reject' })
    const { price } = data
    const volume = shares(listing.lot, data.size, data.unit)
    const bucket = state.seen.get(start) ?? new Map<string, string>()
    state.seen.set(start, bucket)
    const previous = bucket.get(tradeId)
    const signature = [time, price, volume].join('/')
    if (previous === signature) return this.observer?.({ ...note, kind: 'duplicate' })
    if (
      previous ||
      bucket.size >= limit ||
      state.mark?.tradeId === tradeId ||
      [...state.seen.values()].some((b) => b !== bucket && b.has(tradeId))
    )
      return invalidate()
    bucket.set(tradeId, signature)
    const fingerprint = 'trade/' + tradeId
    if (state.complete) state.minutes.trade(id, time, volume, fingerprint, now, price)
    const latest = time > cancelled.withdrawnThrough && (!state.mark || time >= state.mark.time)
    if (latest)
      state.mark = {
        tradeId,
        time,
        row: {
          id,
          price,
          timestamp: new Date(time).toISOString(),
          mode: 'live',
          source: hkLiveSource,
        },
      }
    this.observer?.({ ...note, kind: 'trade', time, price, volume, fingerprint, latest })
  }
  // Retry only on a new local read. No retry timers or background re-subscription.
  async read(): Promise<RealRow[]> {
    const now = (this.lastRead = this.clock())
    if (this.stream && this.stale(now)) this.pause(new ProviderError('offline'))
    if (!this.stream && now >= this.retryAt) this.start(now)
    if (!this.stream) throw new ProviderError(this.reason, Math.max(0, this.retryAt - now))
    if (now - this.opened >= 60000) this.failures = 0
    const rows: RealRow[] = []
    const segment = hkTradeSegment(now)
    if (segment === undefined) return rows
    for (const { mark, complete, minutes } of this.active.values())
      if (mark && hkTradeSegment(mark.time) === segment)
        rows.push(complete ? minutes.attach({ ...mark.row }, now) : { ...mark.row })
    return rows
  }
}
