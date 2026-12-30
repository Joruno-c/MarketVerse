import type { Instrument } from '@marketverse/shared'
import { ProviderError } from '../../provider'
import { StockBudget } from '../../stockBudget'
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
// One process-local budget across requests, groups, tabs and source modes.
const budget = new StockBudget()

async function query(ticker: string, request: typeof fetch, now: number): Promise<unknown> {
  const url = new URL('https://api.ashareapi.com/v1/quote')
  url.searchParams.set('code', ticker)
  let finish: ReturnType<StockBudget['reserve']> | undefined
  try {
    const raw = await worldJson({ now, request, signal: AbortSignal.timeout(9000) }, url, {
      pace: 0,
      maxBytes: 65536,
      onDispatch: () => {
        finish = budget.reserve(Date.now(), ticker.split(',').length)
      },
    })
    finish?.(raw)
    if (record(raw) && raw.retry_after_s !== undefined) {
      const delay = positive(raw.retry_after_s)
      const wait = delay && Number.isSafeInteger(delay * 1000) ? delay * 1000 : MINUTE
      budget.pause(Date.now(), wait)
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
