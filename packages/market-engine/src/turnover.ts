import type { ActivityInfo, CorporateData, IndicatorInfo, Quote } from '@marketverse/shared'
import { z } from 'zod'
import { quotes } from './demo'
import { shareTurnover } from './indicators'
import { marketSession, MINUTE } from './session'

type StockMarket = Exclude<Quote['market'], 'CRYPTO'>
type ShareUnit = '股' | '份'

export interface TurnoverSource {
  key: string
  date: string
  volume: number
  unit: ShareUnit
  period: string
  provider: string
  /** Only true if the provider documents the exact unit, not merely "volume". */
  unitConfirmed: boolean
}
export interface ShareCountEntry {
  key: string
  date: string
  unit: ShareUnit
  basis: 'float' | 'total'
  shares: number
  /** User checked the unit, same-day denominator, and split basis. */
  confirmed: boolean
}

const DAY = 1440 * MINUTE
const hour = 60 * MINUTE
const utcTime = z.iso.datetime()

/** Every regular session in these three markets opens and closes inside
 * the UTC day bearing the exchange-local trading date. */
function latestSession(m: StockMarket, now: number) {
  const day = Math.floor(now / DAY) * DAY
  for (let i = 0; i <= 16; i++) {
    const start = day - i * DAY
    const morning = marketSession(m, start + (m === 'US' ? 15 : 2) * hour)
    if (morning === 'Unknown') return
    if (morning !== 'Open') continue
    // NY is UTC−4 or UTC−5 on a trading day, depending on DST.
    const easternOpen = marketSession(m, start + 13.5 * hour) === 'Open' ? 13.5 : 14.5
    const open = start + (m === 'US' ? easternOpen : 1.5) * hour
    if (now < open) continue
    const close =
      m === 'US'
        ? open + (marketSession(m, open + 4 * hour) === 'Open' ? 6.5 : 3.5) * hour
        : m === 'HK'
          ? start + (marketSession(m, start + 5 * hour) === 'Open' ? 8 : 4) * hour
          : start + 7 * hour
    return { start, open, close }
  }
}
const catalogue = new Map(quotes.map((q) => [q.id, q]))
const publicTickers = new Set(['AAPL', 'AMZN', 'TSLA', 'VTI'])

/** Use one provider's same-response quantities. Current quote identity and
 * trading day must agree, but its volume is never mixed into the calculation. */
export function automaticTurnover(
  q: Quote,
  data: CorporateData | undefined,
  now = Date.now(),
): IndicatorInfo['turnover'] {
  if (
    !data ||
    !['delayed', 'live'].includes(q.mode) ||
    q.market === 'CRYPTO' ||
    !['stock', 'etf'].includes(q.kind) ||
    q.id !== data.id ||
    q.symbol !== data.symbol ||
    q.exchange !== data.exchange ||
    q.market !== data.market ||
    q.kind !== data.kind ||
    q.currency !== data.currency ||
    !Number.isFinite(q.price) ||
    q.price <= 0 ||
    !Number.isSafeInteger(now) ||
    now <= 0 ||
    now > 8e15 ||
    !utcTime.safeParse(q.timestamp).success ||
    !utcTime.safeParse(data.checkedAt).success
  )
    return
  const cap = data.capital
  const activity = cap?.activity
  const local =
    cap?.source.local === true &&
    cap.source.href === '' &&
    data.localFile === 'matched' &&
    cap.asOf === 'daily'
  if (
    !cap ||
    cap.precision !== undefined ||
    (!local && cap.asOf !== 'quote') ||
    !activity ||
    (!local && !['东方财富', '腾讯证券'].includes(cap.source.provider)) ||
    cap.unit !== (q.kind === 'etf' ? '份' : '股') ||
    !Number.isSafeInteger(cap.total) ||
    cap.total <= 0 ||
    !utcTime.safeParse(activity.timestamp).success
  )
    return
  const { timestamp, volume, denominator: basis, percentage, scale } = activity
  const shares = basis === 'total' ? cap.total : cap.float
  const expected =
    q.kind === 'etf' || (q.market === 'US' && cap.source.provider === '腾讯证券')
      ? 'total'
      : 'float'
  const expectedScale =
    q.market === 'CN' && !(cap.source.provider === '腾讯证券' && /^68[89]/.test(q.symbol)) ? 100 : 1
  if (
    (local
      ? !['total', 'float'].includes(basis) || (q.kind === 'etf' && basis !== 'total')
      : basis !== expected) ||
    scale !== (local ? 1 : expectedScale) ||
    !shares ||
    !Number.isSafeInteger(shares) ||
    shares <= 0 ||
    shares > cap.total ||
    !Number.isSafeInteger(volume) ||
    volume < 0 ||
    volume % scale !== 0
  )
    return
  const rate = shareTurnover(volume, shares)
  if (rate === undefined) return
  if (percentage === undefined) {
    if (!local && (q.kind !== 'etf' || q.market !== 'US' || cap.source.provider !== '腾讯证券'))
      return
  } else if (
    !Number.isFinite(percentage) ||
    percentage < 0 ||
    Math.abs(100 * rate - percentage) > 0.005001
  )
    return
  const session = latestSession(q.market, now)
  const at = Date.parse(timestamp),
    checked = Date.parse(data.checkedAt)
  if (
    !session ||
    (local && at !== session.close + (q.market === 'HK' ? 10 * MINUTE : 0)) ||
    at > now ||
    at > checked + MINUTE ||
    checked > now + MINUTE ||
    Date.parse(q.timestamp) > now + MINUTE ||
    at < session.open ||
    at > session.close + 2 * hour ||
    Math.min(session.close, now) - at > hour ||
    new Date(session.start).toISOString().slice(0, 10) !== cap.date ||
    q.timestamp.slice(0, 10) !== cap.date
  )
    return
  const period =
    cap.source.provider +
    ' · ' +
    cap.date +
    (local ? ' 日终' : ' ' + timestamp.slice(11, 16) + ' UTC 累计')
  return { period, basis, volume, shares, rate }
}

/** Delayed snapshots carry a daily cumulative quantity separately from
 * the optional last complete minute. Never use either as a substitute for the other. */
export function turnoverSource(
  q: Quote,
  info: ActivityInfo,
  now = Date.now(),
): TurnoverSource | undefined {
  if (
    q.market === 'CRYPTO' ||
    !['stock', 'etf'].includes(q.kind) ||
    q.mode !== 'delayed' ||
    info.mode !== 'Delayed' ||
    info.provider !== q.source ||
    info.priceTime !== q.timestamp ||
    info.connection !== 'Connected' ||
    info.priceQuality !== 'Fresh' ||
    info.volumeQuality === 'Invalid' ||
    info.volumeQuality === 'Stale' ||
    !['Open', 'Closed', 'Break'].includes(info.marketStatus) ||
    !Number.isSafeInteger(now) ||
    now < 0 ||
    now > 8e15 ||
    !Number.isSafeInteger(q.volume) ||
    q.volume < 0 ||
    !Number.isFinite(q.price) ||
    q.price <= 0 ||
    (q.splitFactor !== undefined && (!Number.isFinite(q.splitFactor) || q.splitFactor <= 0))
  )
    return
  const listing = catalogue.get(q.id)
  if (
    !listing ||
    listing.market !== q.market ||
    listing.kind !== q.kind ||
    listing.symbol !== q.symbol ||
    listing.exchange !== q.exchange ||
    listing.currency !== q.currency
  )
    return
  const hk = q.market === 'HK'
  const known = hk
    ? q.source === 'Tushare · 港股日终' && q.kind === 'stock'
    : q.source === 'EODHD · 延迟' ||
      (q.source === 'EODHD · 公开样本' && q.market === 'US' && publicTickers.has(q.symbol))
  if (
    !known ||
    marketSession(q.market, now) !== info.marketStatus ||
    (q.marketStatus !== undefined && q.marketStatus !== info.marketStatus) ||
    !utcTime.safeParse(q.timestamp).success
  )
    return
  const at = Date.parse(q.timestamp)
  if (!Number.isFinite(at) || at > now) return
  const session = latestSession(q.market, now)
  if (!session) return
  if (hk) {
    // hk_daily identifies a date using UTC midnight, never an actual trade time.
    if (at !== session.start || now < session.close) return
  } else {
    if (at < session.open || at > session.close + hour || Math.min(session.close, now) - at > hour)
      return
    if (
      q.market === 'CN' &&
      marketSession(q.market, at) === 'Break' &&
      at !== session.start + 3.5 * hour
    )
      return
  }
  const date = new Date(session.start).toISOString().slice(0, 10)
  const unit = q.kind === 'etf' ? '份' : '股'
  if (info.unit !== unit) return
  const key = JSON.stringify([q.id, q.market, q.source, q.mode, date, unit, q.splitFactor ?? 'raw'])
  const period =
    date + (hk ? ' 日终' : ' 截至 ' + new Date(at).toISOString().slice(11, 16) + ' UTC 累计')
  return { key, date, volume: q.volume, unit, period, provider: q.source, unitConfirmed: hk }
}

/** The entry contains a denominator only. A new snapshot of the same
 * session can revise the numerator without changing the confirmed share count. */
export function applyShareCount(
  q: Quote,
  info: ActivityInfo,
  entry: ShareCountEntry | undefined,
  now = Date.now(),
): IndicatorInfo['turnover'] {
  if (
    !entry ||
    entry.confirmed !== true ||
    !Number.isSafeInteger(entry.shares) ||
    entry.shares <= 0 ||
    !['total', 'float'].includes(entry.basis) ||
    (q.kind === 'etf' && entry.basis !== 'total')
  )
    return
  const source = turnoverSource(q, info, now)
  if (
    !source ||
    source.key !== entry.key ||
    source.date !== entry.date ||
    source.unit !== entry.unit
  )
    return
  const rate = shareTurnover(source.volume, entry.shares)
  if (rate === undefined) return
  return {
    period: source.period,
    basis: entry.basis,
    volume: source.volume,
    shares: entry.shares,
    rate,
  }
}
