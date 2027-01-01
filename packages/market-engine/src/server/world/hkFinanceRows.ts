import type { WorldItem } from '@marketverse/shared'
import { ProviderError } from '../../provider'
import { safeLabel } from '../../publicFields'
import {
  financeStatusColumn,
  csvRows,
  financeSectors,
  financeIndustry,
  financeTheme,
} from './usFinanceTaxonomy'

// Expose the row decoder without a transport or issuer cache. Callers see
// the original rows, including rejected ones, when checking reused codes.
export function hkFinanceRows(text: string, fund: boolean) {
  const lines = csvRows(text)
  const header = lines.next().value ?? []
  const cc = fund ? 2 : 3,
    id = fund ? 9 : 16,
    last = financeStatusColumn(header, fund)
  if (
    header[0] !== 'symbol' ||
    header[1] !== 'name' ||
    header[cc] !== 'currency' ||
    (!fund && (header[4] !== 'sector' || header[6] !== 'industry')) ||
    header[7] !== 'exchange' ||
    header[8] !== 'mic' ||
    header[id] !== 'isin' ||
    last < 0
  )
    throw new ProviderError('offline')

  function record(cols: string[], occupied?: (code: string) => void) {
    const symbol = cols[0],
      isin = cols[id],
      currency = cols[cc]
    // A delisting, duplicate, malformed row or other currency counter is still
    // evidence of a used code. It cannot be filled as a new listing later.
    const raw = /^(\d{1,5})(?:\.HK)?$/i.exec(symbol?.trim())
    if (raw) occupied?.(raw[1].padStart(5, '0'))
    const name = safeLabel(cols[1], 240)
    if (
      cols.length !== header.length ||
      cols[last] !== 'False' ||
      cols[7] !== 'HKG' ||
      cols[8] !== 'XHKG' ||
      !name ||
      !/^\d{4,5}\.HK$/.test(symbol) ||
      !Number(symbol.slice(0, -3)) ||
      (currency !== 'HKD' && currency !== 'CNY' && currency !== 'USD')
    )
      return
    const code = symbol.slice(0, -3).padStart(5, '0')
    const reit = !fund && /\b(?:REIT|real estate investment trust)\b/i.test(name)
    const kind = fund ? 'etf' : reit ? 'security' : 'stock'
    const key = ['HKEX', kind, symbol, currency].join(':')
    const sector = fund ? '指数基金' : reit ? '房地产' : (financeSectors.get(cols[4]) ?? '待分类')
    const industry = fund
      ? financeTheme(cols[4], cols[5])
      : (financeIndustry(cols[6]) ?? safeLabel(cols[6], 96))
    const item: WorldItem = {
      id: key,
      ref: code,
      symbol,
      name,
      exchange: 'HKEX',
      market: 'HK',
      kind,
      currency,
      category: fund ? 'ETF' : reit ? 'REIT' : '股票',
      sector,
      industry,
      isin: /^[A-Z]{2}[A-Z0-9]{9}\d$/.test(isin) ? isin : undefined,
    }

    return { code, item }
  }
  return { lines, header, id, record }
}
