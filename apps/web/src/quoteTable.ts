import type { Quote } from '@marketverse/shared'

export type QuoteSort = 'symbol' | 'price' | 'change' | 'marketCap' | 'volume'

// The caller supplies current rows from one market and source, excluding frozen quotes.
export function filterQuotes(
  rows: Quote[],
  query: string,
  stars: string[],
  favoritesOnly: boolean,
): Quote[] {
  const term = query.trim().toLowerCase()
  const favorites = favoritesOnly ? new Set(stars) : undefined
  return rows.filter((q) => {
    if (favorites && !favorites.has(q.id)) return false
    if (!term) return true
    return [q.symbol, q.name, q.sector, q.industry].some((field) =>
      field?.toLowerCase().includes(term),
    )
  })
}

function compare(a: string, b: string) {
  return a < b ? -1 : a > b ? 1 : 0
}

export function sortQuotes(rows: Quote[], key: QuoteSort, ascending: boolean): Quote[] {
  const direction = ascending ? 1 : -1
  return [...rows].sort((a, b) => {
    if (key !== 'symbol') {
      const left = a[key]
      const right = b[key]
      const hasLeft = Number.isFinite(left)
      const hasRight = Number.isFinite(right)
      if (hasLeft !== hasRight) return hasLeft ? -1 : 1
      if (hasLeft && left !== right) return (left - right) * direction
    }
    // Secondary keys stay ascending even when the primary column is reversed.
    const symbol = compare(a.symbol.toUpperCase(), b.symbol.toUpperCase())
    return (key === 'symbol' ? symbol * direction : symbol) || compare(a.id, b.id)
  })
}
