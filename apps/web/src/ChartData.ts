import { history, quotes, type HistoryRange } from '@marketverse/market-engine'
import { expectedStockSession } from '@marketverse/market-engine/public'
import { gatewayRead, phoneBuild } from './phone/runtime'
import type {
  Quote,
  RealPoint,
  AdjustedDaily,
  WorldBar,
  PriceBar,
  StockSnapshot,
  WorldItem,
} from '@marketverse/shared'
import { hkVendorFor, hkVendorTag, type HkVendor } from './hkQuotes'

const nominal = 'AlphaDojo · 港股名义收市参考'
const partialDay = 'AShareAPI · 盘中日线（仅日期）'
const fullDay = 'AShareAPI · 交易日日线（仅日期）'
export function stockDayTag(source: string) {
  return source === partialDay ? '盘中参考' : source === fullDay ? '日线参考' : undefined
}

export function stockDaySource(source: string) {
  return stockDayTag(source) !== undefined
}

// Times are UTC midnights denoting exchange trading dates. Calendar gaps
// must never be inferred from the number of elapsed days (holidays, weekends).
export function stockHistoryStatus(
  market: Quote['market'],
  quote: Pick<Quote, 'source' | 'timestamp'>,
  points?: readonly Pick<RealPoint, 'time'>[],
) {
  const last = points?.at(-1)?.time
  if (market === 'CRYPTO' || !stockDaySource(quote.source) || !last || !Number.isSafeInteger(last))
    return
  const ms = last * 1000
  const stamp = Date.parse(quote.timestamp)
  if (!Number.isFinite(stamp) || ms > stamp || ms <= 0) return
  const partial = quote.source === partialDay
  const expected = partial ? expectedStockSession(market, stamp - 1) : undefined
  const previous = points?.at(-2)?.time
  const before = previous ? expectedStockSession(market, ms - 1) : undefined
  const separated = previous !== undefined && before?.day !== previous * 1000
  const missing = partial && (!expected || expected.day !== ms)
  if (!missing && !separated) return
  const date = (day: number) => new Date(day).toISOString().slice(0, 10)
  const gap = missing ? expected : before
  const detail = gap ? date(gap.day) + ' 收盘未核实' : '相邻交易日未核实'
  const note =
    '日线数据有缺口。' +
    detail +
    '，图表截至 ' +
    date(ms) +
    '。' +
    (partial ? '盘中参考单独显示。' : '') +
    (separated ? '末两点不能用于相邻交易日比较。' : '')
  return { note, separated }
}

// Single-symbol public responses already contain the series for this price.
// Keep them apart from any previous, independently sourced directory history.
function dayKey(q: Pick<Quote, 'id' | 'source' | 'timestamp' | 'price'>) {
  return 'stock-day/' + [q.id, q.source, q.timestamp, q.price].join('/')
}
const singleSource = new Set([
  '腾讯财经 · 美股延迟快照',
  '腾讯财经 · 港股延迟快照',
  'Finnhub · 逐笔成交',
  'Finnhub · 单股快照',
  'EODHD · 港股延迟快照',
])

// A detail quote overlays a directory entry on this device. Its history
// route would still resolve the underlying public entry, not the overlay.
export function worldHistoryNotice(q: Quote) {
  if (hkVendorFor(q) === 'live')
    return '港股推送没有配套的同源日线。可在分时图查看本次会话收到的港元成交。'
  if (!q.worldQuote || q.mode === 'demo' || q.market === 'CRYPTO') return
  if (q.source === nominal) return '名义收市参考价可能在成交区间外，不能用作成交价绘制分时或 K 线。'
  if (q.source === 'EODHD · 单股收盘') return '当前仅有一个交易日的收盘价，缺少同源分时和历史日线。'
  if (singleSource.has(q.source))
    return '当前报价没有配套的同源日线。可在分时图查看本次会话收到的报价。'
}

export function singleDayReference(q: Quote) {
  return (
    !!q.worldQuote &&
    q.mode !== 'demo' &&
    q.market !== 'CRYPTO' &&
    (q.source === nominal || q.source === 'EODHD · 单股收盘')
  )
}

const spans = { '1D': 86400, '1W': 604800, '1M': 2592000, '3M': 7776000, '1Y': 31536000 }

export function demoPoints(q: Quote, range: HistoryRange): RealPoint[] {
  const values = history(q, range)
  // The final simulated day must start from the same prior close used
  // by the quote card, the 1D path and the comparison chart.
  if (range === '1Y') values[values.length - 2] = q.price / (1 + q.change / 100)
  const end = Date.parse(q.timestamp) / 1000
  const span = range === '1D' && q.market !== 'CRYPTO' ? 23400 : spans[range]
  return values.map((value, i) => ({
    time: Math.round(end - span * (1 - i / (values.length - 1))),
    value,
  }))
}

export function historyPath(q: Quote, range: HistoryRange) {
  if (q.mode === 'demo') throw new Error('模拟行情无需在线查询')
  if (worldHistoryNotice(q)) return ''
  if (q.worldQuote && stockDaySource(q.source)) return dayKey(q)
  if (q.worldQuote && q.market !== 'CRYPTO')
    return '/api/world/' + q.market + '/history?mode=public&ids=' + encodeURIComponent(q.id)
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
  if (worldHistoryNotice(q)) return []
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

type CacheEntry = {
  points: RealPoint[]
  expires: number
  adjustedDaily?: AdjustedDaily
  bars?: ChartBar[]
}
const cache = new Map<string, CacheEntry>()
const inFlight = new Map<string, Promise<RealPoint[]>>()
const cryptoIntervals = { '1D': 300, '1W': 900, '1M': 3600, '3M': 14400, '1Y': 86400 }
const cryptoBoundaries = new WeakMap<RealPoint[], number>()
function intervalStart(range: HistoryRange, now: number) {
  const step = cryptoIntervals[range]
  return Math.floor(now / 1000 / step) * step
}

/** Preserve the gateway's interval boundary across cache hits and midnight.
 * Invalid or absent in-progress ticks must not remove a valid prior close. */
export function completedCrypto(points: RealPoint[], range: HistoryRange, now = Date.now()) {
  const boundary = cryptoBoundaries.get(points) ?? intervalStart(range, now)
  return points.filter((point) => point.time < boundary)
}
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
  if (vendor === 'live') return
  const entry = cache.get(historyKey(path, vendor))
  return entry && entry.expires > Date.now() ? entry.points : undefined
}

// Bind optional candles to this exact raw response, including HK vendor and
// TTL. A late render must not combine closes from one load with a later one.
export function cachedBars(path: string, points: RealPoint[], vendor?: HkVendor) {
  const entry = cache.get(historyKey(path, vendor))
  return entry && entry.points === points && entry.expires > Date.now() ? entry.bars : undefined
}

export function validatedBars(
  bars: unknown,
  points: RealPoint[],
  crypto: boolean,
): WorldBar[] | undefined {
  if (!Array.isArray(bars) || bars.length < 2 || bars.length > points.length || bars.length > 367)
    return
  const start = points.length - bars.length
  for (let i = 0; i < bars.length; i++) {
    const b = bars[i]
    if (
      !b ||
      b.time !== points[start + i].time ||
      b.time % 86400 ||
      b.close !== points[start + i].value ||
      ![b.open, b.high, b.low, b.close].every(
        (v) => Number.isFinite(v) && v > 0 && v <= Number.MAX_SAFE_INTEGER,
      ) ||
      b.low > Math.min(b.open, b.close) ||
      b.high < Math.max(b.open, b.close) ||
      !Number.isFinite(b.volume) ||
      b.volume < 0 ||
      (crypto
        ? b.volume > 1e25 || (i > 0 && b.time !== bars[i - 1].time + 86400)
        : !Number.isSafeInteger(b.volume))
    )
      return
  }
  return bars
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
  return points.map(({ time, value }) => ({ time, value }))
}

export type ChartBar = PriceBar & { volume?: number }

// This optional series belongs only to the stock snapshot. It cannot widen
// the volume-bearing contract of provider histories, live minutes or ledgers.
function stockCandles(
  market: WorldItem['market'],
  history: StockSnapshot['history'],
  points: RealPoint[],
): ChartBar[] | undefined {
  const quantities = market === 'CN' ? validatedBars(history.bars, points, false) : undefined
  const known = quantities?.every((b) => b.volume > 0 && b.high < 1e9) ? quantities : undefined
  const prices = history.priceBars
  if (
    !Array.isArray(prices) ||
    prices.length < 2 ||
    prices.length > points.length ||
    prices.length <= (known?.length ?? 0)
  )
    return known
  const result: ChartBar[] = []
  for (let i = 0; i < prices.length; i++) {
    const bar = prices[i]
    const point = points[points.length - prices.length + i]
    if (
      !bar ||
      typeof bar !== 'object' ||
      Array.isArray(bar) ||
      'volume' in bar ||
      bar.time !== point.time ||
      bar.close !== point.value ||
      ![bar.open, bar.low, bar.high, bar.close].every(
        (v) => Number.isFinite(v) && v > 0 && v < 1e9,
      ) ||
      bar.high < Math.max(bar.open, bar.close) ||
      bar.low > Math.min(bar.open, bar.close)
    )
      return known
    const { time, open, high, low, close } = bar
    const withVolume = known?.[i + known.length - prices.length]
    if (
      withVolume &&
      (withVolume.time !== time ||
        withVolume.open !== open ||
        withVolume.high !== high ||
        withVolume.low !== low ||
        withVolume.close !== close)
    )
      return known
    result.push(withVolume ?? { time, open, high, low, close })
  }
  return result
}

function matchesStockDays(item: WorldItem, { quote, history, day }: StockSnapshot) {
  return (
    !!quote &&
    item.id === quote.id &&
    item.kind === 'stock' &&
    item.market !== 'CRYPTO' &&
    quote.mode === 'delayed' &&
    stockDaySource(quote.source) &&
    quote.timestamp === day + 'T00:00:00.000Z' &&
    history?.daily === true &&
    history.source === 'AShareAPI · 日线（复权口径未列）'
  )
}

export function stockChartSeries(item: WorldItem, result: StockSnapshot) {
  if (!matchesStockDays(item, result)) return
  const { quote, history } = result
  try {
    const points = parsePoints(history.points)
    const last = points[points.length - 1]
    const end = Date.parse(quote.timestamp) / 1000
    if (
      !Number.isFinite(end) ||
      points.length > 30 ||
      points.some((p) => p.time % 86400 !== 0 || p.value >= 1e9) ||
      (quote.source === partialDay
        ? last.time >= end
        : last.time !== end || last.value !== quote.price)
    )
      return
    return { points, bars: stockCandles(item.market, history, points) }
  } catch {
    // A valid latest price is still usable when optional history is invalid.
    return
  }
}

export function rememberStockDays(item: WorldItem, result: StockSnapshot) {
  if (!matchesStockDays(item, result)) return
  const key = dayKey(result.quote)
  cache.delete(key)
  const series = stockChartSeries(item, result)
  if (!series) return
  if (cache.size >= 64) cache.delete(cache.keys().next().value!)
  cache.set(key, { ...series, expires: Date.now() + 15 * 60000 })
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
  const requestedAt = Date.now()
  try {
    response = await gatewayRead(path, {
      headers: { 'X-MarketVerse': '1' },
      mode: 'same-origin',
      redirect: 'error',
      signal: AbortSignal.timeout(path.startsWith('/api/world/') ? 90_000 : 20000),
    })
    data = await response.json()
  } catch {
    throw new Error(phoneBuild ? '手机未能取得这段走势，请重新查报价' : '无法连接本机行情网关')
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
  if (path.startsWith('/api/history/CRYPTO/')) {
    const range = path.split('/').at(-1) as HistoryRange
    const step = cryptoIntervals[range]
    const local = intervalStart(range, requestedAt)
    const boundary = data?.closedBefore
    if (
      boundary !== undefined &&
      (!Number.isSafeInteger(boundary) || boundary % step || Math.abs(local - boundary) > step)
    )
      throw new Error('加密行情的区间边界无效')
    // Old gateways do not include the boundary. Conservatively exclude the
    // interval in progress at the moment this browser sent its request.
    cryptoBoundaries.set(points, boundary === undefined ? local : Math.min(boundary, local))
  }
  if (hk && points.some((point) => point.time % 86400 !== 0))
    throw new Error('港股日线交易日格式异常')
  const key = historyKey(path, vendor)
  const adjustedDaily = validatedAdjusted(path, data?.adjustedDaily, points)
  const bars =
    path.endsWith('/1Y') || (path.startsWith('/api/world/') && data?.daily === true)
      ? validatedBars(data?.bars, points, path.startsWith('/api/history/CRYPTO/'))
      : undefined
  const previous = cache.get(key)?.adjustedDaily
  const ttl = phoneBuild || path.startsWith('/api/history/CRYPTO/') ? 60_000 : 3600_000
  if (cache.size >= 64) cache.delete(cache.keys().next().value!)
  cache.set(key, { points, expires: Date.now() + ttl, adjustedDaily, bars })
  if (adjustedDaily || previous) for (const listener of dailyListeners) listener()
  return points
}

/** Memory only. Concurrent requests share a promise, including Strict Mode's double mount. */
export function loadHistory(path: string, vendor?: HkVendor): Promise<RealPoint[]> {
  if (!path || vendor === 'live') return Promise.reject(new Error('当前报价没有配套的同源日线'))
  const points = cachedHistory(path, vendor)
  if (points) return Promise.resolve(points)
  if (path.startsWith('stock-day/')) return Promise.reject(new Error('请重新查报价以核对配套日线'))
  const key = historyKey(path, vendor)
  const running = inFlight.get(key)
  if (running) return running
  if (path.startsWith('/api/history/CRYPTO/')) nextCryptoRequest = Date.now() + 1200
  const next = readHistory(path, vendor).finally(() => inFlight.delete(key))
  inFlight.set(key, next)
  return next
}
