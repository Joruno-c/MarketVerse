import type { WorldItem } from './world'

type Counter = Pick<WorldItem, 'market' | 'exchange' | 'id' | 'symbol' | 'name' | 'currency'> & {
  kind: WorldItem['kind'] | 'cash'
}

// Nasdaq ECA 2026-933 and 2026-925. The transitional rows on Dec 13
// combined an old symbol with the new security title. Neither the original
// title nor a later listing under a new or reused symbol is an alias.
export function restrictedUSCounter(item: Counter) {
  return (
    item.market === 'US' &&
    item.exchange === 'NASDAQ' &&
    item.currency === 'USD' &&
    item.kind === 'stock' &&
    ((item.symbol === 'NXTC' &&
      item.name === 'Avere Therapeutics, Inc. - Common Stock' &&
      item.id === 'NASDAQ:stock:NXTC:USD') ||
      (item.symbol === 'RYET' &&
        item.name === 'Formind Group Inc. - Class A Ordinary Shares' &&
        item.id === 'NASDAQ:stock:RYET:USD'))
  )
}
