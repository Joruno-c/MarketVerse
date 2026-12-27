import { ProviderError } from '@marketverse/market-engine'
import { phonePairs } from './listings'

const minute = 60000
const day = 1440 * minute
const key = 'marketverse.public.quota.1'

// Only anonymous request times survive restart. No search terms, ticker,
// prices or holdings are saved. Each source has its own backoff.
export class StockBudget {
  private times: number[] = []
  private until = 0
  constructor(private store?: Pick<Storage, 'getItem' | 'setItem'>) {
    try {
      const data = JSON.parse(store?.getItem(key) || 'null')
      if (
        Array.isArray(data?.times) &&
        data.times.length <= 2000 &&
        data.times.every((v: unknown) => Number.isSafeInteger(v)) &&
        Number.isSafeInteger(data.until)
      ) {
        this.times = data.times.sort((a: number, b: number) => a - b)
        this.until = data.until
      }
    } catch {
      /* fall back to an in-memory limit */
    }
  }
  private persist() {
    try {
      this.store?.setItem(key, JSON.stringify({ times: this.times, until: this.until }))
    } catch {
      /* storage may be disabled */
    }
  }
  reserve(now: number) {
    this.times = this.times.filter((t) => t > now - day)
    const at = Math.max(
      this.until,
      (this.times.at(-2) ?? -minute - 100) + minute + 100,
      this.times.length >= 2000 ? this.times[0] + day : 0,
    )
    if (now < at) throw new ProviderError('throttled', at - now)
    this.times.push(now)
    this.persist()
  }
  pause(now: number, wait: number) {
    this.until = Math.max(
      this.until,
      now +
        (Number.isSafeInteger(wait) && wait > 0 && Number.isSafeInteger(now + wait)
          ? wait
          : minute),
    )
    this.persist()
  }
}

export function limitDelay(response: Response, now: number) {
  const hint = response.headers.get('Retry-After')
  const wait = hint && /^\d+$/.test(hint) ? Number(hint) * 1000 : Date.parse(hint ?? '') - now
  return Number.isSafeInteger(wait) && wait > 0 ? wait : minute
}

// This request only reaches the app's bundled origin. Both native clients
// independently rebuild the permitted public URL using an exact route list.
export async function nativeGet(route: string, signal: AbortSignal) {
  signal.throwIfAborted()
  return fetch('/__feed/' + route, {
    method: 'GET',
    credentials: 'omit',
    cache: 'no-store',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.any([signal, AbortSignal.timeout(13500)]),
  })
}

export function fixedRoute(value: string, now: number) {
  if (value === 'https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml') return 'ecb'
  if (value === 'https://api.frankfurter.dev/v2/providers/ecb/rates?base=EUR&quotes=USD,HKD,CNY')
    return 'frankfurter'
  const found =
    /^https:\/\/api\.kraken\.com\/0\/public\/OHLC\?pair=([A-Z0-9]{1,14})(%2F)?USD&interval=(5|15|60|240|1440)&since=(\d{10})(&assetVersion=1)?$/.exec(
      value,
    )
  if (!found || !phonePairs.has(found[1])) throw new ProviderError('unsupported')
  const [, symbol, slash, step, since, version] = found
  const age = Math.floor(now / 1000) - Number(since)
  if (age < 0 || age > 366 * 86400 || (step === '1440') !== !!slash || !!slash !== !!version)
    throw new ProviderError('unsupported')
  return 'ohlc/' + symbol + '/' + step + '/' + since
}

export function publicRequest(signal: AbortSignal): typeof fetch {
  return (input, init) => {
    if (typeof input !== 'string' || (init?.method && init.method !== 'GET') || init?.body)
      throw new ProviderError('unsupported')
    const joined = init?.signal ? AbortSignal.any([signal, init.signal]) : signal
    return nativeGet(fixedRoute(input, Date.now()), joined)
  }
}
