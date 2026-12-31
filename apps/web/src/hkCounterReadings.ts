import {
  hkLiveQuote,
  hkPilotIds,
  hkTradeSegment,
  marketSession,
  quotes,
} from '@marketverse/market-engine'
import type { Quote } from '@marketverse/shared'
import type { MarketState } from './quoteState'

const pilot = hkPilotIds.map((id) => quotes.find((q) => q.id === id))

export function openDHours(now: number) {
  const phase = marketSession('HK', now)
  switch (phase) {
    case 'Open':
      return '连续交易'
    case 'Break':
      return '午休'
    case 'Auction':
      return '竞价时段'
    case 'Closed':
      return '休市'
    default:
      return '时段待核'
  }
}

export type CounterReading = {
  listing: Pick<Quote, 'id' | 'market' | 'name' | 'symbol' | 'kind'>
  quote?: Pick<Quote, 'timestamp' | 'price'>
  note: string
}

// Enumerate only the successfully validated OpenD slots. An omitted mark
// is not evidence of a trading halt, withdrawal by the exchange or a zero.
export function counterReadings(state: MarketState | undefined, now: number): CounterReading[] {
  if (
    !state?.stream ||
    state.hkVendor !== 'live' ||
    state.hkProvider !== 'futu' ||
    state.connection !== 'Connected' ||
    state.error ||
    state.pending ||
    state.slots?.length !== pilot.length ||
    state.expected !== pilot.length ||
    !hkPilotIds.every((id) => state.slots?.includes(id))
  )
    return []
  const segment = hkTradeSegment(now)
  const readings: CounterReading[] = []
  for (const listing of pilot) {
    if (!listing) return []
    const { id, market, kind, symbol, name } = listing
    const identity = { id, market, kind, symbol, name }
    const current = state.rows.filter((q) => q.id === id)
    const q = current[0]
    const stamp = q && Date.parse(q.timestamp)
    if (segment === undefined) {
      readings.push({ listing: identity, note: '未订阅' })
    } else if (
      current.length === 1 &&
      q &&
      hkLiveQuote(q) &&
      Number.isFinite(q.price) &&
      q.price > 0 &&
      stamp <= now &&
      hkTradeSegment(stamp) === segment
    ) {
      readings.push({
        listing: identity,
        quote: { price: q.price, timestamp: q.timestamp },
        note: '最近成交',
      })
    } else {
      const last = state.withdrawn?.get(id)
      const removed = last !== undefined && last <= now && hkTradeSegment(last) === segment
      readings.push({ listing: identity, note: removed ? '报价已撤下' : '等待成交' })
    }
  }
  return readings
}
