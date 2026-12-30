import type { Quote, RealPoint } from '@marketverse/shared'
import { stockDaySource, stockHistoryStatus } from '../ChartData'

// The provider does not report a comparable exchange change for a date-only
// quote. A close-to-close comparison belongs to this card, never to rankings.
export function adjacentClose(q: Quote, points?: RealPoint[]) {
  if (!stockDaySource(q.source) || q.source.includes('盘中') || !points || points.length < 2) return
  if (stockHistoryStatus(q.market, q, points)?.separated) return
  const [previous, end] = points.slice(-2)
  if (!(
    previous.value > 0 &&
    end.value === q.price &&
    previous.time < end.time &&
    end.time * 1000 === Date.parse(q.timestamp)
  ))
    return
  const relative = ((end.value - previous.value) / previous.value) * 100
  if (!Number.isFinite(relative)) return
  return { relative, start: new Date(previous.time * 1000).toISOString().slice(0, 10) }
}
