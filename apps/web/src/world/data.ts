import { create } from 'zustand'
import {
  canCheckSnapshot,
  dateOnly,
  restrictedUSCounter,
  zeroTurnoverOn,
} from '@marketverse/shared'
import { priceOrder, setPublicPrices } from './assets'
import { useEffect } from 'react'
import { gatewayRead } from '../phone/runtime'
import { rememberStockDays } from '../ChartData'
import type {
  Market,
  RealRow,
  WorldBatch,
  MarketCheck,
  WorldItem,
  WorldHistory,
  WorldSource,
} from '@marketverse/shared'

const keyFor = (m: Market, source: WorldSource) => m + '/' + source
export interface PanelState {
  items: WorldItem[]
  lookup: Map<string, WorldItem>
  status?: Omit<WorldBatch, 'items'>
  error?: string
  seenAt: number
  pending?: PanelState
}
export const empty: PanelState = { items: [], lookup: new Map(), seenAt: 0 }

type Store = {
  markets: Record<string, PanelState>
  add: (key: string, batch: WorldBatch) => void
  patch: (key: string, entries: RealRow[]) => void
  fail: (key: string, message: string) => void
}

export function later(item: WorldItem, row: RealRow) {
  if (!priceMatches(item, row)) return false
  return !item.quote || priceOrder(item.market, row, item.quote) >= 0
}
function priceMatches(item: WorldItem, row: RealRow) {
  return (
    !restrictedUSCounter(item) &&
    row.id === item.id &&
    typeof row.timestamp === 'string' &&
    !zeroTurnoverOn(item, row.timestamp.slice(0, 10)) &&
    Number.isFinite(row.price) &&
    row.price > 0 &&
    Number.isFinite(Date.parse(row.timestamp)) &&
    typeof row.source === 'string' &&
    Boolean(row.source.trim()) &&
    (row.mode === 'live' || row.mode === 'delayed')
  )
}
// Hold a complete visible district until a replacement book is ready. The
// gateway can publish an empty reset before the new first page is available.
export function combine(prev: PanelState | undefined, data: WorldBatch): PanelState {
  // Connection resets and trading halts are authoritative even while reconnecting.
  if (data.stream) return applyBatch(prev, data)
  if (prev?.items.length && prev.status && (prev.pending || (data.reset && data.loading))) {
    const next = applyBatch(prev.pending, data)
    if (!data.loading) return next
    return {
      ...prev,
      error: undefined,
      pending: next,
      status: {
        ...prev.status,
        cursor: data.cursor,
        loading: true,
        notes: ['目录刷新中，保留上一批已收到的行情。'],
      },
    }
  }
  return applyBatch(prev, data)
}
function applyBatch(prev: PanelState | undefined, data: WorldBatch): PanelState {
  const { items, ...status } = data
  const lookup =
    data.reset || !prev
      ? new Map<string, WorldItem>()
      : items.length
        ? new Map(prev.lookup)
        : prev.lookup
  for (const incoming of items) {
    if (incoming.market !== data.market) throw new Error('交易市场与请求不匹配')
    const item = restrictedUSCounter(incoming)
      ? { ...incoming, quote: undefined, referenceShares: undefined, cryptoMoves: undefined }
      : incoming.quote && !priceMatches(incoming, incoming.quote)
        ? { ...incoming, quote: undefined, cryptoMoves: undefined }
        : incoming.cryptoMoves &&
            (!incoming.quote ||
              incoming.cryptoMoves.asOf !== incoming.quote.timestamp ||
              incoming.market !== 'CRYPTO')
          ? { ...incoming, cryptoMoves: undefined }
          : incoming
    const existing = lookup.get(item.id)
    const last =
      existing &&
      !restrictedUSCounter(item) &&
      !restrictedUSCounter(existing) &&
      existing.market === item.market &&
      existing.symbol === item.symbol &&
      existing.exchange === item.exchange &&
      (item.market !== 'CRYPTO' || existing.ref === item.ref) &&
      existing.kind === item.kind &&
      existing.currency === item.currency &&
      (!existing.isin || !item.isin || existing.isin === item.isin)
        ? existing.quote
        : undefined
    lookup.set(
      item.id,
      last &&
        !zeroTurnoverOn(item, last.timestamp.slice(0, 10)) &&
        !data.stream &&
        !data.reset &&
        (!item.quote || !later({ ...item, quote: last }, item.quote))
        ? {
            ...item,
            quote: last,
            cryptoMoves: existing?.cryptoMoves,
            note: undefined,
            cnPrevious: undefined,
            usGap: undefined,
          }
        : item,
    )
  }
  // Detail quotes can add prices between two catalogue refreshes.
  if (lookup === prev?.lookup) status.priced = prev.status?.priced ?? data.priced
  else {
    status.priced = 0
    for (const q of lookup.values()) if (q.quote) status.priced++
  }
  if (lookup.size !== data.count) throw new Error('目录更新中断，请重新连接')
  return {
    items: lookup === prev?.lookup ? prev.items : [...lookup.values()],
    lookup,
    status,
    seenAt: Date.now(),
  }
}
export const useAtlasCache = create<Store>((set) => ({
  markets: {},
  add: (key, batch) =>
    set((s) => ({ markets: { ...s.markets, [key]: combine(s.markets[key], batch) } })),
  fail: (key, message) =>
    set((s) => ({
      markets: {
        ...s.markets,
        [key]: {
          ...(key.endsWith('/file') || key.endsWith('/kraken') || key.endsWith('/paprika')
            ? empty
            : (s.markets[key] ?? empty)),
          error: message,
        },
      },
    })),
  patch: (key, entries) =>
    set((s) => {
      const prev = s.markets[key]
      if (!prev?.status) return s
      const lookup = new Map(prev.lookup)
      let priced = prev.status.priced
      for (const row of entries) {
        const item = lookup.get(row.id)
        if (!item || !later(item, row)) continue
        if (!item.quote) priced++
        lookup.set(row.id, {
          ...item,
          quote: row,
          cryptoMoves: undefined,
          note: undefined,
          cnPrevious: undefined,
          usGap: undefined,
        })
      }
      return {
        markets: {
          ...s.markets,
          [key]: {
            ...prev,
            lookup,
            items: [...lookup.values()],
            status: { ...prev.status, priced },
          },
        },
      }
    }),
}))

// A large anonymous query can exhaust the returned-row budget well before
// midnight. Round up and never schedule an automatic request.
const maxStockWait = 7 * 86400000
export function stockWaitNotice(raw: unknown) {
  if (typeof raw !== 'number' || !Number.isSafeInteger(raw) || raw < 1) return
  if (raw > maxStockWait) return '公开行情限流，当前等待时间较长，请稍后手动重试'
  const minutes = Math.ceil(raw / 60000)
  const label =
    raw < 120000
      ? Math.ceil(raw / 1000) + ' 秒'
      : minutes < 60
        ? minutes + ' 分钟'
        : Math.floor(minutes / 60) + ' 小时' + (minutes % 60 ? ' ' + (minutes % 60) + ' 分钟' : '')
  return '公开行情限流，请在 ' + label + '后手动重试'
}
// Only the three anonymous quote routes below can create these hints.
// Do not derive a deadline by parsing provider text or a rounded label.
export class StockWaitError extends Error {
  readonly retryAt: number
  constructor(message: string, ms: number) {
    super(message)
    this.retryAt = Date.now() + ms
  }
}
async function local<T>(url: string, signal?: AbortSignal, timeoutMs = 45_000): Promise<T> {
  const timeout = AbortSignal.timeout(timeoutMs)
  const r = await gatewayRead(url, {
    mode: 'same-origin',
    cache: 'no-store',
    redirect: 'error',
    headers: { 'X-MarketVerse': '1' },
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  })
  if (!r.ok) {
    const error = await r.json().catch(() => null)
    if (
      r.status === 429 &&
      /^\/api\/world\/(?:US|HK|CN)\/(?:stock|stocks|reference)\?mode=public&/.test(url)
    ) {
      const hint = stockWaitNotice(error?.retryAfterMs)
      if (hint && error.retryAfterMs <= maxStockWait)
        throw new StockWaitError(hint, error.retryAfterMs)
      if (hint) throw new Error(hint)
    }
    throw new Error(error?.error ?? '行情网关暂不可用')
  }
  return await r.json()
}
const base = (m: Market, source: WorldSource, action: string) =>
  '/api/world/' + m + '/' + action + '?mode=' + source

export function useAtlas(m: Market, source: WorldSource, refresh: number, enabled = true) {
  const key = keyFor(m, source)
  const record = useAtlasCache((s) => s.markets[key]) ?? empty
  useEffect(() => {
    if (!enabled) return
    let stopped = false,
      restart = source === 'kraken'
    let controller: AbortController | undefined, timer: ReturnType<typeof setTimeout> | undefined
    async function poll() {
      clearTimeout(timer)
      if (stopped || document.hidden || controller) return
      const store = useAtlasCache.getState(),
        before = store.markets[key]
      const active = new AbortController()
      controller = active
      try {
        const data = await local<WorldBatch>(
          base(m, source, 'board') + '&since=' + (restart ? 0 : (before?.status?.cursor ?? 0)),
          active.signal,
          source === 'kraken' ? 5500 : 45000,
        )
        if (stopped || active !== controller) return
        if (data.market !== m) throw new Error('交易市场与请求不匹配')
        if (
          source === 'paprika' &&
          (m !== 'CRYPTO' ||
            data.canRefresh ||
            data.canHistory ||
            data.items.some(
              (i) =>
                i.market !== 'CRYPTO' ||
                i.kind !== 'crypto' ||
                i.exchange !== 'PAPRIKA' ||
                i.currency !== 'USD' ||
                !i.ref ||
                i.id !== 'PAPRIKA:crypto:' + i.ref + ':USD',
            ))
        )
          throw new Error('加密目录的来源或项目编号不匹配')
        if (
          source === 'kraken' &&
          (!data.stream ||
            data.items.some(
              (i) =>
                i.exchange !== 'KRAKEN' ||
                i.id !== 'KRAKEN:crypto:' + i.symbol + ':USD' ||
                i.ref !== i.symbol + '/USD',
            ))
        )
          throw new Error('交易对来源与请求不匹配')
        store.add(key, data)
        restart = false
        timer = setTimeout(
          poll,
          source === 'kraken'
            ? data.stream === 'live'
              ? 2000
              : data.stream === 'retrying'
                ? 5000
                : 900
            : data.loading
              ? data.count
                ? 1600
                : 650
              : 60000,
        )
      } catch (e) {
        if (stopped || active !== controller) return
        restart = true
        store.fail(
          key,
          e instanceof Error && e.name === 'Error' ? e.message : '连接失败，请检查本机行情网关',
        )
        timer = setTimeout(poll, source === 'kraken' ? 5000 : 60000)
      } finally {
        if (active === controller) controller = undefined
      }
    }
    const resume = () => {
      if (!document.hidden) void poll()
      else if (source === 'kraken') {
        // A suspended WebView can finish parsing an earlier response after
        // resume. Retire its ownership before aborting so the next visible
        // session can immediately request a full snapshot. Stale success,
        // failure and finally handlers must never touch the new poll.
        restart = true
        clearTimeout(timer)
        const old = controller
        controller = undefined
        old?.abort()
        useAtlasCache.getState().fail(key, '页面隐藏，暂停读取实时行情')
      }
    }
    void poll()
    document.addEventListener('visibilitychange', resume)
    return () => {
      stopped = true
      controller?.abort()
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', resume)
      if (source === 'kraken') useAtlasCache.getState().fail(key, '正在重新连接交易所')
    }
  }, [m, source, key, refresh, enabled])
  useEffect(() => {
    if (!enabled) return
    if (record.items.length || (source === 'file' && record.error))
      setPublicPrices(m, record.items, source)
  }, [record.items, m, source, record.error, enabled])
  return enabled ? record : empty
}
export async function updateBlock(
  m: Market,
  source: WorldSource,
  list: WorldItem[],
  signal?: AbortSignal,
) {
  const rows = await local<RealRow[]>(
    base(m, source, 'quotes') + '&ids=' + encodeURIComponent(list.map((q) => q.id).join(',')),
    signal,
  )
  useAtlasCache.getState().patch(keyFor(m, source), rows)
  return rows.length
}
export function newerSnapshot(item: WorldItem, row: RealRow) {
  const prior = item.quote
  if (!later(item, row)) return false
  if (!prior) return true
  const day = row.timestamp.slice(0, 10)
  if (
    dateOnly(prior.source) &&
    prior.timestamp.slice(0, 10) === day &&
    !prior.source.includes('盘中')
  )
    return false
  return Date.parse(prior.timestamp) !== Date.parse(row.timestamp) || prior.price === row.price
}
export async function supplementStocks(
  market: 'US' | 'HK',
  signal: AbortSignal,
  single?: WorldItem,
) {
  const key = keyFor(market, 'public')
  const before = useAtlasCache.getState().markets[key]
  const info = before?.status
  if (!info?.stockDay || info.loading || before.error) throw new Error('请等待目录核验完成')
  const day = info.stockDay
  const url =
    '/api/world/' +
    market +
    '/supplement?mode=tencent&since=' +
    info.cursor +
    (single ? '&id=' + encodeURIComponent(single.id) : '')
  const result = await local<MarketCheck>(url, signal)
  signal.throwIfAborted()
  const state = useAtlasCache.getState(),
    current = state.markets[key]
  if (
    !current?.status ||
    current.status.loading ||
    current.error ||
    current.status.cursor !== info.cursor ||
    current.status.stockDay !== day ||
    result.day !== day ||
    result.market !== market ||
    result.cursor !== info.cursor
  )
    throw new Error('目录或交易日已变更，请重新同步后核查')
  const limit = single ? 1 : 300
  if (
    !Array.isArray(result.rows) ||
    !Number.isSafeInteger(result.attempted) ||
    !Number.isSafeInteger(result.eligible) ||
    result.attempted > limit ||
    result.eligible < result.attempted ||
    result.rows.length > result.attempted ||
    new Set(result.rows.map((row) => row.id)).size !== result.rows.length
  )
    throw new Error('快照批次不完整，已保留原报价')
  const accepted: RealRow[] = []
  for (const row of result.rows) {
    const item = current.lookup.get(row.id),
      original = before.lookup.get(row.id)
    if (
      !item ||
      !original ||
      item.name !== original.name ||
      item.isin !== original.isin ||
      item.ref !== original.ref ||
      (single && single.id !== item.id) ||
      item.market !== market ||
      !canCheckSnapshot(item, day) ||
      !priceMatches(item, row) ||
      row.mode !== 'delayed' ||
      row.timestamp.slice(0, 10) !== day ||
      row.source !== (market === 'US' ? '腾讯财经 · 美股延迟快照' : '腾讯财经 · 港股延迟快照') ||
      !Number.isSafeInteger(row.volume) ||
      !(Number(row.volume) > 0)
    )
      throw new Error('快照身份、日期或成交量不符，整批未写入')
    if ((single || !item.quote) && newerSnapshot(item, row)) accepted.push(row)
  }
  if (accepted.length) state.patch(key, accepted)
  return { ...result, accepted }
}
export async function observeTicker(id: string, cursor: number, signal: AbortSignal) {
  const key = 'US/public'
  const previous = useAtlasCache.getState().markets[key]
  const day = previous?.status?.stockDay
  const item = previous?.lookup.get(id)
  if (
    !item ||
    !day ||
    previous.status?.cursor !== cursor ||
    previous.status.personalQuote !== 'Finnhub' ||
    previous.status.loading ||
    previous.error ||
    !canCheckSnapshot(item, day)
  )
    throw new Error('请等待美股目录核验完成')
  const response = await local<{ cursor: number; day: string; open: boolean; quote?: RealRow }>(
    '/api/world/US/observe?mode=finnhub&since=' + cursor + '&id=' + encodeURIComponent(id),
    signal,
    18000,
  )
  signal.throwIfAborted()
  const state = useAtlasCache.getState(),
    current = state.markets[key]
  const latest = current?.lookup.get(id)
  if (
    !latest ||
    current.error ||
    current.status?.cursor !== cursor ||
    current.status.loading ||
    current.status.stockDay !== day ||
    !canCheckSnapshot(latest, day) ||
    latest.name !== item.name ||
    latest.ref !== item.ref ||
    response.cursor !== cursor ||
    response.day !== day ||
    typeof response.open !== 'boolean'
  )
    throw new Error('目录已更新，请重新选择股票')
  const row = response.quote
  if (row) {
    const time = Date.parse(row.timestamp),
      age = Date.now() - time
    if (
      !response.open ||
      !priceMatches(latest, row) ||
      row.source !== 'Finnhub · 逐笔成交' ||
      row.mode !== 'live' ||
      age < 0 ||
      age > 20000 ||
      row.timestamp.slice(0, 10) !== day ||
      row.volume !== undefined ||
      row.change !== undefined
    )
      throw new Error('成交时间或证券信息不符，已停止跟踪')
    if (
      later(latest, row) &&
      (latest.quote?.timestamp !== row.timestamp || latest.quote.price !== row.price)
    )
      // Live state belongs to the active observer only. The directory retains a timestamped last trade.
      state.patch(key, [{ ...row, mode: 'delayed' }])
  }
  return response
}

export async function personalSnapshot(item: WorldItem, signal: AbortSignal, intraday = false) {
  const key = keyFor(item.market, 'public')
  const before = useAtlasCache.getState().markets[key]?.status
  if (!before?.personalQuote || before.loading) throw new Error('请等待目录核验完成')
  if (
    intraday &&
    (!before.stockDay ||
      before.personalQuote !== 'EODHD' ||
      !canCheckSnapshot(item, before.stockDay))
  )
    throw new Error('该柜台当前无法核查盘中快照')
  const row = await local<RealRow>(
    base(item.market, 'public', intraday ? 'intraday' : 'personal') +
      '&ids=' +
      encodeURIComponent(item.id),
    signal,
  )
  const state = useAtlasCache.getState()
  const current = state.markets[key]?.lookup.get(item.id)
  if (
    !current ||
    state.markets[key].status?.cursor !== before.cursor ||
    state.markets[key].status?.loading ||
    item.name !== current.name ||
    item.isin !== current.isin ||
    item.ref !== current.ref ||
    (intraday &&
      (!before.stockDay ||
        !canCheckSnapshot(current, before.stockDay) ||
        state.markets[key].status?.stockDay !== before.stockDay ||
        before.personalQuote !== 'EODHD' ||
        item.market !== 'HK' ||
        row.source !== 'EODHD · 港股延迟快照' ||
        row.timestamp.slice(0, 10) !== before.stockDay)) ||
    !priceMatches(item, row) ||
    (!intraday && !later(current, row))
  )
    throw new Error('目录已变更或返回记录较旧，已保留原报价')
  const preserved = intraday && !newerSnapshot(current, row)
  if (!signal.aborted && !preserved) state.patch(key, [row])
  return { quote: row, preserved }
}
/** Only use a group explicitly selected by the user. No automatic retries. */
export const readStockGroup = (market: Market, ids: string[], signal: AbortSignal) =>
  local<import('@marketverse/shared').StockGroup>(
    base(market, 'public', 'stocks') + '&ids=' + encodeURIComponent(ids.join(',')),
    signal,
  )

// Read-only NYSE listings never enter the stock cache, watchlist, or ledger.
export const referenceSnapshot = (id: string, signal: AbortSignal) =>
  local<import('@marketverse/shared').StockSnapshot>(
    base('US', 'public', 'reference') + '&ids=' + encodeURIComponent(id),
    signal,
  )
export async function stockSnapshot(item: WorldItem, source: WorldSource, signal: AbortSignal) {
  const result = await local<import('@marketverse/shared').StockSnapshot>(
    base(item.market, source, 'stock') + '&ids=' + encodeURIComponent(item.id),
    signal,
  )
  const latest = useAtlasCache.getState().markets[keyFor(item.market, source)]?.lookup.get(item.id)
  if (
    result.quote.id !== item.id ||
    (latest &&
      (item.isin !== latest.isin || item.ref !== latest.ref || zeroTurnoverOn(latest, result.day)))
  )
    throw new Error('证券身份变更或同日成交量为零，已保留缺价说明')
  if (!signal.aborted && source !== 'sample') {
    if (latest && later(latest, result.quote)) rememberStockDays(latest, result)
    useAtlasCache.getState().patch(keyFor(item.market, source), [result.quote])
  }
  return result
}
export const daily = (
  item: Pick<WorldItem, 'id' | 'market'>,
  source: WorldSource,
  signal: AbortSignal,
) =>
  local<WorldHistory>(
    base(item.market, source, 'history') + '&ids=' + encodeURIComponent(item.id),
    signal,
    90000,
  )

export const calendarPayload = (market: Market, id: string, signal: AbortSignal) =>
  local<unknown>(
    base(market, 'public', 'calendar') + '&ids=' + encodeURIComponent(id),
    signal,
    90_000,
  )

export const venuePayload = (id: string, signal: AbortSignal) =>
  local<unknown>(
    base('CRYPTO', 'public', 'venues') + '&ids=' + encodeURIComponent(id),
    signal,
    90000,
  )

export const filingPayload = (cursor: number, signal: AbortSignal) =>
  local<unknown>(base('US', 'public', 'filings') + '&since=' + cursor, signal, 90_000)

export const publicBoard = (
  market: Exclude<Market, 'CRYPTO'>,
  cursor: number,
  signal: AbortSignal,
) => local<WorldBatch>(base(market, 'public', 'board') + '&since=' + cursor, signal)

export const eventsPayload = (market: Market, cursor: number, signal: AbortSignal) =>
  local<unknown>(base(market, 'public', 'events') + '&since=' + cursor, signal, 100_000)
