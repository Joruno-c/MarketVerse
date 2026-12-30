import { quotes } from '@marketverse/market-engine'
import { dateOnly, matchesInstrument, type Quote, type WorldItem } from '@marketverse/shared'
import type { SearchListing } from './guideQuote'
import { stockGap, type StockBook } from './world/stockBook'

type Name = Pick<Quote, 'market' | 'exchange' | 'symbol' | 'id' | 'kind' | 'currency' | 'name'>
const featured = new Map<string, Name>(
  quotes.map(({ market, exchange, symbol, id, kind, currency, name }) => [
    id,
    { market, exchange, symbol, id, kind, currency, name },
  ]),
)
export const watchPageSize = 24

// A saved star is an identity, never a quotation. Keep exchange, class
// and currency intact when following a symbol to a different market.
export function watchTarget(id: string) {
  if (typeof id !== 'string' || id.length > 80) return
  const [exchange, kind, raw, currency, ...extra] = id.split(':')
  if (
    extra.length ||
    !exchange ||
    kind !== 'stock' ||
    !raw ||
    !/^[A-Z0-9_.-]+$/.test(raw) ||
    !(currency === 'HKD' || currency === 'USD' || currency === 'CNY')
  )
    return
  const market: SearchListing['market'] =
    exchange === 'HKEX' ? 'HK' : /^(SSE|SZSE|BSE)$/.test(exchange) ? 'CN' : 'US'
  const symbol = raw.replaceAll('_', '$')
  const item = { market, id, symbol, exchange, kind, currency } as const
  return matchesInstrument(item) ? item : undefined
}

export function watchTiming(q: Pick<Quote, 'mode' | 'source' | 'timestamp'>) {
  const { source, timestamp } = q
  if (q.mode === 'demo') return { label: '模拟', time: '模拟时间' }
  if (source === 'Tushare · 港股日终') return { label: '日终', time: timestamp.slice(0, 10) }
  if (dateOnly(source))
    return {
      label: source.includes('盘中') ? '盘中参考' : '交易日参考',
      time: timestamp.slice(0, 10),
    }
  return {
    label: q.mode === 'live' ? '实时' : '延迟',
    time: timestamp.slice(0, 19).replace('T', ' ') + ' UTC',
  }
}

function matchesTarget(
  row: Pick<Quote | WorldItem, 'id' | 'kind' | 'symbol' | 'exchange' | 'currency' | 'market'>,
  target: NonNullable<ReturnType<typeof watchTarget>>,
) {
  return (
    row.id === target.id &&
    row.market === target.market &&
    row.kind === target.kind &&
    row.symbol === target.symbol &&
    row.exchange === target.exchange &&
    row.currency === target.currency
  )
}

export type WatchRow = {
  item: Name
  q?: Quote
  search?: SearchListing
  gap?: string
}
export function watchRows(
  stars: readonly string[],
  data: readonly Quote[],
  real: boolean,
  book?: StockBook,
) {
  const selected = new Set(stars)
  const valid = new Map<string, Quote>()
  // The market can contain thousands of rows. Only retain watched prices.
  for (const q of data)
    if (
      selected.has(q.id) &&
      (real ? q.mode === 'delayed' || q.mode === 'live' : q.mode === 'demo') &&
      Number.isFinite(q.price) &&
      q.price > 0
    )
      valid.set(q.id, q)
  const rows: WatchRow[] = []
  let priced = 0
  for (const id of selected) {
    const target = watchTarget(id)
    const feed = valid.get(id)
    const q =
      feed && (target ? matchesTarget(feed, target) : feed.kind !== 'stock' && feed.kind !== 'cash')
        ? feed
        : undefined
    const entry = real && target ? book?.directory.listings.get(id) : undefined
    const listed = target && entry && matchesTarget(entry, target) ? entry : undefined
    const item =
      q ??
      (target && listed ? { ...target, name: listed.name } : featured.get(id)) ??
      (target && { ...target, name: target.exchange })
    if (!item) continue
    const search = target && !q ? { market: target.market, symbol: target.symbol, id } : undefined
    rows.push({
      item,
      q,
      search,
      gap: !q && real && listed && !listed.quote ? stockGap(listed) : undefined,
    })
    if (q) priced++
  }
  return { rows, priced, other: selected.size - rows.length }
}

export function filterWatch(rows: WatchRow[], query: string, market: Quote['market'] | 'all') {
  const term = query.normalize('NFKC').trim().toUpperCase()
  return rows.filter(
    ({ item }) =>
      (market === 'all' || item.market === market) &&
      (!term ||
        item.symbol.includes(term) ||
        item.name.normalize('NFKC').toUpperCase().includes(term) ||
        item.exchange.toUpperCase().includes(term)),
  )
}
