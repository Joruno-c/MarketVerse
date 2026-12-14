import type {
  WorldBatch,
  WorldItem,
  Quote,
  Instrument,
  DividendReminder,
} from '@marketverse/shared'
import { calendarListing } from '@marketverse/shared'
import { investable, quotes } from '@marketverse/market-engine'
import { sameInstrument } from '../world/assets'
import { combine, eventsPayload, publicBoard, type PanelState } from '../world/data'
import { eventBook, type EventBook } from '../world/marketEvents'

export const calendarMarkets = ['US', 'HK', 'CN'] as const
export type DiaryMarket = (typeof calendarMarkets)[number]
export type Holding = Pick<
  Quote,
  'id' | 'market' | 'symbol' | 'name' | 'currency' | 'kind' | 'exchange'
> & { isin?: string; saved?: boolean }
export function stockLabels(open: readonly { id: string }[], saved: readonly Instrument[] = []) {
  const catalogue = new Map<string, Holding>(quotes.map((item) => [item.id, item]))
  for (const item of saved) catalogue.set(item.id, { ...item, saved: true })
  return open.flatMap(({ id }) => {
    const q = catalogue.get(id)
    return q?.kind === 'stock' && q.market !== 'CRYPTO' ? [q] : []
  })
}

export type CalendarSnapshot = {
  market: DiaryMarket
  directory: ReadonlyMap<string, WorldItem>
  events: EventBook
  partial: boolean
}
export type CalendarRead =
  { status: 'loading' | 'failed' } | { status: 'ready'; data: CalendarSnapshot }
export type Readings = Partial<Record<DiaryMarket, CalendarRead>>

const pause = (signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    signal.throwIfAborted()
    function stop() {
      clearTimeout(timer)
      reject(signal.reason)
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', stop)
      resolve()
    }, 1200)
    signal.addEventListener('abort', stop, { once: true })
  })

// These readers accept market names and public cursors only. Never pass a
// portfolio, selected asset ID or search term to a network helper.
export async function calendarSnapshot(
  market: DiaryMarket,
  signal: AbortSignal,
): Promise<CalendarSnapshot> {
  let state: PanelState | undefined
  const deadline = performance.now() + 120000
  while (performance.now() < deadline) {
    signal.throwIfAborted()
    const batch: WorldBatch = await publicBoard(market, state?.status?.cursor ?? 0, signal)
    signal.throwIfAborted()
    if (
      batch.market !== market ||
      !Number.isSafeInteger(batch.cursor) ||
      batch.cursor < 0 ||
      (!state && !batch.reset) ||
      !Array.isArray(batch.items) ||
      typeof batch.loading !== 'boolean'
    )
      throw new Error('公开目录不完整')
    state = combine(state, batch)
    if (batch.loading) {
      await pause(signal)
      continue
    }
    if (!state.items.length || state.pending || batch.cursor < 1)
      throw new Error('缺少可供核对的证券目录')
    const raw = await eventsPayload(market, batch.cursor, signal)
    const events = await eventBook(raw, market, batch.cursor, state.lookup, signal)
    const directory = new Map<string, WorldItem>()
    for (const item of state.items) if (item.kind === 'stock') directory.set(item.id, item)
    return { market, events, directory, partial: !!batch.partial }
  }
  throw new Error('读取行情超时')
}

export type DateRow = {
  stock: Holding
  event: DividendReminder
  market: DiaryMarket
  today: string
}
export type MissingRow = { stock: Holding; reason: string }

export function joinCalendar(stocks: readonly Holding[], readings: Readings) {
  const all: DateRow[] = [],
    recent: DateRow[] = [],
    scheduled: DateRow[] = [],
    upcoming: DateRow[] = [],
    missing: MissingRow[] = []
  let matched = 0
  for (const stock of stocks) {
    const market = stock.market
    if (stock.kind !== 'stock' || market === 'CRYPTO') continue
    const snapshot = readings[market]
    if (!snapshot || snapshot.status !== 'ready' || snapshot.data.market !== market) {
      missing.push({
        stock,
        reason: snapshot?.status === 'loading' ? '正在查阅' : '该市场未能读取',
      })
      continue
    }
    const { events, directory } = snapshot.data
    const item = directory.get(stock.id)
    if (
      !item ||
      !investable(item) ||
      item.kind !== 'stock' ||
      !sameInstrument(stock, item) ||
      (stock.isin
        ? stock.isin !== item.isin
        : stock.saved && stock.name !== item.name && stock.name !== item.alias)
    ) {
      missing.push({ stock, reason: '证券身份未核实' })
      continue
    }
    if (!calendarListing(item, 'public')) {
      missing.push({ stock, reason: '不在日历覆盖范围' })
      continue
    }
    const calendar = events.latest.get(stock.id)?.calendar ?? events.scheduled.get(stock.id)
    if (
      !calendar ||
      calendar.id !== stock.id ||
      calendar.referenceDate !== item.referenceShares?.date
    ) {
      missing.push({ stock, reason: '本批未列可核实记录' })
      continue
    }
    matched++
    for (const event of calendar.scheduled ?? []) {
      if (event.exDate > events.asOf && event.exDate <= events.until)
        scheduled.push({ stock, event, market, today: events.asOf })
    }
    for (const event of calendar.reminders) {
      const row = { stock, event, market, today: events.asOf }
      all.push(row)
      if (event.exDate >= events.since && event.exDate <= events.asOf) recent.push(row)
      if (event.payDate && event.payDate >= events.asOf && event.payDate <= events.until)
        upcoming.push(row)
    }
  }
  const desc = (a: DateRow, b: DateRow) =>
    b.event.exDate.localeCompare(a.event.exDate) || a.stock.id.localeCompare(b.stock.id)
  all.sort(desc)
  recent.sort(desc)
  upcoming.sort((a, b) => a.event.payDate!.localeCompare(b.event.payDate!) || desc(a, b))
  scheduled.sort(
    (a, b) => a.event.exDate.localeCompare(b.event.exDate) || a.stock.id.localeCompare(b.stock.id),
  )
  return { all, upcoming, recent, scheduled, missing, matched }
}
