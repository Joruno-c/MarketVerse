import { topicNames, topicKeywords } from './topics'
import { mapIndustry } from './businessTheme'
import { eventFilter, shownEvent, type EventBook } from './marketEvents'
import type { Reports } from './filingReport'
import { acceptsPrice, type PriceFilter } from './coverage'
import type { Market, WorldItem } from '@marketverse/shared'
export type Order =
  | 'stable'
  | 'gainers'
  | 'losers'
  | 'cap'
  | 'code'
  | 'turnover'
  | 'hourUp'
  | 'hourDown'
  | 'weekUp'
  | 'weekDown'
export type CryptoMeasure = 'marketCap' | 'turnover24h'
const cutoffs: Record<CryptoMeasure, number[]> = {
  marketCap: [1e10, 1e9, 1e8, 1e7, 1e6],
  turnover24h: [1e9, 1e8, 1e7, 1e6, 1e5],
}
function usd(n: number) {
  return n >= 1e8 ? n / 1e8 + ' 亿' : n / 1e4 + ' 万'
}
function sizeKey(item: WorldItem, key: CryptoMeasure) {
  const n = item.quote?.[key]
  if (n === undefined || !Number.isFinite(n) || n < 0) return 'missing'
  if (key === 'turnover24h' && n === 0) return 'zero'
  return String(cutoffs[key].findIndex((v) => n >= v))
}
export function ranges(items: WorldItem[], key: CryptoMeasure) {
  const totals = new Map<string, number>()
  for (const q of items) {
    const band = sizeKey(q, key)
    totals.set(band, 1 + (totals.get(band) ?? 0))
  }
  const b = cutoffs[key]
  const rows = b.map((v, i) => [
    String(i),
    i === 0 ? '≥ ' + usd(v) : usd(v) + ' 至 < ' + usd(b[i - 1]),
  ])
  if (key === 'turnover24h')
    rows.push(['-1', '> 0 至 < ' + usd(b[b.length - 1])], ['zero', '来源报 0'])
  else rows.push(['-1', '< ' + usd(b[b.length - 1])])
  rows.push(['missing', '未提供'])
  return rows.map(([id, label]) => ({ id, label, count: totals.get(id) ?? 0 }))
}
export type Filters = {
  marketCap: string
  turnover24h: string
  industry: string
  sector: string
  fundTheme?: string
  platform?: string
  topic?: string
  category: string
  venue: string
  query: string
  order: Order
  availability: PriceFilter
  stars: boolean
}
export const initial: Filters = {
  marketCap: '',
  turnover24h: '',
  sector: '',
  industry: '',
  category: '',
  fundTheme: '',
  platform: '',
  topic: '',
  venue: '',
  query: '',
  order: 'stable',
  availability: 'all',
  stars: false,
}
const heroes: Record<Market, string[]> = {
  US: ['AAPL', 'NVDA', 'MSFT', 'AMZN', 'TSLA', 'JPM', 'XOM'],
  CN: ['600519.SH', '000001.SZ', '300750.SZ', '601318.SH', '600036.SH'],
  HK: ['0700.HK', '9988.HK', '0005.HK', '1299.HK'],
  CRYPTO: ['BTC', 'ETH', 'SOL', 'XRP'],
}
const fields = new WeakMap<WorldItem, { normalized: string; code: string; symbol: string }>()
// Compact ASCII codes have no whitespace or compatibility characters to fold.
const normalize = (s: string) =>
  /^[!-~]+$/.test(s) ? s.toUpperCase() : s.normalize('NFKC').toUpperCase().replace(/\s+/g, '')
// Use the entire received directory, even if filters hide another token.
export function sharedSymbols(items: readonly WorldItem[]) {
  const groups = new Map<string, WorldItem[]>()
  for (const item of items) {
    if (
      item.market !== 'CRYPTO' ||
      !(
        /^COINLORE:crypto:C\d+:USD$/.test(item.id) ||
        (item.exchange === 'PAPRIKA' &&
          !!item.ref &&
          item.id === 'PAPRIKA:crypto:' + item.ref + ':USD')
      )
    )
      continue
    const code = normalize(item.symbol)
    if (!code) continue
    const key = item.exchange + '|' + code
    const values = groups.get(key)
    if (values) values.push(item)
    else groups.set(key, [item])
  }
  const result = new Map<string, WorldItem[]>()
  for (const values of groups.values())
    if (values.length > 1) for (const item of values) result.set(item.id, values)
  return result
}
// Opening a district or sorting a directory should not build a text index
// for every listing. Only an actual search needs normalized descriptions.
function rank(q: WorldItem) {
  if (q.kind === 'crypto') return 0
  const pos = heroes[q.market].indexOf(q.symbol)
  return pos >= 0 ? pos : q.kind === 'stock' ? 30 : q.kind === 'etf' ? 31 : 32
}
function coinId(q: WorldItem) {
  return q.kind === 'crypto' ? /^COINLORE:crypto:(C\d+):USD$/.exec(q.id)?.[1] : undefined
}
function index(q: WorldItem) {
  const hit = fields.get(q)
  if (hit) return hit
  const symbol = normalize(q.symbol)
  const code = symbol.replace(/\.(HK|SH|BJ|SZ)$/, '')
  const next = {
    symbol,
    code,
    normalized: normalize(
      [
        q.name,
        q.alias,
        q.symbol,
        q.exchange === 'PAPRIKA' ? q.ref : undefined,
        q.sector,
        q.industry,
        q.usBusiness?.detail,
        q.usBusiness?.cik?.toString().padStart(10, '0'),
        q.board,
        q.exchange,
        q.isin,
        q.fundTheme,
        topicKeywords(q),
        q.cryptoPlatforms?.labels.map((label) => label + '|' + label.replaceAll('-', '')).join('|'),
      ].join(' '),
    ),
  }
  fields.set(q, next)
  return next
}
export function matches(
  items: WorldItem[],
  filters: Filters,
  stars: string[],
  reports?: Reports,
  events?: EventBook,
) {
  const query = normalize(filters.query),
    set = filters.stars ? new Set(stars) : null
  const hkNumber = /^(?:HK[.:]?)?(\d{1,5})(?:\.HK)?$/.exec(query)?.[1]
  const queryId = query.includes(':')
  const queryCoin = /^C\d+$/.test(query)
  const exact = new Set<WorldItem>()
  const search = (q: WorldItem) => {
    const key = index(q)
    // A full directory ID contains colons. Avoid creating an upper-case
    // copy of every ID for ordinary text searches and symbol lookups.
    if (
      query === key.symbol ||
      query === key.code ||
      (q.exchange === 'PAPRIKA' && q.ref && query === normalize(q.ref)) ||
      ((queryId || !q.id.includes(':')) && query === normalize(q.id)) ||
      (queryCoin && query === coinId(q)) ||
      (q.market === 'HK' && hkNumber !== undefined && Number(hkNumber) === Number(key.code))
    ) {
      exact.add(q)
      return true
    }
    return key.normalized.includes(query)
  }
  const selected = items.filter(
    (q) =>
      (!filters.marketCap || sizeKey(q, 'marketCap') === filters.marketCap) &&
      (!filters.turnover24h ||
        (filters.turnover24h === 'positive'
          ? Number.isFinite(q.quote?.turnover24h) && (q.quote?.turnover24h ?? 0) > 0
          : sizeKey(q, 'turnover24h') === filters.turnover24h)) &&
      (!filters.sector || q.sector === filters.sector) &&
      (!filters.industry || mapIndustry(q) === filters.industry) &&
      (!filters.venue || q.board === filters.venue) &&
      (!filters.fundTheme || q.fundTheme === filters.fundTheme) &&
      (!filters.topic || topicNames(q).includes(filters.topic)) &&
      (!filters.platform || q.cryptoPlatforms?.labels.includes(filters.platform)) &&
      (!filters.category || q.category === filters.category) &&
      (!set || set.has(q.id)) &&
      (filters.availability === 'all' || acceptsPrice(q, filters.availability, reports, events)) &&
      (!query || search(q)),
  )
  const score = (q: WorldItem) => {
    if (filters.availability === 'cryptoMoves' && /^(hour|week)(Up|Down)$/.test(filters.order)) {
      const value = filters.order.startsWith('hour') ? q.cryptoMoves?.hour : q.cryptoMoves?.week
      return value === undefined ? -Infinity : filters.order.endsWith('Down') ? -value : value
    }
    return filters.order === 'turnover'
      ? (q.quote?.turnover24h ?? -Infinity)
      : filters.order === 'cap'
        ? (q.quote?.marketCap ?? -Infinity)
        : q.quote?.change === undefined
          ? -Infinity
          : (filters.order === 'losers' ? -1 : 1) * q.quote.change
  }
  const byEvent =
    filters.order === 'stable' && eventFilter(filters.availability)
      ? filters.availability
      : undefined
  selected.sort((a, b) => {
    if (exact.size) {
      const priority = Number(exact.has(b)) - Number(exact.has(a))
      if (priority) return priority
    }
    if (byEvent) {
      const left = shownEvent(events, a.id, byEvent),
        right = shownEvent(events, b.id, byEvent)
      const order =
        byEvent === 'upcomingPay'
          ? compare(left?.payDate ?? '', right?.payDate ?? '')
          : byEvent === 'upcomingEx'
            ? compare(left?.exDate ?? '', right?.exDate ?? '')
            : compare(right?.exDate ?? '', left?.exDate ?? '')
      if (order) return order
    }
    if (filters.order === 'stable')
      return rank(a) - rank(b) || (a.market === 'CRYPTO' ? 0 : compare(a.symbol, b.symbol))
    if (filters.order !== 'code') {
      // Currency values are not comparable across dual quotations.
      if ((filters.order === 'cap' || filters.order === 'turnover') && a.currency !== b.currency)
        return compare(a.currency, b.currency)
      const delta = score(b) - score(a)
      if (delta) return delta
    }
    const symbolOrder = compare(a.symbol, b.symbol)
    if (symbolOrder) return symbolOrder
    const left = coinId(a),
      right = coinId(b)
    if (left && right) return Number(left.slice(1)) - Number(right.slice(1))
    return compare(a.id, b.id)
  })
  return selected
}
const compare = (a: string, b: string) => (a === b ? 0 : a < b ? -1 : 1)
export function counts(
  items: WorldItem[],
  field: 'category' | 'sector' | 'board' | 'industry' | 'fundTheme',
) {
  const tally = new Map<string, number>()
  for (const q of items) {
    const k = field === 'industry' ? mapIndustry(q) : q[field]
    if (k) tally.set(k, (tally.get(k) ?? 0) + 1)
  }
  return [...tally].sort(([a, x], [b, y]) => y - x || compare(a, b))
}
export function platformCounts(items: readonly WorldItem[]) {
  const tally = new Map<string, number>()
  for (const q of items)
    if (q.market === 'CRYPTO' && q.cryptoPlatforms) {
      for (const k of new Set(q.cryptoPlatforms.labels)) tally.set(k, 1 + (tally.get(k) ?? 0))
    }
  return [...tally].sort(([a, x], [b, y]) => y - x || compare(a, b))
}
export function countChanges(items: WorldItem[]) {
  let up = 0,
    down = 0,
    flat = 0,
    blank = 0
  for (const q of items) {
    const n = q.quote?.change
    if (n === undefined || !Number.isFinite(n)) blank++
    else if (n > 0) up++
    else if (n < 0) down++
    else flat++
  }
  return { up, down, flat, blank }
}
export function coordinate(i: number, size: number, hk: boolean) {
  if (i < 0 || i >= size || !Number.isInteger(i)) throw new RangeError('无效地块')
  // Fill square rings from the centre, so the first match is always visible.
  if (i === 0) return { x: 0, z: 0 }
  const r = Math.ceil((Math.sqrt(i + 1) - 1) / 2)
  const side = 2 * r,
    offset = i - (side - 1) ** 2
  const x =
    offset < side
      ? r
      : offset < 2 * side
        ? r - (offset - side + 1)
        : offset < 3 * side
          ? -r
          : -r + (offset - 3 * side + 1)
  const z =
    offset < side
      ? -r + offset + 1
      : offset < 2 * side
        ? r
        : offset < 3 * side
          ? r - (offset - 2 * side + 1)
          : -r
  return { x: hk && x >= 1 ? x + 1 : x, z }
}
