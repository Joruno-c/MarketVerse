import type { WorldItem } from '@marketverse/shared'
import { ProviderError } from '../../provider'
import { chinaCloseDay } from './asiaTushare'
import type { WorldOptions } from './types'
import { validIsin } from './usFinance'
import { parseDay, record, safeLabel, worldText } from './usTransport'

// The BSE listing page divides both integer fields by 10,000 for display.
// Retain the original shares. No security code or account leaves the machine.
const endpoint = 'https://www.bse.cn/nqxxController/nqxxCnzq.do'
const cooldown = 15 * 60_000
const bad = () => new ProviderError('offline')
const iso = (date: string) => date.slice(0, 4) + '-' + date.slice(4, 6) + '-' + date.slice(6)
const positive = (n: unknown): n is number =>
  typeof n === 'number' && Number.isSafeInteger(n) && n > 0
type Capital = { name: string; listed: string; isin: string; count: number; tradable: number }
type Batch = { day: string; at: number; ttl: number; data: Promise<Map<string, Capital>> }
const cache = new WeakMap<typeof fetch, Batch>()

// Treat the fixed envelope as text. Never evaluate a callback or executable payload.
export function readBsePage(raw: string, page: number, total?: number) {
  if (!raw.startsWith('null([') || !raw.endsWith('])')) throw bad()
  const result: unknown = JSON.parse(raw.slice(5, -1))
  if (!Array.isArray(result) || result.length !== 1 || !record(result[0])) throw bad()
  const part: Record<string, unknown> = result[0]
  const count = part.totalElements
  if (!positive(count) || count > 1000 || (total !== undefined && total !== count)) throw bad()
  const pages = Math.ceil(count / 20)
  if (
    part.number !== page ||
    page >= pages ||
    part.totalPages !== pages ||
    part.size !== 20 ||
    part.firstPage !== (page === 0) ||
    part.lastPage !== (page === pages - 1) ||
    !Array.isArray(part.content) ||
    part.numberOfElements !== part.content.length ||
    part.content.length !== Math.min(20, count - page * 20)
  )
    throw bad()
  return { count, pages, rows: part.content as unknown[] }
}

async function load(o: WorldOptions, day: string) {
  let last = '',
    pages = 1,
    total: number | undefined
  const isins = new Set<string>()
  const rows = new Map<string, Capital>()
  for (let page = 0; page < pages; page++) {
    o.signal?.throwIfAborted()
    const url = new URL(endpoint)
    url.search = new URLSearchParams({
      page: String(page),
      typejb: 'T',
      'xxfcbj[]': '2',
      xxzqdm: '',
      sortfield: 'xxzqdm',
      sorttype: 'asc',
    }).toString()
    const raw = await worldText(o, url, {
      maxBytes: 64 * 1024,
      pace: 1250,
      pauseOnForbidden: true,
      retryFloorMs: cooldown,
    })
    const batch = readBsePage(raw, page, total)
    total = batch.count
    pages = batch.pages
    for (const row of batch.rows) {
      if (!record(row)) throw bad()
      const {
        xxzqdm: code,
        xxzqjc: name,
        fxssrq: listed,
        xxisin: isin,
        xxzgb: count,
        xxfxsgb: tradable,
      } = row
      if (
        typeof code !== 'string' ||
        !/^92\d{4}$/.test(code) ||
        code <= last ||
        row.xxjsrq !== day ||
        row.xxzqjb !== 'T' ||
        row.xxfcbj !== '2' ||
        row.xxhbzl !== '00' ||
        typeof isin !== 'string' ||
        (isin && (!isin.startsWith('CN') || !validIsin(isin) || isins.has(isin)))
      )
        throw bad()
      last = code
      if (isin) isins.add(isin)
      // A suspended or malformed issue cannot contribute data for itself.
      if (
        row.xxtpbz !== 'F' ||
        row.xxzrzt !== 'N' ||
        row.xxzrlx !== '连续竞价' ||
        typeof name !== 'string' ||
        !name ||
        safeLabel(name, 80) !== name ||
        typeof listed !== 'string' ||
        !/^\d{8}$/.test(listed) ||
        listed !== row.xxgprq ||
        !parseDay(iso(listed), Date.parse(iso(day))) ||
        !positive(count) ||
        !positive(tradable) ||
        tradable > count
      )
        continue
      rows.set(code, { name, listed, isin, count, tradable })
    }
  }
  if (!rows.size) throw bad()
  return rows
}

export async function beijingCapital(o: WorldOptions, listings: ReadonlyMap<string, string>) {
  o.signal?.throwIfAborted()
  const day = chinaCloseDay(o.now)
  if (!day || o.tushareWorld || o.eastmoney || !listings.size)
    throw new ProviderError('unsupported')
  let entry = cache.get(o.request)
  if (!entry || entry.day !== day || o.now < entry.at || o.now - entry.at >= entry.ttl) {
    const batch: Batch = { day, at: o.now, ttl: 24 * 3600_000, data: load(o, day) }
    batch.data = batch.data.catch((error: unknown) => {
      if (o.signal?.aborted && cache.get(o.request) === batch) cache.delete(o.request)
      batch.ttl = cooldown
      o.signal?.throwIfAborted()
      throw error instanceof ProviderError ? error : bad()
    })
    cache.set(o.request, batch)
    entry = batch
  }
  const records = await entry.data
  const date = iso(day)
  // Commit only after the last page and after re-checking the current book.
  return (items: Map<string, WorldItem>, now: number) => {
    o.signal?.throwIfAborted()
    if (chinaCloseDay(now) !== day) return 0
    let attached = 0
    for (const [code, listed] of listings) {
      const item = items.get(code),
        record = records.get(code),
        q = item?.quote
      if (
        !record ||
        !item ||
        !q ||
        item.referenceShares ||
        item.bjArchive ||
        item.market !== 'CN' ||
        item.kind !== 'stock' ||
        item.exchange !== 'BSE' ||
        item.currency !== 'CNY' ||
        item.board !== '北交所' ||
        item.category !== '股票' ||
        item.symbol !== code + '.BJ' ||
        item.ref !== '0.' + code ||
        item.id !== 'BSE:stock:' + code + '.BJ:CNY' ||
        record.name !== item.name ||
        record.listed !== listed ||
        (item.isin && item.isin !== record.isin) ||
        q.id !== item.id ||
        q.mode !== 'delayed' ||
        q.source !== 'MoneyTree · 交易日参考价' ||
        q.timestamp !== date + 'T00:00:00.000Z' ||
        !Number.isFinite(q.price) ||
        q.price <= 0 ||
        !positive(q.volume) ||
        !q.turnover ||
        !Number.isFinite(q.turnover) ||
        q.turnover <= 0
      )
        continue
      items.set(code, {
        ...item,
        referenceShares: { source: 'BSE', date, count: record.count, tradable: record.tradable },
      })
      attached++
    }
    return attached
  }
}
