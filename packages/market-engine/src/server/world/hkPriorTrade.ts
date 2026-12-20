import { hkTemporaryCounter, type WorldItem } from '@marketverse/shared'
import { marketSession } from '../../session'
import type { HkIndicationRow } from './dojo'
import { recordHkEvidence } from './hkDailyEvidence'
import { validIsin } from './usFinance'
import { record } from './usTransport'

type PriorTrade = NonNullable<NonNullable<WorldItem['hkIndication']>['priorTrade']>
type Raw = Record<string, unknown>
type TradeCheck = (r: Raw, price: number, low: number, high: number) => boolean
const verified = new WeakMap<HkIndicationRow, PriorTrade>()
const HOUR = 3600000
const positive = (x: unknown): x is number =>
  typeof x === 'number' && x > 0 && x <= Number.MAX_SAFE_INTEGER

export function hkTradeSession(date: string) {
  const start = Date.parse(date)
  const open = marketSession('HK', start + 2 * HOUR)
  const afternoon = marketSession('HK', start + 6 * HOUR)
  if (open !== 'Open' || (afternoon !== 'Open' && afternoon !== 'Closed')) return
  const close = start + (afternoon === 'Open' ? 8 : 4) * HOUR + 600000
  return { date, start, close, midnight: start + 16 * HOUR }
}

function previous(
  item: HkIndicationRow,
  rows: (Raw | null | undefined)[],
  dates: ReturnType<typeof hkTradeSession>[],
  now: number,
  trade: TradeCheck,
  confirmDaily = false,
): PriorTrade | undefined {
  if (!item.listed || item.date !== dates[0]?.date || hkTemporaryCounter(item.symbol)) return
  let expected: number | undefined
  let shares: number | undefined
  for (let n = 0; n < dates.length; n++) {
    const day = dates[n]
    const r = rows[n]
    if (!day || !r || day.date < item.listed || r.exchange !== 'hk' || r.name !== item.name) return
    // The vendor date label and the HK local day must both agree. A quote
    // received after local midnight is ambiguous, even if the date looks valid.
    const at = r.quote_time
    if (!(at instanceof Date) || !(+at >= day.close && +at <= now)) return
    if (+at >= day.midnight) {
      // Some full-session labels encode the Hong Kong clock as UTC.
      // Only defer a positive 16:00 or 16:08–16:09 print for an exact
      // independent daily check. Never roll the date or skip a zero day.
      const offset = +at - day.midnight
      if (
        !confirmDaily ||
        !r.volume ||
        day.close !== day.start + 490 * 60000 ||
        (offset !== 0 && offset < 8 * 60000) ||
        offset >= 10 * 60000
      )
        return
    }
    const price = r.last_price,
      low = r.low,
      high = r.high,
      open = r.open
    const count = typeof r.total_shares === 'bigint' ? Number(r.total_shares) : r.total_shares
    if (
      !positive(price) ||
      price >= 1e9 ||
      !positive(low) ||
      !positive(high) ||
      !positive(open) ||
      open < low ||
      open > high ||
      !positive(r.pre_close) ||
      !positive(count) ||
      !Number.isSafeInteger(count) ||
      (item.kind === 'stock' && count !== item.totalShares) ||
      !positive(r.market_cap) ||
      Math.abs((price * count) / r.market_cap - 1) >= 0.002 ||
      (shares !== undefined && shares !== count) ||
      (expected !== undefined && Math.abs(price - expected) > 1e-9)
    )
      return
    shares = count
    expected = r.pre_close
    const outside = price < low || price > high
    const zero = r.volume === 0 || r.volume === 0n
    if (n === 0) {
      if (price !== item.price || (item.basis === 'noVolume' ? !zero : zero || !outside)) return
    } else if (outside) return
    if (zero) {
      if (
        r.amount !== 0 ||
        r.avg_price !== 0 ||
        low !== price ||
        high !== price ||
        typeof r.change !== 'number' ||
        !(Math.abs(price - expected - r.change) <= 0.000501) ||
        typeof r.change_percent !== 'number' ||
        r.change_percent <= -100 ||
        !(Math.abs((price / expected - 1) * 100 - r.change_percent) <= 0.015)
      )
        return
      continue
    }
    // Never jump over a malformed or conflicting observation to find a
    // usable older number. A nonzero out-of-range latest row is not a halt.
    const volume = typeof r.volume === 'bigint' ? Number(r.volume) : r.volume
    if (
      !positive(volume) ||
      !Number.isSafeInteger(volume) ||
      !positive(r.amount) ||
      !trade(r, price, low, high)
    )
      return
    if (n > 0)
      return {
        date: day.date,
        price,
        volume,
        amount: r.amount,
        ...(item.kind === 'stock' && { totalShares: count }),
      }
  }
}

/** At most six preceding sessions from the same bounded snapshot.
 * Bind a compact, optional observation to this exact in-memory indication.
 * No extra requests, no chart bars, and no alternate quote fallback. */
export function bindHkPriorTrades(
  indications: ReadonlyMap<string, HkIndicationRow>,
  quotes: readonly unknown[],
  sessions: readonly string[],
  now: number,
  trade: TradeCheck,
  master?: ReadonlyMap<string, { hkName?: string }>,
) {
  if (!indications.size || sessions.length < 2) return
  const dates = sessions.slice(0, 7).map(hkTradeSession)
  const bySymbol = new Map<string, (Raw | null | undefined)[]>()
  for (const r of quotes) {
    if (
      !record(r) ||
      typeof r.symbol !== 'string' ||
      !indications.has(r.symbol) ||
      !(r.quote_time instanceof Date)
    )
      continue
    const time = +r.quote_time
    const index = dates.findIndex((day) => day && time >= day.start && time < day.start + 24 * HOUR)
    if (index < 0) continue
    const days = bySymbol.get(r.symbol) ?? []
    days[index] = days[index] === undefined ? r : null
    bySymbol.set(r.symbol, days)
  }
  for (const [symbol, rows] of bySymbol) {
    const row = indications.get(symbol)!
    const result = previous(row, rows, dates, now, trade)
    if (result) verified.set(row, result)
    if (
      row.archive ||
      row.kind !== 'stock' ||
      !row.company ||
      row.name !== master?.get(symbol)?.hkName ||
      (row.basis === 'noVolume' && result) ||
      !rows[0] ||
      !dates[1]
    )
      continue
    const prior = result ?? previous(row, rows, dates, now, trade, true)
    if (!prior) continue
    const raw = rows[sessions.indexOf(prior.date)]
    if (raw) recordHkEvidence(row, rows[0], raw, prior, dates[1].date)
  }
}

// Called only after the ordinary HK directory, issuer and currency checks.
export function hkPriorTrade(item: WorldItem, row: HkIndicationRow) {
  if (item.quote || !item.isin || !validIsin(item.isin) || (item.alias && item.alias !== row.name))
    return
  const prior = verified.get(row)
  return prior && { ...prior }
}
