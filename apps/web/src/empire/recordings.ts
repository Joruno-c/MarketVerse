import { fx } from '@marketverse/market-engine'
import {
  summarize,
  type Portfolio,
  type Summary,
  type CitySnapshot,
} from '@marketverse/portfolio-engine'
import type { Quote, FxSnapshot, FxRates } from '@marketverse/shared'
import { designCity } from './model'

export function captureSnapshot(
  p: Portfolio,
  summary: Summary,
  rates: FxRates,
  real: boolean,
  snapshot?: FxSnapshot,
  at = new Date().toISOString(),
): CitySnapshot {
  const used = new Set(summary.holdings.map((h) => h.quote.currency))
  const marks = summary.holdings.map(
    ({ quote: { id, price, mode, source, timestamp, change, rvol } }) => ({
      id,
      price,
      mode,
      source,
      timestamp,
      ...(Number.isFinite(change) ? { change } : {}),
      ...(Number.isFinite(rvol) ? { rvol } : {}),
    }),
  )
  return {
    at,
    size: p.transactions.length,
    mode: real ? 'market' : 'demo',
    total: summary.total,
    marks,
    rates: {
      USD: 1,
      ...(used.has('CNY') ? { CNY: rates.CNY } : {}),
      ...(used.has('HKD') ? { HKD: rates.HKD } : {}),
    },
    ...(real && snapshot && (used.has('CNY') || used.has('HKD'))
      ? { fxDate: snapshot.asOf, fxSource: snapshot.source }
      : {}),
    layout: Object.fromEntries(designCity(p, summary, false).map(({ x, z, id }) => [id, { x, z }])),
    thresholds: [...p.thresholds],
  }
}

// Only initial sample cities receive this fictional price series. Never seed user ledgers.
export function seedExample(p: Portfolio, catalog: Quote[]): Portfolio {
  const start = Date.parse(p.transactions.at(-1)!.timestamp)
  const snapshots = [0.84, 1.06, 0.93, 1].map((scale, i) => {
    const at = new Date(start + (i + 1) * 21 * 86400000).toISOString()
    const data = catalog.map((q) => ({
      ...q,
      price: Number((q.price * scale).toFixed(8)),
      change: NaN,
      rvol: NaN,
      timestamp: at,
      source: '示例城市 · 模拟行情',
    }))
    return captureSnapshot(p, summarize(p, data, fx), fx, false, undefined, at)
  })
  return { ...p, snapshots }
}
