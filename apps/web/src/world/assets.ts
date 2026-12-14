import { dateOnly } from './quoteDate'
import { buildingIndustry } from './businessTheme'
import { create } from 'zustand'
import { investable, instrumentOf, quoteFor, quotes } from '@marketverse/market-engine'
import {
  bondDirectory,
  matchesInstrument,
  hkRestrictedCounter,
  restrictedUSCounter,
  type Instrument,
  type Quote,
  type Market,
  type WorldItem,
  type WorldSource,
} from '@marketverse/shared'
import type { Portfolio } from '@marketverse/portfolio-engine'

type Timestamped = Pick<Quote, 'source' | 'timestamp'>
const exchangeDates = {
  US: new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/New_York' }),
  HK: new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Hong_Kong' }),
  CN: new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' }),
  CRYPTO: new Intl.DateTimeFormat('sv-SE', { timeZone: 'UTC' }),
}
/** Reference prices can carry just the session date. An actual trade timestamp
 * can fall on the following UTC day before the US local date changes. */
export function priceOrder(m: Market, incoming: Timestamped, previous: Timestamped) {
  const a = dateOnly(incoming.source),
    b = dateOnly(previous.source)
  const at = Date.parse(incoming.timestamp),
    before = Date.parse(previous.timestamp)
  if (!Number.isFinite(at)) return -1
  if (!Number.isFinite(before)) return 1
  if (a && b && incoming.timestamp.slice(0, 10) === previous.timestamp.slice(0, 10)) {
    const rank = (source: string) =>
      source.startsWith('Global X') ? 0 : source.startsWith('AlphaDojo') ? 1 : 2
    return rank(incoming.source) - rank(previous.source)
  }
  if (a === b) return at - before
  const incomingDay = a ? incoming.timestamp.slice(0, 10) : exchangeDates[m].format(at)
  const priorDay = b ? previous.timestamp.slice(0, 10) : exchangeDates[m].format(before)
  if (incomingDay === priorDay) return a ? -1 : 1
  return incomingDay > priorDay ? 1 : -1
}

type Entry = WorldItem & Instrument
type Reference = Pick<
  Quote,
  'id' | 'symbol' | 'name' | 'exchange' | 'kind' | 'market' | 'currency'
> & {
  isin?: string
}
type BookKey = Market | `${Market}/${'east' | 'file'}`
export type PublicPrices = ReadonlyMap<BookKey, ReadonlyMap<string, Entry>>
export function sameInstrument(a: Reference, b: Reference) {
  return (
    !restrictedUSCounter(a) &&
    !restrictedUSCounter(b) &&
    a.id === b.id &&
    a.market === b.market &&
    a.kind === b.kind &&
    a.exchange === b.exchange &&
    a.symbol === b.symbol &&
    a.currency === b.currency &&
    (!a.isin || !b.isin || a.isin === b.isin)
  )
}
function candidates(prices: PublicPrices, id: string) {
  const entries: Entry[] = []
  for (const book of prices.values()) {
    const item = book.get(id)
    if (item && item.id === id && !restrictedUSCounter(item) && matchesInstrument(item))
      entries.push(item)
  }
  return entries
}
const useCatalogue = create<{ rows: Quote[]; markets: PublicPrices; staged?: Entry }>(() => ({
  rows: quotes,
  markets: new Map(),
}))
export const useUniverseQuotes = () => useCatalogue((s) => s.rows)
export const universeQuotes = () => useCatalogue.getState().rows
export const usePublicPrices = () => useCatalogue((s) => s.markets)
export const stagedInstrument = () => useCatalogue.getState().staged
export function clearStagedInstrument() {
  useCatalogue.setState({ staged: undefined })
}
const staticIds = new Set(quotes.map((q) => q.id))

// Save only a local instrument description. The supplier ref is never a lookup capability.
function descriptor(q: Instrument): Instrument {
  const copy = instrumentOf(q)
  const industry = buildingIndustry(q)
  if (industry && industry !== copy.industry && industry.length <= 96) copy.industry = industry
  delete copy.ref
  return copy
}
export function rememberAssets(list: Instrument[]) {
  if (!list.length) return
  const before = universeQuotes()
  const index = new Map(before.map((q) => [q.id, q]))
  for (const item of list)
    if (!index.has(item.id) && !restrictedUSCounter(item))
      index.set(item.id, quoteFor(descriptor(item)))
  if (index.size !== before.length) useCatalogue.setState({ rows: [...index.values()] })
}

/** Replace one source atomically. No stale file row can survive a reload,
 * and switching sources does not erase an independently fetched quote. */
export function setPublicPrices(
  m: Market,
  items: readonly WorldItem[],
  source: WorldSource = 'public',
) {
  if (source === 'sample' || source === 'kraken' || source === 'paprika' || bondDirectory(source))
    return
  const book: BookKey = source === 'public' ? m : `${m}/${source}`
  const rows = new Map<string, Entry>()
  for (const item of items)
    if (item.market === m && investable(item) && matchesInstrument(item)) rows.set(item.id, item)
  useCatalogue.setState((s) => ({ markets: new Map(s.markets).set(book, rows) }))
}
export const publicPrices = () => useCatalogue.getState().markets

export function stageInstrument(item: WorldItem) {
  if (item.usNonCommon || !investable(item) || !matchesInstrument(item)) {
    clearStagedInstrument()
    return false
  }
  // The dialog keeps a specific identity only. A deleted row cannot be
  // resurrected by the staging slot, and trial prices never enter a book.
  useCatalogue.setState({ staged: descriptor(item) })
  return true
}

export function metadataFor(
  p: Portfolio,
  prices = useCatalogue.getState().markets,
  stage = stagedInstrument(),
): Portfolio {
  if (stage && p.transactions.some((tx) => tx.assetId === stage.id)) {
    if (restrictedUSCounter(stage)) throw new Error('旧代码与新名称并列，暂时无法记账。')
    const saved = p.instruments?.find((i) => i.id === stage.id)
    if (saved && !sameInstrument(saved, stage))
      throw new Error('此代码与旧持仓的证券身份不符，请单独建城。')
  }
  const known = new Set([...staticIds, ...(p.instruments ?? []).map((q) => q.id)])
  const add: Instrument[] = []
  for (const { assetId: id } of p.transactions) {
    if (!id || known.has(id)) continue
    const available = candidates(prices, id)
    const explicit = stage?.id === id ? stage : undefined
    const found = explicit ?? available.find((a) => a.isin) ?? available[0]
    if (!explicit && found && available.some((a) => !sameInstrument(a, found)))
      throw new Error('多份目录的资产身份冲突，请在全市场中选择目标资产。')
    if (!found) throw new Error('未找到资产 ' + id + '，请先在全市场页面加载对应市场目录。')
    known.add(id)
    add.push(descriptor(found))
  }
  return add.length ? { ...p, instruments: [...(p.instruments ?? []), ...add] } : p
}

const priceLifetime = (market: Market) => (market === 'CRYPTO' ? 1 : 14) * 86400000
export function nextPriceExpiry(rows: readonly Quote[]) {
  let next = Infinity
  for (const q of rows) {
    const at = Date.parse(q.timestamp)
    if (q.mode !== 'demo' && Number.isFinite(at))
      next = Math.min(next, at + priceLifetime(q.market) + 1)
  }
  return Number.isFinite(next) ? next : undefined
}
function inPriceWindow(market: Market, timestamp: string, now: number) {
  const at = Date.parse(timestamp)
  return (
    Number.isFinite(now) &&
    Number.isFinite(at) &&
    at <= now + 60000 &&
    now - at <= priceLifetime(market)
  )
}
function latestPrice(item: Entry, now: number) {
  const mark = item.quote
  if (
    !mark ||
    mark.id !== item.id ||
    !['live', 'delayed'].includes(mark.mode) ||
    !mark.source.trim() ||
    /MarketParquet/i.test(mark.source) ||
    !Number.isFinite(mark.price) ||
    mark.price <= 0
  )
    return
  if (!inPriceWindow(item.market, mark.timestamp, now)) return
  return { ...quoteFor(item), industry: buildingIndustry(item) }
}

export function mergePublicPrices(
  p: Portfolio,
  data: Quote[],
  prices: PublicPrices,
  stage?: Entry,
  now = Date.now(),
) {
  const identity = new Map((p.instruments ?? []).map((i) => [i.id, i]))
  const ids = new Set(p.transactions.map((tx) => tx.assetId).filter((id): id is string => !!id))
  if (stage) ids.add(stage.id)
  const rows = new Map<string, Quote>()
  for (const q of data) {
    if (
      hkRestrictedCounter(q) ||
      restrictedUSCounter(q) ||
      /MarketParquet/i.test(q.source) ||
      q.mode === 'demo' ||
      !(q.price > 0) ||
      !Number.isFinite(q.price) ||
      !inPriceWindow(q.market, q.timestamp, now)
    )
      continue
    const saved = identity.get(q.id)
    if (saved && !sameInstrument(saved, q)) continue
    const prior = rows.get(q.id)
    if (!prior || priceOrder(q.market, q, prior) > 0) rows.set(q.id, q)
  }
  for (const id of ids) {
    const saved: Reference | undefined =
      identity.get(id) ?? (stage?.id === id ? stage : undefined) ?? quotes.find((q) => q.id === id)
    if (!saved || hkRestrictedCounter(saved) || restrictedUSCounter(saved)) continue
    const available = candidates(prices, id)
    const multiple = new Set(available.flatMap((a) => (a.isin ? [a.isin] : []))).size > 1
    for (const entry of available) {
      if (!sameInstrument(saved, entry) || (multiple && (!saved.isin || !entry.isin))) continue
      const q = latestPrice(entry, now)
      if (!q) continue
      const earlier = rows.get(id)
      if (!earlier || priceOrder(q.market, q, earlier) > 0) rows.set(id, q)
    }
  }
  return [...rows.values()]
}
