import type { Quote } from '@marketverse/shared'
import { marketSession, MINUTE } from './session'

// One fixed counter list shared by the local adapter and the UI. These IDs
// authorize no requests; the server still requires a separately approved feed.
export const hkLiveSource = 'HK · 授权成交'
export const hkPilotIds = Object.freeze(
  ['0700.HK', '9988.HK', '0005.HK', '1299.HK', '1211.HK'].map(
    (symbol) => 'HKEX:stock:' + symbol + ':HKD',
  ),
)
export function hkPilotCounter(q: Quote) {
  return (
    q.market === 'HK' &&
    q.exchange === 'HKEX' &&
    q.currency === 'HKD' &&
    q.kind === 'stock' &&
    hkPilotIds.includes(q.id) &&
    q.id === 'HKEX:stock:' + q.symbol + ':HKD'
  )
}
export function hkLiveQuote(q: Quote) {
  return q.mode === 'live' && q.source === hkLiveSource && hkPilotCounter(q)
}

// Both continuous sessions fall on the same local day. Only compare the
// half-day boundaries after the calendar has verified an open instant.
export function hkTradeSegment(time: number) {
  if (marketSession('HK', time) !== 'Open') return
  return Math.floor((time + 8 * 60 * MINUTE) / (12 * 60 * MINUTE))
}
