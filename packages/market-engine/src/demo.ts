import type { FxRates, Market, Quote } from '@marketverse/shared'
import { markets } from './catalog'
import { normalizeQuote } from './normalize'

/** USD per one unit of quote currency. Simulated, with no network requests. */
export const fx: FxRates = { USD: 1, HKD: 0.128, CNY: 0.14 }
export const demoSource = 'MarketVerse Demo'
export const demoTime = '2026-12-11T20:00:00.000Z'

function randomSequence(key: string) {
  let seed = 2166136261
  for (const char of key) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619)
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

export const quotes: Quote[] = (Object.keys(markets) as Market[]).flatMap((market) => {
  const { currency, exchange, districts } = markets[market]
  return districts.flatMap(({ sector, kind, assets }) =>
    assets.map(([symbol, name, price, change, cap, daily, venue]) => {
      const turnover = daily * 1e6
      const rvol = symbol === 'NVDA' ? 2.14 : Math.round(49 + randomSequence(symbol)() * 143) / 100
      return normalizeQuote({
        market,
        symbol,
        name,
        currency,
        sector,
        price,
        change,
        turnover,
        rvol,
        exchange: venue ?? exchange,
        kind: kind ?? (market === 'CRYPTO' ? 'crypto' : 'stock'),
        marketCap: cap * 1e9,
        volume: Math.round((turnover * rvol) / price),
        timestamp: demoTime,
        source: demoSource,
        mode: 'demo',
      })
    }),
  )
})

const ranges = {
  '1D': { points: 96, width: 0.011 },
  '1W': { points: 120, width: 0.03 },
  '1M': { points: 144, width: 0.061 },
  '3M': { points: 168, width: 0.113 },
  '1Y': { points: 252, width: 0.205 },
} as const

export type HistoryRange = keyof typeof ranges

function checkDemo(q: Quote) {
  if (q.mode !== 'demo') throw new Error('只允许为模拟行情生成走势。')
}

/** A deterministic random walk tied to the current quote at its right edge. */
export function history(q: Quote, range: HistoryRange): number[] {
  checkDemo(q)
  const random = randomSequence(q.id + range)
  const { points, width } = ranges[range]
  const volatility = q.sector === '稳定币' ? 0.0002 : width
  const start = range === '1D' ? -Math.log1p(q.change / 100) : volatility * (random() * 4 - 2.5)
  let y = 0
  const path = Array.from({ length: points }, (_, i) => {
    if (i) y += ((random() - 0.5) * 5) / Math.sqrt(points)
    return y
  })
  return path.map((point, i) => {
    const t = i / (points - 1)
    const variation = point - t * path[points - 1]
    return q.price * Math.exp(start * (1 - t) + volatility * variation)
  })
}

/** Pass the original snapshot and an absolute simulation step, not the last tick. */
export function tick(q: Quote, step: number): Quote {
  checkDemo(q)
  if (!Number.isInteger(step) || step < 0 || step > 1e9) throw new RangeError('模拟步数无效。')
  if (step === 0) return q
  const phase = randomSequence(q.id)() * Math.PI * 2
  const amplitude = q.sector === '稳定币' ? 0.0001 : 0.0028
  const wave =
    Math.sin(phase + step / 5) - Math.sin(phase) + 0.5 * Math.sin(step * 0.94 + phase * 2)
  const precision = q.price >= 10 ? 2 : Math.max(3, 4 - Math.floor(Math.log10(q.price)))
  const price = Number((q.price * (1 + wave * amplitude)).toFixed(precision))
  const ratio = price / q.price
  const minute = Math.floor(step / 60)
  const activityWave = 0.98 * Math.sin(minute * 1.17 + phase * 3)
  return {
    ...q,
    price,
    change: Number(((100 + q.change) * ratio - 100).toFixed(2)),
    marketCap: Math.round(q.marketCap * ratio),
    rvol: minute ? Number((q.rvol * Math.exp(activityWave)).toFixed(2)) : q.rvol,
    volume: q.volume + Math.round(q.volume * step * 0.00001),
    timestamp: new Date(Date.parse(q.timestamp) + step * 1000).toISOString(),
  }
}
