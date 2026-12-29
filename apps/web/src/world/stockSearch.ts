import type { WorldItem } from '@marketverse/shared'
import type { StockBook } from './stockBook'
import { matches, initial, type Filters, type Order } from './mapModel'

export const scopes = ['全部', '有报价', '缺价', '自选'] as const
export type Scope = (typeof scopes)[number]
type Search = {
  order: Order
  query: string
  sector: string
  scope: Scope
  stars: string[]
  fromTower?: string
}

// The catalogue and the incoming quote stream have different lifetimes.
// Search terms, exchange, sector and code order belong to the directory.
// Availability, price-based ordering and actual rows belong to this tick.
export function stockSearch(directory: StockBook['directory'], search: Search) {
  const { order, query, sector, scope, stars, fromTower } = search
  const filters: Filters = {
    ...initial,
    order,
    query,
    sector,
    stars: scope === '自选',
    availability: scope === '有报价' ? 'priced' : scope === '缺价' ? 'missing' : 'all',
  }
  const current = ({ items, directory: source }: StockBook) => {
    if (!fromTower) return matches(items, filters, stars)
    const slot = source.offsets.get(fromTower)
    const row = slot === undefined ? undefined : items[slot]
    return row?.id === fromTower ? matches([row], filters, stars) : []
  }
  // Never reuse a gainers/losers/capitalisation ranking after a tick.
  if (fromTower || (order !== 'stable' && order !== 'code')) return current
  const ordered = matches(directory.ordered, { ...filters, availability: 'all' }, stars)
  const slots = ordered.map((row) => directory.offsets.get(row.id)!)
  const all = filters.availability === 'all'
  const priced = filters.availability === 'priced'
  return (book: StockBook) => {
    if (book.directory !== directory) return current(book)
    if (all && book.items === directory.ordered) return ordered
    const rows: WorldItem[] = []
    for (const slot of slots) {
      const row = book.items[slot]
      if (all || !!row.quote === priced) rows.push(row)
    }
    return rows
  }
}
