import type { RealRow } from '@marketverse/shared'
import { z } from 'zod'
import { quotes } from '../demo'
import { ProviderError } from '../provider'
import { MinuteCollector } from './minutes'

// One fixed USD universe for all tabs. No watchlists, holdings or URL-supplied symbols.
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
// A source clock can run slightly ahead of the PC. Hold these trades until the
// local clock reaches the original timestamp. Never shift a print across bars.
const leadLimit = 5000
const maxEarly = 16384
type Print = z.infer<typeof trade> & { volume: unknown; fingerprint: string }
type Mark = { time: number; price: number; previous?: number; change?: number }
type Stream = {
  socket: WebSocket
  abort: AbortController
  ready: Promise<void>
  opened: number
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
    await result.body?.cancel()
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
  private stream?: Stream
  private idle?: ReturnType<typeof setTimeout>
  private readonly bases = new Map<string, Mark>()
  private readonly trades = new Map<string, Mark & { prints: Set<string> }>()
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
    this.bases.clear()
    this.trades.clear()
    this.early = []
    this.due = Infinity
    this.minutes.interrupt()
    stream?.abort.abort()
    stream?.socket.close()
  }

  private resumeMinutes(now: number) {
    this.early = []
    this.due = Infinity
    // If the provider is already in the next minute at subscribe time, that
    // minute may be partial too. Do not count it as a complete observation.
    this.minutes.connect(now + leadLimit)
  }

  private record({ s, p, t, volume, fingerprint }: Print, now: number) {
    // Late prints can revise volume and VWAP without rolling back the price.
    this.minutes.trade(ids.get(s)!, t, volume, fingerprint, now, p)
    const previous = this.trades.get(s)
    if (previous && t < previous.time) return
    const prints = previous?.time === t ? previous.prints : new Set<string>()
    // The feed can replay an earlier price from the same millisecond. Keep
    // only the most recent timestamp's fingerprints, even outside a session.
    if (prints.has(fingerprint) || prints.size >= 4096) return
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
    this.retryAt = Date.now() + wait
    this.close()
  }

  private unavailable() {
    return new ProviderError(this.reason, Math.max(0, this.retryAt - Date.now()))
  }

  private async seed(stream: Stream) {
    const now = Date.now()
    // Six REST requests per startup, bounded even during repeated disconnects.
    this.batches = this.batches.filter((at) => now - at < 60_000)
    if (this.batches.length >= 5)
      throw new ProviderError('throttled', 60_000 - (now - this.batches[0]))
    this.batches.push(now)
    const marks = await Promise.all(
      listings.map(({ symbol }) => snapshot(symbol, this.key, this.request, stream.abort.signal)),
    )
    if (this.stream !== stream) return
    for (const [i, mark] of marks.entries()) {
      if (mark) this.bases.set(listings[i].symbol, mark)
    }
    if (!this.bases.size && !this.trades.size) throw new ProviderError('offline')
  }

  private start() {
    const socket = this.connect('wss://ws.finnhub.io?token=' + encodeURIComponent(this.key))
    const stream: Stream = {
      socket,
      abort: new AbortController(),
      ready: Promise.resolve(),
      opened: 0,
    }
    this.stream = stream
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
          for (const symbol of symbols) socket.send(JSON.stringify({ type: 'subscribe', symbol }))
          stream.opened = Date.now()
          this.heartbeat = stream.opened
          this.resumeMinutes(stream.opened)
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
          const now = Date.now()
          if (now < this.heartbeat || now - this.heartbeat > 75_000) this.resumeMinutes(now)
          this.heartbeat = now
        }
        if (message?.type !== 'trade' || !Array.isArray(message.data)) return
        // Preserve delivery order for distinct prices sharing a millisecond,
        // regardless of whether a browser tab happened to poll in between.
        this.drain(this.heartbeat)
        for (const value of message.data) {
          const parsed = trade.safeParse(value)
          if (!parsed.success) continue
          const { p, t } = parsed.data
          if (!valid(t) || t > this.heartbeat + leadLimit) continue
          const conditions = JSON.stringify(value.c ?? [])
          const volume =
            conditions.length <= 256 && typeof value.v === 'number' ? value.v : undefined
          const print = {
            ...parsed.data,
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

  async read(): Promise<RealRow[]> {
    if (!this.key.trim()) throw new ProviderError('unconfigured')
    if (Date.now() < this.retryAt) throw this.unavailable()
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
    await stream.ready
    if (this.stream !== stream) throw this.unavailable()
    const now = Date.now()
    if (now < this.heartbeat || now - this.heartbeat > 75_000) {
      this.pause(new ProviderError('offline'))
      throw this.unavailable()
    }
    if (now - stream.opened >= 60_000) this.failures = 0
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
      if (!base || ny.format(base.time) !== ny.format(mark.time)) needsBase = true
      else if (mark.change !== undefined) row.change = mark.change
      else if (base.previous) {
        const change = (mark.price / base.previous - 1) * 100
        if (Number.isFinite(change) && change > -100) row.change = change
      }
      rows.push(this.minutes.attach(row, now))
    }
    if (needsBase && Date.now() >= this.refreshAt) {
      this.refreshAt = Date.now() + 15 * 60_000
      stream.ready = this.seed(stream).catch((error) => {
        if (this.stream === stream) this.pause(error)
      })
    }
    if (!rows.length) {
      this.pause(new ProviderError('offline'))
      throw this.unavailable()
    }
    return rows
  }
}
