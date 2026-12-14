import type { Market, MarketStatus } from '@marketverse/shared'

export const MINUTE = 60_000
const DAY = MINUTE * 1440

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
  CN: {
    '2026':
      '0101 0102 0216 0217 0218 0219 0220 0223 0406 0501 0504 0505 0619 0925 1001 1002 1005 1006 1007',
  },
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

export function marketSession(market: Market, at: number): MarketStatus {
  if (!Number.isFinite(at) || Math.abs(at) > 8e15) return 'Unknown'
  if (market === 'CRYPTO') return 'Open'
  const local = at + localOffset(market, at)
  const kind = dayKind(market, new Date(local).toISOString().slice(0, 10))
  if (kind === 'unknown') return 'Unknown'
  if (kind === 'closed') return 'Closed'
  const m = Math.floor(local / MINUTE) % 1440
  if (market === 'US') return m >= 570 && m < (kind === 'short' ? 780 : 960) ? 'Open' : 'Closed'
  if (market === 'HK') {
    if (m >= 540 && m < 570) return 'Auction'
    const end = kind === 'short' ? 720 : 960
    if (m >= end && m < end + 8) return 'Auction'
    if (m >= end + 8 && m < end + 10) return 'Unknown' // random close
    if (m < 570 || m >= end) return 'Closed'
    if (m >= 720 && m < 780) return 'Break'
    return 'Open'
  }
  if ((m >= 555 && m < 565) || (m >= 897 && m < 900)) return 'Auction'
  if (m >= 690 && m < 780) return 'Break'
  return m >= 570 && m < 897 ? 'Open' : 'Closed'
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
