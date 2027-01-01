import { topCompanies } from '@marketverse/city-engine/rankings'
import { referenceCode } from '@marketverse/market-engine'
import type { AssetKind, Market, WorldItem } from '@marketverse/shared'

type Venue = Exclude<Market, 'CRYPTO'>
export const rankCurrency = { US: 'USD', CN: 'CNY', HK: 'HKD' } as const
export const rankDate = { US: '2026-12-15', CN: '2026-12-16', HK: '2026-12-16' } as const
const slots = 25
// Only the highest-ranked share class represents its issuer in company mode.
// Do not merge a parent and a subsidiary by name or by website. See TOP500.md.
const secondary = new Set(['GOOG', 'BRK.A', 'PBR.A', 'HEI.A', 'FOX', 'FWONA', 'BBDO', '0087.HK'])
function buildDirectory() {
  const counts = { US: 0, CN: 0, HK: 0 }
  return topCompanies.map(([symbol, exchange, theme, , , intro, name, rank, kind, cap]) => {
    const market: Venue =
      exchange === 'HKEX' ? 'HK' : ['SSE', 'SZSE', 'BSE'].includes(exchange) ? 'CN' : 'US'
    const currency = rankCurrency[market]
    const id = [exchange, kind, symbol.replaceAll('$', '_'), currency].join(':')
    const companyRank = secondary.has(symbol) ? undefined : ++counts[market]
    return {
      market,
      id,
      symbol,
      exchange,
      kind,
      currency,
      theme,
      intro,
      name,
      rank,
      companyRank,
      cap,
    }
  })
}
type Listing = ReturnType<typeof buildDirectory>[number]
let entries: readonly Listing[] | undefined
export function rankDirectory() {
  return (entries ??= buildDirectory())
}
let index: Map<string, Listing> | undefined
function lookup(id: string) {
  index ??= new Map(rankDirectory().map((x) => [x.id, x]))
  return index.get(id)
}

export function rankLanding(id: string | undefined, market: Market) {
  if (!id) return
  const item = lookup(id)
  if (!item || item.market !== market) return
  const companies = !!item.companyRank && item.companyRank <= 500
  const rank = companies ? item.companyRank! : item.rank
  if (rank < 1 || rank > 500) return
  return { id, rank, companies, page: Math.floor((rank - 1) / slots), size: slots }
}

// A read-only snapshot can be opened by its literal code only. An existing
// stock in the unfiltered phone directory (e.g. NEM) always has priority,
// even if the current price or sector filter is hiding it.
export function referenceLandmark(
  market: Market,
  query: string,
  listings: { has(id: string): boolean },
) {
  if (market !== 'US') return
  const symbol = query
    .normalize('NFKC')
    .trim()
    .toUpperCase()
    .replace(/^([A-Z]{1,5})-([AB])$/, '$1.$2')
  if (!/^[A-Z]{1,5}(?:\.[AB])?$/.test(symbol)) return
  const id = 'NYSE:security:' + symbol + ':USD'
  if (referenceCode(id) !== 'us' + symbol || listings.has('NYSE:stock:' + symbol + ':USD')) return
  const entry = lookup(id)
  if (
    entry?.kind === 'security' &&
    entry.symbol === symbol &&
    entry.exchange === 'NYSE' &&
    entry.currency === 'USD' &&
    rankLanding(id, market)
  )
    return entry
}

// Use the actual filtered order. A rank is a label, not a page offset
// once a sector, a design filter or a different share grouping is active.
export function rankNeighborhood<T extends { id: string }>(
  filtered: readonly T[],
  id: string,
  requestedSize: number,
) {
  const index = filtered.findIndex((item) => item.id === id)
  if (index < 0 || filtered.length < 2) return
  // A cross-section samples the list and may omit the selected issuer.
  const size = [25, 50, 100, 500].includes(requestedSize) ? requestedSize : slots
  const page = Math.floor(index / size)
  const nearby: T[] = []
  for (let distance = 1; distance <= 4 && nearby.length < 4; distance++) {
    if (index >= distance) nearby.push(filtered[index - distance])
    if (index + distance < filtered.length && nearby.length < 4)
      nearby.push(filtered[index + distance])
  }
  return { size, page, nearby }
}

type ListingKey = Pick<WorldItem, 'market' | 'symbol' | 'currency' | 'exchange' | 'id'> & {
  kind: AssetKind | 'security'
}
export function landmarkFor(q: ListingKey) {
  if (q.kind !== 'stock' || q.market === 'CRYPTO') return
  const item = lookup(q.id)
  // Require exact identity even when search returns a single same-name result.
  if (
    !item ||
    item.kind !== 'stock' ||
    item.symbol !== q.symbol ||
    item.exchange !== q.exchange ||
    item.currency !== q.currency
  )
    return
  return rankLanding(q.id, q.market)
}
// A short code such as V or F also matches unrelated company names.
// Prefer an exact symbol, never silently choose the first fuzzy result.
export function searchedLandmark(query: string, results: readonly ListingKey[]) {
  const term = query.normalize('NFKC').trim().toUpperCase()
  if (!term || !results.length) return
  let chosen = results.length === 1 ? results[0] : undefined
  if (!chosen) {
    for (const item of results)
      if (item.symbol === term) {
        if (chosen) return
        chosen = item
      }
  }
  if (chosen && landmarkFor(chosen)) return chosen
}
