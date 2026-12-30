import { minuteSeries, sameSeries } from '@marketverse/market-engine'
import { dateOnly } from '@marketverse/shared'
import type { Quote, RealPoint } from '@marketverse/shared'
import type { ChartBar } from './ChartData'
import { completedCrypto, demoPoints, singleDayReference } from './ChartData'

export type Period = 'day' | 'week' | 'month' | 'intraday'
export type ChartSample = RealPoint & { bar?: ChartBar; volume?: number }
export type Overlay = 'MA' | 'BOLL' | '均价' | '无'
export type Subplot = '成交量' | 'MACD' | 'RSI' | '无'
export type Measures = {
  ma5?: number
  ma10?: number
  ma20?: number
  upper?: number
  lower?: number
  average?: number
  dif?: number
  dea?: number
  macd?: number
  rsi?: number
}
export type Analysis = ChartSample & Measures

const day = 86400
const daily = (bar: ChartBar): ChartSample => ({
  time: bar.time,
  value: bar.close,
  volume: bar.volume,
  bar,
})

export function dailySamples(
  points: RealPoint[],
  bars: ChartBar[] | undefined,
  crypto: boolean,
): ChartSample[] {
  const completed = crypto ? completedCrypto(points, '1Y') : points
  const trim = points.length - completed.length
  if (bars && bars.length - trim >= 2) return bars.slice(0, bars.length - trim).map(daily)
  return completed
}

// UTC midnight encodes the exchange's trading date. ISO weeks start on Monday.
// Group the actual available days, retain the last trading date as the label.
export function aggregate(samples: ChartSample[], period: Period): ChartSample[] {
  if (period !== 'week' && period !== 'month') return samples
  const result: ChartSample[] = []
  let prior: number | undefined
  for (const sample of samples) {
    const date = new Date(sample.time * 1000)
    const key =
      period === 'month'
        ? date.getUTCFullYear() * 12 + date.getUTCMonth()
        : Math.floor((sample.time / day + 3) / 7)
    const last = result.at(-1)
    if (key !== prior || !last) {
      result.push(sample)
      prior = key
      continue
    }
    const a = last.bar,
      b = sample.bar
    result[result.length - 1] =
      a && b
        ? daily({
            time: b.time,
            open: a.open,
            close: b.close,
            high: Math.max(a.high, b.high),
            low: Math.min(a.low, b.low),
            // Never label a partial sum as the volume for the entire period.
            volume:
              a.volume === undefined || b.volume === undefined ? undefined : a.volume + b.volume,
          })
        : { time: sample.time, value: sample.value }
  }
  return result
}

function demoIntraday(q: Quote): ChartSample[] {
  const samples = demoPoints(q, '1D')
  const weights = samples.map(
    (p, i) => 1 + (i ? Math.abs(p.value / samples[i - 1].value - 1) * 500 : 0),
  )
  const total = weights.reduce((s, n) => s + n, 0)
  let part = 0,
    used = 0
  return samples.map((p, i) => {
    part += weights[i]
    const next = Math.round(q.volume * (part / total))
    const volume = next - used
    used = next
    return { ...p, volume }
  })
}

export function demoDaily(q: Quote): ChartSample[] {
  const session = demoIntraday(q)
  const path = demoPoints(q, '1Y')
  const values = session.map((p) => p.value)
  return path.map(({ time, value }, i) => {
    const tail = i === path.length - 1
    const open = tail ? values[0] : path[Math.max(0, i - 1)].value
    const t = Math.max(Math.abs(value - open), value * (q.sector === '稳定币' ? 0.0001 : 0.004))
    // Synthetic wicks are deterministic and only used on Demo paths.
    return daily({
      time: Math.floor(time / day) * day,
      open,
      close: value,
      high: tail
        ? Math.max(...values)
        : Math.max(open, value) + t * (0.42 + 0.28 * Math.sin(i * 1.3)),
      low: tail
        ? Math.min(...values)
        : Math.max(
            Math.min(open, value) * 0.8,
            Math.min(open, value) - t * (0.44 + 0.3 * Math.cos(i * 1.8)),
          ),
      volume: tail
        ? q.volume
        : Math.round(q.volume * (0.31 + 0.17 * Math.sin(i * 1.73) + (12 * t) / value)),
    })
  })
}

export const zoneLabel = { US: '纽约时间', HK: '香港时间', CN: '北京时间', CRYPTO: 'UTC' }
const clock = (timeZone: string) =>
  new Intl.DateTimeFormat('sv-SE', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  })
const clocks = {
  US: clock('America/New_York'),
  HK: clock('Asia/Hong_Kong'),
  CN: clock('Asia/Shanghai'),
  CRYPTO: clock('UTC'),
}

export function sampleTime(time: number, zone?: Quote['market']) {
  if (zone) return clocks[zone].format(time * 1000)
  return new Date(time * 1000).toISOString().slice(0, 10)
}

export function sessionSamples(q: Quote, observations: RealPoint[]): ChartSample[] {
  if (q.mode === 'demo') return demoIntraday(q)
  if (q.source.startsWith('Tushare') || dateOnly(q.source) || singleDayReference(q)) return []
  const end = Math.floor(Date.parse(q.timestamp) / 1000)
  if (!Number.isSafeInteger(end)) return []
  const date = sampleTime(end, q.market).slice(0, 10)
  const inSession = (time: number) =>
    Number.isSafeInteger(time) &&
    time <= end &&
    time >= end - 25 * 3600 &&
    sampleTime(time, q.market).startsWith(date)
  const positive = (price?: number): price is number =>
    price !== undefined && Number.isFinite(price) && price > 0
  const seen = new Map<number, ChartSample>()
  const completed = new Set<number>()
  // Quantity only attaches to an independently observed complete minute.
  if (
    q.mode === 'live' &&
    q.recent &&
    sameSeries(minuteSeries(q), q.recent) &&
    Array.isArray(q.recent.bars)
  ) {
    for (const bar of q.recent.bars) {
      if (!bar || !Number.isSafeInteger(bar.start)) continue
      const { start, close, volume } = bar
      const time = start / 1000
      if (
        start % 60000 ||
        q.invalidMinute === start ||
        !inSession(time) ||
        time + 60 > end ||
        !positive(close)
      )
        continue
      completed.add(time)
      seen.set(time, {
        time,
        value: close,
        volume: volume !== undefined && Number.isFinite(volume) && volume >= 0 ? volume : undefined,
      })
    }
  }
  for (const { time, value } of [...observations, { time: end, value: q.price }]) {
    if (inSession(time) && positive(value) && !completed.has(time - (time % 60))) {
      seen.set(time, { time, value })
    }
  }
  return [...seen.values()].sort((a, b) => a.time - b.time)
}

// Compute before clipping the visible range. MA, Bollinger and Wilder RSI
// remain unavailable until their true look-back is present. EMA starts at C0.
export function analyse(samples: ChartSample[]): Analysis[] {
  let fast = samples[0]?.value,
    slow = fast,
    dea = 0,
    gain = 0,
    loss = 0,
    sum = 0
  return samples.map((sample, i) => {
    const { value } = sample
    const row: Analysis = { ...sample }
    sum += value
    row.average = sum / (i + 1)
    for (const n of [5, 10, 20] as const) {
      if (i + 1 < n) continue
      const span = samples.slice(i + 1 - n, i + 1)
      const mean = span.reduce((s, p) => s + p.value, 0) / n
      if (n === 5) row.ma5 = mean
      else if (n === 10) row.ma10 = mean
      else {
        row.ma20 = mean
        const half = 2 * Math.sqrt(span.reduce((s, p) => s + (p.value - mean) ** 2, 0) / n)
        row.upper = mean + half
        row.lower = mean - half
      }
    }
    fast += ((value - fast) * 2) / 13
    slow += ((value - slow) * 2) / 27
    row.dif = fast - slow
    dea += ((row.dif - dea) * 2) / 10
    row.dea = dea
    row.macd = 2 * (row.dif - dea)
    if (i > 0) {
      const move = value - samples[i - 1].value
      const prev = i > 14 ? 13 / 14 : 1
      gain = prev * gain + Math.max(move, 0) / 14
      loss = prev * loss + Math.max(-move, 0) / 14
      if (i >= 14) row.rsi = gain + loss ? (100 * gain) / (gain + loss) : 50
    }
    return row
  })
}
