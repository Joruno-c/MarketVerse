import type { WorldBook, WorldItem } from '@marketverse/shared'
import { ProviderError } from '../../provider'
import { dojoLoader } from './dojo'
import {
  extendedFields,
  listedDay,
  mainlandBatchTime,
  mainlandFeed,
  mainlandPrice,
  receivedTime,
  phaseCode,
} from './mainland'
import { record, safeLabel, worldJson } from './usTransport'
import type { WorldOptions } from './types'

type Venue = 'sh' | 'sz'
const government = '政府及政策性债'
const company = '公司及企业债'
const convertible = '可转债'
const offline = () => new ProviderError('offline')

function product(venue: Venue, row: unknown[]) {
  if (row[11] !== 'D') return
  if (venue === 'sz') return row[12] === '8' ? convertible : undefined
  switch (row[12]) {
    case 'CCF':
      return convertible
    case 'GBF':
      return government
    case 'CPF':
    case 'CBF':
      return company
    default:
      return
  }
}
function identity(
  row: unknown[],
  venue: Venue,
  category: string,
  date: unknown,
  timestamp: string,
) {
  const sh = venue === 'sh',
    code = row[0],
    short = safeLabel(row[1], 60),
    name = safeLabel(row[13], 90)
  const day = listedDay(row[14], date),
    status = phaseCode(row[15], venue, true)
  if (
    row.length !== 16 ||
    typeof code !== 'string' ||
    !/^\d{6}$/.test(code) ||
    !name ||
    !short ||
    !day ||
    !status ||
    /[<>]/.test(name + short) ||
    !/[A-Za-z\p{Script=Han}]/u.test(name) ||
    /美元|港币|港元|USD|HKD|[$€]/i.test(name + short)
  )
    return
  if (category === convertible) {
    if (
      !(sh ? /^11[0138]/ : /^12[378]/).test(code) ||
      !/转(?:债|[0-9０-９一二三四五六七八九十]+)$/u.test(name)
    )
      return
  } else if (!sh || !/^(?:0[12]|1\d|2[347])/.test(code) || /^11[0138]/.test(code)) return
  const symbol = code + (sh ? '.SH' : '.SZ'),
    exchange = sh ? 'SSE' : 'SZSE'
  const id = exchange + ':security:' + symbol + ':CNY'
  const item: WorldItem = {
    id,
    symbol,
    name,
    market: 'CN',
    exchange,
    currency: 'CNY',
    board: sh ? '沪市债券' : '深市债券',
    sector: category,
    category,
    kind: 'security',
  }
  if (name !== short) item.alias = short
  if (status === 'active') item.quote = mainlandPrice(row, id, timestamp, sh ? 'shBond' : 'szBond')
  // The same abbreviation can identify different issues. Always retain the
  // exchange's listing date alongside its code, even for a zero-volume issue.
  item.note =
    '上市日 ' +
    day +
    (item.quote
      ? '。'
      : status === 'inactive'
        ? '。本批次交易状态受限，无报价。'
        : '。本批次无可核实的成交价。')
  return item
}

export function parseMainlandBonds(data: unknown, venue: Venue, now: number): WorldBook {
  if (
    !record(data) ||
    !Array.isArray(data.list) ||
    data.begin !== 0 ||
    !data.list.length ||
    data.list.length > 40000 ||
    data.list.length !== data.end ||
    data.end !== data.total
  )
    throw offline()
  const asOf = mainlandBatchTime(data, now)
  const duplicate = new Set<string>(),
    seen = new Set<string>()
  for (const row of data.list) {
    if (!Array.isArray(row) || typeof row[0] !== 'string') continue
    if (seen.has(row[0])) duplicate.add(row[0])
    seen.add(row[0])
  }
  const items: WorldItem[] = []
  let rejected = 0,
    other = 0,
    priced = 0
  const counts = new Map<string, number>()
  for (const row of data.list) {
    if (!Array.isArray(row) || row.length !== 16 || row[11] !== 'D') {
      rejected++
      continue
    }
    const category = product(venue, row)
    // Do not present repos (quoted as annualised returns), standard
    // collateral or unrecognised products as cash bonds.
    if (!category) {
      other++
      continue
    }
    const item = duplicate.has(row[0]) ? undefined : identity(row, venue, category, data.date, asOf)
    if (!item) {
      rejected++
      continue
    }
    if (item.quote) priced++
    counts.set(category, (counts.get(category) ?? 0) + 1)
    items.push(item)
  }
  if (!items.length) throw offline()
  const notes = [
    (venue === 'sh' ? '沪市' : '深市') +
      '债券快照采用北京时间的交易所批次时刻，每百元面额人民币报价。只读，不计入个人持仓。',
    [...counts].map(([category, count]) => category + ' ' + count + ' 项').join('，') + '。',
    '已核对上市日期及证券状态。' +
      priced +
      ' 项有报价，' +
      (items.length - priced) +
      ' 项仅列目录，零成交不沿用前收。',
  ]
  if (other) notes.push('另有 ' + other + ' 项回购、标准券或其他非目标品种未计入。')
  if (rejected) notes.push(rejected + ' 条重复或身份未核实的记录已跳过。')
  return {
    market: 'CN',
    items,
    asOf,
    source: '上交所 · 债券快照',
    expected: items.length + rejected,
    referenceBars: false,
    refreshSymbols: [],
    notes,
    partial: !!rejected,
  }
}

// Both the regular map and the standalone directory share the same verified
// exchange batch. The loader passes on only request, now and abort signal.
const period = (now: number) => {
  if (!Number.isFinite(now) || Math.abs(now) > 8e15) throw offline()
  const local = new Date(now + 8 * 3600000)
  const minutes = local.getUTCHours() * 60 + local.getUTCMinutes()
  return (
    local.toISOString().slice(0, 10) +
    (minutes < 555 ? '/before' : minutes < 900 ? '/trading' : '/close')
  )
}
function reader(venue: Venue) {
  const path = venue === 'sh' ? 'shb1/list/exchange/all' : 'sz1/list/exchange/bond'
  const select = new URLSearchParams({ select: extendedFields, begin: '0', end: '-1' })
  return dojoLoader(
    async (o) => {
      const started = Date.now()
      const data = await worldJson(o, new URL(mainlandFeed + path + '?' + select), {
        maxBytes: venue === 'sh' ? 8 * 1024 * 1024 : 512 * 1024,
        pace: 500,
      })
      o.signal?.throwIfAborted()
      return parseMainlandBonds(data, venue, await receivedTime(data, o, started))
    },
    15 * 60000,
    period,
  )
}
const readers = { sh: reader('sh'), sz: reader('sz') }
const clone = (item: WorldItem) => ({
  ...item,
  ...(item.quote ? { quote: { ...item.quote } } : {}),
})

export async function shanghaiBondBook(o: WorldOptions): Promise<WorldBook> {
  const book = await readers.sh(o)
  return { ...book, notes: [...book.notes], items: book.items.map(clone), refreshSymbols: [] }
}

export async function mainlandMapBonds(venue: Venue, o: WorldOptions) {
  const book = await readers[venue](o)
  return {
    items: book.items.filter((i) => i.category === convertible || !!i.quote).map(clone),
    partial: book.partial,
  }
}
