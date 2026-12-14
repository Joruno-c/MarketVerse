import { ProviderError } from '../provider'

type Vendor = 'eodhd' | 'tushare'

/** Neither upstream error bodies nor fetch exceptions (which may contain a token) leave here. */
function upstreamError(vendor: Vendor, status: number, retry?: string | null): ProviderError {
  if (status === 401 || status === 403) return new ProviderError('unconfigured')
  if (status === 404) return new ProviderError('unsupported')
  const now = Date.now()
  const delay = retry && /^\d+$/.test(retry) ? Number(retry) * 1000 : Date.parse(retry ?? '') - now
  const wait = Number.isSafeInteger(delay) && delay > 0 ? delay : undefined
  if (vendor === 'eodhd' && status === 402) {
    const untilMidnightUtc = 86_400_000 - (now % 86_400_000)
    return new ProviderError('throttled', Math.max(untilMidnightUtc, wait ?? 0))
  }
  if (status === 429 || (status === 503 && wait)) {
    return new ProviderError('throttled', wait ?? 60_000)
  }
  return new ProviderError('offline')
}

async function readJson(response: Response): Promise<unknown> {
  if (!response.body) throw new ProviderError('offline')
  // A year of daily bars is well under this budget. Bound decompressed bytes, even on chunked HTTP.
  const reader = response.body.getReader()
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let remaining = 256 * 1024
  let text = ''
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) return JSON.parse(text + decoder.decode())
      remaining -= value.byteLength
      if (remaining < 0) throw new ProviderError('offline')
      text += decoder.decode(value, { stream: true })
    }
  } finally {
    await reader.cancel()
  }
}

export async function equityJson(
  request: typeof fetch,
  key: string,
  route: { path: string } | { fields: string },
  params: Record<string, string>,
): Promise<unknown> {
  try {
    const url = new URL(
      'path' in route ? 'https://eodhd.com/api/' + route.path : 'https://api.tushare.pro/',
    )
    const options: RequestInit = { redirect: 'error' }
    if ('path' in route) {
      url.search = new URLSearchParams(params).toString()
      url.searchParams.set('fmt', 'json')
      url.searchParams.set('api_token', key)
    } else {
      options.method = 'POST'
      options.headers = { 'Content-Type': 'application/json' }
      options.body = JSON.stringify({
        api_name: 'hk_daily',
        token: key,
        params,
        fields: route.fields,
      })
    }
    const response = await request(url.href, options)
    if (response.status !== 200) {
      await response.body?.cancel()
      throw upstreamError(
        'path' in route ? 'eodhd' : 'tushare',
        response.status,
        response.headers.get('retry-after'),
      )
    }
    return await readJson(response)
  } catch (error) {
    if (error instanceof ProviderError) throw error
    throw new ProviderError('offline')
  }
}
