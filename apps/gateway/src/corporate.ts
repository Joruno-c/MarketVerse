import type { CorporateData, Instrument } from '@marketverse/shared'
import { matchesInstrument } from '@marketverse/shared'
import { ProviderError } from '@marketverse/market-engine'
import { fetchCorporate, type CorporateOptions } from '@marketverse/market-engine/server'
import { CorporateFile } from './corporateFile'

type Options = Omit<CorporateOptions, 'now' | 'request'> & { corporateFile?: string }
type Entry = { until: number; result: Promise<CorporateData> }

/** Bounded, loopback-only cache of public identifiers. Never receives portfolio fields. */
export class Corporate {
  private cache = new Map<string, Entry>()
  private requests: number[] = []
  private readonly options: Omit<Options, 'corporateFile'>
  private readonly file?: CorporateFile
  constructor(
    options: Options = {},
    private readonly request: typeof fetch = fetch,
  ) {
    const { corporateFile, ...remote } = options
    this.options = remote
    if (corporateFile) this.file = new CorporateFile(corporateFile)
  }
  async read(q: Instrument, localOnly = false): Promise<CorporateData> {
    if (localOnly && (!matchesInstrument(q) || q.kind === 'crypto'))
      throw new ProviderError('unsupported')
    const now = Date.now()
    const checkLimit = () => {
      this.requests = this.requests.filter((t) => now - t < 60000)
      if (this.requests.length >= 30 || this.requests.filter((t) => now - t < 1000).length >= 3)
        throw new ProviderError('throttled', 5000)
      this.requests.push(now)
    }
    if (this.file) checkLimit()
    const local = this.file ? await this.file.select(q, now) : undefined
    if (localOnly) {
      const { id, market, exchange, symbol, kind, currency } = q
      return {
        id,
        market,
        symbol,
        kind,
        currency,
        exchange,
        checkedAt: new Date(now).toISOString(),
        localFile: local?.state ?? 'disabled',
        capital: local?.data?.capital,
        dividends: local?.data?.distributions?.rows ?? [],
        dividendSource: local?.data?.distributions?.source,
        notes: ['当前行情来自本机文件，仅核对本机公司资料，不向上游查询。'],
      }
    }
    const key = JSON.stringify([
      q.market,
      q.id,
      q.symbol,
      q.exchange,
      q.kind,
      q.currency,
      local?.key,
    ])
    const hit = this.cache.get(key)
    if (hit && hit.until > now) return hit.result
    if (!this.file) checkLimit()
    if (this.cache.size >= 200) this.cache.delete(this.cache.keys().next().value!)
    const request: typeof fetch = (url, options) =>
      this.request(url, { ...options, signal: options?.signal ?? AbortSignal.timeout(6500) })
    const entry: Entry = {
      until: Infinity,
      result: fetchCorporate(q, { ...this.options, now, request }, local?.data).then((data) =>
        local ? { ...data, localFile: local.state } : data,
      ),
    }
    this.cache.set(key, entry)
    try {
      const value = await entry.result
      entry.until = now + (value.capital || value.dividendSource ? 5 * 60000 : 60000)
      return value
    } catch (err) {
      this.cache.delete(key)
      throw err
    }
  }
}
