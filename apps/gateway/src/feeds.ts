import { FeedDiagnostics } from './feedDiagnostics'
import { createHkProvider, hkOpenDAllowed } from './hkProvider'
import { existsSync, readFileSync } from 'node:fs'
import { parseLocalEnv, validCredential } from './feedSettings'
import { MinuteArchive } from './minuteArchive'
import {
  ProviderError,
  quotes,
  hkTradeSegment,
  type HistoryRange,
} from '@marketverse/market-engine'
import type { Market, WorldItem, RealRow } from '@marketverse/shared'
import {
  HkLive,
  hkLiveSource,
  hkPilotListings,
  UsLive,
  KrakenTicker,
  fetchCryptoSeries,
  fetchEquities,
  equityUniverse,
  fetchEquitySeries,
  fetchFx,
} from '@marketverse/market-engine/server'

type HKVendor = 'eodhd' | 'tushare'

export function config() {
  // Browser and installer smoke tests must never consume personal quota, use
  // local portfolio-adjacent files, or turn on an operator's vendor switches.
  if (process.env.MARKETVERSE_TEST === '1') return gatewayOptions(() => '')
  const file = existsSync('.env') ? parseLocalEnv(readFileSync('.env', 'utf8')) : {}
  return gatewayOptions((key) => (process.env[key] ?? file[key] ?? '').trim())
}

export function gatewayOptions(get: (key: string) => string) {
  const hkVendor: HKVendor = get('MARKETVERSE_HK_EODHD') === 'true' ? 'eodhd' : 'tushare'
  return {
    diagnostics: get('MARKETVERSE_FEED_DIAGNOSTICS') === 'true',
    us: get('FINNHUB_API_KEY'),
    eod: get('EODHD_API_TOKEN'),
    hk: get('TUSHARE_TOKEN'),
    hkVendor,
    hkLiveEnabled: get('MARKETVERSE_HK_LIVE') === 'true',
    hkOpenD: get('MARKETVERSE_HK_OPEND') === 'true',
    hkLiveKey: get('HK_LIVE_API_KEY'),
    tushareWorld: get('TUSHARE_CN_WORLD') === 'true',
    tushareBJShares:
      Boolean(get('TUSHARE_TOKEN')) &&
      get('TUSHARE_CN_WORLD') === 'true' &&
      get('TUSHARE_BJ_SHARES') === 'true',
    tushareHKWorld: get('TUSHARE_HK_WORLD') === 'true',
    quotesFile: get('WORLD_QUOTES_FILE'),
    hkex: get('HKEX_AUTHORIZED') === 'true',
    files: {
      listing: get('HKEX_LIST_FILE'),
      main: get('HKEX_MAIN_FILE'),
      gem: get('HKEX_GEM_FILE'),
    },
    eodBulk: get('MARKETVERSE_US_EOD_BULK') === 'true',
    hkEodBulk: get('MARKETVERSE_HK_EOD_BULK') === 'true',
    full: get('EODHD_FULL_MARKET') === 'true',
    alpacaKey: get('ALPACA_API_KEY'),
    alpacaSecret: get('ALPACA_API_SECRET'),
    alpacaScan: get('MARKETVERSE_ALPACA_SCAN') === 'true',
    etnet: get('ETNET_DIVIDENDS') === 'true',
    secAgent: get('SEC_USER_AGENT'),
    corporateEod: get('EODHD_CORPORATE') === 'true',
    corporateFile: get('CORPORATE_FILE'),
    eastmoney: get('EASTMONEY_QUOTES') === 'true',
    tencent: get('TENCENT_QUOTES') === 'true',
  }
}

type Entry = { until: number; value: Promise<unknown> }
const limited: typeof fetch = (url, options) =>
  fetch(url, { ...options, signal: AbortSignal.timeout(12000) })
export class Feeds {
  private readonly cache = new Map<string, Entry>()
  private readonly paused = new Map<string, number>()
  private readonly observations = new Map<Market, FeedDiagnostics>()
  constructor(
    private readonly keys: Pick<ReturnType<typeof config>, 'eod' | 'hk' | 'full'> & {
      diagnostics?: boolean
      us?: string
      hkVendor?: HKVendor
      hkLiveEnabled?: boolean
      hkOpenD?: boolean
      hkLiveKey?: string
    } = config(),
    private readonly request = limited,
    private readonly crypto = new KrakenTicker(),
    private readonly us = keys.us ? new UsLive(keys.us) : undefined,
    private readonly cryptoHistory = new MinuteArchive('CRYPTO'),
    private readonly usHistory = new MinuteArchive('US', keys.us),
    private readonly hkStream: HkLive | undefined = createHkProvider(keys)?.stream,
  ) {
    if (keys.diagnostics) {
      const kraken = new FeedDiagnostics('CRYPTO', 'Kraken', true)
      this.observations.set('CRYPTO', kraken)
      this.crypto.observer = kraken.observe
      if (this.hkStream && keys.hkLiveEnabled) {
        const hk = new FeedDiagnostics('HK', hkLiveSource, true)
        this.observations.set('HK', hk)
        this.hkStream.observer = hk.observe
      }
      if (this.us) {
        const finnhub = new FeedDiagnostics('US', 'Finnhub', false)
        this.observations.set('US', finnhub)
        this.us.observer = finnhub.observe
      }
    }
  }
  private observed(m: Market, rows: RealRow[]) {
    const d = this.observations.get(m)
    return d ? { diagnostics: d.payload(rows) } : {}
  }
  observeStock(item: WorldItem) {
    if (!this.us) throw new ProviderError('unconfigured')
    return this.us.observe(item)
  }
  get streamingUS() {
    return !!this.us
  }
  get hkVendor(): HKVendor | 'live' {
    if (this.keys.hkLiveEnabled) return 'live'
    return this.keys.hkVendor === 'eodhd' ? 'eodhd' : 'tushare'
  }
  hkMetadata() {
    const hkVendor = this.hkVendor
    const stream = hkVendor === 'live'
    const slots = (
      stream
        ? hkPilotListings
        : equityUniverse('HK', hkVendor === 'eodhd' ? this.keys.eod : this.keys.hk, this.keys.full)
    ).map((q) => q.id)
    return {
      hkVendor,
      stream,
      slots,
      expected: slots.length,
      ...(stream && hkOpenDAllowed(this.keys) ? { hkProvider: 'futu' as const } : {}),
    }
  }
  private async liveHongKong() {
    if (
      this.keys.hkOpenD
        ? !hkOpenDAllowed(this.keys)
        : this.keys.hkVendor === 'eodhd' || !validCredential(this.keys.hkLiveKey ?? '')
    ) {
      this.hkStream?.close()
      throw new ProviderError('unconfigured')
    }
    if (!this.hkStream) throw new ProviderError('unsupported')
    const metadata = this.hkMetadata()
    if (this.keys.hkOpenD && hkTradeSegment(Date.now()) === undefined) {
      this.hkStream.close()
      return { ...metadata, rows: [], ...this.observed('HK', []) }
    }
    const rows = await this.hkStream.read()
    if (
      this.hkVendor !== 'live' ||
      rows.some(
        (row) =>
          !metadata.slots.includes(row.id) || row.mode !== 'live' || row.source !== hkLiveSource,
      )
    )
      throw new ProviderError('offline')
    return { ...metadata, rows, ...this.observed('HK', rows) }
  }
  // Select the same adapter and credential for quotes and history. Never try
  // a second provider on missing permissions, an empty result or throttling.
  private stockSource(market: Exclude<Market, 'CRYPTO'>) {
    if (market === 'HK') {
      if (this.hkVendor === 'live') throw new ProviderError('unsupported')
      this.hkStream?.close()
    }
    const vendor: HKVendor = market === 'HK' && this.hkVendor === 'tushare' ? 'tushare' : 'eodhd'
    return {
      vendor,
      key: vendor === 'tushare' ? this.keys.hk : this.keys.eod,
      metadata: market === 'HK' ? this.hkMetadata() : {},
    }
  }
  close() {
    this.crypto.close()
    this.us?.close()
    this.hkStream?.close()
  }
  private async load(key: string, vendor: string, ttl: number, work: () => Promise<unknown>) {
    const existing = this.cache.get(key)
    const now = Date.now()
    if (existing && now < existing.until) return existing.value
    const wait = (this.paused.get(vendor) ?? 0) - now
    if (wait > 0) throw new ProviderError('throttled', wait)
    // Coalesce parallel tabs, including initial chart mounts in React StrictMode.
    if (vendor === 'kraken') this.paused.set(vendor, now + 1050)
    const entry: Entry = { until: Infinity, value: Promise.resolve().then(work) }
    this.cache.set(key, entry)
    try {
      const result = await entry.value
      entry.until = Date.now() + ttl
      return result
    } catch (e) {
      this.cache.delete(key)
      if (e instanceof ProviderError && e.code === 'throttled') {
        this.paused.set(vendor, Date.now() + (e.retryAfterMs || 60_000))
      }
      throw e
    }
  }
  snapshot(m: Market | 'FX') {
    if (m === 'FX') return this.load(m, 'fx', 1800000, () => fetchFx(this.request))
    if (m === 'CRYPTO')
      return this.crypto.read().then(async (rows) => ({
        ...this.observed(m, rows),
        rows: await this.cryptoHistory.attach(rows),
        expected: 48,
      }))
    if (m === 'US' && this.us) {
      const slots = quotes
        .filter(
          (q) =>
            q.market === 'US' &&
            ['NVDA', 'AAPL', 'MSFT', 'GOOGL', 'AMZN', 'TSLA'].includes(q.symbol),
        )
        .map((q) => q.id)
      return this.us.read().then(async (rows) => ({
        ...this.observed(m, rows),
        rows: await this.usHistory.attach(rows),
        slots,
        expected: slots.length,
      }))
    }
    if (m === 'HK' && this.hkVendor === 'live') return this.liveHongKong()
    const { key, vendor, metadata } = this.stockSource(m)
    const slots = equityUniverse(m, key, this.keys.full).map((q) => q.id)
    const expected = slots.length
    if (!expected) throw new ProviderError('unconfigured')
    return this.load(vendor + '/' + m, vendor, 900000, async () => ({
      ...metadata,
      rows: await fetchEquities(m, key, this.request, this.keys.full, vendor),
      expected,
      slots,
      expires: Date.now() + 900000,
    }))
  }
  history(market: Market, symbol: string, range: HistoryRange) {
    const q = quotes.find((q) => q.market === market && q.symbol === symbol)
    if (!q || (market === 'US' && this.us) || (market !== 'CRYPTO' && range !== '1Y'))
      throw new ProviderError('unsupported')
    const id = q.id + '/' + range
    if (market === 'CRYPTO')
      return this.load(id, 'kraken', 60000, () => fetchCryptoSeries(q, range, this.request))
    const { key, vendor, metadata } = this.stockSource(market)
    return this.load(vendor + '/' + id, vendor, 86400000, async () => ({
      ...metadata,
      ...(await fetchEquitySeries(q, key, this.request, this.keys.full, vendor)),
    }))
  }
}
