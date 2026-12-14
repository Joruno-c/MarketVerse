import {
  calendarListing,
  type Market,
  type WorldItem,
  type DividendCalendar,
  type DividendReminder,
} from '@marketverse/shared'
import { validateCalendar } from './dividendCalendar'
import { z } from 'zod'
const eastern = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/New_York' })
const payload = z
  .object({ cursor: z.int().positive(), rows: z.array(z.unknown()).min(1).max(20000) })
  .strict()
const day = (date: string, n: number) =>
  new Date(Date.parse(date) + n * 86400000).toISOString().slice(0, 10)
export type EventFilter =
  | 'events'
  | 'recentEx'
  | 'upcomingEx'
  | 'upcomingPay'
  | 'grossCash'
  | 'reportedCash'
  | 'withShares'
  | 'specialCash'
  | 'scripChoice'
export function eventFilter(filter: string): filter is EventFilter {
  return (
    filter === 'events' ||
    filter === 'upcomingEx' ||
    filter === 'upcomingPay' ||
    filter === 'recentEx' ||
    filter === 'reportedCash' ||
    filter === 'specialCash' ||
    filter === 'scripChoice' ||
    filter === 'withShares' ||
    filter === 'grossCash'
  )
}
export type EventRecord = {
  calendar: DividendCalendar
  latest: DividendReminder
  upcoming?: DividendReminder
  recent: boolean
  reported?: DividendReminder
  distribution?: DividendReminder
  special?: DividendReminder
  scrip?: DividendReminder
  gross?: DividendReminder
}
export type EventBook = {
  asOf: string
  since: string
  until: string
  latest: ReadonlyMap<string, EventRecord>
  scheduled: ReadonlyMap<string, DividendCalendar>
  total: number
  recent: number
  upcoming: number
  reported: number
  distribution: number
  special: number
  scrip: number
  gross: number
}
export function shownEvent(book: EventBook | undefined, id: string, filter: EventFilter) {
  if (filter === 'upcomingEx') return book?.scheduled.get(id)?.scheduled?.[0]
  const row = book?.latest.get(id)
  if (!row) return
  if (filter === 'recentEx') return row.recent ? row.latest : undefined
  if (filter === 'upcomingPay') return row.upcoming
  if (filter === 'reportedCash') return row.reported
  if (filter === 'specialCash') return row.special
  if (filter === 'scripChoice') return row.scrip
  if (filter === 'withShares') return row.distribution
  if (filter === 'grossCash') return row.gross
  return row.latest
}
export function marketDay(market: Market, now: number) {
  return market === 'US'
    ? eastern.format(now)
    : new Date(now + 8 * 3600000).toISOString().slice(0, 10)
}
export async function eventBook(
  raw: unknown,
  market: Market,
  cursor: number,
  lookup: ReadonlyMap<string, WorldItem>,
  signal: AbortSignal,
  now = Date.now(),
): Promise<EventBook> {
  signal.throwIfAborted()
  const parsed = payload.safeParse(raw)
  const failed = '日历与市场目录不一致，请刷新市场目录后重试。'
  if (!parsed.success || market === 'CRYPTO' || parsed.data.cursor !== cursor)
    throw new Error(failed)
  const asOf = marketDay(market, now),
    since = day(asOf, -29),
    until = day(asOf, 30)
  const latest = new Map<string, EventRecord>()
  const scheduled = new Map<string, DividendCalendar>()
  let checkedAt: string | undefined,
    total = 0,
    recent = 0,
    upcoming = 0,
    reported = 0,
    distribution = 0,
    special = 0,
    scrip = 0,
    gross = 0
  let start = performance.now()
  const symbols = new Set<string>()
  const pause = async () => {
    await new Promise((resolve) => setTimeout(resolve, 0))
    signal.throwIfAborted()
    start = performance.now()
  }
  for (const item of lookup.values()) {
    if (performance.now() - start > 9) await pause()
    if (item.market !== market || !item.referenceShares || !calendarListing(item, 'public'))
      continue
    if (symbols.has(item.symbol)) throw new Error(failed)
    symbols.add(item.symbol)
  }
  for (const record of parsed.data.rows) {
    // Keep the UI responsive on lower-end systems even for thousands of issuers.
    if (performance.now() - start > 9) await pause()
    signal.throwIfAborted()
    const id =
      record && typeof record === 'object' && 'id' in record && typeof record.id === 'string'
        ? record.id
        : ''
    const item = lookup.get(id)
    if (
      !item ||
      item.id !== id ||
      item.market !== market ||
      latest.has(id) ||
      scheduled.has(id) ||
      !item.referenceShares ||
      !calendarListing(item, 'public')
    )
      throw new Error(failed)
    const calendar = validateCalendar(record, id, item.referenceShares.date, now)
    if (
      (!calendar.reminders.length && !calendar.scheduled?.length) ||
      (checkedAt && checkedAt !== calendar.checkedAt)
    )
      throw new Error(failed)
    checkedAt = calendar.checkedAt
    if (calendar.scheduled?.length) scheduled.set(id, calendar)
    const events = calendar.reminders
    if (!events.length) continue
    const soon = events
      .filter((e) => e.payDate && e.payDate > asOf && e.payDate <= until)
      .sort((a, b) => a.payDate!.localeCompare(b.payDate!))[0]
    const cash = events.find((e) => e.perUnit && e.currency === 'CNY')
    const amount = events.find((e) => e.reported)
    const mixed = events.find((e) => e.sharesPerTen)
    const extra = events.find((e) => e.specialOnly || e.reported?.additionalSpecial)
    const optional = events.find((e) => e.reported?.scripOptional)
    if (extra) special++
    if (optional) scrip++
    if (amount) reported++
    if (mixed) distribution++
    const last = events[0]
    if (last.exDate >= since) recent++
    if (soon) upcoming++
    if (cash) gross++
    total += events.length
    latest.set(id, {
      calendar,
      latest: last,
      recent: last.exDate >= since,
      upcoming: soon,
      gross: cash,
      reported: amount,
      distribution: mixed,
      special: extra,
      scrip: optional,
    })
  }
  return {
    asOf,
    since,
    until,
    latest,
    scheduled,
    total,
    recent,
    upcoming,
    gross,
    reported,
    distribution,
    special,
    scrip,
  }
}
