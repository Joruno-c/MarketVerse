import { history, quotes, type HistoryRange } from '@marketverse/market-engine'
import type { Quote, RealPoint, AdjustedDaily } from '@marketverse/shared'
import { hkVendorTag, type HkVendor } from './hkQuotes'

const spans = { '1D': 86400, '1W': 604800, '1M': 2592000, '3M': 7776000, '1Y': 31536000 }

export function demoPoints(q: Quote, range: HistoryRange): RealPoint[] {
  const values = history(q, range)
  const end = Date.parse(q.timestamp) / 1000
  const span = range === '1D' && q.market !== 'CRYPTO' ? 23400 : spans[range]
  return values.map((value, i) => ({
    time: Math.round(end - span * (1 - i / (values.length - 1))),
    value,
  }))
}

export function historyPath(q: Quote, range: HistoryRange) {
  if (q.mode === 'demo') throw new Error('模拟行情无需在线查询')
  return (
    '/api/history/' +
    q.market +
    '/' +
    encodeURIComponent(q.symbol) +
    '/' +
    (q.market === 'CRYPTO' ? range : '1Y')
  )
}

export function visiblePoints(points: RealPoint[], q: Quote, range: HistoryRange): RealPoint[] {
  if (q.mode === 'demo') throw new Error('模拟报价不可拼接至真实走势')
  const last = points.at(-1)
  if (!last) return []
  if (q.market !== 'CRYPTO') {
    // The stock endpoint only supplies daily closes. Never append an intraday last price.
    return points.filter((point) => point.time >= last.time - spans[range])
  }
  const time = Math.floor(Date.parse(q.timestamp) / 1000)
  if (
    !Number.isSafeInteger(time) ||
    time < last.time ||
    !Number.isFinite(q.price) ||
    q.price <= 0
  ) {
    return points
  }
  const fresh = points.filter((point) => point.time < time && point.time >= time - spans[range])
  return [...fresh, { time, value: q.price }]
}

type CacheEntry = { points: RealPoint[]; expires: number; adjustedDaily?: AdjustedDaily }
const cache = new Map<string, CacheEntry>()
const inFlight = new Map<string, Promise<RealPoint[]>>()
let nextCryptoRequest = 0
const dailyListeners = new Set<() => void>()

/** Register for already-requested chart responses only; never starts a request. */
export function observeAdjustedDaily(listener: () => void) {
  dailyListeners.add(listener)
  return () => {
    dailyListeners.delete(listener)
  }
}
export function withAdjustedDaily(q: Quote): Quote {
  if (q.mode !== 'delayed' || !q.source.startsWith('EODHD') || !['US', 'CN'].includes(q.market))
    return q
  const found = cache.get(historyPath(q, '1Y'))
  const adjusted =
    found && found.expires > Date.now() && found.adjustedDaily?.id === q.id
      ? found.adjustedDaily
      : undefined
  return adjusted === q.dailyAdjusted ? q : { ...q, dailyAdjusted: adjusted }
}

// The HTTP route stays vendor-neutral. Keep both cached and in-flight results
// isolated if a user changes the gateway's HK provider and reloads a quote.
function historyKey(path: string, vendor?: HkVendor) {
  return path.startsWith('/api/history/HK/') ? path + '#' + (vendor ?? 'tushare') : path
}

export function cachedHistory(path: string, vendor?: HkVendor) {
  const entry = cache.get(historyKey(path, vendor))
  return entry && entry.expires > Date.now() ? entry.points : undefined
}

// Leave room for the gateway's Kraken pacing. Unmounted charts cancel their own pending timer.
export function historyDelay(path: string) {
  if (!path.startsWith('/api/history/CRYPTO/') || cachedHistory(path) || inFlight.has(path))
    return 0
  return Math.max(0, nextCryptoRequest - Date.now())
}

function parsePoints(points: unknown): RealPoint[] {
  if (!Array.isArray(points) || points.length < 2 || points.length > 5000) {
    throw new Error('历史数据不足')
  }
  let last = 0
  const end = Date.now() / 1000 + 60
  for (const point of points) {
    if (
      !point ||
      !Number.isSafeInteger(point.time) ||
      point.time <= last ||
      point.time > end ||
      !Number.isFinite(point.value) ||
      point.value <= 0
    ) {
      throw new Error('历史数据格式异常')
    }
    last = point.time
  }
  return points
}

function validatedAdjusted(
  path: string,
  series: AdjustedDaily | undefined,
  raw: RealPoint[],
): AdjustedDaily | undefined {
  if (!series || series.basis !== 'splits-and-dividends' || series.source !== 'EODHD') return
  const listing = quotes.find((q) => q.id === series.id)
  if (
    !listing ||
    !['US', 'CN'].includes(listing.market) ||
    path !== '/api/history/' + listing.market + '/' + encodeURIComponent(listing.symbol) + '/1Y'
  )
    return
  try {
    const points = parsePoints(series.points)
    if (
      points.length < 6 ||
      points.length > 22 ||
      points.length > raw.length ||
      points.some(
        (point, i) => point.time % 86400 || point.time !== raw[raw.length - points.length + i].time,
      )
    )
      return
    return { id: listing.id, source: 'EODHD', basis: 'splits-and-dividends', points }
  } catch {
    // A malformed optional adjustment must not interfere with the raw chart.
    return
  }
}

async function readHistory(path: string, vendor?: HkVendor) {
  let response: Response
  let data
  try {
    response = await fetch(path, {
      headers: { 'X-MarketVerse': '1' },
      mode: 'same-origin',
      redirect: 'error',
      signal: AbortSignal.timeout(20000),
    })
    data = await response.json()
  } catch {
    throw new Error('无法连接本机行情网关')
  }
  const hk = path.startsWith('/api/history/HK/')
  if (hk && hkVendorTag(data?.hkVendor) !== (vendor ?? 'tushare'))
    throw new Error('港股来源已变化，请刷新股票行情后重试')
  if (!response.ok) {
    if (hk && data?.code === 'unconfigured')
      throw new Error(
        '请在本机检查 ' +
          (vendor === 'eodhd' ? 'EODHD_API_TOKEN' : 'TUSHARE_TOKEN') +
          ' 并重启服务',
      )
    if (hk) throw new Error(response.status === 429 ? '数据源限流，请稍后重试' : '港股日线暂不可用')
    throw new Error(typeof data?.error === 'string' ? data.error : '历史行情暂不可用')
  }
  const points = parsePoints(data?.points)
  if (hk && points.some((point) => point.time % 86400 !== 0))
    throw new Error('港股日线交易日格式异常')
  const key = historyKey(path, vendor)
  const adjustedDaily = validatedAdjusted(path, data?.adjustedDaily, points)
  const previous = cache.get(key)?.adjustedDaily
  const ttl = path.startsWith('/api/history/CRYPTO/') ? 60_000 : 3600_000
  if (cache.size >= 64) cache.delete(cache.keys().next().value!)
  cache.set(key, { points, expires: Date.now() + ttl, adjustedDaily })
  if (adjustedDaily || previous) for (const listener of dailyListeners) listener()
  return points
}

/** Memory only. Concurrent requests share a promise, including Strict Mode's double mount. */
export function loadHistory(path: string, vendor?: HkVendor): Promise<RealPoint[]> {
  const points = cachedHistory(path, vendor)
  if (points) return Promise.resolve(points)
  const key = historyKey(path, vendor)
  const running = inFlight.get(key)
  if (running) return running
  if (path.startsWith('/api/history/CRYPTO/')) nextCryptoRequest = Date.now() + 1200
  const next = readHistory(path, vendor).finally(() => inFlight.delete(key))
  inFlight.set(key, next)
  return next
}
