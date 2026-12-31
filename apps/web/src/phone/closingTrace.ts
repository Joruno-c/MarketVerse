import { expectedStockSession } from '@marketverse/market-engine/public'
import type { Quote, RealPoint } from '@marketverse/shared'
import { stockDaySource } from '../ChartData'

type Input = Pick<Quote, 'price' | 'market' | 'mode' | 'timestamp' | 'source' | 'worldQuote'>
const day = 86400
const valid = (x: number) => Number.isFinite(x) && x > 0

// The detail panel already has a daily series keyed to this exact snapshot.
// Keep just its final run of adjacent, completed sessions. No live tick or
// guessed earlier price is appended and this function never reads a feed.
export function closingTrace(q: Input, daily: readonly RealPoint[]) {
  const end = daily.at(-1)
  const demo = q.mode === 'demo'
  const stamp = Date.parse(q.timestamp)
  if (
    !end ||
    !valid(q.price) ||
    end.value !== q.price ||
    !Number.isFinite(stamp) ||
    end.time !== Math.floor(stamp / (day * 1000)) * day
  )
    return
  if (
    !demo &&
    (!q.worldQuote ||
      q.mode !== 'delayed' ||
      !stockDaySource(q.source) ||
      q.source.includes('盘中') ||
      q.market === 'CRYPTO' ||
      stamp !== end.time * 1000)
  )
    return
  const segment: RealPoint[] = []
  for (let i = daily.length - 1; i >= 0 && segment.length < 20; i--) {
    const p = daily[i]
    if (!valid(p.value) || !Number.isSafeInteger(p.time) || p.time <= 0 || p.time % day !== 0) break
    const later = segment.at(-1)
    if (later && later.time <= p.time) break
    if (!demo) {
      if (q.market === 'CRYPTO') return
      const lookup = later ? later.time * 1000 - 1 : (p.time + day) * 1000 - 1
      const before = expectedStockSession(q.market, lookup)
      if (!before || before.partial || before.day !== p.time * 1000) break
    }
    segment.push(p)
  }
  if (segment.length < 5) return
  segment.reverse()
  const values = segment.map((p) => p.value)
  const low = Math.min(...values),
    high = Math.max(...values)
  // Neutral, linear scale with a floor so sub-basis-point variation does
  // not turn a stable instrument into a dramatic peak-to-trough move.
  const span = Math.max(high - low, high * 0.004, Number.EPSILON)
  const y = (value: number) =>
    Number((10 - ((value - low - (high - low) / 2) / span) * 14).toFixed(2))
  return {
    count: segment.length,
    first: segment[0],
    last: end,
    baseline: y(values[0]),
    endpoint: y(end.value),
    points: values
      .map((v, i) => (2 + (76 * i) / (values.length - 1)).toFixed(2) + ',' + y(v))
      .join(' '),
  }
}
