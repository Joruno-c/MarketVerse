import type {
  Instrument,
  PriceBar,
  RealRow,
  WorldBar,
  WorldHistory,
  StockSnapshot,
} from '@marketverse/shared'
import { ProviderError } from './provider'
import { marketSession, MINUTE } from './session'
import { parseDay, positive, unsigned, record } from './publicFields'

export type AShareResult = StockSnapshot
const DAY = 1440 * MINUTE
const hour = 60 * MINUTE

export function stockQueryCode(q: Instrument) {
  if (q.kind !== 'stock') return
  if (
    q.market === 'US' &&
    q.currency === 'USD' &&
    /^[A-Z][A-Z0-9]{0,8}(?:[.-][A-Z])?$/.test(q.symbol)
  ) {
    // Reserved US index codes on this endpoint are not equity identities.
    if (['DJI', 'IXIC', 'INX'].includes(q.symbol)) return
    return 'us' + q.symbol.replace('-', '.')
  }
  // The gateway resolves this exact counter from its book. Never derive an
  // RMB ticker from the primary counter, or convert one currency into another.
  if (
    q.market === 'HK' &&
    q.currency === 'CNY' &&
    q.exchange === 'HKEX' &&
    /^8\d{4}\.HK$/.test(q.symbol) &&
    q.id === 'HKEX:stock:' + q.symbol + ':CNY'
  )
    return 'hk' + q.symbol.slice(0, -3)
  if (q.market === 'HK' && q.currency === 'HKD' && /^\d{4,5}\.HK$/.test(q.symbol)) {
    const symbol = q.symbol.slice(0, -3).padStart(5, '0')
    if (!symbol.startsWith('8') && symbol !== '00000') return 'hk' + symbol
  }
  if (
    q.market === 'CN' &&
    q.currency === 'CNY' &&
    /^(?:(?:60|68)\d{4}\.SH|(?:00|30)\d{4}\.SZ|92\d{4}\.BJ)$/.test(q.symbol)
  )
    return q.symbol.slice(-2).toLowerCase() + q.symbol.slice(0, -3)
}

type Region = Exclude<Instrument['market'], 'CRYPTO'>
function calendar(m: Region, day: number) {
  const mid = marketSession(m, day + (m === 'US' ? 15 : 2) * hour)
  if (mid !== 'Open') return mid === 'Unknown' ? 'unknown' : 'closed'
  const us = m === 'US'
  const open =
    day + (us ? (marketSession(m, day + 13.5 * hour) === 'Open' ? 13.5 : 14.5) : 1.5) * hour
  const close = us
    ? open + (marketSession(m, open + 4 * hour) === 'Open' ? 6.5 : 3.5) * hour
    : day +
      (m === 'CN' ? 7 : marketSession(m, day + 6 * hour) === 'Open' ? 8 : 4) * hour +
      (m === 'HK' ? 10 * MINUTE : 0)
  return { open, close }
}

// A missing provider row can mean suspension or a source gap. Only bridge
// a gap when each intervening date is a confirmed exchange closure.
function consecutive(m: Region, earlier: number, later: number) {
  if (later - earlier > 18 * DAY) return false
  for (let day = earlier + DAY; day < later; day += DAY)
    if (calendar(m, day) !== 'closed') return false
  return true
}

export function expectedStockSession(m: Region, now: number) {
  // All regular sessions start and finish on the UTC date that equals their local trading date.
  for (let day = Math.floor(now / DAY) * DAY; day >= now - 18 * DAY; day -= DAY) {
    const hours = calendar(m, day)
    if (hours === 'unknown') return
    if (hours !== 'closed' && now >= hours.open)
      return { day, partial: now < hours.close, ...hours }
  }
}

export function stockFlagged(row: Record<string, unknown>) {
  // A cache age is measured from a provider fetch, not an exchange print.
  // A conflicting age or backoff is enough to disqualify a current quote.
  if (row.retry_after_s !== undefined || (row.stale_age_s !== undefined && row.stale_age_s !== 0))
    return true
  return ['stale', 'degraded', 'suspended', 'halted', 'paused'].some(
    (key) => row[key] !== undefined && row[key] !== false,
  )
}

export function outsideRange(open: number, high: number, low: number, last: number) {
  return Math.max(open, last) > high || Math.min(open, last) < low
}

function bar(row: Record<string, unknown>) {
  const price = positive(row.last),
    low = positive(row.low),
    high = positive(row.high),
    open = positive(row.open)
  const raw = positive(row.volume),
    amount = positive(row.amount)
  if (
    !price ||
    !open ||
    !low ||
    !high ||
    !raw ||
    !amount ||
    !Number.isSafeInteger(raw) ||
    high >= 1e9 ||
    outsideRange(open, high, low, price) ||
    stockFlagged(row)
  )
    return
  // Volume is documented in 100-share lots, but the US and HK responses observed
  // use other units. Confirm the dimensions before exposing any quantity.
  const inRange = (factor: number) => {
    const avg = amount / raw / factor
    return avg >= low * 0.995 && avg <= high * 1.005
  }
  const volume =
    Number.isSafeInteger(raw * 100) && inRange(100) && !inRange(1) ? raw * 100 : undefined
  return { price, open, high, low, volume, turnover: unsigned(row.turnover) }
}

// Some US responses prepend the previous session's OHLC under today's UTC
// date before the US open. Never re-date that row or use any of its fields.
// Require two independently valid rows. The second must be the expected close.
function repeatedBeforeOpen(
  market: Region,
  rows: unknown[],
  now: number,
  session: NonNullable<ReturnType<typeof expectedStockSession>>,
) {
  if (market !== 'US' || session.partial || rows.length < 2) return false
  const [first, second] = rows
  if (!record(first) || !record(second)) return false
  const day = Math.floor(now / DAY) * DAY
  if (
    session.day >= day ||
    parseDay(first.date, now) !== day / 1000 ||
    parseDay(second.date, now) !== session.day / 1000
  )
    return false
  const hours = calendar(market, day)
  if (typeof hours !== 'object' || now >= hours.open || !consecutive(market, session.day, day))
    return false
  const a = bar(first),
    b = bar(second)
  return (
    !!a && !!b && a.open === b.open && a.low === b.low && a.high === b.high && a.price === b.price
  )
}

// Snapshot exceptions are read-only. A match never changes :security: to
// :stock: or makes these rows eligible for portfolio valuation or grouped stock queries.
// See docs/US_COUNTERS.md for the listings and provenance.
export const referenceSymbols = [
  'AMX',
  'BNS',
  'CHT',
  'EQNR',
  'FNV',
  'ITUB',
  'NEM',
  'PBR.A',
  'TSM',
  'TT',
] as const

export function referenceCode(id: string) {
  const symbol = referenceSymbols.find((ticker) => id === 'NYSE:security:' + ticker + ':USD')
  return symbol ? 'us' + symbol : undefined
}

export function parseReference(id: string, raw: unknown, now: number): AShareResult {
  const ticker = referenceCode(id)
  if (!ticker) throw new ProviderError('unsupported')
  return dailySnapshot({ id, market: 'US', currency: 'USD' }, ticker, raw, now)
}

export function parseAShare(q: Instrument, raw: unknown, now: number): AShareResult {
  const ticker = stockQueryCode(q)
  if (!ticker || q.market === 'CRYPTO') throw new ProviderError('unsupported')
  return dailySnapshot({ id: q.id, market: q.market, currency: q.currency }, ticker, raw, now)
}

function dailySnapshot(
  q: Pick<Instrument, 'id' | 'currency'> & { market: Region },
  ticker: string,
  raw: unknown,
  now: number,
): AShareResult {
  if (
    !Number.isSafeInteger(now) ||
    now < 1 ||
    now > 8e15 ||
    !record(raw) ||
    raw.ok !== true ||
    raw.endpoint !== 'quote' ||
    stockFlagged(raw) ||
    !Array.isArray(raw.data) ||
    raw.data.length < 1 ||
    raw.data.length > 30
  )
    throw new ProviderError('offline')
  const session = expectedStockSession(q.market, now)
  if (!session) throw new ProviderError('offline')
  const history: WorldHistory = {
    daily: true,
    points: [],
    source: 'AShareAPI · 日线（复权口径未列）',
  }
  const offset = Number(repeatedBeforeOpen(q.market, raw.data, now, session))
  let latest: ReturnType<typeof bar>
  const bars: WorldBar[] = []
  const priceBars: PriceBar[] = []
  let previous = Infinity
  // A single-code request normally has no symbol in its rows. Match any echoed
  // identities and currencies exactly, reject a mixed or unsorted response.
  for (const [i, value] of raw.data.entries()) {
    const row: unknown = value
    if (
      !record(row) ||
      [raw, row].some(
        (r) =>
          (r.symbol !== undefined && r.symbol !== ticker) ||
          (r.currency !== undefined && r.currency !== q.currency),
      )
    )
      throw new ProviderError('offline')
    const time = parseDay(row.date, now)
    if (!time || time >= previous) throw new ProviderError('offline')
    previous = time
    if (i < offset) continue
    const data = bar(row)
    if (i === offset) {
      if (!data || time * 1000 !== session.day) throw new ProviderError('offline')
      latest = data
      // A partial-day snapshot may be displayed as such, never as a close.
      if (session.partial) continue
    }
    if (!data) continue
    const hours = calendar(q.market, time * 1000)
    if (hours === 'closed') continue
    const prices = { time, open: data.open, high: data.high, low: data.low, close: data.price }
    // An unconfirmed unit is not a zero. Keep two independent trailing runs:
    // closed candles, then a (possibly shorter) suffix with known share counts.
    // The partial quote is not a candle. Start at the newest verified
    // completed session, even if the first historical row was missing or
    // unusable. Once started, never jump an unverified trading day.
    const order = history.points.length
    const newer = history.points.at(-1)
    const follows = !newer || consecutive(q.market, time * 1000, newer.time * 1000)
    if (follows && hours !== 'unknown' && priceBars.length === order) {
      priceBars.push(prices)
      if (q.market === 'CN' && data.volume !== undefined && bars.length === order)
        bars.push({ ...prices, volume: data.volume })
    }
    history.points.push({ time, value: data.price })
  }
  if (!latest) throw new ProviderError('offline')
  history.points.reverse()
  if (bars.length >= 2) history.bars = bars.reverse()
  if (priceBars.length >= 2 && priceBars.length > bars.length)
    history.priceBars = priceBars.reverse()
  const source = session.partial
    ? 'AShareAPI · 盘中日线（仅日期）'
    : 'AShareAPI · 交易日日线（仅日期）'
  const quote: RealRow = {
    id: q.id,
    price: latest.price,
    mode: 'delayed',
    source,
    timestamp: new Date(session.day).toISOString(),
  }
  if (q.market === 'CN' && latest.volume !== undefined) quote.volume = latest.volume
  return {
    quote,
    history,
    turnoverPct: latest.turnover,
    day: quote.timestamp.slice(0, 10),
    ...(offset ? { ignoredUnopened: true as const } : {}),
  }
}
