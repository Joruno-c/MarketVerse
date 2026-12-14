import { existsSync, readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'
import { MinuteArchive } from './minuteArchive'
import { ProviderError, quotes, type HistoryRange } from '@marketverse/market-engine'
import type { Market } from '@marketverse/shared'
import {
  UsLive,
  KrakenTicker,
  fetchCryptoHistory,
  fetchEquities,
  equityUniverse,
  fetchEquitySeries,
  fetchFx,
} from '@marketverse/market-engine/server'

export function config() {
  const file = existsSync('.env') ? parseEnv(readFileSync('.env', 'utf8')) : {}
  return gatewayOptions((key) => (process.env[key] ?? file[key] ?? '').trim())
}

export function gatewayOptions(get: (key: string) => string) {
  return {
    us: get('FINNHUB_API_KEY'),
    eod: get('EODHD_API_TOKEN'),
    hk: get('TUSHARE_TOKEN'),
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
  constructor(
    private readonly keys: Pick<ReturnType<typeof config>, 'eod' | 'hk' | 'full'> & {
      us?: string
    } = config(),
    private readonly request = limited,
    private readonly crypto = new KrakenTicker(),
    private readonly us = keys.us ? new UsLive(keys.us) : undefined,
    private readonly cryptoHistory = new MinuteArchive('CRYPTO'),
    private readonly usHistory = new MinuteArchive('US', keys.us),
  ) {}
  get streamingUS() {
    return !!this.us
  }
  close() {
    this.crypto.close()
    this.us?.close()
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
      return this.crypto
        .read()
        .then(async (rows) => ({ rows: await this.cryptoHistory.attach(rows), expected: 48 }))
    if (m === 'US' && this.us) {
      const slots = quotes
        .filter(
          (q) =>
            q.market === 'US' &&
            ['NVDA', 'AAPL', 'MSFT', 'GOOGL', 'AMZN', 'TSLA'].includes(q.symbol),
        )
        .map((q) => q.id)
      return this.us.read().then(async (rows) => ({
        rows: await this.usHistory.attach(rows),
        slots,
        expected: slots.length,
      }))
    }
    const key = m === 'HK' ? this.keys.hk : this.keys.eod
    const slots = equityUniverse(m, key, this.keys.full).map((q) => q.id)
    const expected = slots.length
    if (!expected) throw new ProviderError('unconfigured')
    return this.load(m, m === 'HK' ? 'tushare' : 'eodhd', 900000, async () => ({
      rows: await fetchEquities(m, key, this.request, this.keys.full),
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
      return this.load(id, 'kraken', 60000, async () => ({
        points: await fetchCryptoHistory(q, range, this.request),
      }))
    return this.load(id, market === 'HK' ? 'tushare' : 'eodhd', 86400000, () =>
      fetchEquitySeries(
        q,
        market === 'HK' ? this.keys.hk : this.keys.eod,
        this.request,
        this.keys.full,
      ),
    )
  }
}
