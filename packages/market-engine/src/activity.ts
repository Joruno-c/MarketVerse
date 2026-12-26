import type {
  ActivityInfo,
  ConnectionStatus,
  FieldQuality,
  MarketStatus,
  MinutePoint,
  MinuteSeries,
  MinuteWindow,
  Quote,
} from '@marketverse/shared'
import { hkLiveQuote } from './hkLiveIdentity'
import { dateOnly } from '@marketverse/shared'
import { comparableStarts, mainlandCalendarStatus, marketSession, MINUTE } from './session'
import { dailyActivity, dailyPeriod } from './activityView'

export type ActivityOptions = {
  /** UTC ms in both modes. Live feeds ignore all Demo overrides. */
  now?: number
  connection?: ConnectionStatus
  /** Exclude earlier raw-share bars after a locally confirmed split (local YYYY-MM-DD). */
  afterSplit?: string
  rvol?: number | null
  samples?: number
  missingPrice?: boolean
  marketStatus?: MarketStatus
}
type Observation = Pick<
  ActivityInfo,
  'volumeQuality' | 'volumeTime' | 'volume' | 'samples' | 'mean' | 'rvol' | 'activity' | 'reason'
>
const missing = (reason: string, volumeQuality: FieldQuality = 'Missing'): Observation => ({
  volumeQuality,
  samples: 0,
  reason,
})
function valid(value: number) {
  return Number.isFinite(value) && value >= 0
}
function validKey(p: MinutePoint) {
  return (
    p &&
    Number.isSafeInteger(p.start) &&
    p.start > 0 &&
    p.start < 8e15 &&
    p.start % MINUTE === 0 &&
    Number.isSafeInteger(p.revision ?? 0) &&
    (p.revision ?? 0) >= 0
  )
}
function validPoint(p: MinutePoint) {
  return validKey(p) && valid(p.volume) && p.volume <= 1e25
}
export function sameSeries(a: MinuteSeries, b: MinuteSeries) {
  return (
    a.id === b.id &&
    a.market === b.market &&
    a.unit === b.unit &&
    a.source === b.source &&
    a.coverage === b.coverage &&
    a.basis === b.basis
  )
}
export function activityScale(rvol: number) {
  if (!valid(rvol)) return undefined
  return Math.min(1, Math.log1p(rvol) / Math.log(6))
}
/** All points in a window use one series identity. The gateway checks it before
 * merging historical data, and the client checks again against the quote. */
export function relativeMinuteVolume(series: MinuteWindow, now: number): Observation {
  const { current, history, market, unit } = series
  if (
    !validPoint(current) ||
    !Number.isFinite(now) ||
    Math.abs(now) > 8e15 ||
    !Array.isArray(history) ||
    !['US', 'CN', 'HK', 'CRYPTO'].includes(market) ||
    [series.coverage, series.source, series.id, series.basis].some(
      (s) => typeof s !== 'string' || !s.trim(),
    ) ||
    unit !== (market === 'CRYPTO' ? 'base' : 'shares')
  )
    return missing('成交量、单位或调整口径无效', 'Invalid')
  const expected = Math.floor(now / MINUTE) * MINUTE - MINUTE
  if (current.start > expected) return missing('当前分钟尚未完成')
  const volumeTime = new Date(current.start).toISOString()
  if (current.start !== expected) return { ...missing('分钟样本已过期', 'Stale'), volumeTime }
  if (marketSession(market, now) !== 'Open' || marketSession(market, current.start) !== 'Open')
    return missing('没有完整的连续交易分钟')
  const allowed = new Set(comparableStarts(market, current.start))
  if (!allowed.size) return missing('无可比日历或半日市，暂停比较')
  const points = new Map<number, { volume: number; revision: number }>()
  for (const bar of history) {
    if (!validKey(bar) || !allowed.has(bar.start)) continue
    const old = points.get(bar.start)
    const revision = bar.revision ?? 0
    if (!old || revision > old.revision)
      points.set(bar.start, { volume: validPoint(bar) ? bar.volume : NaN, revision })
    else if (old.revision === revision && bar.volume !== old.volume) old.volume = NaN
  }
  const volumes = [...points.values()].map((p) => p.volume).filter(valid)
  const samples = volumes.length
  const mean = samples ? volumes.reduce((a, b) => a + b, 0) / samples : undefined
  const data: Observation = {
    volumeTime,
    volumeQuality: 'Fresh',
    volume: current.volume,
    samples,
    mean,
  }
  if (samples < 5) return { ...data, reason: '数据不足，至少需要 5 个有效样本' }
  if (!mean) return { ...data, reason: '可比分钟均量为零' }
  const rvol = current.volume / mean
  const activity = activityScale(rvol)
  if (activity === undefined || !Number.isFinite(mean))
    return { ...data, mean: undefined, volumeQuality: 'Invalid', reason: '成交量超出有效范围' }
  return { ...data, rvol, activity }
}

export function demoMinuteBasis(q: Pick<Quote, 'id' | 'market'>) {
  const key = Array.from(q.id).reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) >>> 0, 0)
  return { key, baseline: q.market === 'CRYPTO' ? 100 : 10000 * (1 + (key % 10)) }
}
function demoVolume(q: Quote, options: ActivityOptions, now: number): Observation {
  const target = options.rvol === undefined ? q.rvol : options.rvol
  if (target === null || Number.isNaN(target)) return missing('缺少完整分钟成交量')
  const samples = options.samples ?? 20
  if (!Number.isInteger(samples) || samples < 0 || samples > 20 || !valid(target))
    return missing('模拟参数无效', 'Invalid')
  const start = Math.floor(now / MINUTE) * MINUTE - MINUTE
  // Generate paired variations around the same deterministic baseline. A
  // price edit cannot influence volume, even indirectly through turnover.
  const { key, baseline } = demoMinuteBasis(q)
  const history = comparableStarts(q.market, start)
    .slice(0, samples)
    .map((minute, i) => ({
      start: minute,
      volume:
        baseline +
        (i === samples - 1 && samples % 2
          ? 0
          : ((i % 2 ? 1 : -1) * (1 + ((key + (i >> 1) * 19) % 40)) * baseline) / 100),
    }))
  return relativeMinuteVolume(
    {
      id: q.id,
      market: q.market,
      unit: q.market === 'CRYPTO' ? 'base' : 'shares',
      coverage: 'demo',
      source: q.source,
      basis: 'demo',
      current: { start, volume: baseline * target },
      history,
    },
    now,
  )
}
export function minuteSeries(
  q: Pick<Quote, 'market' | 'source' | 'id' | 'splitFactor'>,
): MinuteSeries {
  return {
    id: q.id,
    market: q.market,
    source: q.source,
    unit: q.market === 'CRYPTO' ? 'base' : 'shares',
    coverage:
      q.source === 'Kraken'
        ? 'Kraken:spot:ohlc1'
        : q.source === 'Finnhub'
          ? 'Finnhub:US:trades-v1'
          : q.source + ':1m',
    basis: q.splitFactor === undefined ? 'raw' : 'split:' + q.splitFactor,
  }
}
function liveVolume(q: Quote, now: number, afterSplit?: string): Observation {
  if (q.invalidMinute !== undefined) {
    if (q.invalidMinute < Math.floor(now / MINUTE) * MINUTE - MINUTE)
      return missing('分钟样本已过期', 'Stale')
    return missing('分钟成交量无效，已丢弃异常样本', 'Invalid')
  }
  if (!q.minutes) {
    if (q.market === 'CRYPTO' && (Number.isFinite(q.turnover24h) || Number.isFinite(q.volume)))
      return missing('尚无完整分钟量。滚动 24 小时数据不能用于同分钟比较。')
    return missing(q.mode === 'delayed' ? '此快照无分钟量' : '尚无完整分钟量')
  }
  if (
    !sameSeries(q.minutes, minuteSeries(q)) ||
    (q.splitFactor !== undefined && (!Number.isFinite(q.splitFactor) || q.splitFactor <= 0))
  )
    return missing('分钟数据的资产、来源、单位或拆股口径不一致', 'Invalid')
  if (afterSplit && q.market !== 'CRYPTO' && q.splitFactor === undefined) {
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(afterSplit) ||
      !Number.isFinite(Date.parse(afterSplit)) ||
      new Date(afterSplit).toISOString().slice(0, 10) !== afterSplit ||
      !Array.isArray(q.minutes.history)
    )
      return missing('拆股日期或样本无效', 'Invalid')
    // All regular sessions in these three markets fall on the same UTC date.
    const cutoff = Date.parse(afterSplit)
    if (!validPoint(q.minutes.current) || q.minutes.current.start < cutoff)
      return missing('成交量与拆股日期不匹配', 'Invalid')
    return relativeMinuteVolume(
      { ...q.minutes, history: q.minutes.history.filter((p) => p?.start >= cutoff) },
      now,
    )
  }
  return relativeMinuteVolume(q.minutes, now)
}
function quality(
  q: Quote,
  at: number,
  now: number,
  connection: ConnectionStatus,
  options: ActivityOptions,
  marketStatus: MarketStatus,
): FieldQuality {
  if ((q.mode === 'demo' && options.missingPrice) || Number.isNaN(q.price) || q.price == null)
    return 'Missing'
  if (
    !Number.isFinite(q.price) ||
    q.price <= 0 ||
    !Number.isFinite(at) ||
    !Number.isFinite(now) ||
    at > now + MINUTE ||
    (q.splitFactor !== undefined && (!Number.isFinite(q.splitFactor) || q.splitFactor <= 0))
  )
    return 'Invalid'
  if (connection !== 'Connected') return 'Stale'
  if (q.mode === 'demo') return 'Fresh'
  // If the only gap is the CN calendar, assess an explicitly timed quote
  // by age. An upstream Unknown or a daily label cannot use this fallback.
  if (
    marketStatus === 'Unknown' &&
    (q.market !== 'CN' ||
      mainlandCalendarStatus(now) !== 'expired' ||
      q.marketStatus !== undefined ||
      dateOnly(q.source) ||
      !/T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.test(q.timestamp) ||
      at > now)
  )
    return 'Stale'
  const hkClose = q.market === 'HK' && dailyPeriod(q) === 'close'
  const maxAge = q.mode === 'live' ? 180000 : hkClose ? 4 * 86400000 : 3600000
  if ((marketStatus === 'Open' || marketStatus === 'Unknown') && now - at > maxAge) return 'Stale'
  return 'Fresh'
}

export function activityFor(q: Quote, options: ActivityOptions = {}): ActivityInfo {
  const demo = q.mode === 'demo'
  const at = Date.parse(q.timestamp)
  const now = options.now ?? (demo ? at : Date.now())
  // Offline Asian cities share the global Demo timestamp for the price path.
  // Their separate minute samples use the most recent local trading afternoon.
  const localDemo = demo && options.now === undefined && (q.market === 'HK' || q.market === 'CN')
  const clock = localDemo ? now - 14 * 3600000 : now
  const marketStatus =
    (demo ? options.marketStatus : q.marketStatus) ?? marketSession(q.market, clock)
  const connection = options.connection ?? 'Connected'
  const crypto = q.market === 'CRYPTO'
  const venue = crypto
    ? (demo ? '模拟' : q.exchange) + ' ' + q.symbol + '/' + q.currency
    : demo
      ? q.exchange + ' 模拟'
      : q.source === 'Finnhub'
        ? 'Finnhub 美股成交推送'
        : hkLiveQuote(q)
          ? '港股港元柜台成交推送'
          : q.exchange + ' 股票快照'
  const observation = demo
    ? demoVolume(q, options, clock)
    : liveVolume(q, clock, options.afterSplit)
  if (connection !== 'Connected' || marketStatus !== 'Open') {
    observation.rvol = observation.activity = undefined
    if (observation.volumeQuality === 'Fresh') observation.volumeQuality = 'Stale'
    observation.reason =
      connection !== 'Connected' ? '连接中断，暂停成交活动' : '非连续交易时段或市场状态未知'
  }
  if (
    !demo &&
    q.market === 'CN' &&
    connection === 'Connected' &&
    mainlandCalendarStatus(now) === 'expired' &&
    marketSession('CN', now) === 'Unknown'
  )
    observation.reason = 'A 股交易日历未覆盖当前日期，暂停同分钟成交量比较'
  const priceQuality = quality(q, at, now, connection, options, marketStatus)
  const info: ActivityInfo = {
    mode: demo ? 'Demo' : q.mode === 'live' ? 'Live' : 'Delayed',
    marketStatus,
    connection,
    priceQuality,
    provider: q.source,
    coverage: venue + (localDemo ? ' · 当地时段' : ''),
    priceTime: Number.isFinite(at) && priceQuality !== 'Missing' ? q.timestamp : undefined,
    unit: crypto ? q.symbol : q.kind === 'etf' ? '份' : '股',
    ...observation,
  }
  if (!demo) info.daily = dailyActivity(q, info, now)
  return info
}
