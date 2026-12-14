import { matchesInstrument, type WorldItem } from '@marketverse/shared'
import { marketSession, MINUTE } from '../../session'
import { dojoDates, type DojoRow } from './dojo'
import { listedDay } from './mainland'

type Venue = 'sh' | 'sz'
type Prior = {
  venue: Venue
  name: string
  listed: string
  price: number
  asOf: string
}

const day = 1440 * MINUTE
// The observed S-phase batches are only recognized from 09:00 to 09:15
// China time (01:00 to 01:15 UTC). Do not infer a session from last = 0.
function beforeAuction(ms: number) {
  const start = Math.floor(ms / day) * day
  return (
    ms >= start + 60 * MINUTE &&
    ms < start + 75 * MINUTE &&
    marketSession('CN', start + 120 * MINUTE) === 'Open'
  )
}

function normalize(name: string) {
  return name.normalize('NFKC').toUpperCase().replace(/\s+/g, '')
}

function candidate(venue: Venue, row: unknown[], date: number, asOf: string): Prior | undefined {
  const [code, name, , price] = row
  const sh = venue === 'sh'
  if (
    row.length !== 16 ||
    typeof code !== 'string' ||
    typeof name !== 'string' ||
    !name.trim() ||
    /[<>\p{Cc}\p{Cf}]/u.test(name) ||
    typeof row[13] !== 'string' ||
    !row[13].trim() ||
    /[<>\p{Cc}\p{Cf}]/u.test(row[13]) ||
    /^(?:XD|XR|DR)/.test(normalize(name)) ||
    /^(?:XD|XR|DR)/.test(normalize(row[13])) ||
    row[11] !== 'ES' ||
    row[15] !== (sh ? 'S 10    ' : 'S0     ') ||
    !(sh
      ? (/^60\d{4}$/.test(code) && row[12] === 'ASH') ||
        (/^68\d{4}$/.test(code) && row[12] === 'KSH')
      : (/^00\d{4}$/.test(code) && row[12] === '1') ||
        (/^30\d{4}$/.test(code) && row[12] === '3')) ||
    ![2, 4, 5, 6, 7, 8, 9, 10].every((k) => row[k] === 0) ||
    typeof price !== 'number' ||
    !Number.isFinite(price) ||
    price < 0.01 ||
    price >= 1e9 ||
    Math.abs(price * 100 - Math.round(price * 100)) > 1e-7
  )
    return
  const listed = listedDay(row[14], date)
  if (listed) return { venue, name: name.trim(), listed, price, asOf }
}

/** Short-lived evidence for one public directory load. The prev_close field
 * may be adjusted on ex-dates. Never place it on a quote, even transiently. */
export class MainlandPrevious {
  private readonly records = new Map<string, Prior>()
  private readonly seen = new Set<string>()

  observe(venue: Venue, date: number, asOf: string, rows: unknown[][]) {
    const stamp = Date.parse(asOf)
    if (
      !beforeAuction(stamp) ||
      new Date(stamp).toISOString() !== asOf ||
      Number(asOf.slice(0, 10).replaceAll('-', '')) !== date
    )
      return
    for (const row of rows) {
      if (!Array.isArray(row) || typeof row[0] !== 'string') continue
      const code = row[0]
      if (this.seen.has(code)) {
        this.records.delete(code)
        continue
      }
      this.seen.add(code)
      const entry = candidate(venue, row, date, asOf)
      if (entry) this.records.set(code, entry)
    }
  }

  apply(items: Map<string, WorldItem>, quotes: ReadonlyMap<string, DojoRow>, now: number) {
    if (!this.records.size || !beforeAuction(now)) return 0
    const date = dojoDates('CN', now)[0]
    if (!date) return 0
    let count = 0
    for (const [code, entry] of this.records) {
      const stamp = Date.parse(entry.asOf)
      if (stamp > now || now - stamp >= 5 * MINUTE || entry.listed > date) continue
      const sh = entry.venue === 'sh'
      const item = items.get(code)
      if (
        !item ||
        item.quote ||
        item.cnPrevious ||
        item.kind !== 'stock' ||
        item.market !== 'CN' ||
        item.currency !== 'CNY' ||
        item.category !== '股票' ||
        item.exchange !== (sh ? 'SSE' : 'SZSE') ||
        item.symbol !== code + (sh ? '.SH' : '.SZ') ||
        item.ref !== (sh ? '1.' : '0.') + code ||
        item.name !== entry.name ||
        !matchesInstrument({ ...item, kind: 'stock', currency: 'CNY' }) ||
        item.referenceShares?.source !== 'AlphaDojo' ||
        item.referenceShares.date !== date ||
        !Number.isSafeInteger(item.referenceShares.count) ||
        item.referenceShares.count < 1
      )
        continue
      const symbol = code + (sh ? '.SS' : '.SZ')
      const row = quotes.get(symbol)
      if (
        !row ||
        row.symbol !== symbol ||
        row.exchange !== (sh ? 'SH' : 'SZ') ||
        row.venue !== (sh ? 'Shanghai' : 'Shenzhen') ||
        row.kind !== 'stock' ||
        row.currency !== 'CNY' ||
        row.date !== date ||
        row.listed !== entry.listed ||
        row.name !== entry.name ||
        (item.isin && item.isin !== row.isin) ||
        row.totalShares !== item.referenceShares.count ||
        !row.volume ||
        !Number.isSafeInteger(row.volume) ||
        row.volume < 1 ||
        !row.amount ||
        !Number.isFinite(row.amount) ||
        row.amount <= 0 ||
        !Number.isFinite(row.price) ||
        row.price <= 0 ||
        Math.abs(entry.price - row.price) >= 1e-8
      )
        continue
      items.set(code, { ...item, cnPrevious: { date, price: entry.price, asOf: entry.asOf } })
      count++
    }
    return count
  }
}
