import { ProviderError, type HistoryRange } from '@marketverse/market-engine'
import {
  expectedStockSession,
  fetchCryptoSeries,
  fetchFx,
  KrakenTicker,
  parseAShare,
  parseReference,
  referenceCode,
  parseStockGroup,
  stockGroupCodes,
  sameStockSession,
  stockQueryCode,
  type AShareResult,
} from '@marketverse/market-engine/public'
import {
  classified,
  type FxSnapshot,
  type StockGroup,
  type Instrument,
  type RealRow,
  type WorldBatch,
} from '@marketverse/shared'
import type { PhoneDirectories, DirectoryView } from './publicIndex'
import { SharedReads } from './sharedReads'
import { phoneListings, phonePairs } from './listings'
import { limitDelay, nativeGet, publicRequest, StockBudget } from './requests'

type Venue = 'US' | 'CN' | 'HK'
const region = (value: string): value is Venue => value === 'US' || value === 'CN' || value === 'HK'
// The immutable identity list is shared by every phone session. Build the
// three small indexes once. Quotes and their expiry remain per session.
function splitDirectory() {
  const index = () => ({ listing: [] as Instrument[], classifiedCount: 0 })
  const entries = { US: index(), HK: index(), CN: index() }
  for (const item of phoneListings.values()) {
    if (!region(item.market)) continue
    const entry = entries[item.market]
    entry.listing.push(item)
    if (classified(item)) entry.classifiedCount++
  }
  return entries
}
const directory = splitDirectory()
const minute = 60000
const unsupported = () => new ProviderError('unsupported')
const offline = () => new ProviderError('offline')

function browserStorage() {
  try {
    return localStorage
  } catch {
    return undefined
  }
}

// Per-session public data only. No connections to a desktop, local model,
// developer server, anonymous file share, wallet or personal provider account.
export class PhoneQuotes {
  private readonly cache = new Map<string, { value: AShareResult; at: number }>()
  private readonly versions = { US: 1, HK: 1, CN: 1 }
  private readonly budget: StockBudget
  private readonly stockReads = new SharedReads<StockGroup>()
  private readonly referenceReads = new SharedReads<AShareResult>()
  private readonly references = new Map<string, { at: number; value: AShareResult }>()
  private readonly currencyReads = new SharedReads<FxSnapshot>()
  private fx?: { value: FxSnapshot; at: number }
  private fxWait = 0
  private ohlcWait = 0
  private live?: { signal: AbortSignal; ticker: KrakenTicker; active: Set<string> }

  constructor(store: Pick<Storage, 'getItem' | 'setItem'> | undefined = browserStorage()) {
    this.budget = new StockBudget(store)
  }

  private prune(m: Venue, now: number) {
    if (!this.cache.size) return 0
    let priced = 0
    const session = expectedStockSession(m, now)
    for (const [id, { value, at }] of this.cache) {
      if (phoneListings.get(id)?.market !== m) continue
      if (
        at > now ||
        now - at >= 15 * minute ||
        !session ||
        Date.parse(value.quote.timestamp) !== session.day ||
        value.quote.source.includes('盘中') !== session.partial
      ) {
        this.cache.delete(id)
        this.versions[m]++
      } else priced++
    }
    return priced
  }

  board(market: Venue, since: number, now: number): WorldBatch {
    const priced = this.prune(market, now)
    const { listing, classifiedCount } = directory[market]
    const cursor = this.versions[market],
      reset = since !== cursor
    const asOf = market === 'US' ? '2026-12-15' : '2026-12-16'
    return {
      market,
      asOf,
      source: '手机精选目录',
      cursor,
      reset,
      loading: false,
      partial: true,
      count: listing.length,
      classified: classifiedCount,
      priced,
      canRefresh: false,
      canHistory: true,
      notes: ['手机目录取自市值街区和内置公司。点查报价后读取公开日线。'],
      items: reset
        ? listing.map((i) => {
            const known = this.cache.get(i.id)?.value
            return known ? { ...i, quote: known.quote } : { ...i, note: '点查报价获取当日参考' }
          })
        : [],
    }
  }

  async stock(m: Venue, id: string, signal: AbortSignal): Promise<AShareResult> {
    const result = await this.stocks(m, [id], signal)
    if (!result.results[0]) throw offline()
    return result.results[0]
  }

  private async stocks(m: Venue, ids: string[], signal: AbortSignal): Promise<StockGroup> {
    signal.throwIfAborted()
    const items = ids.map((id) => {
      const i = phoneListings.get(id)
      if (!i || i.market !== m || !stockQueryCode(i)) throw unsupported()
      return i
    })
    if (items.length !== 1) stockGroupCodes(items)
    const now = Date.now()
    this.prune(m, now)
    const { results, gaps }: StockGroup = { results: [], gaps: [] }
    const waiting = items.filter((item) => {
      const cached = this.cache.get(item.id)
      if (!cached || now - cached.at >= minute) return true
      results.push(cached.value)
      return false
    })
    // Claim only unresolved IDs. An overlapping chart, group or quote
    // joins the existing read. At most one new HTTP request is issued.
    const cold = waiting.filter((i) => !this.stockReads.has(i.id))
    const together = cold.map((i) => i.id)
    const reads = waiting.map((i) =>
      this.stockReads.read(i.id, signal, (shared) => this.fetchStock(m, cold, shared), together),
    )
    const packets = await Promise.all(reads)
    signal.throwIfAborted()
    if (!sameStockSession(m, now, Date.now())) throw offline()
    packets.forEach((packet, k) => {
      const id = waiting[k].id
      const match = packet.results.find((v) => v.quote.id === id)
      if (match) results.push(match)
      else gaps.push(packet.gaps.find((g) => g.id === id) ?? { id, reason: 'unverified' })
    })
    return { results, gaps }
  }

  private async fetchStock(
    m: Venue,
    items: Instrument[],
    signal: AbortSignal,
  ): Promise<StockGroup> {
    const now = Date.now()
    if (!expectedStockSession(m, now)) throw offline()
    const path =
      items.length === 1
        ? 'stock/' + stockQueryCode(items[0])
        : 'stocks/' + stockGroupCodes(items).join('/')
    const { raw, end } = await this.requestStock(m, path, signal, now, items.length)
    const packet =
      items.length === 1
        ? { results: [parseAShare(items[0], raw, end)], gaps: [] }
        : parseStockGroup(items, raw, end)
    for (const value of packet.results) this.cache.set(value.quote.id, { value, at: now })
    if (packet.results.length) this.versions[m]++
    return packet
  }

  private extra?: Promise<PhoneDirectories>
  private directoryAccess() {
    return (this.extra ??= import('./publicIndex')
      .then(({ PhoneDirectories }) => new PhoneDirectories(this.requestStock.bind(this)))
      .catch((error) => {
        this.extra = undefined
        throw error
      }))
  }
  async browse(m: Venue, signal: AbortSignal) {
    return (await this.directoryAccess()).open(m, signal)
  }
  async counter(view: DirectoryView, id: string, signal: AbortSignal) {
    return (await this.directoryAccess()).quote(view, id, signal)
  }
  private async requestStock(
    m: Venue,
    path: string,
    signal: AbortSignal,
    now: number,
    count: number,
  ) {
    const finish = this.budget.reserve(now, count)
    const response = await nativeGet(path, signal)
    if (response.status === 429 || response.headers.has('Retry-After')) {
      const wait = limitDelay(response, Date.now())
      this.budget.pause(Date.now(), wait)
      throw new ProviderError('throttled', wait)
    }
    if (!response.ok) throw offline()
    const raw = await response.json()
    finish(raw)
    if (raw?.retry_after_s !== undefined) {
      const sec = raw.retry_after_s
      const wait = Number.isSafeInteger(sec) && sec > 0 && sec < 2_147_484 ? sec * 1000 : minute
      this.budget.pause(Date.now(), wait)
      throw new ProviderError('throttled', wait)
    }
    signal.throwIfAborted()
    // The provider gives a date only. Never promote an intraday packet
    // that was in flight at the close into a final daily candle.
    const end = Date.now()
    if (!sameStockSession(m, now, end)) throw offline()
    return { raw, end }
  }

  private async reference(id: string, signal: AbortSignal) {
    const code = referenceCode(id)
    if (!code) throw unsupported()
    const now = Date.now()
    if (!expectedStockSession('US', now)) throw offline()
    const cached = this.references.get(id)
    if (
      cached &&
      cached.at <= now &&
      now - cached.at < minute &&
      sameStockSession('US', cached.at, now)
    )
      return cached.value
    const result = await this.referenceReads.read(id, signal, async (shared) => {
      const { raw, end } = await this.requestStock('US', 'stock/' + code, shared, now, 1)
      const value = parseReference(id, raw, end)
      // Do not expose a security as an investable stock to board() or history.
      this.references.set(id, { value, at: now })
      return value
    })
    signal.throwIfAborted()
    if (!sameStockSession('US', now, Date.now())) throw offline()
    return result
  }

  private async currency(signal: AbortSignal) {
    const now = Date.now()
    if (this.fx && now >= this.fx.at && now - this.fx.at < 5 * minute) return this.fx.value
    return this.currencyReads.read('fx', signal, (shared) => this.fetchCurrency(shared))
  }

  private async fetchCurrency(signal: AbortSignal) {
    const now = Date.now()
    if (now < this.fxWait) throw new ProviderError('throttled', this.fxWait - now)
    try {
      const value = await fetchFx(publicRequest(signal), now)
      signal.throwIfAborted()
      this.fx = { value, at: now }
      return value
    } catch (error) {
      if (error instanceof ProviderError && error.code === 'throttled')
        this.fxWait = Date.now() + (error.retryAfterMs ?? minute)
      throw error
    }
  }

  private async crypto(signal: AbortSignal) {
    if (this.live?.signal !== signal) {
      this.live?.ticker.close()
      const session = { signal, ticker: new KrakenTicker(), active: new Set<string>() }
      this.live = session
      signal.addEventListener(
        'abort',
        () => {
          if (this.live === session) {
            this.live = undefined
            session.ticker.close()
          }
        },
        { once: true },
      )
    }
    const session = this.live
    let rows: RealRow[]
    try {
      rows = await session.ticker.read()
    } catch (error) {
      session.active.clear()
      throw error
    }
    signal.throwIfAborted()
    session.active = new Set(rows.map((q) => q.id))
    const slots = [...phonePairs.values()].map((q) => q.id)
    return { rows, slots, expected: slots.length, stream: true }
  }

  private async candles(symbol: string, range: HistoryRange, signal: AbortSignal) {
    const asset = phonePairs.get(symbol)
    const session = this.live
    if (!asset || !session?.active.has(asset.id)) throw unsupported()
    const now = Date.now()
    if (now < this.ohlcWait) throw new ProviderError('throttled', this.ohlcWait - now)
    try {
      return await fetchCryptoSeries(
        asset,
        range,
        publicRequest(AbortSignal.any([signal, session.signal])),
        now,
      )
    } catch (error) {
      if (error instanceof ProviderError && error.code === 'throttled')
        this.ohlcWait = Date.now() + (error.retryAfterMs ?? minute)
      throw error
    }
  }

  private async resolve(path: string, signal: AbortSignal) {
    if (path === '/api/markets/FX') return this.currency(signal)
    if (path === '/api/markets/CRYPTO') return this.crypto(signal)
    const crypto = /^\/api\/history\/CRYPTO\/([A-Z0-9]{1,14})\/(1D|1W|1M|3M|1Y)$/.exec(path)
    if (crypto) return this.candles(crypto[1], crypto[2] as HistoryRange, signal)
    const local =
      /^\/api\/world\/(US|HK|CN)\/(board|stock|stocks|history|reference)\?mode=public&(since|ids)=([A-Za-z0-9._%-]{1,750})$/.exec(
        path,
      )
    if (!local) throw unsupported()
    const [, market, action, key, value] = local
    if (!region(market)) throw unsupported()
    if (action === 'board' && key === 'since' && /^\d{1,10}$/.test(value))
      return this.board(market, Number(value), Date.now())
    if (key !== 'ids') throw unsupported()
    const id = decodeURIComponent(value)
    if (encodeURIComponent(id) !== value) throw unsupported()
    if (action === 'reference' && market === 'US') return this.reference(id, signal)
    if (action === 'stocks') {
      const group = id.split(',')
      if (group.length < 2 || group.length > 5) throw unsupported()
      return this.stocks(market, group, signal)
    }
    if (value.length > 150 || phoneListings.get(id)?.market !== market) throw unsupported()
    if (action === 'stock') return this.stock(market, id, signal)
    if (action === 'history') {
      this.prune(market, Date.now())
      const history = this.cache.get(id)?.value.history
      if (history) return history
      throw offline()
    }
    throw unsupported()
  }

  async read(path: string, signal: AbortSignal): Promise<Response> {
    signal.throwIfAborted()
    try {
      const data = await this.resolve(path, signal)
      signal.throwIfAborted()
      return Response.json(data)
    } catch (problem) {
      signal.throwIfAborted()
      const error = problem instanceof ProviderError ? problem : offline()
      const wait = error.retryAfterMs,
        limited = error.code === 'throttled'
      return Response.json(
        {
          code: error.code,
          retryAfterMs: wait,
          error: limited
            ? '公开来源限流，请在 ' + Math.ceil((wait ?? minute) / 1000) + ' 秒后重试'
            : error.code === 'unsupported'
              ? '手机版暂不支持这个数据源，请使用桌面版'
              : path.includes('/history?')
                ? '这次查询的日线已过期，请重新查报价'
                : '未能核实最新记录，请检查网络、交易日期或稍后重试',
        },
        { status: limited ? 429 : error.code === 'unsupported' ? 404 : 503 },
      )
    }
  }
}
const current = new PhoneQuotes()
export const phoneDirectory = (m: Venue, signal: AbortSignal) => current.browse(m, signal)
export const phoneCounter = (view: DirectoryView, id: string, signal: AbortSignal) =>
  current.counter(view, id, signal)
export const phoneRequest = (path: string, signal: AbortSignal) => current.read(path, signal)
