import type { AssetKind, DataMode, FxRates, Market, Quote } from '@marketverse/shared'
import { demoSource, demoTime, fx, history, quotes, type HistoryRange } from './demo'

export type Feed = Market | 'FX'

export interface ProviderMetadata {
  source: string
  mode: DataMode
  status: 'ready' | 'unconfigured' | 'offline' | 'throttled'
  markets: readonly Feed[]
  kinds: readonly (AssetKind | 'fx')[]
  fields: readonly (keyof Quote)[]
  timestamp: 'ISO-8601 UTC'
  ranges: readonly HistoryRange[]
  rateLimit: 'local' | 'unconfigured' | { requestsPerMinute: number; respectRetryAfter: true }
}

export type FeedSnapshot = Pick<ProviderMetadata, 'source' | 'mode'> & { timestamp: string } & (
    { market: Market; quotes: Quote[] } | { market: 'FX'; rates: FxRates }
  )

export class ProviderError extends Error {
  constructor(
    public readonly code: 'unconfigured' | 'unsupported' | 'offline' | 'throttled',
    public readonly retryAfterMs?: number,
  ) {
    super(code)
  }
}

/** Implementations reject unavailable requests with ProviderError and never substitute a feed. */
export interface MarketProvider {
  metadata: ProviderMetadata
  snapshot(market: Feed): Promise<FeedSnapshot>
  series(id: string, range: HistoryRange): Promise<number[]>
}

export const demoProvider: MarketProvider = {
  metadata: {
    source: demoSource,
    mode: 'demo',
    status: 'ready',
    markets: ['US', 'HK', 'CN', 'CRYPTO', 'FX'],
    kinds: ['stock', 'etf', 'crypto', 'fx'],
    fields: Object.keys(quotes[0]) as (keyof Quote)[],
    timestamp: 'ISO-8601 UTC',
    ranges: ['1D', '1W', '1M', '3M', '1Y'],
    rateLimit: 'local',
  },
  async snapshot(market) {
    const base = { source: demoSource, mode: 'demo', timestamp: demoTime } as const
    if (market === 'FX') return { ...base, market, rates: { ...fx } }
    const rows = quotes.filter((row) => row.market === market)
    if (!rows.length) throw new ProviderError('unsupported')
    return { ...base, market, quotes: rows.map((row) => ({ ...row })) }
  },
  async series(id, range) {
    const row = quotes.find((q) => q.id === id)
    if (!row || !this.metadata.ranges.includes(range)) throw new ProviderError('unsupported')
    return history(row, range)
  },
}

// v0.3 adapter boundaries. No network calls or vendor entitlements in the demo build.
const kinds: Record<Feed, ProviderMetadata['kinds']> = {
  US: ['stock', 'etf'],
  HK: ['stock', 'etf'],
  CN: ['stock', 'etf'],
  CRYPTO: ['crypto'],
  FX: ['fx'],
}

export function providerFor(market: Feed, mode: DataMode): MarketProvider {
  if (mode === 'demo') return demoProvider
  const unavailable = async (): Promise<never> => {
    throw new ProviderError('unconfigured')
  }
  return {
    metadata: {
      source: '未配置',
      mode,
      status: 'unconfigured',
      markets: [market],
      kinds: kinds[market],
      fields: [],
      timestamp: 'ISO-8601 UTC',
      ranges: [],
      rateLimit: 'unconfigured',
    },
    snapshot: unavailable,
    series: unavailable,
  }
}
