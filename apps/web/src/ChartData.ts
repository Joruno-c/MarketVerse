import { history, quotes, type HistoryRange } from '@marketverse/market-engine'
import type { Quote, RealPoint, AdjustedDaily } from '@marketverse/shared'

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

export function cachedHistory(path: string) {
  const entry = cache.get(path)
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

async function readHistory(path: string) {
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
  if (!response.ok) {
    throw new Error(typeof data?.error === 'string' ? data.error : '历史行情暂不可用')
  }
  const points = parsePoints(data?.points)
  const adjustedDaily = validatedAdjusted(path, data?.adjustedDaily, points)
  const previous = cache.get(path)?.adjustedDaily
  const ttl = path.startsWith('/api/history/CRYPTO/') ? 60_000 : 3600_000
  if (cache.size >= 64) cache.delete(cache.keys().next().value!)
  cache.set(path, { points, expires: Date.now() + ttl, adjustedDaily })
  if (adjustedDaily || previous) for (const listener of dailyListeners) listener()
  return points
}

/** Memory only. Concurrent requests share a promise, including Strict Mode's double mount. */
export function loadHistory(path: string): Promise<RealPoint[]> {
  const points = cachedHistory(path)
  if (points) return Promise.resolve(points)
  const running = inFlight.get(path)
  if (running) return running
  if (path.startsWith('/api/history/CRYPTO/')) nextCryptoRequest = Date.now() + 1200
  const next = readHistory(path).finally(() => inFlight.delete(path))
  inFlight.set(path, next)
  return next
}
