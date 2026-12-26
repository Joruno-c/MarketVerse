import { marketSession } from '@marketverse/market-engine'
import { randomUUID } from 'node:crypto'
import type { FeedEvent } from '@marketverse/market-engine/server'
import type {
  FeedDiagnosticsPayload,
  FeedSummary,
  FeedUpdate,
  Market,
  RealRow,
} from '@marketverse/shared'
import { MinuteReconcile } from './minuteReconcile'

const counts = () => ({
  duplicates: 0,
  rejected: 0,
  disconnects: 0,
  ohlc: 0,
  snapshots: 0,
  trades: 0,
  tickers: 0,
})
const dayByMarket = {
  US: new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/New_York' }),
  HK: new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Hong_Kong' }),
  CN: new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' }),
  CRYPTO: new Intl.DateTimeFormat('sv-SE', { timeZone: 'UTC' }),
}
type Entry = {
  generation: number
  seq: number
  since: number
  connected: boolean
  confirmed: boolean
  active: boolean
  denied: boolean
  snapshot: boolean
  update?: FeedUpdate
}
type Group = ReturnType<typeof counts> & { requests: number; confirmations: number; denied: number }

// An observation starts when this adapter is created. Totals are per unique
// listed ID (which includes venue and currency), not per subscribe attempt.
export class FeedDiagnostics {
  private readonly session = randomUUID()
  private readonly entries = new Map<string, Entry>()
  private readonly groups = new Map<string, Group>()
  private readonly totals = counts()
  readonly minutes: MinuteReconcile
  constructor(
    readonly market: Market,
    readonly source: string,
    private readonly acknowledges: boolean,
    private readonly startedAtMs = Date.now(),
  ) {
    this.minutes = new MinuteReconcile(market, source)
  }
  // Internal breakdown only. Retain the most recent 512 observation groups
  // and independent per-instrument totals for the lifetime of the session.
  breakdown() {
    return Array.from(this.groups, ([key, values]) => ({ key, ...values }))
  }
  readonly observe = (event: FeedEvent) => {
    const { id, receivedAtMs, kind } = event
    if (
      !Number.isSafeInteger(receivedAtMs) ||
      receivedAtMs < 1 ||
      receivedAtMs > 8e15 ||
      !id ||
      id.length > 200
    )
      return
    let entry = this.entries.get(id)
    if (kind === 'request') {
      if (!entry && this.entries.size >= 64) return
      entry = {
        generation: (entry?.generation ?? 0) + 1,
        seq: 0,
        since: receivedAtMs,
        connected: true,
        confirmed: entry?.confirmed ?? false,
        active: entry?.active ?? false,
        denied: entry?.denied ?? false,
        snapshot: entry?.snapshot ?? false,
      }
      this.entries.set(id, entry)
    }
    if (!entry || !entry.connected) return
    const time = 'time' in event ? event.time : receivedAtMs
    if (!Number.isSafeInteger(time) || time < 1 || time > 8e15) return
    const key = [
      this.market,
      id,
      this.source,
      dayByMarket[this.market].format(time),
      entry.generation,
    ].join('|')
    let group = this.groups.get(key)
    if (!group) {
      if (this.groups.size >= 512) this.groups.delete(this.groups.keys().next().value!)
      group = { ...counts(), requests: 0, confirmations: 0, denied: 0 }
      this.groups.set(key, group)
    }
    const bump = (k: keyof ReturnType<typeof counts>) => {
      this.totals[k]++
      group[k]++
    }
    if (kind === 'request') {
      group.requests++
      this.minutes.observe(event)
    } else if (kind === 'ready') {
      entry.since = receivedAtMs
      this.minutes.observe(event)
    } else if (kind === 'gap' || kind === 'disconnect') {
      bump('disconnects')
      entry.update = undefined
      entry.connected = kind === 'gap'
      entry.since = receivedAtMs
      this.minutes.observe(event)
    } else if (kind === 'confirm') {
      entry.confirmed = true
      group.confirmations = 1
    } else if (kind === 'denied') {
      entry.denied = true
      group.denied++
    } else if (kind === 'snapshot') {
      entry.snapshot = true
      bump('snapshots')
    } else if (kind === 'duplicate') bump('duplicates')
    else if (kind === 'reject') bump('rejected')
    else if (kind === 'ohlc' || kind === 'correction') {
      const outcome = this.minutes.observe(event)
      bump(outcome === 'accepted' ? 'ohlc' : outcome === 'duplicate' ? 'duplicates' : 'rejected')
    } else if (kind === 'trade' || kind === 'ticker') {
      if (
        time < entry.since ||
        marketSession(this.market, time) !== 'Open' ||
        !Number.isFinite(event.price) ||
        event.price <= 0
      )
        return bump('rejected')
      const timestamp = new Date(time).toISOString()
      if (kind === 'trade') {
        const outcome = this.minutes.observe(event)
        if (outcome !== 'accepted') return bump(outcome === 'duplicate' ? 'duplicates' : 'rejected')
        bump('trades')
      } else {
        if (entry.update?.timestamp === timestamp && entry.update.price === event.price)
          return bump('duplicates')
        bump('tickers')
      }
      if (!event.latest) return
      entry.active = true
      entry.update = {
        id,
        timestamp,
        receivedAtMs,
        price: event.price,
        source: this.source,
        seq: ++entry.seq,
        generation: entry.generation,
      }
    }
  }
  summary(): FeedSummary {
    let confirmed = 0,
      active = 0,
      snapshotOnly = 0,
      noPermission = 0,
      noTrades = 0,
      unknown = 0
    for (const entry of this.entries.values()) {
      if (entry.confirmed) confirmed++
      if (entry.active) active++
      else if (entry.denied) noPermission++
      else if (entry.snapshot) snapshotOnly++
      else if (entry.confirmed) noTrades++
      else unknown++
    }
    const requested = this.entries.size
    return {
      ...this.totals,
      requested,
      confirmed,
      active,
      confirmationRate: this.acknowledges && requested ? confirmed / requested : null,
      tradeCoverage: requested ? active / requested : null,
      snapshotOnly,
      noPermission,
      noTrades,
      unknown,
    }
  }
  payload(rows: RealRow[]): FeedDiagnosticsPayload {
    const updates: FeedUpdate[] = []
    for (const row of rows) {
      const update = this.entries.get(row.id)?.update
      if (
        update &&
        row.mode === 'live' &&
        update.source === row.source &&
        update.timestamp === row.timestamp &&
        update.price === row.price
      )
        updates.push({ ...update })
    }
    return {
      session: this.session,
      startedAtMs: this.startedAtMs,
      summary: this.summary(),
      updates,
    }
  }
}
