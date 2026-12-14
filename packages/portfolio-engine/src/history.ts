import type { Quote } from '@marketverse/shared'
import type { Holding, Portfolio, Summary, Transaction } from './types'
import { dollars, openBook, ordered, post, replay, type Book } from './ledger'
import { portfolioAssets } from './assets'

/** USD amounts at cost immediately after tx. Step zero precedes the first transaction. */
export interface HistoryStep {
  tx?: Transaction
  total: number
  cash: number
  profit: number
  count: number
  flow: number
  netInvested: number
}

export interface History {
  steps: HistoryStep[]
  at: (index: number) => Summary
}

// Whitelist the static fields. Never carry a live mark, synthetic tick, volume or provider timestamp
// back through the history. The price field in a historical holding is its unit cost.
function costIdentity({
  id,
  symbol,
  name,
  market,
  exchange,
  kind,
  currency,
  sector,
  industry,
  category,
}: Quote): Quote {
  return {
    id,
    symbol,
    name,
    market,
    exchange,
    kind,
    currency,
    sector,
    industry,
    category,
    price: NaN,
    change: NaN,
    marketCap: NaN,
    volume: NaN,
    turnover: NaN,
    rvol: NaN,
    timestamp: '',
    source: '本机账面成本',
    mode: 'demo',
  }
}

function bookSummary(book: Book, timestamp: string): Summary {
  const holdings: Holding[] = []
  for (const { quote, quantity, localCost, usdCost } of book.positions.values()) {
    const avgPrice = localCost.div(quantity).toDecimalPlaces(12)
    const cost = dollars(usdCost)
    holdings.push({
      quote: { ...quote, price: avgPrice.toNumber(), timestamp },
      quantity: quantity.toFixed(),
      avgPrice: avgPrice.toFixed(),
      avgFx: usdCost.div(localCost).toDecimalPlaces(12).toFixed(),
      cost,
      value: cost,
      unrealized: 0,
      fx: 0,
    })
  }
  const total = book.cash.plus(book.cost)
  return {
    holdings,
    cash: dollars(book.cash),
    total: dollars(total),
    contributions: dollars(book.contributions),
    withdrawals: dollars(book.withdrawals),
    realized: dollars(book.realized),
    unrealized: 0,
    dividends: dollars(book.dividends),
    fees: dollars(book.fees),
    fx: dollars(book.fx),
    profit: dollars(total.minus(book.contributions).plus(book.withdrawals)),
  }
}

const stride = 64
/** Current quantities and actual average costs for manual edits while a market mark is missing. */
export function bookAtCost(p: Portfolio, catalog: Quote[]) {
  return bookSummary(replay(p, portfolioAssets(p, catalog).map(costIdentity)), '')
}
function copyRow(tx: Transaction): Transaction {
  return tx.split ? { ...tx, split: { ...tx.split } } : { ...tx }
}

function checkpoint(book: Book): Book {
  // Decimal values and the previous version of each position are immutable.
  return { ...book, positions: new Map(book.positions), owned: new Set(book.owned) }
}

/** Saved snapshots refer to the first N inserted rows, not the first N chronological rows.
 * For a late insertion, keep checkpoints before the earliest changed instant and replay
 * the remainder in stable time order. A change of price alone needs no replay at all.
 */
export function booksByPrefix(p: Portfolio, catalog: Quote[]) {
  const assets = new Map(portfolioAssets(p, catalog).map((q) => [q.id, { ...q }]))
  const rows = ordered(p.transactions.map(copyRow))
  const rank = new Array<number>(rows.length)
  rows.forEach(({ journalIndex }, i) => {
    rank[journalIndex] = i
  })
  const end = [0]
  for (const i of rank) end.push(Math.max(end[end.length - 1], i + 1))

  const initial = openBook()
  let cached = { size: 0, state: initial, checkpoints: [initial] }
  return (size: number): Book => {
    if (!Number.isInteger(size) || size < 0 || size > rows.length)
      throw new RangeError('快照账本长度超出范围。')
    if (size === cached.size) return cached.state

    let first = Math.min(end[size], end[cached.size])
    for (let i = Math.min(size, cached.size); i < Math.max(size, cached.size); i++) {
      first = Math.min(first, rank[i])
    }
    const block = Math.floor(first / stride)
    const checkpoints = cached.checkpoints.slice(0, block + 1)
    const state = checkpoint(checkpoints[block])
    for (let i = block * stride; i < end[size]; i++) {
      const { transaction, journalIndex } = rows[i]
      if (journalIndex < size) post(state, assets, transaction)
      if ((i + 1) % stride === 0) checkpoints.push(checkpoint(state))
    }
    cached = { size, state, checkpoints }
    return state
  }
}

/** One chronological pass for all chart points. A seek replays at most 63 rows. */
export function buildHistory(p: Portfolio, catalog: Quote[]): History {
  const assets = new Map(portfolioAssets(p, catalog).map((q) => [q.id, costIdentity(q)]))
  const rows = ordered(p.transactions).map(({ transaction }) => copyRow(transaction))
  const state = openBook()
  const checkpoints = [checkpoint(state)]
  const steps: HistoryStep[] = [{ total: 0, cash: 0, profit: 0, count: 0, flow: 0, netInvested: 0 }]
  let previousNet = state.contributions
  for (const tx of rows) {
    post(state, assets, tx)
    const net = state.contributions.minus(state.withdrawals)
    const total = state.cash.plus(state.cost)
    if (steps.length % stride === 0) checkpoints.push(checkpoint(state))
    steps.push({
      tx: copyRow(tx),
      total: dollars(total),
      cash: dollars(state.cash),
      profit: dollars(total.minus(net)),
      count: state.positions.size,
      flow: dollars(net.minus(previousNet)),
      netInvested: dollars(net),
    })
    previousNet = net
  }
  function at(index: number) {
    if (!Number.isInteger(index) || index < 0 || index > rows.length)
      throw new RangeError('历史节点超出账本范围。')
    const block = Math.floor(index / stride)
    const book = checkpoint(checkpoints[block])
    for (let i = block * stride; i < index; i++) post(book, assets, rows[i])
    return bookSummary(book, rows[index - 1]?.timestamp ?? '')
  }
  return { steps, at }
}
