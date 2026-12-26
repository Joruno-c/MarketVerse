import { dateOnly, type Quote } from '@marketverse/shared'
import { compareTimestamps, ordered, postSplitPrice } from './ledger'
import { D } from './precision'
import { applySplit, splitDay, type SplitState } from './split'
import type { CitySnapshot, Transaction } from './types'

type Endpoint = Pick<CitySnapshot, 'mode' | 'at'> & {
  quantity: string
  quote: Pick<Quote, 'id' | 'price' | 'kind' | 'source' | 'currency' | 'timestamp'>
}

/** The caller slices the original journal by insertion count first.
 * Never scale a saved endpoint or infer a corporate action from a price move. */
export function snapshotBasis(
  start: Endpoint,
  end: Endpoint,
  added: readonly Transaction[],
): SplitState {
  const q = start.quote
  const invalid = () => new Error('拆股口径待核。')
  if (
    q.id !== end.quote.id ||
    q.currency !== end.quote.currency ||
    start.mode !== end.mode ||
    compareTimestamps(start.at, end.at) >= 0 ||
    !Number.isFinite(q.price) ||
    q.price <= 0 ||
    !Number.isFinite(end.quote.price) ||
    end.quote.price <= 0 ||
    !/^\d{1,18}(?:\.\d{1,12})?$/.test(start.quantity) ||
    !new D(start.quantity).gt(0)
  )
    throw invalid()
  let state: SplitState = { quantity: start.quantity, price: new D(q.price).toFixed(), applied: [] }
  // ordered validates duplicate transaction IDs, split IDs, business dates,
  // action shape and multipliers using the same rules as the ledger.
  const splits = ordered(added.filter((t) => t.assetId === q.id && t.type === 'split'))
  for (const { transaction: tx } of splits) {
    const action = tx.split!
    if (
      !['stock', 'etf'].includes(q.kind) ||
      tx.currency !== q.currency ||
      action.mode !== start.mode ||
      compareTimestamps(tx.timestamp, start.at) <= 0 ||
      compareTimestamps(tx.timestamp, end.at) > 0 ||
      // A preadjusted lot says nothing about the basis of a saved mark.
      action.quantityAdjusted
    )
      throw invalid()
    if (start.mode === 'market') {
      const prior = dateOnly(q.source)
        ? q.timestamp.slice(0, 10) < splitDay(q.currency, tx.timestamp)
        : compareTimestamps(q.timestamp, tx.timestamp) < 0
      if (!prior || !postSplitPrice(end.quote, q.currency, tx.timestamp)) throw invalid()
    }
    state = applySplit(state, action)
  }
  return state
}
