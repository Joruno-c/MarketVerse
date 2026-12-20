import type { Quote } from '@marketverse/shared'
import { cachedHistory, cachedBars, historyPath } from './ChartData'
import { hkVendorFor } from './hkQuotes'
import { demoDaily, dailySamples, sampleTime, type ChartSample } from './proChartData'

// This surface only reuses the daily series already requested by the user.
// A last price is not a high/low. The most recent daily bar may be a day old.
export function dailySnapshot(q: Quote): ChartSample[] {
  if (q.mode === 'demo') return demoDaily(q)
  if (q.source === 'Finnhub' && q.mode === 'live') return []
  const path = historyPath(q, '1Y')
  const vendor = hkVendorFor(q)
  const points = cachedHistory(path, vendor)
  return points ? dailySamples(points, cachedBars(path, points, vendor), q.market === 'CRYPTO') : []
}

export function sessionBar(q: Quote, samples: ChartSample[]) {
  const last = samples.at(-1)?.bar
  if (!last || (q.market === 'CRYPTO' && q.mode !== 'demo')) return
  const end = Date.parse(q.timestamp) / 1000
  if (
    q.mode === 'demo' ||
    (Number.isFinite(end) && sampleTime(end, q.market).startsWith(sampleTime(last.time)))
  )
    return last
}
