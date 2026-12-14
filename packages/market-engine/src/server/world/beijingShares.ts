import { createHash } from 'node:crypto'
import type { WorldItem } from '@marketverse/shared'
import { ProviderError } from '../../provider'
import type { WorldOptions } from './types'

type Row = Record<string, unknown>
type Share = { close: number; count: number }
type Read = () => Promise<Row[]>

// Tushare daily_basic reports total_share in 10,000 shares, not lots.
// Convert the reported decimal exactly. Never round fractional shares or
// infer a missing count from price and market capitalization.
function units(value: unknown, digits: number) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return
  const [whole, fraction = ''] = String(value).split('.')
  if (!/^\d+$/.test(whole) || fraction.length > digits) return
  const count = Number(whole + fraction.padEnd(digits, '0'))
  return Number.isSafeInteger(count) && count > 0 ? count : undefined
}

// Presence of a second row is itself disqualifying, even if malformed.
function unique(rows: Row[]) {
  const result = new Map<string, Row | null>()
  for (const row of rows) {
    const symbol = row.ts_code
    if (typeof symbol !== 'string' || !/^92\d{4}\.BJ$/.test(symbol)) continue
    result.set(symbol, result.has(symbol) ? null : row)
  }
  return result
}

function parse(rows: Row[], day: string) {
  if (rows.length >= 6000) throw new ProviderError('offline')
  const result = new Map<string, Share>()
  for (const [symbol, row] of unique(rows)) {
    if (!row || row.trade_date !== day) continue
    const count = units(row.total_share, 4)
    const price = units(row.close, 2)
    const yuan = units(row.total_mv, 4)
    if (!count || !price || !yuan) continue
    // At four decimals of 万元 the reported total may be rounded to ¥1.
    // A disagreement of more than half that unit cannot be rounding.
    const diff = BigInt(price) * BigInt(count) - BigInt(yuan) * 100n
    if (diff < -50n || diff > 50n) continue
    result.set(symbol, { count, close: price / 100 })
  }
  return result
}

type Entry = { key: string; at: number; retryAfter?: number; value: Promise<Map<string, Share>> }
const cache = new WeakMap<typeof fetch, Entry>()

// Retain only the newest compact Beijing map per transport, partitioned
// by account and exchange date. No raw token, URL or all-market table.
async function readOnce(o: WorldOptions, day: string, read: Read) {
  const key = day + createHash('sha256').update(o.hk!.trim()).digest('hex')
  const old = cache.get(o.request)
  if (old && old.key === key && o.now >= old.at) {
    if (old.retryAfter === undefined) return old.value
    if (o.now < old.retryAfter) throw new ProviderError('offline')
  }
  const entry: Entry = { key, at: o.now, value: read().then((rows) => parse(rows, day)) }
  cache.set(o.request, entry)
  try {
    return await entry.value
  } catch (e) {
    entry.retryAfter = o.now + 15 * 60000
    throw e
  }
}

function matched(item: WorldItem, profile: Row, quote: Row, date: string) {
  const code = item.symbol.slice(0, 6),
    mark = item.quote
  if (
    item.kind !== 'stock' ||
    item.currency !== 'CNY' ||
    item.market !== 'CN' ||
    item.exchange !== 'BSE' ||
    item.id !== 'BSE:stock:' + item.symbol + ':CNY' ||
    item.board !== '北交所' ||
    item.category !== '股票' ||
    item.ref !== '0.' + code ||
    item.referenceShares ||
    profile.name !== item.name ||
    profile.symbol !== code ||
    profile.exchange !== 'BSE' ||
    profile.market !== '北交所' ||
    profile.curr_type !== 'CNY' ||
    profile.list_status !== 'L' ||
    !(profile.delist_date === null || profile.delist_date === '') ||
    typeof profile.list_date !== 'string' ||
    profile.list_date > date ||
    quote.trade_date !== date ||
    !mark ||
    mark.id !== item.id ||
    mark.mode !== 'delayed' ||
    mark.source !== 'Tushare · 北交所未复权收盘' ||
    mark.price !== quote.close ||
    mark.timestamp.slice(0, 10).replaceAll('-', '') !== date
  )
    return false
  const volume = units(quote.vol, 2)
  const open = units(quote.open, 2),
    high = units(quote.high, 2),
    low = units(quote.low, 2),
    close = units(quote.close, 2)
  if (
    !volume ||
    !open ||
    !low ||
    !high ||
    !close ||
    !units(quote.pre_close, 2) ||
    typeof quote.pre_close !== 'number' ||
    typeof quote.change !== 'number' ||
    typeof quote.pct_chg !== 'number' ||
    !(Math.abs(mark.price - quote.pre_close - quote.change) < 1e-7) ||
    !(Math.abs((mark.price / quote.pre_close - 1) * 100 - quote.pct_chg) <= 0.0051) ||
    typeof quote.amount !== 'number' ||
    !(quote.amount > 0 && quote.amount <= Number.MAX_SAFE_INTEGER / 1000)
  )
    return false
  // daily.vol is in lots, daily.amount in thousands of yuan. These fields
  // only corroborate a real trade, never change the public quote fields.
  const average = (quote.amount * 100000) / volume
  return (
    low <= open &&
    open <= high &&
    low <= close &&
    close <= high &&
    average >= low - 0.5 &&
    average <= high + 0.5
  )
}

/** Called only inside the opted-in Tushare Beijing feed. All three tables
 * are validated independently. Missing share data cannot erase prices. */
export async function beijingShareNote(
  o: WorldOptions,
  date: string,
  items: Map<string, WorldItem>,
  listing: Row[],
  daily: Row[],
  read: Read,
) {
  if (!o.tushareWorld || !o.tushareBJShares || o.eastmoney || !o.hk?.trim()) return
  o.signal?.throwIfAborted()
  const iso = date.slice(0, 4) + '-' + date.slice(4, 6) + '-' + date.slice(6)
  if (!(o.now >= Date.parse(iso + 'T17:00:00+08:00')))
    return '北交所总股本须等当日 17 时后核对，不沿用其他日期。'
  if (listing.length >= 6000 || daily.length >= 6000)
    return '北交所上游表达到行数上限，未读取总股本。'
  const profiles = unique(listing),
    quotes = unique(daily)
  const candidates = [...items.values()].filter((item) => {
    const profile = profiles.get(item.symbol),
      quote = quotes.get(item.symbol)
    return profile && quote && matched(item, profile, quote, date)
  })
  if (!candidates.length) return '北交所没有可核对的同日收盘，未读取总股本。'
  let count = 0
  try {
    const shares = await readOnce(o, date, read)
    o.signal?.throwIfAborted()
    for (const item of candidates) {
      const row = shares.get(item.symbol)
      if (!row || row.close !== item.quote?.price) continue
      item.referenceShares = { source: 'Tushare', date: iso, count: row.count }
      count++
    }
  } catch {
    o.signal?.throwIfAborted()
    return 'Tushare 北交所总股本暂不可用，请核实每日指标授权和额度。保留已核实收盘。'
  }
  return 'Tushare 北交所 ' + iso + ' 总股本核实 ' + count + ' 项，仅供查阅，不作换手率分母。'
}
