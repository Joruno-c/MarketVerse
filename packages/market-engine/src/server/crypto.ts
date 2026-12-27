import type { FeedObserver } from './feedEvent'
import { z } from 'zod'
import type { RealRow, RealPoint, Quote, WorldBar } from '@marketverse/shared'
import { quotes, type HistoryRange } from '../demo'
import { ProviderError } from '../provider'
import { MinuteCollector } from './minutes'
import { krakenCandle } from '../krakenCandle'

const pairs = new Map(
  quotes.filter((q) => q.market === 'CRYPTO').map((q) => [q.symbol + '/USD', q]),
)
const ticker = z.object({
  symbol: z.string(),
  last: z.number().positive().max(1e12),
  change: z.number().optional(),
  change_pct: z.number().gt(-100).max(1e9),
  volume: z.number().nonnegative().max(1e25).optional(),
  vwap: z.number().positive().max(1e12).optional(),
  timestamp: z.iso.datetime(),
})
const priceFields = ticker.omit({ volume: true, vwap: true })
const minuteTime = z.iso.datetime({ offset: true })
export function parseTick(raw: unknown, now = Date.now()): RealRow | undefined {
  const parsed = ticker.safeParse(raw)
  if (!parsed.success) return
  const v = parsed.data,
    q = pairs.get(v.symbol)
  const at = Date.parse(v.timestamp)
  if (!q || at > now + 60_000 || at < now - 86400_000) return
  return {
    id: q.id,
    price: v.last,
    timestamp: new Date(at).toISOString(),
    source: 'Kraken',
    mode: 'live',
    change: v.change_pct,
    absoluteChange: v.change,
    volume: v.volume,
    vwap24h: v.vwap,
    turnover24h: v.vwap !== undefined && v.volume !== undefined ? v.vwap * v.volume : undefined,
  }
}

// One upstream for the whole public catalogue. A closed browser cannot leave a background subscription.
export class KrakenTicker {
  observer?: FeedObserver
  private note(kind: 'request' | 'disconnect' | 'gap', at: number) {
    if (this.observer)
      for (const { id } of pairs.values()) this.observer({ kind, id, receivedAtMs: at })
  }
  private socket?: WebSocket
  private ping = 0
  private lastRead = 0
  private failures = 0
  private nextTry = 0
  private readonly latestUpdates = new Map<string, Set<string>>()
  private readonly rows = new Map<string, RealRow>()
  private readonly minutes = new MinuteCollector('CRYPTO')
  private guard?: ReturnType<typeof setInterval>
  constructor(private readonly connect = () => new WebSocket('wss://ws.kraken.com/v2')) {}
  private reconnect() {
    this.close()
    this.nextTry = Date.now() + Math.min(60000, 3000 * 2 ** Math.min(5, this.failures++))
  }
  close() {
    const socket = this.socket
    this.socket = undefined
    if (socket) this.note('disconnect', Date.now())
    clearInterval(this.guard)
    this.rows.clear()
    this.latestUpdates.clear()
    this.minutes.interrupt()
    socket?.close()
  }
  private start() {
    try {
      const socket = (this.socket = this.connect())
      this.ping = Date.now()
      const started = this.ping
      this.guard = setInterval(() => {
        if (Date.now() - this.lastRead > 25000) this.close()
        else if (
          Date.now() - this.ping > 15000 ||
          (!this.rows.size && Date.now() - started > 15000)
        )
          this.reconnect()
      }, 2000)
      // Browsers return a numeric handle. Only Node timers hold the process open.
      this.guard.unref?.()
      socket.onopen = () => {
        if (this.socket === socket) {
          const at = Date.now()
          this.minutes.connect(at)
          this.note('request', at)
          socket.send(
            JSON.stringify({
              method: 'subscribe',
              params: {
                channel: 'ticker',
                symbol: [...pairs.keys()],
                snapshot: true,
                event_trigger: 'trades',
              },
            }),
          )
          socket.send(
            JSON.stringify({
              method: 'subscribe',
              params: { channel: 'ohlc', symbol: [...pairs.keys()], interval: 1, snapshot: true },
            }),
          )
        }
      }
      socket.onerror = socket.onclose = () => {
        if (this.socket === socket) this.reconnect()
      }
      socket.onmessage = ({ data }) => {
        const receivedAtMs = Date.now()
        if (this.socket !== socket || typeof data !== 'string' || data.length > 65536) return
        try {
          const msg = JSON.parse(data)
          if (msg?.method === 'subscribe' && msg.result?.channel === 'ticker') {
            const q = pairs.get(msg.result.symbol)
            if (q)
              this.observer?.({
                kind: msg.success === true ? 'confirm' : 'reject',
                id: q.id,
                receivedAtMs,
              })
            return
          }
          if (msg.channel === 'heartbeat' || msg.channel === 'ticker' || msg.channel === 'ohlc') {
            const now = receivedAtMs
            // On resume a pending frame can arrive before the interval guard.
            // Never publish an interval spanning an unobserved gap.
            if (now < this.ping || now - this.ping > 15_000) {
              this.minutes.connect(now)
              this.note('gap', now)
            }
            this.ping = now
          }
          if (
            msg.channel === 'ohlc' &&
            (msg.type === 'update' || msg.type === 'snapshot') &&
            Array.isArray(msg.data)
          ) {
            for (const candle of msg.data) {
              const q = pairs.get(candle?.symbol)
              if (
                q &&
                candle.interval === 1 &&
                minuteTime.safeParse(candle.interval_begin).success
              ) {
                if (msg.type === 'update')
                  this.observer?.({
                    kind: 'ohlc',
                    id: q.id,
                    time: Date.parse(candle.interval_begin),
                    receivedAtMs,
                    volume: candle.volume,
                  })
                this.minutes.candle(
                  q.id,
                  Date.parse(candle.interval_begin),
                  candle.volume,
                  this.ping,
                  { close: candle.close, vwap: candle.vwap, snapshot: msg.type === 'snapshot' },
                )
              }
            }
            return
          }
          if (msg.channel !== 'ticker' || !Array.isArray(msg.data)) return
          for (const item of msg.data) {
            let row = parseTick(item)
            // Invalid 24-hour summary fields should not suppress a clean price.
            if (!row) {
              const price = priceFields.safeParse(item)
              if (price.success) row = parseTick(price.data)
            }
            if (!row) {
              const q = pairs.get(item?.symbol)
              if (q) this.observer?.({ kind: 'reject', id: q.id, receivedAtMs })
              continue
            }
            const previous = this.rows.get(row.id)
            if (previous && previous.timestamp > row.timestamp) {
              this.observer?.({ kind: 'reject', id: row.id, receivedAtMs })
              continue
            }
            if (previous?.timestamp !== row.timestamp) this.latestUpdates.delete(row.id)
            if (msg.type === 'update') {
              // Keep a small per-millisecond replay window. Interleaved A/B/A
              // must not restore the old price or increase the sequence.
              const seen = this.latestUpdates.get(row.id) ?? new Set<string>()
              const fingerprint = [
                row.price,
                row.volume,
                row.change,
                row.absoluteChange,
                row.vwap24h,
              ].join('/')
              const duplicate = seen.has(fingerprint)
              if (duplicate || seen.size >= 256) {
                this.observer?.({
                  kind: duplicate ? 'duplicate' : 'reject',
                  id: row.id,
                  receivedAtMs,
                })
                continue
              }
              seen.add(fingerprint)
              this.latestUpdates.set(row.id, seen)
            } else if (this.latestUpdates.has(row.id)) continue
            this.rows.set(row.id, row)
            this.failures = 0
            if (msg.type === 'update') {
              this.observer?.({
                kind: 'ticker',
                id: row.id,
                time: Date.parse(row.timestamp),
                receivedAtMs,
                price: row.price,
                latest: true,
              })
            } else if (msg.type === 'snapshot')
              this.observer?.({ kind: 'snapshot', id: row.id, receivedAtMs })
          }
        } catch {
          /* Drop malformed frames without logging payloads. */
        }
      }
    } catch {
      this.reconnect()
    }
  }
  async read() {
    this.lastRead = Date.now()
    if (!this.socket && this.lastRead >= this.nextTry) this.start()
    if (!this.socket) throw new ProviderError('offline', Math.max(1000, this.nextTry - Date.now()))
    // Wait briefly for a complete first snapshot, then allow partial markets.
    if (!this.rows.size) {
      for (let i = 0; i < 35 && this.socket && this.rows.size < pairs.size; i++)
        await new Promise((resolve) => setTimeout(resolve, 100))
    }
    if (Date.now() - this.ping > 15_000) {
      this.reconnect()
      throw new ProviderError('offline', Math.max(1000, this.nextTry - Date.now()))
    }
    const rows = [...this.rows.values()].filter(
      (r) => Date.now() - Date.parse(r.timestamp) < 86400_000,
    )
    if (!rows.length) throw new ProviderError('offline', 2000)
    const now = Date.now()
    return rows.map((row) => this.minutes.attach(row, now))
  }
}

const ranges: Record<HistoryRange, [number, number]> = {
  '1D': [5, 1],
  '1W': [15, 7],
  '1M': [60, 30],
  '3M': [240, 90],
  '1Y': [1440, 365],
}
export async function fetchCryptoSeries(
  q: Quote,
  range: HistoryRange,
  request: typeof fetch = fetch,
  now = Date.now(),
): Promise<{ points: RealPoint[]; bars?: WorldBar[]; closedBefore: number }> {
  if (pairs.get(q.symbol + '/USD')?.id !== q.id || !Object.hasOwn(ranges, range))
    throw new ProviderError('unsupported')
  const [minutes, days] = ranges[range]
  const step = minutes * 60
  const closedBefore = Math.floor(now / 1000 / step) * step
  const since = Math.floor(now / 1000) - days * 86400
  const url =
    'https://api.kraken.com/0/public/OHLC?pair=' +
    (range === '1Y' ? encodeURIComponent(q.symbol + '/USD') : q.symbol + 'USD') +
    '&interval=' +
    minutes +
    '&since=' +
    since +
    (range === '1Y' ? '&assetVersion=1' : '')
  try {
    const response = await request(url, { redirect: 'error', signal: AbortSignal.timeout(12000) })
    if (response.status === 429) {
      const wait = Number(response.headers.get('retry-after'))
      throw new ProviderError('throttled', Number.isFinite(wait) && wait > 0 ? wait * 1000 : 60000)
    }
    if (!response.ok) throw new ProviderError('offline')
    const payload = await response.json()
    if (payload.error?.length) {
      if (String(payload.error).includes('limit')) throw new ProviderError('throttled', 60000)
      throw new ProviderError('unsupported')
    }
    const named = payload.result[q.symbol + '/USD']
    const bars = range === '1Y' ? named : Object.values(payload.result).find(Array.isArray)
    if (!Array.isArray(bars) || bars.length > 721) throw new ProviderError('offline')
    const points: RealPoint[] = []
    const candles: WorldBar[] = []
    for (const bar of bars) {
      if (!Array.isArray(bar)) continue
      const time = bar[0]
      const close = bar[4]
      // Number(true), Number([42]) and hexadecimal strings are not quotes.
      const value =
        typeof close === 'string' && close.length <= 48 && /^(?:0|[1-9]\d*)(?:\.\d+)?$/.test(close)
          ? Number(close)
          : close
      if (
        Number.isSafeInteger(time) &&
        time % step === 0 &&
        time >= since &&
        time <= closedBefore &&
        time > (points.at(-1)?.time ?? 0) &&
        typeof value === 'number' &&
        Number.isFinite(value) &&
        value > 0 &&
        value < 1e12
      ) {
        points.push({ time, value })
        if (range === '1Y' && time % 86400 === 0 && bar.length === 8) {
          if (candles.at(-1)?.time !== time - 86400) candles.length = 0
          const candle = krakenCandle(bar, time, candles.at(-1))
          if (candle) candles.push(candle)
          else candles.length = 0
        } else candles.length = 0
      }
    }
    if (points.length < 2) throw new ProviderError('unsupported')
    return candles.length >= 2 ? { points, bars: candles, closedBefore } : { points, closedBefore }
  } catch (e) {
    if (e instanceof ProviderError) throw e
    throw new ProviderError('offline')
  }
}

export async function fetchCryptoHistory(
  q: Quote,
  range: HistoryRange,
  request: typeof fetch = fetch,
  now = Date.now(),
): Promise<RealPoint[]> {
  return (await fetchCryptoSeries(q, range, request, now)).points
}
