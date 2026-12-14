import type Decimal from 'decimal.js'
import { D, zero } from './precision'
import { splitDay, splitQuantity, validateSplit } from './split'
import { dateOnly, type Currency, type Quote } from '@marketverse/shared'
import type { Portfolio, Transaction } from './types'

export { D, zero }

function readAmount(input: string, label: string, allowZero = false): Decimal {
  if (typeof input !== 'string' || !/^\d{1,14}(?:\.\d{1,12})?$/.test(input)) {
    throw new Error(label + '格式无效，整数最多 14 位，小数最多 12 位。')
  }
  const amount = new D(input)
  if (!allowZero && amount.isZero()) throw new Error(label + '必须大于零。')
  return amount
}

export function checkRate(currency: Currency, rate: Decimal) {
  if (!['USD', 'CNY', 'HKD'].includes(currency)) throw new Error('不支持该币种。')
  if (!rate.isFinite() || rate.lte(0)) throw new Error('汇率必须大于零。')
  if (currency === 'USD' && !rate.eq(1)) throw new Error('美元折算率必须为 1。')
}

export function dollars(value: Decimal): number {
  const rounded = value.toDecimalPlaces(2)
  const number = rounded.toNumber()
  if (!Number.isFinite(number) || !rounded.eq(number)) throw new Error('金额超出可精确显示的范围。')
  return rounded.isZero() ? 0 : number
}

const iso =
  /^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.(\d+))?)?(?:Z|[+-]\d\d:\d\d)$/

export function ledgerTime(timestamp: string) {
  const time = Date.parse(timestamp)
  const parts = iso.exec(timestamp)
  if (
    !Number.isFinite(time) ||
    !parts ||
    new Date(timestamp.slice(0, 10)).toISOString().slice(0, 10) !== timestamp.slice(0, 10)
  ) {
    throw new Error('交易时间无效，请使用含时区的 ISO 时间。')
  }
  // Date.parse truncates sub-millisecond fractions accepted by the import schema.
  const remainder = (parts[1] ?? '').slice(3).replace(/0+$/, '')

  return { time, remainder }
}

type Time = ReturnType<typeof ledgerTime>

export function compareTime(a: Time, b: Time) {
  return a.time - b.time || a.remainder.localeCompare(b.remainder, 'en')
}

/** Compare two ISO instants, including the digits Date.parse would discard. */
export function compareTimestamps(a: string, b: string): number {
  return compareTime(ledgerTime(a), ledgerTime(b))
}

/** A date label cannot establish whether a mark preceded an intraday
 * corporate action. Compare to the exchange calendar, never to midnight UTC. */
export function postSplitPrice(
  mark: Pick<Quote, 'source' | 'timestamp'>,
  currency: Currency,
  effective: string,
) {
  if (!dateOnly(mark.source)) return compareTimestamps(mark.timestamp, effective) >= 0
  return mark.timestamp.slice(0, 10) > splitDay(currency, effective)
}

export function ordered(transactions: Transaction[]) {
  const ids = new Set<string>()
  const actions = new Set<string>()
  let splitMode: 'demo' | 'market' | undefined
  return transactions
    .map((transaction, journalIndex) => {
      const { timestamp, id } = transaction
      if (!id || typeof id !== 'string' || ids.has(id)) throw new Error('交易编号为空或重复。')
      ids.add(id)
      if (transaction.type === 'split') {
        const action = validateSplit(transaction)
        if (splitMode && action.mode !== splitMode) throw new Error('模拟拆股与真实拆股不可混合。')
        splitMode = action.mode
        const key = transaction.assetId + '/' + action.id
        const stamp = transaction.assetId + '/@' + splitDay(transaction.currency, timestamp)
        if (actions.has(key) || actions.has(stamp))
          throw new Error('该资产的拆股事件或生效日重复。')
        actions.add(key)
        actions.add(stamp)
      } else if (transaction.split !== undefined) throw new Error('普通流水不能附带拆股数据。')
      return { transaction, journalIndex, ...ledgerTime(timestamp) }
    })
    .sort(compareTime)
}

interface Position {
  quote: Quote
  quantity: Decimal
  localCost: Decimal
  usdCost: Decimal
}

// Allocate the carried cost proportionally. On a final sale take the exact
// remainder so a closed position cannot leave any residual basis.
function splitCost(position: Position, sold: Decimal) {
  const share = (cost: Decimal) =>
    sold.eq(position.quantity) ? cost : cost.mul(sold).div(position.quantity).toDecimalPlaces(48)
  return { localCost: share(position.localCost), usdCost: share(position.usdCost) }
}

export function openBook() {
  return {
    positions: new Map<string, Position>(),
    // Payment can follow a sale. Remember prior ownership without leaving a
    // zero-quantity lot in positions or treating the payment as a new purchase.
    owned: new Set<string>(),
    cash: zero,
    contributions: zero,
    withdrawals: zero,
    realized: zero,
    dividends: zero,
    fees: zero,
    fx: zero,
    cost: zero,
  }
}

export type Book = ReturnType<typeof openBook>

/** Consume one chronological, validated transaction. Keep costs unrounded until display. */
export function post(state: Book, catalog: Map<string, Quote>, tx: Transaction) {
  const { positions } = state
  let { cash, contributions, withdrawals, realized, dividends, fees, fx } = state
  const { type, currency, assetId } = tx
  if (type === 'split') {
    const action = validateSplit(tx)
    const previous = assetId && positions.get(assetId)
    if (
      !previous ||
      !['stock', 'etf'].includes(previous.quote.kind) ||
      previous.quote.currency !== currency
    )
      throw new Error('拆股生效时必须持有对应币种的股票或 ETF。')
    // Carry total basis unchanged. Do not materialize a synthetic sale or cash flow.
    if (!action.quantityAdjusted)
      positions.set(previous.quote.id, {
        ...previous,
        quantity: splitQuantity(previous.quantity, action.factor),
      })
    return
  }
  const quantity = readAmount(tx.quantity, '数量', type === 'set')
  const price = readAmount(tx.price, '价格或金额')
  const rate = readAmount(tx.fxRate, '汇率')
  checkRate(currency, rate)
  const fee = readAmount(tx.fee, '手续费', true).mul(rate)
  const local = quantity.mul(price)
  const usd = local.mul(rate)
  if (type !== 'buy' && type !== 'sell' && !fee.isZero()) {
    throw new Error('仅买卖交易可以附加手续费。')
  }
  if (type === 'set' || type === 'buy' || type === 'sell') {
    const quote = assetId && catalog.get(assetId)
    if (!quote || quote.kind === 'cash') throw new Error('找不到对应的持仓资产。')
    if (quote.currency !== currency) throw new Error('交易币种与资产报价币种不一致。')
    // Previous checkpoints share immutable position objects. Always replace the touched lot.
    const previous = positions.get(quote.id)
    const held = previous
      ? { ...previous }
      : {
          quote,
          quantity: zero,
          localCost: zero,
          usdCost: zero,
        }
    if (type === 'set') {
      // In-kind capital adjustment. No purchase, sale or cash movement.
      const delta = usd.minus(held.usdCost)
      if (delta.gt(0)) contributions = contributions.plus(delta)
      else withdrawals = withdrawals.minus(delta)
      held.quantity = quantity
      held.localCost = local
      held.usdCost = usd
    } else if (type === 'buy') {
      cash = cash.minus(usd).minus(fee)
      held.quantity = held.quantity.plus(quantity)
      held.localCost = held.localCost.plus(local)
      held.usdCost = held.usdCost.plus(usd)
    } else {
      if (held.quantity.lt(quantity)) throw new Error(quote.symbol + ' 持仓不足，无法卖出。')
      const sold = splitCost(held, quantity)
      const convertedBasis = sold.localCost.mul(rate)
      realized = realized.plus(usd.minus(convertedBasis))
      fx = fx.plus(convertedBasis.minus(sold.usdCost))
      cash = cash.plus(usd).minus(fee)
      held.quantity = held.quantity.minus(quantity)
      held.localCost = held.localCost.minus(sold.localCost)
      held.usdCost = held.usdCost.minus(sold.usdCost)
    }
    state.cost = state.cost.minus(previous?.usdCost ?? zero).plus(held.usdCost)
    fees = fees.plus(fee)
    if (held.quantity.isZero()) positions.delete(quote.id)
    else {
      positions.set(quote.id, held)
      state.owned.add(quote.id)
    }
  } else {
    if (!quantity.eq(1)) throw new Error('现金流水数量应为 1。')
    if (assetId !== undefined) {
      if (type !== 'dividend') throw new Error('只有股息流水可以附带来源资产。')
      const source = catalog.get(assetId)
      if (!source || !['stock', 'etf'].includes(source.kind) || !state.owned.has(assetId))
        throw new Error('股息入账前须有该股票或 ETF 的持仓记录。请核对时间与来源。')
      // The currency is the currency of the cash payment. It can differ
      // from the listing currency and carries its own historical FX rate.
    }
    switch (type) {
      case 'deposit':
        cash = cash.plus(usd)
        contributions = contributions.plus(usd)
        break
      case 'withdrawal':
        cash = cash.minus(usd)
        withdrawals = withdrawals.plus(usd)
        break
      case 'dividend':
        cash = cash.plus(usd)
        dividends = dividends.plus(usd)
        break
      case 'fee':
        cash = cash.minus(usd)
        fees = fees.plus(usd)
        break
      default:
        throw new Error('不支持该交易类型。')
    }
  }
  if (cash.lt(0)) throw new Error('现金余额不足，请检查交易时间、金额和手续费。')
  Object.assign(state, { cash, contributions, withdrawals, realized, dividends, fees, fx })
}

export function replay(portfolio: Portfolio, quotes: Quote[]) {
  const catalog = new Map(quotes.map((q) => [q.id, q]))
  const state = openBook()
  for (const { transaction } of ordered(portfolio.transactions)) post(state, catalog, transaction)
  return state
}
