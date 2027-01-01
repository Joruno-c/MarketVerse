import { topCompanies } from '@marketverse/city-engine/rankings'
import { investable, quotes } from '@marketverse/market-engine'
import { stockQueryCode, referenceSymbols } from '@marketverse/market-engine/public'
import { matchesInstrument, type Instrument } from '@marketverse/shared'

// Reuse checked catalogue identities, never the demonstration prices, cap,
// history or simulated changes. Keep read-only securities out of a stock query.
function instruments() {
  const entries = new Map<string, Instrument>()
  function add(item: Instrument) {
    if (
      entries.has(item.id) ||
      !matchesInstrument(item) ||
      !investable(item) ||
      !stockQueryCode(item)
    )
      return
    entries.set(item.id, item)
  }
  for (const [symbol, exchange, sector, , , , name, , kind] of topCompanies) {
    if (kind !== 'stock') continue
    const market =
      exchange === 'HKEX' ? 'HK' : ['SSE', 'SZSE', 'BSE'].includes(exchange) ? 'CN' : 'US'
    const currency = market === 'HK' ? 'HKD' : market === 'CN' ? 'CNY' : 'USD'
    add({
      id: [exchange, kind, symbol.replaceAll('$', '_'), currency].join(':'),
      symbol,
      name,
      market,
      exchange,
      sector,
      currency,
      category: '股票',
      kind,
    })
  }
  for (const { id, symbol, name, exchange, market, currency, sector, kind } of quotes)
    if (kind === 'stock')
      add({ id, symbol, name, market, exchange, sector, currency, category: '股票', kind })
  return entries
}

export const phoneListings: ReadonlyMap<string, Instrument> = instruments()
export const phonePairs = new Map(
  quotes.filter((q) => q.market === 'CRYPTO').map((q) => [q.symbol, q]),
)

export function mobileRoutes() {
  return [
    ...new Set([
      ...[...phoneListings.values()].map((i) => 'stock/' + stockQueryCode(i)),
      ...referenceSymbols.map((symbol) => 'stock/us' + symbol),
    ]),
    ...[...phonePairs.keys()].map((symbol) => 'ohlc/' + symbol),
    'catalog/US',
    'catalog/HK',
    'catalog/CN',
    'ecb',
    'frankfurter',
  ].sort()
}
