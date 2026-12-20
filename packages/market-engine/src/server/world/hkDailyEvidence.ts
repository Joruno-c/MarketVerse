import type { WorldItem } from '@marketverse/shared'
import type { HkIndicationRow, Snapshot } from './dojo'

type Prior = NonNullable<NonNullable<WorldItem['hkIndication']>['priorTrade']>
type Raw = Record<string, unknown>
type Reading = {
  day: number
  open: number
  high: number
  low: number
  close: number
  volume: number
}
type Claim = {
  row: HkIndicationRow
  stamp: string
  previous: Reading
  trade: Prior
  latest?: Reading
}
const claims = new WeakMap<HkIndicationRow, Claim>()
const listings = new WeakMap<WorldItem, { row: HkIndicationRow; stamp: string }>()

// Only the directory join has enough information to validate an issuer.
// A lookalike item, code reuse or changed identity must not inherit it.
export function bindHkEvidenceListing(item: WorldItem, row: HkIndicationRow) {
  if (claims.has(row)) listings.set(item, { row, stamp: JSON.stringify(item) })
}

export function sameHkEvidenceListing(item: WorldItem, row: HkIndicationRow) {
  const listing = listings.get(item)
  return listing?.row === row && listing.stamp === JSON.stringify(item)
}
const legalPrice = (v: unknown): v is number =>
  typeof v === 'number' && v > 0 && v < 1e9 && Math.abs(v * 1000 - Math.round(v * 1000)) < 1e-7

function reading(raw: Raw, day: string, close: number, volume: number): Reading | undefined {
  const { open, high, low } = raw
  if (
    !legalPrice(open) ||
    !legalPrice(high) ||
    !legalPrice(low) ||
    !legalPrice(close) ||
    low > open ||
    open > high ||
    close !== raw.last_price ||
    Number(raw.volume) !== volume ||
    !Number.isSafeInteger(volume) ||
    volume <= 0
  )
    return
  return { day: Date.parse(day), open, high, low, close, volume }
}

/** Only called after validating every intervening snapshot, including the
 * share count, prior close, amount, turnover average and name. A HK closing
 * reference may differ from all matched trades. It is never a candle. */
export function recordHkEvidence(
  row: HkIndicationRow,
  today: Raw,
  prior: Raw,
  trade: Prior,
  precedingDay: string,
) {
  const previous = reading(prior, trade.date, trade.price, trade.volume)
  if (!previous || previous.close < previous.low || previous.close > previous.high) return
  const claim: Claim = { row, stamp: JSON.stringify(row), previous, trade }
  if (row.basis === 'outsideRange') {
    if (
      !row.volume ||
      today.amount !== row.amount ||
      row.previous !== trade.price ||
      trade.date !== precedingDay
    )
      return
    const latest = reading(today, row.date, row.price, row.volume)
    if (!latest || (latest.close >= latest.low && latest.close <= latest.high)) return
    claim.latest = latest
  }
  claims.set(row, claim)
}

type Daily = {
  open: unknown
  high: unknown
  low: unknown
  close: unknown
  volume: unknown
  factor: unknown
  dividend: unknown
  split: unknown
  exchange: unknown
  name: unknown
}
type State = { claim: Claim; seen: Set<number>; factor?: number; rejected?: boolean }

// A separate, bounded pass over the same in-memory columns. Do not alter
// OHLC validation, create an extra archive request or retain raw pages.
export function hkDailyReview(master: Snapshot, date: string | undefined) {
  const pending = new Map<string, State>()
  for (const [symbol, row] of master.hkIndications ?? []) {
    const claim = claims.get(row)
    if (claim && row.symbol === symbol && row.date === date && !master.has(symbol))
      pending.set(symbol, { claim, seen: new Set() })
  }
  return {
    wants(symbol: string, day: number) {
      const claim = pending.get(symbol)?.claim
      return claim && (day === claim.latest?.day || day === claim.previous.day)
    },
    check(symbol: string, day: number, bar: Daily) {
      const state = pending.get(symbol)
      if (!state || state.rejected) return
      const { row, latest, previous } = state.claim
      const expected = day === previous.day ? previous : latest
      if (
        !expected ||
        expected.day !== day ||
        state.seen.has(day) ||
        bar.close !== expected.close ||
        bar.high !== expected.high ||
        bar.low !== expected.low ||
        bar.open !== expected.open ||
        bar.volume !== expected.volume ||
        bar.split !== 0 ||
        bar.dividend !== 0 ||
        typeof bar.factor !== 'number' ||
        !(bar.factor > 0 && bar.factor < 1e9) ||
        (state.factor !== undefined && bar.factor !== state.factor) ||
        (bar.exchange !== null && bar.exchange !== row.exchange && bar.exchange !== row.venue) ||
        (bar.name !== null && bar.name !== row.name && bar.name !== row.company)
      ) {
        state.rejected = true
        return
      }
      state.factor = bar.factor
      state.seen.add(day)
    },
    result(row: HkIndicationRow) {
      const state = pending.get(row.symbol)
      if (
        !state ||
        state.rejected ||
        state.claim.row !== row ||
        state.claim.stamp !== JSON.stringify(row) ||
        state.seen.size !== (state.claim.latest ? 2 : 1)
      )
        return
      return state.claim.latest ? { nominal: true as const } : { prior: { ...state.claim.trade } }
    },
  }
}
