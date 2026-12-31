import type { Market, MarketStatus } from '@marketverse/shared'

export const MINUTE = 60_000
const DAY = MINUTE * 1440

// Only complete, announced years may supply open days. Keep the supporting
// notices beside the dates, so an update also advances the coverage warning.
const mainlandYears = {
  '2026': {
    version: 'CN-2026.1',
    notices: {
      上交所: 'https://www.sse.com.cn/disclosure/announcement/general/c/c_20251222_10802507.shtml',
      深交所: 'https://www.szse.cn/disclosure/notice/general/t20251222_618087.html',
      北交所: 'https://www.bse.cn/important_news/200027428.html',
    },
    holidays:
      '0101 0102 0216 0217 0218 0219 0220 0223 0406 0501 0504 0505 0619 0925 1001 1002 1005 1006 1007',
  },
  '2027': {
    version: 'CN-2027.1',
    notices: {
      上交所: 'https://www.sse.com.cn/disclosure/announcement/general/c/c_20261223_10841920.shtml',
      深交所: 'https://www.szse.cn/disclosure/notice/general/t20261223_624535.html',
      北交所: 'https://www.bse.cn/important_news/200030305.html',
    },
    holidays:
      '0101 0205 0208 0209 0210 0211 0212 0405 0503 0504 0505 0609 0915 1001 1004 1005 1006 1007',
  },
}
const [latestYear, latestCalendar] = Object.entries(mainlandYears).at(-1)!
const mainlandEnd = Date.UTC(Number(latestYear) + 1, 0, 1) - 8 * 60 * MINUTE
export const mainlandCalendar = {
  version: latestCalendar.version,
  through: latestYear + '-12-31',
  notices: latestCalendar.notices,
} as const

export function mainlandCalendarStatus(now: number) {
  if (now >= mainlandEnd) return 'expired'
  if (now >= mainlandEnd - 30 * DAY) return 'expiring'
  return 'current'
}

// Calendar references and refresh procedure in docs/ACTIVITY.md. Unknown years
// are not silently treated as regular trading days.
const closures: Record<Exclude<Market, 'CRYPTO'>, Record<string, string>> = {
  US: {
    '2026': '0101 0119 0216 0403 0525 0619 0703 0907 1126 1225',
    '2027': '0101 0118 0215 0326 0531 0618 0705 0906 1125 1224',
    '2028': '0117 0221 0414 0529 0619 0704 0904 1123 1225',
  },
  HK: {
    '2026': '0101 0217 0218 0219 0403 0406 0407 0501 0525 0619 0701 1001 1019 1225',
    '2027': '0101 0208 0209 0326 0329 0405 0513 0609 0701 0916 1001 1008 1227',
  },
  CN: Object.fromEntries(
    Object.entries(mainlandYears).map(([year, entry]) => [year, entry.holidays]),
  ),
}
const shortDays = {
  US: new Set(['2026-11-27', '2026-12-24', '2027-11-26', '2028-07-03', '2028-11-24']),
  HK: new Set(['2026-02-16', '2026-12-24', '2026-12-31', '2027-02-05', '2027-12-24', '2027-12-31']),
  CN: new Set<string>(),
}
const nyFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York',
  hour: '2-digit',
  hourCycle: 'h23',
})
function localOffset(market: Market, at: number) {
  if (market !== 'US') return market === 'CRYPTO' ? 0 : 8 * 60 * MINUTE
  // Use New York's actual offset on this date, including across DST changes.
  const delta = Number(nyFormatter.format(at)) - new Date(at).getUTCHours()
  return (delta > 0 ? delta - 24 : delta) * 60 * MINUTE
}
function dayKind(market: Market, date: string) {
  if (market === 'CRYPTO') return 'full'
  const closed = closures[market][date.slice(0, 4)]
  if (!closed) return 'unknown'
  const day = new Date(date).getUTCDay()
  if (day === 0 || day === 6 || closed.split(' ').includes(date.slice(5).replace('-', '')))
    return 'closed'
  return shortDays[market].has(date) ? 'short' : 'full'
}

type Window = readonly [
  start: number,
  end: number,
  phase: 'Open' | 'Auction' | 'Break' | 'Interval' | 'Random',
]

// Half-open ranges in exchange-local minutes. Both the activity engine and
// the clock use these boundaries. A clock is never proof of a fill or a halt.
const usRegular: Window[] = [[570, 960, 'Open']]
const usShort: Window[] = [[570, 780, 'Open']]
const hkShort: Window[] = [
  [540, 570, 'Auction'],
  [570, 720, 'Open'],
  [720, 728, 'Auction'],
  [728, 730, 'Random'],
]
const hkRegular: Window[] = [
  [540, 570, 'Auction'],
  [570, 720, 'Open'],
  [720, 780, 'Break'],
  [780, 960, 'Open'],
  [960, 968, 'Auction'],
  [968, 970, 'Random'],
]
const cnRegular: Window[] = [
  [555, 565, 'Auction'],
  [565, 570, 'Interval'],
  [570, 690, 'Open'],
  [690, 780, 'Break'],
  [780, 897, 'Open'],
  [897, 900, 'Auction'],
]

type StockMarket = Exclude<Market, 'CRYPTO'>
function windows(m: StockMarket, short: boolean) {
  return m === 'US'
    ? short
      ? usShort
      : usRegular
    : m === 'HK'
      ? short
        ? hkShort
        : hkRegular
      : cnRegular
}

function periodAt(blocks: Window[], minute: number) {
  for (const block of blocks) {
    if (minute < block[0]) break
    if (minute < block[1]) return block
  }
}

export function marketSession(market: Market, at: number): MarketStatus {
  if (!Number.isFinite(at) || Math.abs(at) > 8e15) return 'Unknown'
  if (market === 'CRYPTO') return 'Open'
  const local = at + localOffset(market, at)
  const kind = dayKind(market, new Date(local).toISOString().slice(0, 10))
  if (kind === 'unknown') return 'Unknown'
  if (kind === 'closed') return 'Closed'
  const m = Math.floor(local / MINUTE) % 1440
  const phase = periodAt(windows(market, kind === 'short'), m)?.[2]
  return phase === 'Random' ? 'Unknown' : !phase || phase === 'Interval' ? 'Closed' : phase
}

export type MarketClock = {
  date: string
  minute: number
  kind: 'full' | 'short' | 'closed' | 'unknown'
  phase: Window[2] | 'Before' | 'After' | 'Closed' | 'Unknown'
  // Scheduled transition on the displayed day, not a trade timestamp.
  until?: number
  // The next start of continuous trading. After the morning session
  // this can be the afternoon reopening on the same trading day.
  next?: { date: string; minute: number; at: number }
}

// Display-only. Do not infer a regular session in an unannounced year,
// when the device clock is invalid, or beyond a gap in calendar coverage.
export function marketClock(market: Market, at: number): MarketClock | undefined {
  if (!Number.isFinite(at) || Math.abs(at) > 8e15) return
  const local = at + localOffset(market, at)
  const date = new Date(local).toISOString().slice(0, 10)
  const minute = ((Math.floor(local / MINUTE) % 1440) + 1440) % 1440
  const kind = dayKind(market, date)
  const now = { date, minute }
  if (market === 'CRYPTO') return { ...now, kind: 'full', phase: 'Open' }
  if (kind === 'unknown') return { ...now, kind: 'unknown', phase: 'Unknown' }
  const periods = windows(market, kind === 'short')
  const block = kind === 'closed' ? undefined : periodAt(periods, minute)
  const phase: MarketClock['phase'] =
    kind === 'closed' ? 'Closed' : (block?.[2] ?? (minute < periods[0][0] ? 'Before' : 'After'))
  const clock: MarketClock = {
    ...now,
    kind,
    phase,
    until: block?.[1] ?? (phase === 'Before' ? periods[0][0] : undefined),
  }
  const midnight = Date.parse(date + 'T00:00:00Z')
  for (let day = 0; day <= 21; day++) {
    const start = midnight + day * DAY
    const nextDate = new Date(start).toISOString().slice(0, 10)
    const k = dayKind(market, nextDate)
    if (k === 'unknown') break
    if (k === 'closed') continue
    const open = windows(market, k === 'short').find(
      (p) => p[2] === 'Open' && (day > 0 || p[0] > minute),
    )
    if (!open) continue
    // The next trading day can have a different UTC offset (US DST).
    const nextAt = start + open[0] * MINUTE - localOffset(market, start + 12 * 60 * MINUTE)
    if (nextAt > at && marketSession(market, nextAt) === 'Open')
      clock.next = { date: nextDate, minute: open[0], at: nextAt }
    break
  }
  return clock
}

/** These markets open and close on the UTC day bearing the local trading date. */
export function tradingHours(m: Exclude<Market, 'CRYPTO'>, start: number) {
  const hour = 60 * MINUTE
  const morning = marketSession(m, start + (m === 'US' ? 15 : 2) * hour)
  if (morning !== 'Open') return morning
  const easternOpen = m === 'US' && marketSession(m, start + 13.5 * hour) === 'Open' ? 13.5 : 14.5
  const open = start + (m === 'US' ? easternOpen : 1.5) * hour
  const close =
    m === 'US'
      ? open + (marketSession(m, open + 4 * hour) === 'Open' ? 6.5 : 3.5) * hour
      : m === 'HK'
        ? start + (marketSession(m, start + 5 * hour) === 'Open' ? 8 : 4) * hour
        : start + 7 * hour
  return { start, open, close }
}

const memo = new Map<string, readonly number[]>()
/** Previous regular sessions at the exact local minute, latest first.
 * Half-days are trading sessions but not comparable to a full session. */
export function comparableStarts(market: Market, start: number): readonly number[] {
  const key = market + '/' + start
  const cached = memo.get(key)
  if (cached) return cached
  if (start % MINUTE !== 0 || marketSession(market, start) !== 'Open') return []
  const local = start + localOffset(market, start)
  const result: number[] = []
  if (dayKind(market, new Date(local).toISOString().slice(0, 10)) === 'full') {
    for (let i = 1; i <= 60 && result.length < 20; i++) {
      const past = local - DAY * i
      const kind = dayKind(market, new Date(past).toISOString().slice(0, 10))
      if (kind === 'unknown') break
      if (kind !== 'full') continue
      // All eligible US minutes fall after the local DST switch on trading days.
      result.push(past - localOffset(market, past))
    }
  }
  if (memo.size > 256) memo.clear()
  memo.set(key, Object.freeze(result))
  return result
}
