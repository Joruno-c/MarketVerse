import { create } from 'zustand'
import { restrictedUSCounter, zeroTurnoverOn } from '@marketverse/shared'
import { priceOrder, setPublicPrices } from './assets'
import { useEffect } from 'react'
import type {
  Market,
  RealRow,
  WorldBatch,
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

async function local<T>(url: string, signal?: AbortSignal, timeoutMs = 45_000): Promise<T> {
  const timeout = AbortSignal.timeout(timeoutMs)
  const r = await fetch(url, {
    mode: 'same-origin',
    cache: 'no-store',
    redirect: 'error',
    headers: { 'X-MarketVerse': '1' },
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  })
  if (!r.ok) {
    const error = await r.json().catch(() => null)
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
      controller = new AbortController()
      try {
        const data = await local<WorldBatch>(
          base(m, source, 'board') + '&since=' + (restart ? 0 : (before?.status?.cursor ?? 0)),
          controller.signal,
          source === 'kraken' ? 5500 : 45000,
        )
        if (stopped) return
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
        if (stopped) return
        restart = true
        store.fail(
          key,
          e instanceof Error && e.name === 'Error' ? e.message : '连接失败，请检查本机行情网关',
        )
        timer = setTimeout(poll, source === 'kraken' ? 5000 : 60000)
      } finally {
        controller = undefined
      }
    }
    const resume = () => {
      if (!document.hidden) void poll()
      else if (source === 'kraken') {
        restart = true
        controller?.abort()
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
export async function personalSnapshot(item: WorldItem, signal: AbortSignal) {
  const key = keyFor(item.market, 'public')
  const before = useAtlasCache.getState().markets[key]?.status
  if (!before?.personalQuote || before.loading) throw new Error('请等待目录核验完成')
  const row = await local<RealRow>(
    base(item.market, 'public', 'personal') + '&ids=' + encodeURIComponent(item.id),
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
    !priceMatches(item, row) ||
    !later(current, row)
  )
    throw new Error('目录已变更或返回记录较旧，已保留原报价')
  if (!signal.aborted) state.patch(key, [row])
  return { quote: row }
}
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
  if (!signal.aborted && source !== 'sample')
    useAtlasCache.getState().patch(keyFor(item.market, source), [result.quote])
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
