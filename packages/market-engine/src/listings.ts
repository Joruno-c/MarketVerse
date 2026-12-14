import type { Market, Quote, RealRow } from '@marketverse/shared'
import { quotes } from './demo'

// Join on stable catalogue identities only. Missing metrics are unavailable, never demo values.
export function materialize(m: Market, rows: RealRow[]): Quote[] {
  const byId = new Map(rows.map((row) => [row.id, row]))
  return quotes
    .filter((q) => q.market === m)
    .flatMap(({ id, market, symbol, name, sector, kind, currency, exchange }) => {
      const row = byId.get(id)
      if (
        !row ||
        !(row.price > 0) ||
        !Number.isFinite(row.price) ||
        !Number.isFinite(Date.parse(row.timestamp)) ||
        !['live', 'delayed'].includes(row.mode) ||
        !row.source
      )
        return []
      return [
        {
          id,
          market,
          symbol,
          name,
          sector,
          kind,
          currency,
          exchange: m === 'CRYPTO' ? 'KRAKEN' : exchange,
          mode: row.mode,
          source: row.source,
          timestamp: row.timestamp,
          price: row.price,
          change: row.change ?? NaN,
          absoluteChange: row.absoluteChange,
          volume: row.volume ?? NaN,
          turnover: row.turnover ?? NaN,
          marketCap: row.marketCap ?? NaN,
          // Never use generic vendor RVOL in place of the aligned minute calculation.
          rvol: NaN,
          turnover24h: row.turnover24h,
          vwap24h: row.vwap24h,
          recent: row.recent,
          splitFactor: row.splitFactor,
          marketStatus: row.marketStatus,
          minutes: row.minutes,
          invalidMinute: row.invalidMinute,
        },
      ]
    })
}
