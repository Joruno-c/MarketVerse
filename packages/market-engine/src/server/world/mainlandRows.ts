import type { WorldItem } from '@marketverse/shared'
import { ProviderError } from '../../provider'
import { record } from '../../publicFields'
export type Venue = 'sh' | 'sz' | 'bj'
export const exchanges = { sh: 'SSE', sz: 'SZSE', bj: 'BSE' }
const units = { sh: /^(60|68)/, sz: /^(00|30)/, bj: /^92/ }

export function mainlandAsset(
  venue: Venue,
  code: string,
  name: string,
  fund = false,
): WorldItem | undefined {
  if (!/^\d{6}$/.test(code) || !name?.trim() || name.length > 80 || /[\p{Cc}\p{Cf}]/u.test(name))
    return
  if (!fund && !units[venue].test(code)) return
  if (fund && (venue === 'bj' || !(venue === 'sh' ? /^5/ : /^1[568]/).test(code))) return
  const exchange = exchanges[venue]
  const suffix = venue.toUpperCase()
  const symbol = code + '.' + suffix
  const category = fund
    ? /^(508|18)/.test(code)
      ? 'REIT'
      : /^(?:5[123568]|15[89])/.test(code)
        ? 'ETF'
        : /^(501|502|16)/.test(code)
          ? 'LOF'
          : '场内基金'
    : '股票'
  const board = fund
    ? '场内基金'
    : venue === 'bj'
      ? '北交所'
      : code.startsWith('68')
        ? '科创板'
        : code.startsWith('30')
          ? '创业板'
          : venue === 'sh'
            ? '沪市主板'
            : '深市主板'
  const kind = category === '股票' ? 'stock' : category === 'ETF' ? 'etf' : 'security'
  return {
    id: [exchange, kind, symbol, 'CNY'].join(':'),
    name: name.trim(),
    kind,
    market: 'CN',
    currency: 'CNY',
    symbol,
    category,
    exchange,
    board,
    sector: fund
      ? category === 'REIT'
        ? '房地产'
        : category === 'ETF'
          ? '指数基金'
          : '场内基金'
      : '待分类',
    ref: (venue === 'sh' ? '1.' : '0.') + code,
  }
}

export function cnDirectoryRows(data: unknown) {
  if (!record(data) || !Array.isArray(data.stockList) || data.stockList.length > 30000)
    throw new ProviderError('offline')
  const { stockList } = data

  return stockList
}
export function cnDirectoryRow(row: unknown, include: readonly Venue[]) {
  if (
    !record(row) ||
    (row.category !== 'A股' && row.category !== 'CDR') ||
    typeof row.code !== 'string' ||
    typeof row.zwjc !== 'string' ||
    /退$|^退市/.test(row.zwjc.trim())
  )
    return
  const code = row.code
  const venue = include.find((k) => units[k].test(code))
  if (!venue) return
  return mainlandAsset(venue, code, row.zwjc)
}
