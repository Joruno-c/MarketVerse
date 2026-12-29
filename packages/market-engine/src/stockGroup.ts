import { matchesInstrument, type Instrument, type StockGroup } from '@marketverse/shared'
import { ProviderError } from './provider'
import { record, positive, unsigned } from './publicFields'
import {
  expectedStockSession,
  parseAShare,
  stockQueryCode,
  stockFlagged,
  outsideRange,
} from './stockSession'

const invalid = () => new ProviderError('unsupported')
const offline = () => new ProviderError('offline')

// Public, anonymous requests only. Callers resolve IDs in a checked local
// directory. Do not expand a watchlist, infer a missing currency or issue
// a second request for an omitted counter.
export function stockGroupCodes(items: readonly Instrument[]) {
  if (items.length < 2 || items.length > 5) throw invalid()
  const codes = items.map((item) => {
    const code = stockQueryCode(item)
    if (!code || item.market !== items[0].market || !matchesInstrument(item)) throw invalid()
    return code
  })
  if (new Set(codes).size !== codes.length || new Set(items.map((x) => x.id)).size !== items.length)
    throw invalid()
  return codes
}

// A calendar date alone does not distinguish a partial quote from a close.
// Both dates and phases must survive the HTTP round trip.
export function sameStockSession(market: Instrument['market'], start: number, end: number) {
  if (
    market === 'CRYPTO' ||
    !Number.isSafeInteger(start) ||
    !Number.isSafeInteger(end) ||
    end < start ||
    start <= 0 ||
    end > 8e15
  )
    return false
  const before = expectedStockSession(market, start),
    after = expectedStockSession(market, end)
  return !!before && !!after && before.day === after.day && before.partial === after.partial
}

function reason(row: Record<string, unknown>, day: string): StockGroup['gaps'][number]['reason'] {
  if (stockFlagged(row)) return 'unverified'
  if (row.date !== day) return 'day'
  const open = positive(row.open),
    last = positive(row.last),
    high = positive(row.high),
    low = positive(row.low)
  if (open && high && low && last && outsideRange(open, high, low, last)) return 'range'
  return unsigned(row.volume) === 0 ? 'zero' : 'unverified'
}
export function parseStockGroup(
  items: readonly Instrument[],
  raw: unknown,
  now: number,
): StockGroup {
  const codes = stockGroupCodes(items)
  if (
    !record(raw) ||
    raw.ok !== true ||
    stockFlagged(raw) ||
    raw.endpoint !== 'quote' ||
    raw.retry_after_s !== undefined ||
    raw.symbol !== undefined ||
    !Array.isArray(raw.data) ||
    raw.data.length === 0 ||
    raw.data.length > 30 * codes.length
  )
    throw offline()
  const buckets = codes.map(() => [] as Record<string, unknown>[])
  for (const value of raw.data as unknown[]) {
    if (!record(value) || typeof value.symbol !== 'string') throw offline()
    const i = codes.indexOf(value.symbol)
    if (
      i < 0 ||
      buckets[i].length >= 30 ||
      (value.currency !== undefined && value.currency !== items[i].currency) ||
      (raw.currency !== undefined && raw.currency !== items[i].currency)
    )
      throw offline()
    buckets[i].push(value)
  }
  const market = items[0].market
  if (market === 'CRYPTO' || !sameStockSession(market, now, now)) throw offline()
  const day = new Date(expectedStockSession(market, now)!.day).toISOString().slice(0, 10)
  const { results, gaps }: StockGroup = { results: [], gaps: [] }
  for (const [index, rows] of buckets.entries()) {
    const id = items[index].id
    if (!rows.length) {
      gaps.push({ id, reason: 'empty' })
      continue
    }
    try {
      // Keep each stream in the order actually received. The same date,
      // volume, stale flag and price limits apply as in a single-symbol call.
      results.push(parseAShare(items[index], { ...raw, data: rows }, now))
    } catch (error) {
      if (!(error instanceof ProviderError) || error.code !== 'offline') throw error
      gaps.push({ id, reason: reason(rows[0], day) })
    }
  }
  return { results, gaps }
}
