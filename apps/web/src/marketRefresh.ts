import { sameSeries } from '@marketverse/market-engine'
import type { MinutePoint, Quote } from '@marketverse/shared'
import { updateMarket, type MarketState } from './quoteState'

// RealRow payloads are recreated on every poll. Compare typed numeric fields
// directly: NaN (unknown), a missing value and zero have different meanings.
function samePoint(a: MinutePoint, b: MinutePoint) {
  return (
    a === b ||
    (!!a &&
      !!b &&
      a.start === b.start &&
      Object.is(a.volume, b.volume) &&
      a.revision === b.revision)
  )
}

function sameWindow(a: Quote['minutes'], b: Quote['minutes']) {
  return (
    a === b ||
    (!!a &&
      !!b &&
      sameSeries(a, b) &&
      samePoint(a.current, b.current) &&
      Array.isArray(a.history) &&
      Array.isArray(b.history) &&
      a.history.length === b.history.length &&
      a.history.every((q, i) => samePoint(q, b.history[i])))
  )
}

function sameBars(a: Quote['recent'], b: Quote['recent']) {
  if (a === b) return true
  if (
    !a ||
    !b ||
    !sameSeries(a, b) ||
    !Array.isArray(a.bars) ||
    !Array.isArray(b.bars) ||
    a.bars.length !== b.bars.length
  )
    return false
  for (let i = 0; i < a.bars.length; i++) {
    const p = a.bars[i],
      q = b.bars[i]
    if (
      p !== q &&
      (!p ||
        !q ||
        p.start !== q.start ||
        !Object.is(p.close, q.close) ||
        !Object.is(p.volume, q.volume) ||
        !Object.is(p.vwap, q.vwap))
    )
      return false
  }
  return true
}

function shallow<T extends object>(a: T, b: T) {
  for (const k in a) if (!Object.is(a[k], b[k])) return false
  for (const k in b) if (!Object.hasOwn(a, k) && b[k] !== undefined) return false
  return true
}

function sameQuote(a: Quote, b: Quote) {
  if (a === b) return true
  if (a.id !== b.id || a.price !== b.price || a.timestamp !== b.timestamp) return false
  const { minutes, recent, ...rest } = a
  const { minutes: next, recent: bars, ...other } = b
  return shallow(rest, other) && sameWindow(minutes, next) && sameBars(recent, bars)
}

function sameDiagnostics(a: MarketState['diagnostics'], b: MarketState['diagnostics']) {
  return (
    a === b ||
    (!!a &&
      !!b &&
      a.session === b.session &&
      a.startedAtMs === b.startedAtMs &&
      a.updates.length === b.updates.length &&
      a.updates.every((u, i) => shallow(u, b.updates[i])))
  )
}

function reuseRows(prev: Quote[], rows: Quote[]) {
  if (!rows.length && !prev.length) return prev
  let changed = prev.length !== rows.length
  let index: Map<string, Quote> | undefined
  const result = rows.map((q, i) => {
    let old: Quote | undefined = prev[i]
    if (old?.id !== q.id) {
      changed = true
      index ??= new Map(prev.map((r) => [r.id, r]))
      old = index.get(q.id)
    }
    if (old && sameQuote(old, q)) return old
    changed = true
    return q
  })
  return changed ? result : prev
}

/** Only share references after identity, withdrawal, ordering and expiry checks.
 * A diagnostics heartbeat may change without rebuilding the entire street. */
export function receiveMarket(
  prev: MarketState | undefined,
  incoming: MarketState,
  now: number,
): MarketState {
  const next = updateMarket(prev, incoming, now)
  if (!prev || prev.hkProvider !== next.hkProvider || prev.hkVendor !== next.hkVendor) return next
  next.rows = reuseRows(prev.rows, next.rows)
  if (prev.frozen && next.frozen) next.frozen = reuseRows(prev.frozen, next.frozen)
  if (
    prev.slots &&
    next.slots &&
    prev.slots.length === next.slots.length &&
    prev.slots.every((id, i) => id === next.slots![i])
  )
    next.slots = prev.slots
  if (sameDiagnostics(prev.diagnostics, next.diagnostics)) next.diagnostics = prev.diagnostics
  return shallow(prev, next) ? prev : next
}
