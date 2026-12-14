import { z } from 'zod'
import { classified, type WorldBatch, type WorldItem, type RealRow } from '@marketverse/shared'
import { krakenSector } from './krakenSectors'
import { record } from './usTransport'

const source = 'Kraken · 美元现货'
const day = 86_400_000
// Kraken also lists FX as "currency". No FX, derivative or tokenized equity pair.
const fiat = new Set(
  'USD EUR GBP CAD CHF AUD JPY NZD HKD BRL MXN AED SGD INR TRY CNY CNH COP ARS SEK NOK DKK PLN ZAR KRW TWD THB PHP IDR ILS'.split(
    ' ',
  ),
)
const code = /^[A-Z0-9]{1,24}$/
const ticker = z.object({
  symbol: z.string(),
  timestamp: z.iso.datetime(),
  last: z.number().positive().max(1e12),
  high: z.number().positive().max(1e12),
  low: z.number().positive().max(1e12),
  volume: z.number().positive().max(1e25),
  vwap: z.number().positive().max(1e12),
  change: z.number().optional(),
  change_pct: z.number().gt(-100).max(1e9).optional(),
  trades: z.number().positive().int(),
})

function rowOf(raw: unknown, item: WorldItem, now: number): RealRow | undefined {
  const parsed = ticker.safeParse(raw)
  if (!parsed.success) return
  const v = parsed.data,
    at = Date.parse(v.timestamp)
  if (
    v.symbol !== item.ref ||
    !Number.isFinite(at) ||
    at > now + 15000 ||
    at <= now - day ||
    v.last < v.low ||
    v.last > v.high ||
    v.vwap < v.low ||
    v.vwap > v.high
  )
    return
  const base = v.change !== undefined ? v.last - v.change : 0
  const comparable =
    base > 0 &&
    v.change_pct !== undefined &&
    Math.abs((100 * (v.last - base)) / base - v.change_pct) < 0.05
  return {
    id: item.id,
    price: v.last,
    source,
    mode: 'live',
    timestamp: new Date(at).toISOString(),
    ...(comparable ? { change: v.change_pct, absoluteChange: v.change } : {}),
    volume: v.volume,
    vwap24h: v.vwap,
    turnover24h: v.volume * v.vwap,
  }
}
const statuses: Record<string, string> = {
  online: '正常交易',
  cancel_only: '仅限撤单',
  post_only: '仅限挂单',
  limit_only: '仅限限价',
  reduce_only: '仅限减仓',
  maintenance: '维护中',
  delisted: '已移除',
  work_in_progress: '准备中',
  offline: '暂停交易',
}
type Listing = { pair: string; symbol: string; status: string }
export function isKrakenUsd(symbol: string) {
  return code.test(symbol) && !fiat.has(symbol)
}
function pairOf(p: unknown): Listing | undefined {
  if (
    !record(p) ||
    p.quote !== 'USD' ||
    typeof p.base !== 'string' ||
    !isKrakenUsd(p.base) ||
    p.symbol !== p.base + '/USD' ||
    typeof p.status !== 'string' ||
    !/^[a-z_]{1,36}$/.test(p.status)
  )
    return
  return { pair: p.symbol, symbol: p.base, status: p.status }
}
function instrument({ symbol, pair, status }: Listing, enabled: boolean): WorldItem {
  const available = enabled && status === 'online'
  return {
    market: 'CRYPTO',
    kind: 'crypto',
    currency: 'USD',
    exchange: 'KRAKEN',
    symbol,
    ref: pair,
    id: 'KRAKEN:crypto:' + symbol + ':USD',
    ...krakenSector(symbol),
    category: '美元现货',
    board: enabled ? (statuses[status] ?? '状态待核实') : '资产暂停',
    ...(!available ? { note: '该交易对或基础资产未处于正常交易状态，暂不订阅成交。' } : {}),
  }
}

// One in-memory book per gateway. Only the public USD instruments determine the
// subscription, never a client's selected symbols, portfolio or watchlist.
export class KrakenSpotBoard {
  private socket?: WebSocket
  private guard?: ReturnType<typeof setInterval>
  private pump?: ReturnType<typeof setInterval>
  private lastRead = 0
  private heartbeat = 0
  private started = 0
  private next = 0
  private failures = 0
  private revision = Date.now()
  private initial = 0
  private ready = false
  private enabled = new Map<string, boolean>()
  private pairs = new Map<string, Listing>()
  private book = new Map<string, WorldItem>()
  private changed = new Map<string, number>()
  private latest = new Map<string, string>()
  private requested = new Set<string>()
  private waiting = new Set<string>()
  private queue: string[] = []
  constructor(private readonly connect = () => new WebSocket('wss://ws.kraken.com/v2')) {}

  private disconnect() {
    const socket = this.socket
    this.socket = undefined
    clearInterval(this.pump)
    this.pump = undefined
    this.ready = false
    this.enabled.clear()
    this.pairs.clear()
    this.book.clear()
    this.changed.clear()
    this.latest.clear()
    this.waiting.clear()
    this.requested.clear()
    this.queue = []
    this.initial = ++this.revision
    socket?.close()
  }
  close() {
    clearInterval(this.guard)
    this.guard = undefined
    this.disconnect()
  }
  private retry() {
    this.disconnect()
    this.next = Date.now() + Math.min(60_000, 5000 * 2 ** Math.min(this.failures++, 4))
  }
  private check(now: number) {
    if (!this.socket) return
    if (
      now < this.heartbeat ||
      now - this.heartbeat > 15000 ||
      (!this.ready && now - this.started > 18000) ||
      (!this.latest.size && now - this.started > 30000)
    )
      this.retry()
  }
  private flush() {
    if (!this.socket || !this.queue.length) {
      clearInterval(this.pump)
      this.pump = undefined
      return
    }
    const symbol = this.queue
      .splice(0, 60)
      .filter((key) => this.book.get(key)?.board === '正常交易' && !this.requested.has(key))
    if (!symbol.length) return
    for (const key of symbol) {
      this.requested.add(key)
      this.waiting.add(key)
    }
    try {
      this.socket.send(
        JSON.stringify({
          method: 'subscribe',
          params: { channel: 'ticker', snapshot: true, symbol, event_trigger: 'trades' },
        }),
      )
    } catch {
      this.retry()
    }
  }
  private update(listing: Listing) {
    const { pair, symbol } = listing
    const next = instrument(listing, this.enabled.get(symbol) === true)
    this.pairs.set(pair, listing)
    if (this.book.get(pair)?.board === next.board) return
    this.changed.set(pair, ++this.revision)
    this.book.set(pair, next)
    this.latest.delete(pair)
    if (next.board === '正常交易' && !this.requested.has(pair)) this.queue.push(pair)
  }
  private instruments(data: unknown, snapshot: boolean) {
    if (!record(data) || (!snapshot && !this.ready)) return
    const { assets = [], pairs = [] } = data
    if (
      !Array.isArray(assets) ||
      !Array.isArray(pairs) ||
      assets.length > 10000 ||
      pairs.length > 12000
    )
      return
    if (snapshot && (this.ready || !assets.length || !pairs.length)) return
    const touched = new Set<string>()
    for (const a of assets) {
      if (!record(a) || typeof a.id !== 'string' || !code.test(a.id)) continue
      if (snapshot && touched.has(a.id)) {
        this.enabled.set(a.id, false)
        continue
      }
      touched.add(a.id)
      this.enabled.set(a.id, a.class === 'currency' && a.status === 'enabled')
    }
    if (!this.enabled.get('USD')) {
      this.retry()
      return
    }
    if (!snapshot && touched.size)
      for (const p of this.pairs.values()) if (touched.has(p.symbol)) this.update(p)
    const incoming = new Map<string, Listing>()
    for (const raw of pairs) {
      const p = pairOf(raw)
      if (p) incoming.set(p.pair, incoming.has(p.pair) ? { ...p, status: 'duplicate' } : p)
    }
    if (incoming.size > 3000 || this.pairs.size > 3000) {
      this.retry()
      return
    }
    // Keep layout fixed while prices fluctuate, including during initial load.
    for (const p of [...incoming.values()].sort((a, b) => a.symbol.localeCompare(b.symbol, 'en')))
      this.update(p)
    if (snapshot) {
      if (!this.book.size || !this.queue.length) {
        this.retry()
        return
      }
      this.ready = true
      this.initial = ++this.revision
    }
    if (!this.pump && this.queue.length) {
      this.pump = setInterval(() => this.flush(), 450)
      this.pump.unref()
      this.flush()
    }
  }
  private onMessage(raw: unknown) {
    if (typeof raw !== 'string' || raw.length > 4_000_000) return
    let msg: unknown
    try {
      msg = JSON.parse(raw)
    } catch {
      return
    }
    if (!record(msg)) return
    const now = Date.now()
    this.check(now)
    if (!this.socket) return
    if (msg.channel === 'heartbeat' || msg.channel === 'instrument' || msg.channel === 'ticker')
      this.heartbeat = now
    if (msg.channel === 'status' && Array.isArray(msg.data) && msg.data[0]?.system !== 'online') {
      this.retry()
      return
    }
    if (msg.success === false) {
      if (!this.ready) this.retry()
      return
    }
    if (msg.type !== 'snapshot' && msg.type !== 'update') return
    if (msg.channel === 'instrument') return this.instruments(msg.data, msg.type === 'snapshot')
    if (msg.channel !== 'ticker' || !Array.isArray(msg.data) || msg.data.length > 1000) return
    for (const raw of msg.data) {
      if (!record(raw) || typeof raw.symbol !== 'string' || !this.requested.has(raw.symbol))
        continue
      const key = raw.symbol,
        item = this.book.get(key)
      if (!item || item.board !== '正常交易') continue
      this.waiting.delete(key)
      const quote = rowOf(raw, item, now)
      if (!quote) continue
      // Compare sub-millisecond event times before normalizing for the UI.
      const [seconds, fraction = ''] = (raw.timestamp as string).slice(0, -1).split('.')
      const stamp = seconds + '.' + fraction.padEnd(9, '0').slice(0, 9)
      if ((this.latest.get(key) ?? '') > stamp) continue
      this.failures = 0
      this.latest.set(key, stamp)
      if (
        item.quote?.timestamp === quote.timestamp &&
        item.quote.price === quote.price &&
        item.quote.volume === quote.volume
      )
        continue
      this.changed.set(key, ++this.revision)
      this.book.set(key, { ...item, quote })
    }
  }
  private open(now: number) {
    this.started = this.heartbeat = now
    try {
      const socket = (this.socket = this.connect())
      socket.onopen = () => {
        if (socket !== this.socket) return
        try {
          socket.send(
            JSON.stringify({
              method: 'subscribe',
              params: { channel: 'instrument', snapshot: true, include_tokenized_assets: false },
            }),
          )
        } catch {
          this.retry()
        }
      }
      socket.onmessage = ({ data }) => {
        if (this.socket === socket) this.onMessage(data)
      }
      socket.onerror = socket.onclose = () => {
        if (this.socket === socket) this.retry()
      }
    } catch {
      this.retry()
    }
  }
  listing(id: string) {
    const now = Date.now()
    this.check(now)
    if (!this.ready || now - this.lastRead > 18000 || now < this.lastRead) return
    const match = /^KRAKEN:crypto:([A-Z0-9]{1,24}):USD$/.exec(id)
    if (!match) return
    const item = this.book.get(match[1] + '/USD')
    return item?.id === id && item.board === '正常交易'
      ? { item, initial: this.initial }
      : undefined
  }
  board(after = 0): WorldBatch {
    const now = Date.now()
    if (this.socket && (now - this.lastRead > 18_000 || now < this.lastRead)) this.close()
    this.lastRead = now
    this.check(now)
    if (!this.socket && now >= this.next) this.open(now)
    if (!this.guard) {
      this.guard = setInterval(() => {
        const tick = Date.now()
        if (tick - this.lastRead > 18_000 || tick < this.lastRead) this.close()
        else this.check(tick)
      }, 2000)
      this.guard.unref()
    }
    const reset = after <= 0 || after < this.initial || after > this.revision
    let group = 0,
      priced = 0,
      online = 0
    const items: WorldItem[] = []
    for (const [key, entry] of this.book) {
      let item = entry
      if (entry.quote && Date.parse(entry.quote.timestamp) <= now - day) {
        item = { ...entry, quote: undefined }
        this.book.set(key, item)
        this.latest.delete(key)
        this.changed.set(key, ++this.revision)
      }
      if (classified(item)) group++
      if (item.board === '正常交易') online++
      if (item.quote) priced++
      if (reset || (this.changed.get(key) ?? 0) > after) items.push(item)
    }
    const loading =
      !!this.socket &&
      (!this.ready || (!!(this.queue.length || this.waiting.size) && now - this.started < 20_000))
    return {
      source,
      market: 'CRYPTO',
      loading,
      reset,
      items,
      cursor: this.revision,
      count: this.book.size,
      classified: group,
      priced,
      canHistory: !!priced,
      canRefresh: false,
      asOf: new Date(this.started).toISOString(),
      stream: this.socket ? (this.ready && priced ? 'live' : 'connecting') : 'retrying',
      partial: !this.ready || priced < online,
      notes: [
        'Kraken WebSocket v2 · 美元现货。仅订阅正常交易的加密资产，已剔除法币。订阅按成交事件更新，页面约每两秒合并一批。',
        '正常交易 ' +
          online +
          ' 项，其他状态 ' +
          (this.book.size - online) +
          ' 项。近 24 小时未取得有效成交价、量或均价的交易对保留空价。',
        '24 小时成交额按基础币成交量与 24 小时成交均价相乘。时间为行情消息时间，可能晚于成交。行业为本地整理，未核实的归入其他加密资产。',
        '本页与 CoinLore 按不同编号展示，可能包含同一项目，不合并统计或作为个人城市报价。',
      ],
    }
  }
}
