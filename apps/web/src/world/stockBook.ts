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
export function catalogue(market: Market, items: WorldItem[]) {
  const listings = new Map<string, WorldItem>()
  const prices = new Map<string, Quote>()
  for (const item of items) {
    if (item.market !== market || item.kind !== 'stock' || item.usNonCommon) continue
    if (
      item.quote &&
      validRow(item.quote, item.id) &&
      !zeroTurnoverOn(item, item.quote.timestamp.slice(0, 10)) &&
      investable(item) &&
      matchesInstrument(item)
    ) {
      prices.set(item.id, { ...quoteFor(item), worldQuote: true })
      listings.set(item.id, item)
    } else {
      prices.delete(item.id)
      listings.set(
        item.id,
        item.quote
          ? { ...item, quote: undefined, note: '报价未通过证券身份、币种或数值核验' }
          : item,
      )
    }
  }
  return { listings, prices }
}

// Only overlay a complete, newer quote for the exact counter. Daily references
// never inherit the volume, price change, or timestamp of a live tick.
export function mergeStocks(base: ReturnType<typeof catalogue>, feed: Quote[] = []) {
  const prices = new Map<string, Quote>()
  const listings = new Map(base.listings)
  for (const q of feed) {
    if (
      q.mode === 'demo' ||
      q.kind !== 'stock' ||
      !Number.isFinite(q.price) ||
      q.price <= 0 ||
      !Number.isFinite(Date.parse(q.timestamp))
    )
      continue
    const item = listings.get(q.id)
    if (
      !item ||
      !validRow(q, item.id) ||
      zeroTurnoverOn(item, q.timestamp.slice(0, 10)) ||
      !investable(item) ||
      !matchesInstrument(item) ||
      !sameInstrument(item, q)
    )
      continue
    const day = prices.get(q.id) ?? base.prices.get(q.id)
    if (day && priceOrder(q.market, q, day) < 0) {
      prices.set(q.id, day)
      continue
    }
    prices.set(q.id, q)
    if (item)
      listings.set(q.id, {
        ...item,
        quote: {
          ...q,
          mode: q.mode,
          change: Number.isFinite(q.change) ? q.change : undefined,
          marketCap: Number.isFinite(q.marketCap) ? q.marketCap : undefined,
        },
      })
  }
  for (const [id, q] of base.prices) if (!prices.has(id)) prices.set(id, q)
  const items = Array.from(listings.values())
  const priced = items.reduce((n, i) => n + Number(!!i.quote), 0)
  const daily = items.reduce(
    (n, i) =>
      n +
      Number(!!i.quote && (dateOnly(i.quote.source) || i.quote.source === 'Tushare · 港股日终')),
    0,
  )
  return {
    items,
    prices,
    rows: Array.from(prices.values()),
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
  const rows = sector || direction !== '全部涨跌' ? book.rows.filter(accepts) : book.rows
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
