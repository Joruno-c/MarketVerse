import { readLocalFile, readExchangeFiles } from './exchangeFiles'
import {
  bondDirectory,
  zeroTurnoverOn,
  hkRestrictedCounter,
  restrictedUSCounter,
  calendarListing,
  classified as hasGroup,
  filingListing,
  type FilingCapitalReport,
  type DividendCalendar,
  type CryptoVenueReport,
} from '@marketverse/shared'
import { config } from './feeds'
import type {
  Instrument,
  Market,
  WorldBatch,
  WorldBook,
  WorldItem,
  WorldSource,
  RealRow,
  WorldHistory,
} from '@marketverse/shared'
import {
  parseQuoteFile,
  QuoteFileError,
  ashareQuote,
  expectedStockSession,
  PersonalQuotes,
  dividendCalendar,
  filingReports,
  marketCalendars,
  shanghaiBondBook,
  shenzhenBondBook,
  type AShareResult,
  cryptoProvider,
  cryptoVenues,
  paprikaBook,
  KrakenSpotBoard,
  krakenHistory,
  cnProvider,
  hkProvider,
  usProvider,
  type WorldOptions,
  type WorldProvider,
} from '@marketverse/market-engine/server'
import { ProviderError, investable, quotes, instrumentOf } from '@marketverse/market-engine'
import { Corporate } from './corporate'

const providers: Record<Market, WorldProvider> = {
  US: usProvider,
  CN: cnProvider,
  HK: hkProvider,
  CRYPTO: cryptoProvider,
}
const publicIds = new Map<string, Instrument>()
for (const q of quotes) {
  if (q.kind !== 'stock' && q.kind !== 'etf') continue
  publicIds.set(
    q.id,
    instrumentOf({ ...q, kind: q.kind, category: q.kind === 'etf' ? 'ETF' : '股票' }),
  )
}
const apiFetch: typeof fetch = (url, init) => {
  const limit = AbortSignal.timeout(25_000)
  return fetch(url, {
    ...init,
    signal: init?.signal ? AbortSignal.any([limit, init.signal]) : limit,
  })
}
const lifetime = 15 * 60_000
const filingDay = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/New_York' })
const heartbeat = 40_000
const blocked = () => new ProviderError('unsupported')
// Age the local retry hint without modifying the cached upstream error.
function remainingError(error: unknown, until: number) {
  if (
    !(error instanceof ProviderError) ||
    error.code !== 'throttled' ||
    !error.retryAfterMs ||
    !Number.isFinite(until)
  )
    return error
  const left = Math.min(error.retryAfterMs, Math.max(1, until - Date.now()))
  return new ProviderError(error.code, left)
}
const isFailure = (e: unknown) => (e instanceof ProviderError ? e : new ProviderError('offline'))

type Watch = {
  events?: {
    cursor: number
    date: string
    promise: Promise<{ cursor: number; rows: DividendCalendar[] }>
  }
  filings?: {
    cursor: number
    date: string
    promise: Promise<{ cursor: number; rows: FilingCapitalReport[] }>
  }
  controller: AbortController
  market: Market
  options: WorldOptions
  revision: number
  initial: number
  updated: number
  lastClient: number
  items: Map<string, WorldItem>
  changed: Map<string, number>
  loading: boolean
  error?: ProviderError
  book?: WorldBook
  priced: number
  classified: number
}
const cacheKey = (market: Market, source: WorldSource) => market + '/' + source
const trustedPrice = (row: RealRow | undefined, id: string) =>
  !!row &&
  row.id === id &&
  Number.isFinite(row.price) &&
  row.price > 0 &&
  typeof row.source === 'string' &&
  row.source.trim().length > 0 &&
  typeof row.timestamp === 'string' &&
  /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(row.timestamp) &&
  (row.mode === 'live' || row.mode === 'delayed') &&
  Number.isFinite(Date.parse(row.timestamp)) &&
  new Date(row.timestamp).toISOString() ===
    (row.timestamp.includes('.') ? row.timestamp : row.timestamp.slice(0, -1) + '.000Z') &&
  Date.parse(row.timestamp) <= Date.now() + 60000
function same(a: WorldItem | undefined, b: WorldItem) {
  if (!a) return false
  if (a === b) return true
  if (
    a.name !== b.name ||
    a.sector !== b.sector ||
    a.industry !== b.industry ||
    a.note !== b.note ||
    a.quote?.timestamp !== b.quote?.timestamp
  )
    return false
  return JSON.stringify(a) === JSON.stringify(b)
}

export class World {
  private readonly personal = new PersonalQuotes()
  private spot?: KrakenSpotBoard
  private serial = Date.now()
  private watches = new Map<string, Watch>()
  private recent = new Map<
    string,
    {
      until: number
      promise: Promise<
        WorldHistory | RealRow[] | RealRow | AShareResult | DividendCalendar | CryptoVenueReport
      >
    }
  >()
  private calls: number[] = []
  private regular: Corporate
  private extra: Corporate
  constructor(
    private readonly opts = config(),
    private readonly request = apiFetch,
    private readonly sources = providers,
  ) {
    this.regular = new Corporate(opts, request)
    this.extra = opts.eastmoney
      ? this.regular
      : new Corporate({ ...opts, eastmoney: true }, request)
  }
  close() {
    this.spot?.close()
    for (const w of this.watches.values()) w.controller.abort()
    this.watches.clear()
    this.recent.clear()
  }
  private opened(m: Market, mode: WorldSource) {
    const watch = this.watches.get(cacheKey(m, mode))
    if (
      !watch ||
      watch.controller.signal.aborted ||
      (!watch.loading && Date.now() - watch.updated > lifetime)
    )
      throw blocked()
    return watch
  }
  private publish(w: Watch, data: WorldBook) {
    if (w.controller.signal.aborted) return
    if (data.market !== w.market || !data.items.length || data.items.length > 150000)
      throw new ProviderError('offline')
    const next = ++this.serial,
      fresh = new Map<string, WorldItem>()
    let priced = 0,
      classified = 0
    for (const raw of data.items) {
      if (
        raw.market !== w.market ||
        !raw.symbol ||
        !raw.id ||
        raw.id.length > 140 ||
        fresh.has(raw.id)
      )
        continue
      let item = raw
      if (raw.quote && !trustedPrice(raw.quote, raw.id)) item = { ...raw, quote: undefined }
      if (item.quote) priced++
      if (hasGroup(item)) classified++
      const prev = w.items.get(raw.id)
      if (!same(prev, item)) w.changed.set(raw.id, next)
      fresh.set(raw.id, item)
    }
    if (!fresh.size) throw new ProviderError('offline')
    if (w.items.size > fresh.size || [...w.items.keys()].some((id) => !fresh.has(id)))
      w.initial = next
    w.items = fresh
    w.book = data
    w.revision = next
    w.priced = priced
    w.classified = classified
    w.updated = Date.now()
  }
  private start(m: Market, source: WorldSource) {
    if (
      (bondDirectory(source) && m !== 'CN') ||
      (source === 'paprika' && m !== 'CRYPTO') ||
      (source === 'sample' && m !== 'US') ||
      (source === 'east' && m === 'CRYPTO')
    )
      throw blocked()
    const key = cacheKey(m, source),
      controller = new AbortController(),
      now = Date.now()
    const options: WorldOptions = {
      ...this.opts,
      request: this.request,
      now,
      eastmoney: this.opts.eastmoney || source === 'east',
      parquetSample: source === 'sample',
      marketHistory: source === 'sample',
      signal: controller.signal,
    }
    const w: Watch = {
      controller,
      market: m,
      options,
      revision: ++this.serial,
      initial: this.serial,
      updated: now,
      lastClient: now,
      items: new Map(),
      changed: new Map(),
      loading: true,
      priced: 0,
      classified: 0,
    }
    this.watches.set(key, w)
    options.publish = (book) => this.publish(w, book)
    // A suspended or closed tab cannot keep an entire exchange synchronising.
    const timer = setInterval(() => {
      if (Date.now() - w.lastClient > heartbeat) {
        controller.abort()
        clearInterval(timer)
      }
    }, 5000)
    timer.unref()
    void Promise.resolve()
      .then(async () => {
        if (source === 'paprika')
          return paprikaBook({ request: this.request, now, signal: controller.signal })
        if (bondDirectory(source)) {
          const shanghai = source === 'bonds'
          const fetchBook = shanghai ? shanghaiBondBook : shenzhenBondBook
          const book = await fetchBook({
            request: this.request,
            now,
            signal: controller.signal,
          })
          if (
            book.market !== 'CN' ||
            book.items.some(
              (i) =>
                i.market !== 'CN' ||
                i.kind !== 'security' ||
                i.exchange !== (shanghai ? 'SSE' : 'SZSE') ||
                i.currency !== 'CNY',
            )
          )
            throw blocked()
          return book
        }
        if (source === 'file') {
          if (!this.opts.quotesFile)
            throw new QuoteFileError('请在 .env 配置 WORLD_QUOTES_FILE 并重启本机服务。')
          const bytes = await readLocalFile(this.opts.quotesFile, 64_000_000).catch(() => {
            throw new QuoteFileError(
              '无法读取本机行情。请确认是本机普通 CSV 文件，大小不超过 64 MB。',
            )
          })
          return parseQuoteFile(bytes, m, now)
        }
        const hkLocal = m === 'HK' ? await readExchangeFiles(this.opts.files) : undefined
        if (controller.signal.aborted) throw blocked()
        return this.sources[m].book(hkLocal ? { ...options, hkLocal } : options)
      })
      .then((data) => this.publish(w, data))
      .catch((e) => {
        w.error = isFailure(e)
      })
      .finally(() => {
        w.loading = false
        w.updated = Date.now()
        clearInterval(timer)
      })
    return w
  }
  board(m: Market, source: WorldSource, after = 0): WorldBatch {
    if (source === 'kraken') {
      if (m !== 'CRYPTO') throw blocked()
      return (this.spot ??= new KrakenSpotBoard()).board(after)
    }
    const key = cacheKey(m, source)
    let w = this.watches.get(key)
    if (
      w &&
      (w.controller.signal.aborted ||
        (!w.loading &&
          Date.now() - w.updated >
            (w.error ? (w.error.retryAfterMs ?? 60000) : source === 'file' ? 55_000 : lifetime)))
    ) {
      w.controller.abort()
      this.watches.delete(key)
      w = undefined
    }
    if (!w) w = this.start(m, source)
    if (w.error && !w.book) throw remainingError(w.error, w.updated + (w.error.retryAfterMs ?? 0))
    w.lastClient = Date.now()
    const reset = after < w.initial || after > w.revision
    const items = reset
      ? [...w.items.values()]
      : after === w.revision
        ? []
        : [...w.items.values()].filter((item) => (w!.changed.get(item.id) ?? 0) > after)
    const book = w.book ?? {
      source: '正在连接',
      market: m,
      asOf: new Date(w.updated).toISOString(),
      notes: [],
      items: [],
      partial: true,
    }
    const stockSession =
      source === 'public' && (m === 'HK' || m === 'US')
        ? expectedStockSession(m, Date.now())
        : undefined
    const remote =
      source !== 'file' &&
      source !== 'paprika' &&
      !bondDirectory(source) &&
      (m === 'US' || m === 'CRYPTO' || !!w.options.eastmoney)
    return {
      ...book,
      ...(w.error
        ? { partial: true, notes: [...book.notes, '数据源中断，已接收的部分仍可查看。'] }
        : {}),
      items,
      reset,
      loading: w.loading,
      cursor: w.revision,
      count: w.items.size,
      priced: w.priced,
      classified: w.classified,
      stockDay: stockSession && new Date(stockSession.day).toISOString().slice(0, 10),
      personalQuote:
        !w.loading && !w.error && stockSession && !(m === 'HK' && stockSession.partial)
          ? this.personal.provider(m, this.opts)
          : undefined,
      canRefresh: remote && !!this.sources[m].quotes,
      canHistory:
        !bondDirectory(source) && (remote || !!book.referenceBars) && !!this.sources[m].history,
      paid:
        (m === 'US' &&
          source !== 'sample' &&
          source !== 'file' &&
          !w.options.eastmoney &&
          !!this.opts.eod &&
          this.opts.full) ||
        undefined,
    }
  }

  async events(m: Market, cursor: number) {
    if (m === 'CRYPTO') throw blocked()
    const w = this.opened(m, 'public')
    if (w.loading || !w.book || w.revision !== cursor || w.items.size > 20000) throw blocked()
    const session = () =>
      m === 'US'
        ? filingDay.format(Date.now())
        : new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10)
    const date = session()
    const hit = w.events
    if (hit?.cursor === cursor && hit.date === date) return hit.promise
    const items = [...w.items.values()]
    if (!items.some((q) => calendarListing(q, 'public'))) throw blocked()
    const promise = marketCalendars(items, {
      ...w.options,
      now: Date.now(),
      publish: undefined,
    }).then((rows) => {
      if (w !== this.opened(m, 'public') || cursor !== w.revision || date !== session())
        throw blocked()
      const found = new Set<string>()
      for (const row of rows) {
        const item = w.items.get(row.id)
        if (
          !item ||
          found.has(row.id) ||
          !calendarListing(item, 'public') ||
          item.referenceShares?.date !== row.referenceDate ||
          (!row.reminders.length && !row.scheduled?.length) ||
          row.reminders.length > 20 ||
          (row.scheduled?.length ?? 0) > 20
        )
          throw new ProviderError('offline')
        found.add(row.id)
      }
      if (!rows.length) throw blocked()
      return { cursor, rows }
    })
    w.events = { cursor, date, promise }
    try {
      return await promise
    } catch (e) {
      if (w.events?.promise === promise) w.events = undefined
      throw e
    }
  }

  async filings(cursor: number) {
    const w = this.opened('US', 'public')
    if (w.loading || !w.book || w.revision !== cursor) throw blocked()
    const now = Date.now()
    const date = filingDay.format(now)
    const hit = w.filings
    if (hit?.cursor === cursor && hit.date === date) return hit.promise
    const items = [...w.items.values()]
    const candidates = items.filter((q) => filingListing(q, 'public'))
    if (!candidates.length || candidates.length > 20000) throw blocked()
    const promise = filingReports(items, { ...w.options, now, publish: undefined }).then((rows) => {
      if (
        this.opened('US', 'public') !== w ||
        cursor !== w.revision ||
        filingDay.format(Date.now()) !== date
      )
        throw blocked()
      const selected = new Set(candidates.map((q) => q.id))
      for (const row of rows) if (!selected.delete(row.id)) throw new ProviderError('offline')
      return { cursor, rows }
    })
    w.filings = { cursor, date, promise }
    try {
      return await promise
    } catch (e) {
      if (w.filings?.promise === promise) w.filings = undefined
      throw e
    }
  }

  async detail(
    m: Market,
    mode: WorldSource,
    type: 'history' | 'quotes' | 'stock' | 'personal' | 'calendar' | 'venues',
    ids: string[],
  ) {
    if (mode === 'file' || mode === 'paprika' || bondDirectory(mode)) throw blocked()
    if (type === 'venues' && (mode !== 'public' || m !== 'CRYPTO')) throw blocked()
    const now = Date.now()
    const session = () => {
      if (mode !== 'kraken') return this.opened(m, mode)
      if (m !== 'CRYPTO' || type !== 'history' || ids.length !== 1) throw blocked()
      const match = this.spot?.listing(ids[0])
      if (!match) throw blocked()
      // Pin the cache to a connection and a UTC day. Never forward account
      // configuration or a client-provided symbol to the public spot provider.
      return {
        initial: match.initial,
        items: new Map([[match.item.id, match.item]]),
        options: { now, request: this.request },
      }
    }
    const w = session()
    if (
      !ids.length ||
      ids.length > (type === 'quotes' ? 100 : 1) ||
      new Set(ids).size !== ids.length
    )
      throw blocked()
    const list = ids.map((id) => {
      const q = w.items.get(id)
      if (!q) throw blocked()
      return q
    })
    if (m === 'CN' && list.some((i) => i.kind === 'security')) throw blocked()
    if (m === 'HK' && list.some((i) => hkRestrictedCounter(i))) throw blocked()
    if (m === 'US' && list.some(restrictedUSCounter)) throw blocked()
    if (type === 'calendar' && !calendarListing(list[0], mode)) throw blocked()
    const sessionKey =
      (type === 'personal' || type === 'stock') && (m === 'HK' || m === 'US')
        ? expectedStockSession(m, now)
        : undefined
    const day = sessionKey && new Date(sessionKey.day).toISOString().slice(0, 10)
    if (type === 'personal' && day && zeroTurnoverOn(list[0], day)) throw blocked()
    const watch = type === 'personal' ? this.opened(m, mode) : undefined
    const revision = watch?.revision
    if (
      watch &&
      (mode !== 'public' ||
        !this.personal.provider(m, this.opts) ||
        watch.loading ||
        watch.error ||
        !day ||
        (m === 'HK' && sessionKey?.partial))
    )
      throw blocked()
    if (type === 'stock' && list[0].usNonCommon) throw blocked()
    const key = JSON.stringify([
      m,
      type,
      type === 'calendar'
        ? [
            list[0].referenceShares,
            m === 'US'
              ? filingDay.format(now)
              : new Date(now + 8 * 3600000).toISOString().slice(0, 10),
          ]
        : null,
      type === 'personal'
        ? [mode, revision, day]
        : type === 'stock'
          ? [
              day ?? null,
              list[0].hkIndication?.basis,
              list[0].hkIndication?.date,
              list[0].usGap?.reason,
              list[0].usGap?.date,
            ]
          : [mode, w.initial, mode === 'kraken' ? Math.floor(now / 86400000) : null],
      ...list.map((q) => [
        q.id,
        q.isin ?? null,
        q.ref ?? null,
        type === 'personal' ? q.name : null,
      ]),
    ])
    const old = this.recent.get(key)
    if (old && old.until > now) {
      try {
        return await old.promise
      } catch (error) {
        throw remainingError(error, old.until)
      }
    }
    this.calls = this.calls.filter((t) => now - t < 60000)
    if (this.calls.length >= 36) throw new ProviderError('throttled', 60000)
    this.calls.push(now)
    const options: WorldOptions = { ...w.options, now, publish: undefined }
    const provider = this.sources[m]
    const work = async () => {
      if (type === 'venues') {
        const item = list[0]
        if (
          item.exchange !== 'COINLORE' ||
          !item.ref ||
          !/^[1-9]\d{0,14}$/.test(item.ref) ||
          item.id !== 'COINLORE:crypto:C' + item.ref + ':USD'
        )
          throw blocked()
        const reply = await cryptoVenues(item, {
          request: options.request,
          now,
          signal: options.signal,
        })
        if (reply.id !== item.id || w.initial !== this.opened(m, mode).initial)
          throw new ProviderError('offline')
        return reply
      }
      if (type === 'calendar') {
        const item = list[0]
        const reply = await dividendCalendar(item, options)
        if (reply.id !== item.id || reply.referenceDate !== item.referenceShares?.date)
          throw new ProviderError('offline')
        return reply
      }
      if (type === 'personal') {
        const item = list[0]
        if (!investable(item) || item.kind !== 'stock' || item.usNonCommon || item.market !== m)
          throw blocked()
        const row = await this.personal.read(item, this.opts, this.request, now)
        const current = this.opened(m, mode)
        const counter = current.items.get(item.id)
        if (
          current !== watch ||
          current.loading ||
          current.revision !== revision ||
          !counter ||
          zeroTurnoverOn(counter, row.timestamp.slice(0, 10)) ||
          counter.isin !== item.isin ||
          counter.name !== item.name ||
          !trustedPrice(row, item.id)
        )
          throw new ProviderError('offline')
        return row
      }
      if (type === 'stock') {
        const item = list[0]
        if (!investable(item) || item.kind !== 'stock') throw blocked()
        const reply = await ashareQuote(instrumentOf(item), this.request, now)
        const counter = this.opened(m, mode).items.get(item.id)
        if (
          !counter ||
          counter.isin !== item.isin ||
          counter.ref !== item.ref ||
          zeroTurnoverOn(counter, reply.day) ||
          !trustedPrice(reply.quote, item.id)
        )
          throw new ProviderError('offline')
        return reply
      }
      if (type === 'history') {
        if (mode === 'kraken') {
          const result = await krakenHistory(list[0], options)
          if (this.spot?.listing(ids[0])?.initial !== w.initial) throw blocked()
          return result
        }
        if (!provider.history) throw blocked()
        return provider.history(list[0], options)
      }
      if (!provider.quotes) throw blocked()
      const out = await provider.quotes(list, options)
      const valid = out.filter((r) => ids.includes(r.id) && trustedPrice(r, r.id))
      if (!valid.length) throw new ProviderError('offline')
      return valid
    }
    if (this.recent.size >= 240) this.recent.delete(this.recent.keys().next().value!)
    const entry = { until: Infinity, promise: work() }
    this.recent.set(key, entry)
    try {
      const value = await entry.promise
      entry.until =
        now +
        (type === 'history' || type === 'calendar'
          ? lifetime
          : type === 'stock' || type === 'personal' || type === 'venues'
            ? 300_000
            : 60_000)
      return value
    } catch (e) {
      entry.until = Date.now() + (isFailure(e).retryAfterMs ?? 30000)
      throw e
    }
  }
  corporate(m: Market, id: string, east: boolean, local = false) {
    if (local) {
      const row = this.opened(m, 'file').items.get(id)
      if (!row || !investable(row) || row.kind === 'crypto' || east) throw blocked()
      return this.regular.read(instrumentOf(row), true)
    }
    const from = publicIds.get(id)
    const book = this.watches.get(cacheKey(m, east ? 'east' : 'public'))
    const item =
      book?.items.get(id) ??
      (!east ? this.watches.get(cacheKey(m, 'sample'))?.items.get(id) : undefined)
    // Selecting the extended source must precede any lookup against that source.
    if (east && !book?.items.has(id) && !this.opts.eastmoney) throw blocked()
    if (item && (item.usNonCommon || hkRestrictedCounter(item) || restrictedUSCounter(item)))
      throw blocked()
    const q = item && investable(item) ? instrumentOf(item) : from
    if (!q || m !== q.market || q.kind === 'crypto') throw blocked()
    return (east ? this.extra : this.regular).read(q)
  }
}
