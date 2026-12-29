import type { FeedObserver } from './feedEvent'
import { canCheckSnapshot, type RealRow, type WorldItem } from '@marketverse/shared'
import { z } from 'zod'
import { quotes } from '../demo'
import { ProviderError } from '../provider'
import { tradingHours } from '../session'
import { MinuteCollector } from './minutes'

// All tabs share six defaults. Only an explicitly selected, server-resolved
// directory entry may lease a separate last trade. No watchlists or holdings.
const symbols = ['NVDA', 'AAPL', 'MSFT', 'GOOGL', 'AMZN', 'TSLA']
const listings = quotes.filter(
  (q) => q.market === 'US' && q.currency === 'USD' && symbols.includes(q.symbol),
)
const ids = new Map(listings.map((q) => [q.symbol, q.id]))
const ny = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/New_York' })
const price = z.number().positive().max(1e9)
const epoch = z.number().int().positive()
const quote = z.object({
  c: price,
  t: epoch,
  pc: price.nullish(),
  dp: z.number().gt(-100).nullish(),
})
const trade = z.object({ s: z.enum(symbols), p: price, t: epoch })
const leaseMs = 16_000
const freshMs = 15_000
const maxExtras = 3
type Observation = {
  id: string
  since: number
  until: number
  expiry?: ReturnType<typeof setTimeout>
  latest?: { time: number; price: number; prints: Set<string> }
}
// A source clock can run slightly ahead of the PC. Hold these trades until the
// local clock reaches the original timestamp. Never shift a print across bars.
const leadLimit = 5000
const maxEarly = 16384
type Print = z.infer<typeof trade> & { receivedAtMs: number; volume: unknown; fingerprint: string }
type Mark = { time: number; price: number; previous?: number; change?: number }
type Stream = {
  socket: WebSocket
  abort: AbortController
  ready: Promise<void>
  opened: number
  missing: Set<string>
  retrySeedAt: number
  repairing: boolean
}

function valid(time: number) {
  const now = Date.now()
  return time >= now - 14 * 86400_000 && time <= now + leadLimit
}

function retryDelay(header: string | null) {
  const wait =
    header && /^\d+$/.test(header) ? Number(header) * 1000 : Date.parse(header ?? '') - Date.now()
  return Number.isSafeInteger(wait) && wait > 0 ? wait : 60_000
}

async function snapshot(
  symbol: string,
  key: string,
  request: typeof fetch,
  signal: AbortSignal,
): Promise<Mark | undefined> {
  const result = await request('https://finnhub.io/api/v1/quote?symbol=' + symbol, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
    headers: { 'X-Finnhub-Token': key },
    redirect: 'error',
  })
  if (!result.ok || !result.body) {
    await result.body?.cancel().catch(() => {})
    if (result.status === 401 || result.status === 403) throw new ProviderError('unconfigured')
    if (result.status === 429 || (result.status === 503 && result.headers.has('retry-after'))) {
      throw new ProviderError('throttled', retryDelay(result.headers.get('retry-after')))
    }
    throw new ProviderError('offline')
  }
  const reader = result.body.getReader()
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let remaining = 16384
  let text = ''
  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      remaining -= value.byteLength
      if (remaining < 0) throw new ProviderError('offline')
      text += decoder.decode(value, { stream: true })
    }
  } finally {
    await reader.cancel()
  }
  const raw = JSON.parse(text + decoder.decode())
  if (typeof raw?.error === 'string') {
    if (/limit|too many/i.test(raw.error)) throw new ProviderError('throttled', 60_000)
    throw new ProviderError('unconfigured')
  }
  const parsed = quote.safeParse(raw)
  if (!parsed.success || !valid(parsed.data.t * 1000)) return
  const { t, c, pc, dp } = parsed.data
  return { time: t * 1000, price: c, previous: pc ?? undefined, change: dp ?? undefined }
}

export class UsLive {
  observer?: FeedObserver
  private note(kind: 'ready' | 'request' | 'denied' | 'disconnect' | 'gap', at: number) {
    if (this.observer) for (const { id } of listings) this.observer({ kind, id, receivedAtMs: at })
  }
  private stream?: Stream
  private idle?: ReturnType<typeof setTimeout>
  private readonly bases = new Map<string, Mark>()
  private readonly trades = new Map<string, Mark & { prints: Set<string> }>()
  private readonly observations = new Map<string, Observation>()
  private readonly minutes = new MinuteCollector('US')
  private early: Print[] = []
  private due = Infinity
  private heartbeat = 0
  private batches: number[] = []
  private refreshAt = 0
  private retryAt = 0
  private failures = 0
  private reason: ProviderError['code'] = 'offline'

  constructor(
    private readonly key: string,
    private readonly request: typeof fetch = fetch,
    private readonly connect: (url: string) => WebSocket = (url) => new WebSocket(url),
  ) {}

  close() {
    clearTimeout(this.idle)
    const stream = this.stream
    this.stream = undefined
    if (stream) this.note('disconnect', Date.now())
    this.bases.clear()
    this.trades.clear()
    for (const watch of this.observations.values()) clearTimeout(watch.expiry)
    this.observations.clear()
    this.early = []
    this.due = Infinity
    this.minutes.interrupt()
    stream?.abort.abort()
    stream?.socket.close()
  }

  private release(symbol: string, watch: Observation) {
    if (this.observations.get(symbol) !== watch) return
    clearTimeout(watch.expiry)
    this.observations.delete(symbol)
    if (ids.has(symbol) || !this.stream?.opened) return
    try {
      this.stream.socket.send(JSON.stringify({ type: 'unsubscribe', symbol }))
    } catch {
      // A failed unsubscribe must not leave an untracked live subscription.
      this.pause(new ProviderError('offline'))
    }
  }

  private expire(now: number) {
    for (const [symbol, watch] of this.observations)
      if (now < watch.since || now >= watch.until) this.release(symbol, watch)
  }

  private observeTrade(watch: Observation, value: Record<string, unknown>, now: number) {
    const { p, t, v, c } = value
    // Only regular, unambiguous prints after subscription. Never turn a
    // snapshot, missing size, price-only update or late replay into a trade.
    if (
      typeof t !== 'number' ||
      !Number.isSafeInteger(t) ||
      t < watch.since ||
      t > now ||
      now - t > freshMs ||
      now >= watch.until ||
      typeof p !== 'number' ||
      !(p > 0 && p <= 1e9) ||
      typeof v !== 'number' ||
      !Number.isSafeInteger(v) ||
      v <= 0 ||
      v > 1e12 ||
      value.active === false ||
      (c !== undefined &&
        (!Array.isArray(c) ||
          c.length > 1 ||
          c.some((condition) => condition !== '1' && condition !== 1))) ||
      ['stale', 'suspended', 'halted', 'degraded', 'paused'].some(
        (key) => value[key] !== undefined && value[key] !== false,
      )
    )
      return
    const previous = watch.latest
    if (previous && t < previous.time) return
    const prints = previous?.time === t ? previous.prints : new Set<string>()
    const fingerprint = p + '/' + v
    if (prints.has(fingerprint) || prints.size >= 256) return
    prints.add(fingerprint)
    watch.latest = { time: t, price: p, prints }
  }

  private resumeMinutes(now: number, initial = false) {
    this.note(initial ? 'ready' : 'gap', now)
    this.early = []
    this.due = Infinity
    // If the provider is already in the next minute at subscribe time, that
    // minute may be partial too. Do not count it as a complete observation.
    this.minutes.connect(now + leadLimit)
  }

  private record({ s, p, t, volume, fingerprint, receivedAtMs }: Print, now: number) {
    // Late prints can revise volume and VWAP without rolling back the price.
    this.minutes.trade(ids.get(s)!, t, volume, fingerprint, now, p)
    const previous = this.trades.get(s)
    const newer = !previous || t >= previous.time
    const prints = previous?.time === t ? previous.prints : new Set<string>()
    const latest = newer && !prints.has(fingerprint) && prints.size < 4096
    this.observer?.({
      kind: 'trade',
      id: ids.get(s)!,
      receivedAtMs,
      time: t,
      price: p,
      volume,
      fingerprint,
      latest: latest && t >= (this.bases.get(s)?.time ?? 0),
    })
    // The feed can replay an earlier price from the same millisecond. Keep
    // only the most recent timestamp's fingerprints, even outside a session.
    if (!latest) return
    prints.add(fingerprint)
    this.trades.set(s, { time: t, price: p, prints })
  }

  private drain(now: number) {
    if (now < this.due) return
    this.due = Infinity
    let pending = 0
    for (const print of this.early) {
      if (print.t <= now) this.record(print, now)
      else {
        this.due = Math.min(this.due, print.t)
        this.early[pending++] = print
      }
    }
    this.early.length = pending
  }

  private pause(error: unknown) {
    this.reason = error instanceof ProviderError ? error.code : 'offline'
    const wait =
      (error instanceof ProviderError && error.retryAfterMs) ||
      (this.reason === 'unconfigured'
        ? 300_000
        : Math.min(60_000, 3000 * 2 ** Math.min(this.failures++, 5)))
    if (this.reason === 'unconfigured') this.note('denied', Date.now())
    this.retryAt = Date.now() + wait
    this.close()
  }

  private unavailable() {
    return new ProviderError(this.reason, Math.max(0, this.retryAt - Date.now()))
  }

  private async seed(stream: Stream, targets = listings) {
    const now = Date.now()
    // Six REST requests per startup, bounded even during repeated disconnects.
    this.batches = this.batches.filter((at) => now - at < 60_000)
    if (this.batches.length >= 5)
      throw new ProviderError('throttled', 60_000 - (now - this.batches[0]))
    this.batches.push(now)
    const marks = await Promise.all(
      targets.map(async ({ symbol }) => {
        try {
          return await snapshot(symbol, this.key, this.request, stream.abort.signal)
        } catch (error) {
          // An unavailable individual quote is not a break in the trade stream.
          // Permission, quota and Retry-After errors always stop the entire request.
          if (
            stream.abort.signal.aborted ||
            (error instanceof ProviderError && error.code !== 'offline')
          )
            throw error
          return undefined
        }
      }),
    )
    if (this.stream !== stream) return
    for (const [i, mark] of marks.entries()) {
      const { symbol, id } = targets[i]
      const usable = mark && mark.time >= (this.bases.get(symbol)?.time ?? 0)
      if (usable) {
        this.bases.set(symbol, mark)
        stream.missing.delete(symbol)
      } else stream.missing.add(symbol)
      this.observer?.({
        kind: usable ? 'snapshot' : 'reject',
        id,
        receivedAtMs: Date.now(),
      })
    }
    if (!this.bases.size && !this.trades.size) throw new ProviderError('offline')
    if (stream.missing.size) stream.retrySeedAt = Date.now() + 60_000
  }

  private start() {
    const socket = this.connect('wss://ws.finnhub.io?token=' + encodeURIComponent(this.key))
    const stream: Stream = {
      socket,
      abort: new AbortController(),
      ready: Promise.resolve(),
      opened: 0,
      missing: new Set(),
      retrySeedAt: 0,
      repairing: false,
    }
    this.stream = stream
    this.note('request', Date.now())
    const opened = new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new ProviderError('offline')), 10000)
      timer.unref()
      stream.abort.signal.addEventListener(
        'abort',
        () => {
          clearTimeout(timer)
          reject(new ProviderError('offline'))
        },
        { once: true },
      )
      socket.onopen = () => {
        if (this.stream !== stream) return
        clearTimeout(timer)
        try {
          this.expire(Date.now())
          for (const symbol of symbols) socket.send(JSON.stringify({ type: 'subscribe', symbol }))
          for (const [symbol, watch] of this.observations) {
            watch.since = Date.now()
            if (!ids.has(symbol)) socket.send(JSON.stringify({ type: 'subscribe', symbol }))
          }
          stream.opened = Date.now()
          this.heartbeat = stream.opened
          this.resumeMinutes(stream.opened, true)
          resolve()
        } catch {
          reject(new ProviderError('offline'))
        }
      }
    })
    socket.onerror = () => {
      if (this.stream === stream) this.pause(new ProviderError('offline'))
    }
    socket.onclose = (event) => {
      if (this.stream === stream)
        this.pause(new ProviderError(event.code === 1008 ? 'unconfigured' : 'offline'))
    }
    socket.onmessage = ({ data }) => {
      const receivedAtMs = Date.now()
      if (this.stream !== stream) return
      if (typeof data !== 'string' || data.length > 262144) {
        this.resumeMinutes(Date.now())
        return
      }
      try {
        const message = JSON.parse(data)
        if (message?.type === 'error') {
          this.pause(
            /limit|too many/i.test(String(message.msg))
              ? new ProviderError('throttled', 60000)
              : new ProviderError('unconfigured'),
          )
          return
        }
        if (
          message?.type === 'ping' ||
          (message?.type === 'trade' && Array.isArray(message.data))
        ) {
          const now = receivedAtMs
          this.expire(now)
          if (this.stream !== stream) return
          if (now < this.heartbeat || now - this.heartbeat > 75_000) this.resumeMinutes(now)
          this.heartbeat = now
        }
        if (message?.type !== 'trade' || !Array.isArray(message.data)) return
        // Preserve delivery order for distinct prices sharing a millisecond,
        // regardless of whether a browser tab happened to poll in between.
        this.drain(this.heartbeat)
        for (const value of message.data) {
          const watch = this.observations.get(value?.s)
          if (watch && stream.opened) this.observeTrade(watch, value, this.heartbeat)
          // Extras must not enter the default trade queue or minute collector.
          if (!ids.has(value?.s)) continue
          const parsed = trade.safeParse(value)
          if (
            !parsed.success ||
            !valid(parsed.data.t) ||
            parsed.data.t > this.heartbeat + leadLimit
          ) {
            this.observer?.({ kind: 'reject', id: ids.get(value.s)!, receivedAtMs })
            continue
          }
          const { p, t } = parsed.data
          const conditions = JSON.stringify(value.c ?? [])
          const volume =
            conditions.length <= 256 && typeof value.v === 'number' ? value.v : undefined
          const print = {
            ...parsed.data,
            receivedAtMs,
            volume,
            fingerprint: [t, p, volume, conditions.slice(0, 256)].join('/'),
          }
          if (t <= this.heartbeat) this.record(print, this.heartbeat)
          else if (this.early.length < maxEarly) {
            this.early.push(print)
            this.due = Math.min(this.due, t)
          } else this.resumeMinutes(this.heartbeat)
        }
      } catch {
        this.resumeMinutes(Date.now())
        /* Never log vendor frames or the authenticated socket URL. */
      }
    }
    this.refreshAt = 0
    stream.ready = Promise.all([opened, this.seed(stream)])
      .then(() => {})
      .catch((error) => {
        if (this.stream === stream) this.pause(error)
      })
    return stream
  }

  private connection() {
    if (!this.key.trim()) throw new ProviderError('unconfigured')
    if (Date.now() < this.retryAt) throw this.unavailable()
    // A suspended device can resume before the idle timer fires. Do not
    // transmit a new symbol to a connection whose heartbeat is stale.
    if (this.stream?.opened) this.checkHeartbeat(Date.now())
    let stream: Stream
    try {
      stream = this.stream ?? this.start()
    } catch (error) {
      this.pause(error)
      throw this.unavailable()
    }
    clearTimeout(this.idle)
    this.idle = setTimeout(() => this.close(), 25000)
    this.idle.unref()
    return stream
  }

  private async ready(stream: Stream) {
    await stream.ready
    if (this.stream !== stream) throw this.unavailable()
    const now = Date.now()
    this.checkHeartbeat(now)
    if (now - stream.opened >= 60_000) this.failures = 0
    return now
  }

  private checkHeartbeat(now: number) {
    if (now < this.heartbeat || now - this.heartbeat > 75_000) {
      this.pause(new ProviderError('offline'))
      throw this.unavailable()
    }
  }

  async observe(item: WorldItem): Promise<RealRow | undefined> {
    const now = Date.now()
    const day = new Date(now).toISOString().slice(0, 10)
    const { symbol, id } = item
    if (
      item.market !== 'US' ||
      !canCheckSnapshot(item, day) ||
      (ids.has(symbol) && ids.get(symbol) !== id) ||
      (item.quote?.volume === 0 && item.quote.timestamp.slice(0, 10) === day)
    ) {
      const watch = this.observations.get(symbol)
      if (watch && watch.id === id) this.release(symbol, watch)
      throw new ProviderError('unsupported')
    }
    if (!this.key.trim() || this.key.trim().toLowerCase() === 'demo')
      throw new ProviderError('unconfigured')
    this.expire(now)
    const hours = tradingHours('US', Date.parse(day))
    if (typeof hours !== 'object' || now < hours.open || now >= hours.close) return
    const active = this.observations.get(symbol)
    if (active && active.id !== id) throw new ProviderError('unsupported')
    if (!active && !ids.has(symbol)) {
      const extra = [...this.observations].filter(([s]) => !ids.has(s))
      if (extra.length >= maxExtras)
        throw new ProviderError('throttled', Math.min(...extra.map(([, w]) => w.until)) - now)
    }
    const stream = this.connection()
    const watch: Observation = active ?? { id, since: now, until: now }
    clearTimeout(watch.expiry)
    watch.until = Math.min(now + leaseMs, hours.close)
    watch.expiry = setTimeout(() => this.release(symbol, watch), watch.until - now)
    watch.expiry.unref()
    this.observations.set(symbol, watch)
    if (!active && !ids.has(symbol) && stream.opened) {
      try {
        stream.socket.send(JSON.stringify({ type: 'subscribe', symbol }))
      } catch {
        this.pause(new ProviderError('offline'))
        throw this.unavailable()
      }
    }
    const at = await this.ready(stream)
    const latest = watch.latest
    if (
      this.observations.get(symbol) !== watch ||
      at >= watch.until ||
      !latest ||
      at < latest.time ||
      at - latest.time > freshMs
    )
      return
    return {
      id,
      price: latest.price,
      timestamp: new Date(latest.time).toISOString(),
      mode: 'live',
      source: 'Finnhub · 逐笔成交',
    }
  }

  async read(): Promise<RealRow[]> {
    const stream = this.connection()
    const now = await this.ready(stream)
    this.drain(now)
    let needsBase = false
    const rows: RealRow[] = []
    for (const { symbol, id } of listings) {
      const base = this.bases.get(symbol)
      const latest = this.trades.get(symbol)
      const mark = latest && (!base || latest.time >= base.time) ? latest : base
      if (!mark || !valid(mark.time)) continue
      const row: RealRow = {
        id,
        price: mark.price,
        timestamp: new Date(mark.time).toISOString(),
        mode: 'live',
        source: 'Finnhub',
      }
      // A previous close is only valid for the corresponding New York trading date.
      if (!base || ny.format(base.time) !== ny.format(mark.time)) {
        if (!stream.missing.has(symbol)) needsBase = true
      } else if (mark.change !== undefined) row.change = mark.change
      else if (base.previous) {
        const change = (mark.price / base.previous - 1) * 100
        if (Number.isFinite(change) && change > -100) row.change = change
      }
      if (base?.previous && ny.format(base.time) === ny.format(mark.time))
        row.absoluteChange = mark.price - base.previous
      rows.push(this.minutes.attach(row, now))
    }
    if (!stream.repairing && needsBase && now >= this.refreshAt) {
      this.refreshAt = now + 15 * 60_000
      stream.ready = this.seed(stream).catch((error) => {
        if (this.stream === stream) this.pause(error)
      })
    } else if (!stream.repairing && stream.missing.size && now >= stream.retrySeedAt) {
      // A shared, actively read connection can repair missing bases. Keep fast
      // reads independent of this REST call and never schedule work on an idle tab.
      stream.repairing = true
      const targets = listings.filter(({ symbol }) => stream.missing.has(symbol))
      void this.seed(stream, targets)
        .catch((error) => {
          if (this.stream === stream) this.pause(error)
        })
        .finally(() => {
          stream.repairing = false
        })
    }
    if (!rows.length) {
      this.pause(new ProviderError('offline'))
      throw this.unavailable()
    }
    return rows
  }
}
