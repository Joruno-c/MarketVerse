import type Decimal from 'decimal.js'
import type { Summary, Transaction } from './types'
import { D, zero, compareTime, ledgerTime } from './ledger'

export interface Concentration {
  largest: number
  top3: number
  hhi: number
  symbol?: string
}

function rounded(n: Decimal) {
  const value = n.toDecimalPlaces(2)
  return value.isZero() ? 0 : value.toNumber()
}

/** Non-cash positions only. Largest and top3 are percentages, HHI is in points on a 0–10,000 scale. */
export function concentration(s: Summary): Concentration {
  const invested = s.holdings.filter((h) => h.value > 0).sort((a, b) => b.value - a.value)
  if (!invested.length) return { largest: 0, top3: 0, hhi: 0 }
  const total = invested.reduce((sum, h) => sum.plus(h.value), zero)
  const weights = invested.map((h) => new D(h.value).times(100).div(total))
  return {
    symbol: invested[0].quote.symbol,
    largest: rounded(weights[0]),
    top3: rounded(weights.slice(0, 3).reduce((sum, w) => sum.plus(w), zero)),
    hhi: rounded(weights.reduce((sum, w) => sum.plus(w.times(w)), zero)),
  }
}

export interface SnapshotMetrics {
  start: number
  returnPct: number
  drawdownPct: number
}

type Sample = { at: string; size: number; total: number }

function timeOf(stamp: string) {
  try {
    return ledgerTime(stamp)
  } catch {
    return undefined
  }
}

/** Feed only confirmed, same-mode account totals. The journal must be in insertion order.
 * A new cash flow, a set, or a backfill breaks comparability and starts a fresh segment.
 */
export function snapshotMetrics(
  samples: readonly Sample[],
  transactions: readonly Transaction[],
): SnapshotMetrics | undefined {
  if (samples.length < 2) return
  let start = 0
  let cursor = 0
  let previous: ReturnType<typeof ledgerTime> | undefined
  let peak = zero
  let worst = zero
  for (let i = 0; i < samples.length; i++) {
    const { at, size, total } = samples[i]
    const current = timeOf(at)
    if (
      !current ||
      !Number.isFinite(total) ||
      total < 0 ||
      !Number.isInteger(size) ||
      size < cursor ||
      size > transactions.length
    )
      return
    if (previous && compareTime(current, previous) <= 0) return
    let reset = peak.isZero()
    // Size refers to the journal prefix in the saved account, not the sorted replay.
    while (cursor < size) {
      const tx = transactions[cursor++]
      const event = timeOf(tx.timestamp)
      if (!event || compareTime(event, current) > 0) return
      if (
        tx.type === 'set' ||
        tx.type === 'deposit' ||
        tx.type === 'withdrawal' ||
        (previous && compareTime(event, previous) <= 0)
      )
        reset = true
    }
    previous = current
    const value = new D(total)
    if (reset) {
      start = i
      peak = value
      worst = zero
    } else if (value.gt(peak)) peak = value
    else {
      const delta = value.minus(peak).times(100).div(peak)
      if (delta.lt(worst)) worst = delta
    }
  }
  if (start >= samples.length - 1) return
  const initial = samples[start].total
  const change = new D(samples[samples.length - 1].total).minus(initial)
  return { start, returnPct: rounded(change.times(100).div(initial)), drawdownPct: rounded(worst) }
}
