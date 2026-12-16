import { scaled } from '@marketverse/city-engine'
import type { Market } from '@marketverse/shared'

export const emptyPlotHeight = 2.15

/** Initial map height, in the quoted currency. No share count or market
 * cap is inferred. Display-only instruments never enter the portfolio model. */
export function priceHeight(market: Market, price: number) {
  const crypto = market === 'CRYPTO'
  return 2.1 + 8.8 * scaled(price, crypto ? 0.000001 : 0.25, crypto ? 150000 : 1200)
}
