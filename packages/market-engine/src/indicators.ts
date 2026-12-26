import { hkLiveQuote } from './hkLiveIdentity'
import type {
  ActivityInfo,
  IndicatorInfo,
  IndicatorOptions,
  MinuteBar,
  Quote,
} from '@marketverse/shared'
import { activityFor, minuteSeries, sameSeries, demoMinuteBasis } from './activity'
import { comparableStarts, marketSession, MINUTE } from './session'
import { quotes, tick } from './demo'

const DAY = 1440 * MINUTE
const minimumCloses = 6
export const indicatorMinutes = 15
const positive = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0
const nonnegative = (v: unknown): v is number => v === 0 || positive(v)
const iso = (time: number) => new Date(time).toISOString()
const day = (time: number) => iso(time).slice(0, 10)
const originals = new Map(quotes.map((q) => [q.id, q]))
const counts = new Map<string, number>()
function completedCount(market: Quote['market'], edge: number) {
  const key = market + '/' + edge
  const hit = counts.get(key)
  if (hit !== undefined) return hit
  let count = 0
  while (count < indicatorMinutes && marketSession(market, edge - (count + 1) * MINUTE) === 'Open')
    count++
  if (counts.size >= 128) counts.clear()
  counts.set(key, count)
  return count
}
function demoShift(q: Quote) {
  return q.market === 'HK' || q.market === 'CN' ? 14 * 3600_000 : 0
}

function sampleDeviation(values: number[]) {
  if (values.length < 2) return undefined
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length
  const s = Math.sqrt(values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / (values.length - 1))
  return Number.isFinite(s) ? s : undefined
}

/** Per-interval sample deviation of consecutive log returns. No annualisation. */
export function logVolatility(closes: readonly number[]) {
  if (closes.length < minimumCloses || !closes.every(positive)) return
  return sampleDeviation(closes.slice(1).map((p, i) => Math.log(p) - Math.log(closes[i])))
}

/** Use exact interval VWAP when supplied. Callers opt in to an explicitly
 * labelled close-weighted approximation for bars without trade-level prices. */
export function weightedPrice(bars: readonly MinuteBar[], useClose = false) {
  let volume = 0,
    amount = 0
  for (const bar of bars) {
    if (!nonnegative(bar.volume)) return
    if (!bar.volume) continue
    const price = useClose ? bar.close : bar.vwap
    if (!positive(price)) return
    volume += bar.volume
    amount += bar.volume * price
  }
  if (!positive(volume) || !positive(amount)) return
  const price = amount / volume
  return positive(price) ? price : undefined
}
export function shareTurnover(volume: number, shares: number) {
  if (!nonnegative(volume) || !positive(shares)) return
  const rate = volume / shares
  return nonnegative(rate) ? rate : undefined
}

function simulatedBars(
  q: Quote,
  info: ActivityInfo,
  options: IndicatorOptions,
  seed: number,
  edge: number,
): MinuteBar[] {
  const count = completedCount(q.market, edge)
  const basePct = q.sector === '稳定币' ? 0.01 : 0.04 + (seed % 90) / 100
  const original = originals.get(q.id)
  if (original && options.volatilityPct === undefined && options.vwapDeviationPct === undefined) {
    // Historical closes never move with the current, uncompleted tick.
    // Use the actual simulated ticks at each minute boundary after Demo starts.
    const origin = Date.parse(original.timestamp) - demoShift(original)
    const { baseline } = demoMinuteBasis(original)
    return Array.from({ length: count }, (_, i) => {
      const start = edge - (count - i) * MINUTE
      const step = (start + MINUTE - origin) / 1000
      const prior = step >= 0 && step <= 1e9 ? tick(original, step) : undefined
      const minute = Math.floor(start / MINUTE)
      const wave = Math.sin(minute * 1.79 + (seed % 701)) + 0.47 * Math.cos(minute * 0.77)
      const close = prior?.price ?? original.price * Math.exp((wave * basePct) / 100)
      const volume =
        i === count - 1
          ? info.volume
          : baseline * (prior?.rvol ?? original.rvol * (1 + 0.4 * Math.cos(minute * 1.23)))
      return { start, close: close / (q.splitFactor ?? 1), volume }
    })
  }
  // The lab synthesizes a window with the requested volatility and deviation
  // so changing one experiment control leaves the others independent.
  const sigma = (options.volatilityPct ?? basePct) / 100
  const offset = (options.vwapDeviationPct ?? ((seed % 601) - 300) / 100) / 100
  const rng = (i: number) =>
    Math.sin(i * 1.93 + (seed % 881)) + 0.42 * Math.cos(i * 2.13 + (Math.floor(edge / MINUTE) % 61))
  const returns = Array.from({ length: count - 1 }, (_, i) => rng(i))
  const std = sampleDeviation(returns) ?? 1
  const bars: MinuteBar[] = []
  let x = 0
  for (let i = 0; i < count; i++) {
    if (i) x += (returns[i - 1] * sigma) / std
    bars.push({
      start: edge - (count - i) * MINUTE,
      close: nonnegative(sigma) && sigma <= 1 ? Math.exp(x) : undefined,
      volume: i === count - 1 ? info.volume : 1000 + ((seed + i * 113) % 1700),
    })
  }
  // Scaling all closes shifts the weighted reference while preserving the
  // independently selected standard deviation of log returns.
  const weighted = weightedPrice(bars, true)
  if (weighted && Number.isFinite(offset) && offset > -1) {
    const scale = q.price / (1 + offset) / weighted
    for (const bar of bars) bar.close = bar.close! * scale
  }
  return bars
}

function dailyVolatility(q: Quote, now: number): IndicatorInfo['volatility'] {
  const series = q.dailyAdjusted
  if (
    !series ||
    q.mode !== 'delayed' ||
    !['CN', 'US'].includes(q.market) ||
    !q.source.startsWith('EODHD') ||
    series.id !== q.id ||
    series.source !== 'EODHD' ||
    series.basis !== 'splits-and-dividends' ||
    !Array.isArray(series.points) ||
    series.points.length > 367
  )
    return
  const closes = new Map<number, number>()
  let last = 0
  for (const item of series.points) {
    if (
      !item ||
      !Number.isSafeInteger(item.time) ||
      item.time % 86400 ||
      item.time <= last ||
      item.time * 1000 > now ||
      !positive(item.value)
    )
      return
    last = item.time
    closes.set(item.time * 1000, item.value)
  }
  // UTC midnight encodes a market date only. Probe the regular morning
  // session to skip closures, then insist on adjacent completed sessions.
  const today = Math.floor(now / DAY) * DAY
  const values: number[] = []
  let from = 0,
    to = 0
  for (let i = 0; i < 65 && values.length < 21; i++) {
    const date = today - i * DAY
    const morning = date + (q.market === 'US' ? 15 : 2) * 3600_000
    const session = marketSession(q.market, morning)
    if (session === 'Unknown') break
    if (
      session !== 'Open' ||
      (date === today && (now < morning || marketSession(q.market, now) !== 'Closed'))
    )
      continue
    const value = closes.get(date)
    if (!value || date > Date.parse(q.timestamp)) break
    to ||= date
    from = date
    values.push(value)
  }
  const value = logVolatility(values.reverse())
  if (value === undefined) return
  return {
    frequency: '日线 · 拆股及股息复权',
    window: values.length + ' 个交易日收盘价',
    samples: values.length - 1,
    value,
    from: day(from),
    to: day(to),
  }
}
function dailyTurnover(
  q: Quote,
  seed: number,
  options: IndicatorOptions,
  start: number,
): IndicatorInfo['turnover'] {
  const previous = comparableStarts(q.market, start)[0]
  if (!previous) return
  const shares = (1 + (seed % 75)) * 10_000_000
  const target = options.turnoverPct ?? (1 + (seed % 500)) / 100
  if (!nonnegative(target)) return
  const volume = Math.round((shares * target) / 100)
  const rate = shareTurnover(volume, shares)
  if (rate === undefined || !Number.isSafeInteger(volume)) return
  return { period: '模拟 · ' + day(previous) + ' 全天', basis: 'total', rate, volume, shares }
}

function recent(q: Quote, info: ActivityInfo, o: IndicatorOptions, seed: number, edge: number) {
  const demo = q.mode === 'demo'
  const current = q.recent
  if (
    !demo &&
    (!current ||
      q.mode !== 'live' ||
      !sameSeries(current, minuteSeries(q)) ||
      !(
        (q.source === 'Kraken' && q.market === 'CRYPTO') ||
        (q.source === 'Finnhub' && q.market === 'US') ||
        hkLiveQuote(q)
      ))
  )
    return []
  const bars = demo ? simulatedBars(q, info, o, seed, edge) : current!.bars
  if (!Array.isArray(bars) || bars.length > indicatorMinutes) return []
  const byTime = new Map<number, MinuteBar>()
  for (const bar of bars) {
    if (
      !bar ||
      !Number.isSafeInteger(bar.start) ||
      bar.start % MINUTE ||
      bar.start >= edge ||
      byTime.has(bar.start)
    )
      return []
    byTime.set(bar.start, bar)
  }
  const valid: MinuteBar[] = []
  const count = completedCount(q.market, edge)
  for (let i = 1; i <= count; i++) {
    const start = edge - i * MINUTE
    const b = byTime.get(start)
    if (!b) break
    valid.unshift(b)
  }
  return valid
}
function blocked(out: IndicatorInfo, reason: string): IndicatorInfo {
  return {
    ...out,
    volatilityReason: reason,
    vwapReason: reason,
    turnoverReason: out.turnoverReason ?? reason,
  }
}
function vwapValue(
  q: Quote,
  price: number,
  from: number,
  to: number,
  method: string,
  approximate = false,
): IndicatorInfo['vwap'] {
  const deviation = q.price / price - 1
  if (!positive(price) || !Number.isFinite(deviation) || deviation <= -1) return
  return { price, deviation, from: iso(from), to: iso(to), method, approximate }
}

/** Independent from rendering, ledger math and the price used to grow a tower. */
export function indicatorsFor(q: Quote, o: IndicatorOptions = {}): IndicatorInfo {
  const demo = q.mode === 'demo'
  const info = o.info ?? activityFor(q, { now: o.now, afterSplit: o.afterSplit })
  const now = o.now ?? (demo ? Date.parse(q.timestamp) - demoShift(q) : Date.now())
  const boundary = Math.floor(now / MINUTE) * MINUTE
  // The gateway waits two seconds for late trades. Allow for the browser's
  // polling interval, but always report the actual, earlier window endpoint.
  const settling =
    !demo &&
    q.mode === 'live' &&
    !q.minutes &&
    q.invalidMinute === undefined &&
    now - boundary < 4000 &&
    Array.isArray(q.recent?.bars) &&
    q.recent.bars.at(-1)?.start === boundary - 2 * MINUTE
  const edge = settling ? boundary - MINUTE : boundary
  const crypto = q.market === 'CRYPTO'
  const out: IndicatorInfo = {
    source: q.source,
    unit: crypto ? q.symbol : q.kind === 'etf' ? '份' : '股',
    turnoverReason: crypto
      ? '加密资产不适用股本换手率'
      : demo
        ? undefined
        : q.kind === 'etf'
          ? '缺少同期基金份额'
          : '缺少同期流通股本或总股本',
  }
  if (info.connection !== 'Connected') return blocked(out, '行情连接中断')
  if (
    !Number.isFinite(now) ||
    Math.abs(now) > 8e15 ||
    !Number.isFinite(Date.parse(q.timestamp)) ||
    (!demo &&
      (Date.parse(q.timestamp) > now + MINUTE ||
        info.priceQuality === 'Invalid' ||
        info.priceQuality === 'Missing')) ||
    !positive(q.price) ||
    !positive(q.splitFactor ?? 1)
  )
    return blocked(out, '价格、时间或拆股口径无效')
  if (
    !demo &&
    o.afterSplit &&
    !crypto &&
    (!/^\d{4}-\d{2}-\d{2}$/.test(o.afterSplit) ||
      !Number.isFinite(Date.parse(o.afterSplit)) ||
      day(Date.parse(o.afterSplit)) !== o.afterSplit ||
      day(edge - MINUTE) < o.afterSplit)
  )
    return blocked(out, '拆股日期与计算区间不一致')
  if (q.mode === 'delayed') {
    out.volatility = dailyVolatility(q, now)
    if (!out.volatility)
      out.volatilityReason =
        (q.market === 'US' || q.market === 'CN') && q.source.startsWith('EODHD')
          ? '等待图表加载最近连续复权日线'
          : '缺少可核实的复权日线'
    out.vwapReason = '日线快照无完整分钟或逐笔量价'
    return out
  }
  if (info.marketStatus !== 'Open' || marketSession(q.market, now) !== 'Open')
    return blocked(out, '非连续交易时段')
  if (info.priceQuality !== 'Fresh') return blocked(out, '价格缺失、无效或已过期')
  const seed = demo ? Array.from(q.id).reduce((s, c) => (31 * s + c.charCodeAt(0)) >>> 0, 31) : 0
  const bars = recent(q, info, o, seed, edge)
  const enough = bars.length >= minimumCloses
  const period = bars.length + ' 个完整分钟'
  const insufficient = '连续完整分钟不足（' + bars.length + ' / ' + minimumCloses + '）'
  const value = logVolatility(bars.map((b) => b.close ?? NaN))
  if (value !== undefined) {
    out.volatility = {
      frequency: '1 分钟',
      window: period,
      value,
      samples: bars.length - 1,
      from: iso(bars[0].start),
      to: iso(edge),
    }
  } else out.volatilityReason = enough ? '收盘价或波动率参数无效' : insufficient
  const validVolume =
    info.volumeQuality === 'Fresh' ||
    (!demo &&
      (q.source === 'Kraken' || settling) &&
      info.volumeQuality === 'Missing' &&
      q.invalidMinute === undefined &&
      enough)
  if (demo && !crypto) {
    if (validVolume) out.turnover = dailyTurnover(q, seed, o, edge - MINUTE)
    if (!out.turnover) out.turnoverReason = validVolume ? '换手参数或交易日无效' : '模拟成交量缺失'
  }
  const validOffset =
    !demo ||
    o.vwapDeviationPct === undefined ||
    (Number.isFinite(o.vwapDeviationPct) && o.vwapDeviationPct > -100)
  if (enough && validVolume && validOffset) {
    const price = weightedPrice(bars, demo)
    if (price !== undefined)
      out.vwap = vwapValue(
        q,
        price,
        bars[0].start,
        edge,
        period +
          ' · ' +
          (demo
            ? '模拟收盘价加权（近似）'
            : crypto
              ? 'Kraken 分钟 VWAP 加权'
              : hkLiveQuote(q)
                ? '港股港元柜台授权逐笔聚合'
                : 'Finnhub 授权逐笔聚合'),
        demo,
      )
  }
  if (
    !out.vwap &&
    !demo &&
    crypto &&
    q.source === 'Kraken' &&
    positive(q.vwap24h) &&
    positive(q.volume)
  ) {
    const end = Date.parse(q.timestamp)
    out.vwap = vwapValue(q, q.vwap24h, end - DAY, end, 'Kraken 近 24 小时成交均价')
  }
  if (!out.vwap)
    out.vwapReason = !validOffset
      ? '偏离参数无效'
      : !enough
        ? insufficient
        : !validVolume
          ? '完整分钟量不可用'
          : '成交量为零或缺少有效量价'
  return out
}
