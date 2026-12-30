import type { Instrument } from '@marketverse/shared'
import { ProviderError } from '../../provider'
import { MINUTE } from '../../session'
import {
  parseAShare,
  parseReference,
  referenceCode,
  stockQueryCode,
  type AShareResult,
} from '../../stockSession'
import { parseStockGroup, stockGroupCodes } from '../../stockGroup'
import { positive, record, worldJson } from './usTransport'

export { expectedStockSession, parseAShare, type AShareResult } from '../../stockSession'
const DAY = 1440 * MINUTE

// Local gateway shared across public source modes, never called via a portfolio.
// The documented anonymous script budget is 2/minute and 2,000/day per IP.
// Reserve slots at dispatch, not before queuing. The transport honors HTTP Retry-After.
let dispatched: number[] = []
let blockedUntil = 0
function reserve() {
  const ts = Date.now()
  dispatched = dispatched.filter((t) => ts - t < DAY)
  const ready = Math.max(
    blockedUntil,
    dispatched.length >= 2000 ? dispatched[0] + DAY : 0,
    dispatched.length >= 2 ? dispatched[dispatched.length - 2] + MINUTE + 100 : 0,
  )
  if (ts < ready) throw new ProviderError('throttled', ready - ts)
  dispatched.push(ts)
}

async function query(ticker: string, request: typeof fetch, now: number): Promise<unknown> {
  const url = new URL('https://api.ashareapi.com/v1/quote')
  url.searchParams.set('code', ticker)
  try {
    const raw = await worldJson({ now, request, signal: AbortSignal.timeout(9000) }, url, {
      pace: 0,
      maxBytes: 65536,
      onDispatch: reserve,
    })
    if (record(raw) && raw.retry_after_s !== undefined) {
      const delay = positive(raw.retry_after_s)
      const wait = delay && Number.isSafeInteger(delay * 1000) ? delay * 1000 : MINUTE
      blockedUntil = Math.max(blockedUntil, Date.now() + wait)
      throw new ProviderError('throttled', wait)
    }
    return raw
  } catch (e) {
    if (e instanceof ProviderError) throw e
    throw new ProviderError('offline')
  }
}

export async function referenceQuote(id: string, request: typeof fetch, now: number) {
  const ticker = referenceCode(id)
  if (!ticker) throw new ProviderError('unsupported')
  return parseReference(id, await query(ticker, request, now), now)
}

export async function ashareQuote(
  item: Instrument,
  request: typeof fetch,
  now: number,
): Promise<AShareResult> {
  const ticker = stockQueryCode(item)
  if (!ticker) throw new ProviderError('unsupported')
  return parseAShare(item, await query(ticker, request, now), now)
}

export async function ashareGroup(
  items: readonly Instrument[],
  request: typeof fetch,
  now: number,
) {
  const codes = stockGroupCodes(items)
  return parseStockGroup(items, await query(codes.join(','), request, now), now)
}
