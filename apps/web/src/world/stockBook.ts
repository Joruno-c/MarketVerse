import { investable, quoteFor } from '@marketverse/market-engine'
import {
  dateOnly,
  matchesInstrument,
  zeroTurnoverOn,
  type RealRow,
  type Market,
  type Quote,
  type WorldItem,
} from '@marketverse/shared'
import { priceOrder, sameInstrument } from './assets'
import { gapFor, gapLabels } from './usGap'

function validRow(row: RealRow | Quote, id: string) {
  return (
    row.id === id &&
    (row.mode === 'delayed' || row.mode === 'live') &&
    row.price > 0 &&
    Number.isFinite(row.price) &&
    !!row.source?.trim() &&
    Number.isFinite(Date.parse(row.timestamp))
  )
}
export const streetSize = 48
function isDaily(quote: Pick<RealRow, 'source'> | undefined) {
  return !!quote && (dateOnly(quote.source) || quote.source === 'Tushare · 港股日终')
}

export function catalogue(market: Market, items: WorldItem[]) {
  const ordered: WorldItem[] = []
  const offsets = new Map<string, number>()
  const prices = new Map<string, Quote>()
  let daily = 0
  for (const item of items) {
    if (item.market !== market || item.kind !== 'stock' || item.usNonCommon) continue
    const slot = offsets.get(item.id) ?? ordered.length
    if (slot === ordered.length) offsets.set(item.id, slot)
    else if (isDaily(ordered[slot].quote)) daily--
    if (
      item.quote &&
      validRow(item.quote, item.id) &&
      !zeroTurnoverOn(item, item.quote.timestamp.slice(0, 10)) &&
      investable(item) &&
      matchesInstrument(item)
    ) {
      prices.set(item.id, { ...quoteFor(item), worldQuote: true })
      ordered[slot] = item
      if (isDaily(item.quote)) daily++
    } else {
      prices.delete(item.id)
      ordered[slot] = item.quote
        ? { ...item, quote: undefined, note: '报价未通过证券身份、币种或数值核验' }
        : item
    }
  }
  // Index the deduplicated listings once. A new board (including a withdrawal,
  // correction or identity change) is a new immutable array in the atlas store.
  const listings: Pick<ReadonlyMap<string, WorldItem>, 'size' | 'get' | 'has' | 'keys'> = {
    size: ordered.length,
    has: (id) => offsets.has(id),
    keys: () => offsets.keys(),
    get: (id) => {
      const slot = offsets.get(id)
      return slot === undefined ? undefined : ordered[slot]
    },
  }
  return { listings, prices, offsets, ordered, rows: Array.from(prices.values()), daily }
}

const indexes = new WeakMap<WorldItem[], { market: Market; index: ReturnType<typeof catalogue> }>()
// Only use this for immutable public boards from useAtlas. Navigating away
// doesn't invalidate a board. Replacing it leaves no strong reference here.
export function publicCatalogue(market: Market, items: WorldItem[]) {
  const cached = indexes.get(items)
  if (cached?.market === market) return cached.index
  const index = catalogue(market, items)
  indexes.set(items, { market, index })
  return index
}

// Only overlay a complete, newer quote for the exact counter. Daily references
// never inherit the volume, price change, or timestamp of a live tick.
export function mergeStocks(base: ReturnType<typeof catalogue>, feed: Quote[] = []) {
  const overlay = new Map<string, Quote>()
  let items = base.ordered
  let daily = base.daily
  for (const q of feed) {
    if (
      q.mode === 'demo' ||
      q.kind !== 'stock' ||
      !Number.isFinite(q.price) ||
      q.price <= 0 ||
      !Number.isFinite(Date.parse(q.timestamp))
    )
      continue
    const slot = base.offsets.get(q.id)
    if (slot === undefined) continue
    const item = base.ordered[slot]
    if (
      !item ||
      !validRow(q, item.id) ||
      zeroTurnoverOn(item, q.timestamp.slice(0, 10)) ||
      !investable(item) ||
      !matchesInstrument(item) ||
      !sameInstrument(item, q)
    )
      continue
    const day = overlay.get(q.id) ?? base.prices.get(q.id)
    if (day && priceOrder(q.market, q, day) < 0) {
      overlay.set(q.id, day)
      continue
    }
    overlay.set(q.id, q)
    daily += Number(isDaily(q)) - Number(isDaily(day))
    if (items === base.ordered) items = items.slice()
    items[slot] = {
      ...item,
      quote: {
        ...q,
        mode: q.mode,
        change: Number.isFinite(q.change) ? q.change : undefined,
        marketCap: Number.isFinite(q.marketCap) ? q.marketCap : undefined,
      },
    }
  }
  // Keep the feed order used for the first street, with daily-only listings
  // after it. Lookups use the small overlay instead of copying both large maps.
  let rows = base.rows
  if (overlay.size) {
    rows = Array.from(overlay.values())
    for (const q of base.rows) if (!overlay.has(q.id)) rows.push(q)
  }
  const priced = rows.length
  const prices: Pick<ReadonlyMap<string, Quote>, 'size' | 'has' | 'get'> = overlay.size
    ? {
        size: priced,
        has: (id) => overlay.has(id) || base.prices.has(id),
        get: (id) => overlay.get(id) ?? base.prices.get(id),
      }
    : base.prices
  return {
    // Quote overlays replace individual rows in the same slots. A directory
    // revision (including a withdrawal) invalidates the table's ordering.
    directory: base,
    items,
    prices,
    rows,
    priced,
    daily,
    missing: items.length - priced,
  }
}
export type StockBook = ReturnType<typeof mergeStocks>

export function stockGap(item: WorldItem) {
  const gap = gapFor(item)
  if (gap) return gapLabels[gap.reason][0]
  if (item.hkIndication)
    return item.hkIndication.archive
      ? '仅有历史记录'
      : item.hkIndication.basis === 'noVolume'
        ? '当日无成交'
        : '价格超出日内区间'
  return (
    item.note || (item.bjArchive || item.cnPrevious ? '仅有历史参考价' : '来源未给出可核实报价')
  )
}

// Rendering stays bounded even if search and the quotation table cover the entire market.
export function street(
  book: StockBook,
  selected: string,
  sector: string,
  favorites: string[],
  direction = '全部涨跌',
) {
  const accepts = (q: Quote) =>
    (!sector || q.sector === sector) &&
    (direction === '全部涨跌' || (direction === '仅看上涨' ? q.change > 0 : q.change < 0))
  let rows = book.rows
  if (sector || direction !== '全部涨跌') {
    rows = []
    for (const q of book.rows) {
      if (accepts(q)) rows.push(q)
      if (rows.length > streetSize) break
    }
  }
  if (rows.length <= streetSize) return rows
  const chosen = book.prices.get(selected)
  const pinned = new Set(favorites)
  if (chosen) pinned.add(chosen.id)
  const first = rows.slice(0, streetSize)
  let index = streetSize - 1
  const insert = (q: Quote) => {
    if (first.includes(q)) return
    while (index >= 0 && pinned.has(first[index].id)) index--
    if (index >= 0) first[index--] = q
  }
  if (chosen && accepts(chosen)) {
    if (!first.includes(chosen)) first[streetSize - 1] = chosen
  }
  for (const id of favorites) {
    const q = book.prices.get(id)
    if (q && accepts(q)) insert(q)
    if (index < 0) break
  }
  return first
}
