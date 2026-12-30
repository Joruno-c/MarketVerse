import { topCompanies, type LandmarkRow } from './topCompanies'

export function listingVenue(exchange: string) {
  if (exchange === 'HKEX') return 'HK'
  if (exchange === 'SSE' || exchange === 'SZSE' || exchange === 'BSE') return 'CN'
  return 'US'
}

// Badge lookup and architecture consume the same immutable record. Keep only
// one ID index. Do not allocate a second copy of each row or 1,590 getters
// before showing the first street.
let index: ReadonlyMap<string, LandmarkRow> | undefined
export function landmarkRow(id: string) {
  if (!index) {
    const next = new Map<string, LandmarkRow>()
    for (const row of topCompanies) {
      const [symbol, exchange, , , , , , , kind] = row
      const market = listingVenue(exchange)
      const currency = market === 'US' ? 'USD' : market === 'HK' ? 'HKD' : 'CNY'
      next.set([exchange, kind, symbol.replaceAll('$', '_'), currency].join(':'), row)
    }
    index = next
  }
  return index.get(id)
}
