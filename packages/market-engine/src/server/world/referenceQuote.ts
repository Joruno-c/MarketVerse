import type { RealRow, WorldItem } from '@marketverse/shared'
import type { DojoRow } from './dojo'

// Only expose quantities in consistent units. The reference file does not
// establish whether outstanding shares are the turnover denominator.
export function referenceQuote(id: string, row: DojoRow): RealRow {
  const q: RealRow = {
    id,
    price: row.price,
    timestamp: row.date + 'T00:00:00.000Z',
    mode: 'delayed',
    source: 'AlphaDojo · 交易日参考价',
  }
  // dojoRows checks percentage against previous close, volume against amount
  // and the OHLC range, and market cap against price times outstanding shares.
  if (row.change !== undefined && row.previous !== undefined) {
    q.change = row.change
    q.absoluteChange = row.price - row.previous
  }
  if (row.volume !== undefined && row.amount !== undefined) {
    q.volume = row.volume
    q.turnover = row.amount
  }
  if (row.marketCap !== undefined && row.totalShares !== undefined) q.marketCap = row.marketCap
  return q
}

/** Display the vendor's share basis without using it for turnover or
 * re-computing the market cap of another feed. ADR ratios and multiple share
 * classes can make this materially different from the listed share count. */
export function attachReferenceShares(item: WorldItem, row: DojoRow): WorldItem {
  const n = row.totalShares
  if (
    item.kind !== 'stock' ||
    row.kind !== 'stock' ||
    !n ||
    !Number.isSafeInteger(n) ||
    n < 1 ||
    !row.marketCap ||
    !(Math.abs((n * row.price) / row.marketCap - 1) < 0.002)
  )
    return item
  const shares: NonNullable<WorldItem['referenceShares']> = {
    date: row.date,
    source: 'AlphaDojo',
    count: n,
  }
  if (row.priorShares?.length) shares.previous = row.priorShares
  return { ...item, referenceShares: shares }
}
