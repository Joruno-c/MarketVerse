import type { WorldItem } from '@marketverse/shared'
import { ProviderError } from '../../provider'
import { safeLabel, worldText } from './usTransport'
import type { WorldOptions } from './types'
import { sameListedName } from './usFinance'

// These are project groups, not an exchange's GICS taxonomy. Show the
// reported SIC description separately so the classification stays auditable.
export function sicSector(code: number) {
  const group = Math.floor(code / 100)
  const sub = Math.floor(code / 10)
  if ([283, 384, 385, 807].includes(sub) || [80].includes(group)) return '医疗健康'
  if ([357, 366, 367, 737].includes(sub) || [5045, 5046, 5065].includes(code)) return '信息技术'
  if (group === 13 || group === 29 || code === 5983) return '能源'
  if (group === 48 || group === 27 || group === 78) return '通信服务'
  if (group === 49) return '公用事业'
  if (group === 65 || code === 6798) return '房地产'
  if (code >= 6000 && code < 6800) return '金融'
  if (
    group === 51 ||
    group === 54 ||
    group === 20 ||
    group === 21 ||
    sub === 284 ||
    code === 5912 ||
    code < 1000
  )
    return '必选消费'
  if ((group >= 10 && group <= 14) || [26, 28, 32, 33].includes(group)) return '原材料'
  if (
    (group >= 22 && group <= 25) ||
    (group >= 52 && group <= 59) ||
    [31, 39, 70, 72, 79].includes(group) ||
    sub === 371
  )
    return '可选消费'
  if (
    (group >= 15 && group < 20) ||
    (group >= 30 && group <= 47) ||
    [50, 73, 75, 76, 87].includes(group)
  )
    return '工业'
  return undefined
}

// Read just the first eight fields. Do not retain contact details,
// other accounts, financial data, or unverified historic share counts.
function headColumns(line: string) {
  const columns: string[] = []
  let value = '',
    quoted = false
  for (let i = 0; i < line.length && i < 1600; i++) {
    const c = line[i]
    if (c === '"') {
      if (quoted && line[i + 1] === '"') {
        value += '"'
        i++
      } else quoted = !quoted
    } else if (c === ',' && !quoted) {
      columns.push(value.trim())
      if (columns.length === 8) return columns
      value = ''
    } else value += c
  }
  if (!quoted && columns.length === 7) columns.push(value.trim())
  return columns
}
function sameIssuer(name: string, a: string, b: string) {
  return sameListedName(name, a) || sameListedName(name, b)
}
const markets = new Map([
  ['NYSE', 'NYSE'],
  ['NASDAQ', 'NASDAQ'],
  ['NYSE American', 'NYSEAMERICAN'],
  ['Cboe BZX', 'BATS'],
  ['F', 'TXSE'],
])
export type USIssuerNames = { listing: string; company: string }
export function usIndustries(items: WorldItem[], text: string, names?: Map<string, USIssuerNames>) {
  const lines = text.split(/\r?\n/)
  const header = headColumns(lines.shift() ?? '')
  if (
    header[0] !== 'Ticker' ||
    header[6] !== 'Industry (SIC Description)' ||
    header[7] !== 'SIC Code'
  )
    throw new ProviderError('offline')
  const candidates = new Map<string, string[]>()
  const ambiguous = new Set<string>()
  const issuerFields =
    names &&
    header[1] === 'Issuer Name' &&
    header[2] === 'SEC Company Name' &&
    header[3] === 'Exchange'
  for (const line of lines) {
    if (!line || line.length > 16000) continue
    const row = headColumns(line)
    if (row.length !== 8 || !markets.has(row[3])) continue
    const key = markets.get(row[3]) + '/' + row[0]
    if (candidates.has(key)) ambiguous.add(key)
    else candidates.set(key, row)
  }
  let count = 0
  const updated = items.map((item) => {
    if (item.kind !== 'stock') return item
    const key = item.exchange + '/' + item.symbol
    const row = candidates.get(key)
    if (!row || ambiguous.has(key) || !sameIssuer(item.name, row[1], row[2])) return item
    if (issuerFields && item.category === '股票' && safeLabel(row[1]) && safeLabel(row[2]))
      names.set(item.id, { listing: row[1], company: row[2] })
    const industry = safeLabel(row[6], 85)
    if (!industry || !/^\d{2,4}(?:\.0)?$/.test(row[7])) return item
    const sic = Number(row[7])
    if (sic < 100 || sic >= 9995) return item
    count++
    const sector = item.sector === '未分类' ? (sicSector(sic) ?? item.sector) : item.sector
    return { ...item, sector, industry: industry + ' · SIC ' + String(sic).padStart(4, '0') }
  })
  return { items: updated, count }
}
export async function enrichUS(
  items: WorldItem[],
  o: WorldOptions,
  names?: Map<string, USIssuerNames>,
) {
  const csv = await worldText(
    o,
    new URL(
      'https://raw.githubusercontent.com/JANalytics/us-stock-universe/main/us_listed_companies.csv',
    ),
    { pace: 1100, maxBytes: 12 * 1024 * 1024 },
  )
  return usIndustries(items, csv, names)
}
