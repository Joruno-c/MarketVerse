import { ProviderError } from '@marketverse/market-engine'
import { phonePairs } from './listings'

const minute = 60000
export { StockBudget } from '@marketverse/market-engine/public'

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
    signal: AbortSignal.any([
      signal,
      AbortSignal.timeout(/^catalog\/(?:US|CN|HK)$/.test(route) ? 105000 : 13500),
    ]),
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
