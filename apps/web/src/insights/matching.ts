import type { Quote } from '@marketverse/shared'

type Identified = Quote & { isin?: string }

/** Corporate actions belong to a listing. Market metrics belong to a particular
 * observation of that listing and must additionally match the actual mark. */
export function sameListing(a: Identified, b: Identified) {
  return (
    a.id === b.id &&
    a.symbol === b.symbol &&
    a.exchange === b.exchange &&
    a.kind === b.kind &&
    a.market === b.market &&
    a.currency === b.currency &&
    (!a.isin || !b.isin || a.isin === b.isin)
  )
}

export function matchingView<T extends { quote: Quote }>(q: Quote, view?: T) {
  const reference = view?.quote
  if (
    !view ||
    !reference ||
    !sameListing(q, reference) ||
    q.source !== reference.source ||
    q.mode !== reference.mode ||
    q.splitFactor !== reference.splitFactor ||
    q.price !== reference.price ||
    // Current holdings retain the original quote. A field that disappears
    // at the same timestamp must not borrow the previous quantity or amount.
    // Both materializers use NaN for an absent daily field.
    !Object.is(q.volume, reference.volume) ||
    !Object.is(q.turnover, reference.turnover) ||
    !Object.is(q.turnover24h, reference.turnover24h) ||
    !(q.price > 0) ||
    !Number.isFinite(q.price) ||
    Date.parse(q.timestamp) !== Date.parse(reference.timestamp)
  )
    return
  return view
}

export function personalViews<T extends { quote: Quote }>(
  markets: ReadonlyMap<string, T>,
  marks?: readonly { quote: Quote }[],
) {
  const matched = new Map<string, T>()
  for (const { quote } of marks ?? []) {
    const view = matchingView(quote, markets.get(quote.id))
    if (view) matched.set(quote.id, view)
  }
  return matched
}
