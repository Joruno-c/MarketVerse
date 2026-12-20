import {
  supportsPersonalQuote,
  canCheckSnapshot,
  zeroTurnoverOn,
  type Market,
  type RealRow,
  type WorldItem,
} from '@marketverse/shared'
import { ProviderError } from '../../provider'
import { equityJson } from '../equitiesHttp'
import { expectedStockSession } from './ashare'
import { positive, record, worldJson } from './usTransport'

type Settings = { us: string; eod: string; hkVendor?: string }
const fail = () => new ProviderError('offline')
const configured = (key: string) => !!key?.trim() && key.trim().toLowerCase() !== 'demo'
const unavailable = (row: Record<string, unknown>) =>
  ['stale', 'suspended', 'halted', 'degraded', 'paused'].some(
    (k) => row[k] !== undefined && row[k] !== false,
  )

function checked(row: Record<string, unknown>, fields: string[]) {
  const [price, open, high, low] = fields.map((f) => positive(row[f]))
  if (
    !price ||
    !open ||
    !high ||
    !low ||
    high >= 1e9 ||
    high < Math.max(price, open) ||
    low > Math.min(price, open) ||
    unavailable(row)
  )
    throw fail()
  return price
}

// No credential accompanies public scans. Only an explicit click in the
// public stock table can query one exact, already listed counter.
export class PersonalQuotes {
  private readonly next = new Map<Market, number>()
  provider(m: Market, keys: Settings) {
    if (m === 'US' && configured(keys.us)) return 'Finnhub' as const
    if (m === 'HK' && keys.hkVendor === 'eodhd' && configured(keys.eod)) return 'EODHD' as const
  }
  async read(
    item: WorldItem,
    keys: Settings,
    request: typeof fetch,
    now: number,
    intraday = false,
  ): Promise<RealRow> {
    const { market, id, symbol } = item
    if (!supportsPersonalQuote(item)) throw new ProviderError('unsupported')
    const vendor = this.provider(market, keys)
    if (!vendor) throw new ProviderError('unconfigured')
    if (market !== 'US' && market !== 'HK') throw new ProviderError('unsupported')
    const session = expectedStockSession(market, now)
    if (intraday && market !== 'HK') throw new ProviderError('unsupported')
    if (!session || (market === 'HK' && session.partial && !intraday)) throw fail()
    const day = new Date(session.day).toISOString().slice(0, 10)
    // A missing print is not an invitation to use yesterday's close or a
    // different currency counter. Do not override explicit no-trade evidence.
    if ((intraday && !canCheckSnapshot(item, day)) || zeroTurnoverOn(item, day))
      throw new ProviderError('unsupported')
    const wait = (this.next.get(market) ?? 0) - now
    if (wait > 0) throw new ProviderError('throttled', wait)
    this.next.set(market, now + 3000)
    try {
      if (vendor === 'Finnhub') {
        const url = new URL('https://finnhub.io/api/v1/quote')
        url.searchParams.set('symbol', symbol)
        const r = await worldJson({ request, now, signal: AbortSignal.timeout(10000) }, url, {
          pace: 0,
          maxBytes: 16384,
          headers: { 'X-Finnhub-Token': keys.us.trim() },
        })
        if (
          !record(r) ||
          r.error !== undefined ||
          (r.symbol !== undefined && r.symbol !== symbol) ||
          (r.currency !== undefined && r.currency !== 'USD') ||
          (r.code !== undefined && r.code !== symbol) ||
          [r.volume, r.v].some(
            (v) => v !== undefined && (!Number.isSafeInteger(v) || !positive(v)),
          ) ||
          (r.pc != null && !positive(r.pc)) ||
          typeof r.t !== 'number' ||
          !Number.isSafeInteger(r.t)
        )
          throw fail()
        const price = checked(r, ['c', 'o', 'h', 'l'])
        const time = r.t * 1000
        if (time < session.open || time > session.close + 15 * 60000 || time > now + 5000)
          throw fail()
        const previous = positive(r.pc)
        const change = previous ? (price / previous - 1) * 100 : undefined
        if (
          change !== undefined &&
          (!Number.isFinite(change) ||
            change <= -100 ||
            (r.d != null &&
              (typeof r.d !== 'number' ||
                !Number.isFinite(r.d) ||
                Math.abs(r.d - (price - previous!)) > 0.00011 ||
                Math.sign(r.d) !== Math.sign(change))) ||
            (r.dp != null &&
              (typeof r.dp !== 'number' ||
                !Number.isFinite(r.dp) ||
                Math.abs(r.dp - change) > 0.025 ||
                (r.dp !== 0 && Math.sign(r.dp) !== Math.sign(change)))))
        )
          throw fail()
        return {
          id,
          mode: 'delayed',
          source: 'Finnhub · 单股快照',
          timestamp: new Date(time).toISOString(),
          price,
          change,
        }
      }
      if (intraday) {
        const raw = await equityJson(request, keys.eod.trim(), { path: 'real-time/' + symbol }, {})
        if (
          !record(raw) ||
          raw.code !== symbol ||
          raw.error !== undefined ||
          (raw.symbol !== undefined && raw.symbol !== symbol) ||
          (raw.currency !== undefined && raw.currency !== 'HKD') ||
          typeof raw.timestamp !== 'number' ||
          !Number.isSafeInteger(raw.timestamp) ||
          !Number.isSafeInteger(raw.volume) ||
          !positive(raw.volume)
        )
          throw fail()
        const ms = raw.timestamp * 1000
        if (ms < session.open || ms > session.close || ms > now) throw fail()
        const price = checked(raw, ['close', 'open', 'high', 'low'])
        return {
          id,
          mode: 'delayed',
          timestamp: new Date(ms).toISOString(),
          price,
          source: 'EODHD · 港股延迟快照',
        }
      }
      const data = await equityJson(
        request,
        keys.eod.trim(),
        { path: 'eod/' + symbol },
        { from: day, to: day, period: 'd' },
      )
      if (!Array.isArray(data) || data.length !== 1) throw fail()
      const row: unknown = data[0]
      if (
        !record(row) ||
        row.date !== day ||
        (row.currency !== undefined && row.currency !== 'HKD') ||
        [row.symbol, row.code].some((value) => value !== undefined && value !== symbol) ||
        !Number.isSafeInteger(row.volume) ||
        !positive(row.volume)
      )
        throw fail()
      const price = checked(row, ['close', 'open', 'high', 'low'])
      // No inferred change or quantity. Volume may be split adjusted.
      return {
        id,
        mode: 'delayed',
        source: 'EODHD · 单股收盘',
        timestamp: new Date(session.day).toISOString(),
        price,
      }
    } catch (e) {
      if (e instanceof ProviderError) {
        if (e.code === 'throttled') this.next.set(market, now + (e.retryAfterMs ?? 60000))
        throw e
      }
      throw fail()
    }
  }
}
