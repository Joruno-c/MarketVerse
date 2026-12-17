import type { WorldBar, WorldHistory, WorldItem } from '@marketverse/shared'
import { ProviderError } from '../../provider'
import { isKrakenUsd } from './krakenSpot'
import type { WorldOptions } from './types'
import { record, worldJson } from './usTransport'

const day = 86400
const limit = 365
const paused = new WeakMap<typeof fetch, number>()
const malformed = () => new ProviderError('offline')
const unavailable = () => new ProviderError('unsupported')

function marketPair(item: WorldItem) {
  const { symbol, quote } = item
  if (
    item.market !== 'CRYPTO' ||
    item.exchange !== 'KRAKEN' ||
    item.kind !== 'crypto' ||
    item.currency !== 'USD' ||
    item.category !== '美元现货' ||
    item.board !== '正常交易' ||
    item.note ||
    typeof symbol !== 'string' ||
    !isKrakenUsd(symbol) ||
    item.id !== 'KRAKEN:crypto:' + symbol + ':USD' ||
    item.ref !== symbol + '/USD' ||
    (quote &&
      (quote.id !== item.id || quote.source !== 'Kraken · 美元现货' || quote.mode !== 'live'))
  )
    throw unavailable()
  return item.ref
}

function decimal(value: unknown) {
  return typeof value === 'string' && value.length <= 48 && /^(?:0|[1-9]\d*)(?:\.\d+)?$/.test(value)
    ? Number(value)
    : NaN
}

// Kraken OHLC tuples are [UTC seconds, O, H, L, C, VWAP, base quantity, trade count].
// The endpoint documents a zero-trade candle only as an unchanged prior close.
// Never infer an absent candle or manufacture volume from the price.
export function krakenCandle(raw: unknown[], time: number, prior?: WorldBar): WorldBar | undefined {
  const open = decimal(raw[1]),
    high = decimal(raw[2]),
    low = decimal(raw[3]),
    close = decimal(raw[4]),
    vwap = decimal(raw[5]),
    volume = decimal(raw[6]),
    count = raw[7]
  if (
    typeof count !== 'number' ||
    !Number.isSafeInteger(count) ||
    count < 0 ||
    !(low > 0 && high <= 1e12 && low <= open && open <= high && low <= close && close <= high) ||
    !(volume >= 0 && volume <= 1e25)
  )
    return
  if (count === 0) {
    if (
      !prior ||
      prior.time !== time - day ||
      low !== high ||
      prior.close !== close ||
      volume !== 0 ||
      vwap !== 0
    )
      return
  } else if (!(volume > 0 && low <= vwap && vwap <= high)) return
  return { time, open, high, low, close, volume }
}

// https://docs.kraken.com/api-reference/market-data/get-ohlc-data
// The final tuple always represents the still-open interval. Require an
// exact display key, a current UTC boundary and the last committed cursor.
function series(data: unknown, pair: string, today: number, request: typeof fetch): WorldHistory {
  if (!record(data) || !Array.isArray(data.error)) throw malformed()
  if (data.error.length) {
    // Kraken can also report a cooldown inside a successful HTTP response.
    for (const error of data.error) {
      if (typeof error !== 'string' || !/rate limit|throttl/i.test(error)) continue
      const end = /throttled:\s*(\d{10})\s*$/i.exec(error)?.[1]
      const start = Date.now()
      const delay = Math.max(60000, end ? Number(end) * 1000 - start : 0)
      paused.set(request, start + delay)
      throw new ProviderError('throttled', delay)
    }
    if (data.error.includes('EQuery:Unknown asset pair')) throw unavailable()
    throw malformed()
  }
  const result = data.result
  if (!record(result) || Object.keys(result).length !== 2 || !Object.hasOwn(result, pair))
    throw malformed()
  const rows = result[pair]
  if (!Array.isArray(rows) || rows.length > limit + 2) throw malformed()
  if (rows.length < 3) throw unavailable()
  if (result.last !== today - day) throw malformed()
  const bars: WorldBar[] = []
  let previous = 0
  for (const raw of rows) {
    if (!Array.isArray(raw) || raw.length !== 8) throw malformed()
    const time = raw[0]
    if (
      !Number.isSafeInteger(time) ||
      time % day !== 0 ||
      time <= previous ||
      time > today ||
      time < today - (limit + 1) * day
    )
      throw malformed()
    previous = time
    if (time === today) continue
    if (bars.at(-1)?.time !== time - day) bars.length = 0
    const bar = krakenCandle(raw, time, bars.at(-1))
    if (bar) bars.push(bar)
    else bars.length = 0
  }
  if (previous !== today) throw malformed()
  if (bars.length < 2 || bars.at(-1)?.time !== today - day) throw unavailable()
  const completed = bars.slice(-limit)
  return {
    points: completed.map(({ time, close }) => ({ time, value: close })),
    bars: completed,
    source: 'Kraken · UTC 已完成日线',
    daily: true,
  }
}

export async function krakenHistory(item: WorldItem, options: WorldOptions): Promise<WorldHistory> {
  const pair = marketPair(item)
  const today = Math.floor(options.now / (day * 1000)) * day
  if (!Number.isSafeInteger(today) || today <= (limit + 1) * day) throw unavailable()
  const url = new URL('https://api.kraken.com/0/public/OHLC')
  url.searchParams.set('pair', pair)
  url.searchParams.set('assetVersion', '1')
  url.searchParams.set('interval', '1440')
  // Request one predecessor to verify a zero-trade first displayed day.
  url.searchParams.set('since', String(today - (limit + 1) * day))
  const { request } = options
  const data = await worldJson(
    {
      ...options,
      request: (input, init) => {
        const wait = (paused.get(request) ?? 0) - Date.now()
        if (wait > 0) throw new ProviderError('throttled', wait)
        return request(input, { ...init, credentials: 'omit' })
      },
    },
    url,
    { pace: 1100, maxBytes: 192 * 1024, pauseOnForbidden: true, retryFloorMs: 60000 },
  )
  return series(data, pair, today, request)
}
