import type { Instrument, RealRow, WorldHistory } from '@marketverse/shared'
import { ProviderError } from '../../provider'
import { marketSession, MINUTE } from '../../session'
import { parseDay, positive, unsigned, record, worldJson } from './usTransport'

export interface AShareResult {
  quote: RealRow
  history: WorldHistory
  /** Provider's percentage, not a decimal return. The denominator is not specified. */
  turnoverPct?: number
  day: string
}
const DAY = 1440 * MINUTE
const hour = 60 * MINUTE

function code(q: Instrument) {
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

export function expectedStockSession(m: Region, now: number) {
  // All regular sessions start and finish on the UTC date that equals their local trading date.
  for (let day = Math.floor(now / DAY) * DAY; day >= now - 18 * DAY; day -= DAY) {
    const hours = calendar(m, day)
    if (hours === 'unknown') return
    if (hours !== 'closed' && now >= hours.open)
      return { day, partial: now < hours.close, ...hours }
  }
}

function flagged(row: Record<string, unknown>) {
  return ['stale', 'degraded', 'suspended', 'halted', 'paused'].some(
    (key) => row[key] !== undefined && row[key] !== false,
  )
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
    Math.max(open, price) > high ||
    Math.min(open, price) < low ||
    flagged(row)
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
  return { price, volume, turnover: unsigned(row.turnover) }
}

export function parseAShare(q: Instrument, raw: unknown, now: number): AShareResult {
  const ticker = code(q)
  if (!ticker || q.market === 'CRYPTO') throw new ProviderError('unsupported')
  if (
    !Number.isSafeInteger(now) ||
    now < 1 ||
    now > 8e15 ||
    !record(raw) ||
    raw.ok !== true ||
    raw.endpoint !== 'quote' ||
    flagged(raw) ||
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
  let latest: ReturnType<typeof bar>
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
    const data = bar(row)
    if (i === 0) {
      if (!data || time * 1000 !== session.day) throw new ProviderError('offline')
      latest = data
    }
    if (data && calendar(q.market, time * 1000) !== 'closed')
      history.points.push({ time, value: data.price })
  }
  if (!latest) throw new ProviderError('offline')
  history.points.reverse()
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
  return { quote, history, turnoverPct: latest.turnover, day: quote.timestamp.slice(0, 10) }
}

// Local gateway shared across public source modes, never called via a portfolio.
// The documented anonymous script budget is 2/minute and 2,000/day per IP.
// Reserve slots at dispatch, not before queuing. The transport honors HTTP Retry-After.
let dispatched: number[] = []
let blockedUntil = 0
function reserve() {
  const ts = Date.now()
  dispatched = dispatched.filter((t) => ts - t < DAY)
  const ready = Math.max(
    blockedUntil,
    dispatched.length >= 2000 ? dispatched[0] + DAY : 0,
    dispatched.length >= 2 ? dispatched[dispatched.length - 2] + MINUTE + 100 : 0,
  )
  if (ts < ready) throw new ProviderError('throttled', ready - ts)
  dispatched.push(ts)
}

export async function ashareQuote(
  item: Instrument,
  request: typeof fetch,
  now: number,
): Promise<AShareResult> {
  const ticker = code(item)
  if (!ticker) throw new ProviderError('unsupported')
  const url = new URL('https://api.ashareapi.com/v1/quote')
  url.searchParams.set('code', ticker)
  try {
    const raw = await worldJson({ now, request, signal: AbortSignal.timeout(9000) }, url, {
      pace: 0,
      maxBytes: 65536,
      onDispatch: reserve,
    })
    if (record(raw) && raw.retry_after_s !== undefined) {
      const delay = positive(raw.retry_after_s)
      const wait = delay && Number.isSafeInteger(delay * 1000) ? delay * 1000 : MINUTE
      blockedUntil = Math.max(blockedUntil, Date.now() + wait)
      throw new ProviderError('throttled', wait)
    }
    return parseAShare(item, raw, now)
  } catch (e) {
    if (e instanceof ProviderError) throw e
    throw new ProviderError('offline')
  }
}
