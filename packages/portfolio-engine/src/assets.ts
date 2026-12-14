import type { Quote } from '@marketverse/shared'
import type { Portfolio } from './types'
import { dollars, replay } from './ledger'

/** Complete historical identities without introducing a synthetic price. */
export function portfolioAssets(p: Portfolio, catalog: Quote[]): Quote[] {
  if (!p.instruments?.length) return catalog
  const index = new Map(catalog.map((q) => [q.id, q]))
  for (const a of p.instruments) {
    const matched = index.get(a.id)
    if (matched) {
      if (
        matched.currency !== a.currency ||
        matched.exchange !== a.exchange ||
        matched.kind !== a.kind ||
        matched.symbol !== a.symbol ||
        matched.market !== a.market
      )
        throw new Error('资产标识、交易市场或币种不一致。')
      continue
    }
    index.set(a.id, {
      ...a,
      price: NaN,
      change: NaN,
      marketCap: NaN,
      volume: NaN,
      turnover: NaN,
      rvol: NaN,
      timestamp: '',
      source: '本机资产档案',
      mode: 'delayed',
    })
  }
  return [...index.values()]
}

/** A backup can be validated at historical cost offline. No market value is inferred. */
export function auditLedger(p: Portfolio, catalog: Quote[]) {
  const b = replay(p, portfolioAssets(p, catalog))
  for (const n of [
    b.cash,
    b.contributions,
    b.withdrawals,
    b.realized,
    b.fees,
    b.dividends,
    b.fx,
    b.cost,
  ])
    dollars(n)
  for (const lot of b.positions.values()) dollars(lot.usdCost)
  const total = b.cash.plus(b.cost)
  dollars(total)
  dollars(total.minus(b.contributions).plus(b.withdrawals))
}
