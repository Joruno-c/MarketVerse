import type { CryptoVenueReport, WorldItem } from '@marketverse/shared'
import { ProviderError } from '../../provider'
import type { WorldOptions } from './types'
import { positive, record, safeLabel, unsigned, worldJson } from './usTransport'

type Quality = NonNullable<CryptoVenueReport['quality']>
type Market = NonNullable<CryptoVenueReport['markets']>[number]
type Project = { ref: string; symbol: string }
const DAY = 86400000
const transport = { pace: 1050, maxBytes: 512 * 1024, pauseOnForbidden: true }

function label(value: unknown, max: number) {
  const text = safeLabel(value, max)
  return text && value === text && !/[<>]|:\/\//.test(text) ? text : undefined
}

// Require the UTC time on the actual measurement. Fetch time, project time
// and the timestamps of other pairs cannot substitute for it.
function instant(value: unknown, now: number) {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,9})?Z$/.test(value))
    return
  const time = Date.parse(value)
  if (!Number.isFinite(time) || time <= 0 || time > now + 60000) return
  const iso = new Date(time).toISOString()
  if (iso.slice(0, 19) !== value.slice(0, 19)) return
  return { iso, expired: now - time > DAY }
}

function count(value: unknown) {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : undefined
}

function validResponse(value: unknown): value is Record<string, unknown> {
  return record(value) && !value.error && value.success !== false && value.status !== 'error'
}

function quality(raw: unknown, project: Project, now: number): Quality | undefined {
  if (!validResponse(raw) || !record(raw.data) || !record(raw.meta)) return
  const { data, meta } = raw
  if (
    data.coin_id !== project.ref ||
    data.symbol !== project.symbol ||
    (meta.coin_id !== undefined && meta.coin_id !== project.ref) ||
    !record(data.data_quality)
  )
    return
  const clock = instant(meta.data_as_of, now)
  if (!clock) return
  const { status, is_stale } = data.data_quality
  const stale = clock.expired || is_stale === true || status === 'stale'
  if (!stale && is_stale !== false) return
  const result: Quality = {
    asOf: clock.iso,
    stale,
    status: status === 'ok' || status === 'warning' || status === 'stale' ? status : 'unknown',
  }
  if (stale || !record(data.liquidity)) return result
  const { rating, active_exchanges, active_pairs } = data.liquidity
  const exchanges = count(active_exchanges),
    pairs = count(active_pairs)
  if (
    exchanges !== undefined &&
    pairs !== undefined &&
    (pairs < exchanges || (exchanges === 0 && pairs > 0))
  )
    return result
  if (exchanges !== undefined) result.exchanges = exchanges
  if (pairs !== undefined) result.pairs = pairs
  if (
    rating === 'high' ||
    rating === 'medium' ||
    rating === 'low' ||
    rating === 'very_low' ||
    rating === 'none'
  )
    result.level = rating
  return result
}

function markets(raw: unknown, project: Project, now: number): Market[] | undefined {
  if (
    !validResponse(raw) ||
    !record(raw.meta) ||
    raw.meta.coin_id !== project.ref ||
    (raw.meta.symbol !== undefined && raw.meta.symbol !== project.symbol) ||
    !Array.isArray(raw.data) ||
    raw.data.length > 5000
  )
    return
  if (raw.data.length === 0) return []
  const result: Market[] = []
  for (const row of raw.data) {
    if (
      !record(row) ||
      row.base !== project.symbol ||
      (row.coin_id !== undefined && row.coin_id !== project.ref)
    )
      continue
    const name = label(row.name, 120),
      quote = label(row.quote, 80)
    const clock = instant(row.time, now)
    const price = positive(row.price),
      usd = positive(row.price_usd)
    if (
      !name ||
      !quote ||
      /\s/.test(quote) ||
      !clock ||
      clock.expired ||
      !price ||
      !usd ||
      quote.normalize('NFKC').toUpperCase() === project.symbol.normalize('NFKC').toUpperCase()
    )
      continue
    const volumeUsd = unsigned(row.volume_usd)
    result.push({
      name,
      quote,
      price,
      usd,
      time: clock.iso,
      ...(volumeUsd === undefined ? {} : { volumeUsd }),
    })
  }
  if (!result.length) return
  // Keep individual pairs separate. Do not derive a quote or volume total
  // from the subset returned by the provider.
  return result.sort((a, b) => (b.volumeUsd ?? -1) - (a.volumeUsd ?? -1)).slice(0, 50)
}

/** An on-demand read for an existing aggregate-directory project. Never
 * request a symbol, exchange name, or URL supplied by the client or feed. */
export async function cryptoVenues(item: WorldItem, o: WorldOptions): Promise<CryptoVenueReport> {
  o.signal?.throwIfAborted()
  const { id, ref, symbol } = item
  if (
    item.market !== 'CRYPTO' ||
    item.kind !== 'crypto' ||
    item.exchange !== 'COINLORE' ||
    item.currency !== 'USD' ||
    typeof ref !== 'string' ||
    !/^[1-9]\d{0,14}$/.test(ref) ||
    id !== 'COINLORE:crypto:C' + ref + ':USD' ||
    !label(symbol, 80) ||
    !Number.isFinite(o.now) ||
    o.now <= 0 ||
    !Number.isFinite(new Date(o.now).getTime())
  )
    throw new ProviderError('unsupported')
  const project = { ref, symbol }
  const start = Date.now()
  const clock = () => o.now + Math.max(0, Date.now() - start)
  const read = async (part: 'liquidity' | 'markets') => {
    o.signal?.throwIfAborted()
    const url = new URL('https://api.coinlore.net/api/v2/coin/' + part + '/')
    url.searchParams.set('id', ref)
    try {
      return await worldJson(o, url, transport)
    } catch (error) {
      o.signal?.throwIfAborted()
      if (error instanceof ProviderError && error.code === 'throttled') throw error
    }
  }
  const info = await read('liquidity')
  let raw: unknown
  try {
    raw = await read('markets')
  } catch (error) {
    o.signal?.throwIfAborted()
    if (!(
      error instanceof ProviderError &&
      error.code === 'throttled' &&
      quality(info, project, clock())
    ))
      throw error
  }
  o.signal?.throwIfAborted()
  const now = clock()
  const status = quality(info, project, now),
    pairs = markets(raw, project, now)
  if (!status && !pairs) throw new ProviderError('offline')
  return {
    id,
    checkedAt: new Date(now).toISOString(),
    ...(status ? { quality: status } : {}),
    ...(pairs ? { markets: pairs } : {}),
  }
}
