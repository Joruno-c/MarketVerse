import type Decimal from 'decimal.js'
import type { Currency, Quote } from '@marketverse/shared'
import type { Portfolio, SplitRecord, Transaction } from './types'
import { D } from './precision'

export interface SplitState {
  quantity: string
  price: string
  applied: string[]
}
const eventId = /^[A-Za-z0-9_.:-]{1,96}$/

// The current equity/ETF catalog has one exchange zone per currency.
// Journal entries preserve the currency even if a quote is unavailable.
const calendars = {
  USD: new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/New_York' }),
  HKD: new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Hong_Kong' }),
  CNY: new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' }),
}
export function splitDay(currency: Currency, timestamp: string) {
  return calendars[currency].format(new Date(timestamp))
}

function multiplier(value: string) {
  if (
    typeof value !== 'string' ||
    !/^\d{1,4}(?:\.\d{1,6})?$/.test(value) ||
    new D(value).lte(1) ||
    new D(value).gt(1000)
  )
    throw new Error('拆股倍数应大于 1 且不超过 1000，最多 6 位小数。')
  return new D(value)
}

export function splitQuantity(current: Decimal, factor: string) {
  const result = current.times(multiplier(factor))
  if (!result.isFinite() || result.lt(0) || result.gte('1e14') || result.decimalPlaces() > 12)
    throw new Error('拆股后的持仓数量超出可记录精度，未作调整。')
  return result
}

/** The quantity source and the price source can have different adjustment
 * conventions. Store the returned applied list with the matching pair. */
export function applySplit(
  state: SplitState,
  event: { id: string; factor: string; quantityAdjusted?: boolean; priceAdjusted?: boolean },
): SplitState {
  const ratio = multiplier(event.factor)
  if (
    typeof event.id !== 'string' ||
    !eventId.test(event.id) ||
    (event.quantityAdjusted !== undefined && typeof event.quantityAdjusted !== 'boolean') ||
    (event.priceAdjusted !== undefined && typeof event.priceAdjusted !== 'boolean') ||
    !Array.isArray(state.applied) ||
    state.applied.some((id) => typeof id !== 'string' || !eventId.test(id)) ||
    new Set(state.applied).size !== state.applied.length ||
    typeof state.quantity !== 'string' ||
    typeof state.price !== 'string' ||
    !/^\d{1,14}(?:\.\d{1,12})?$/.test(state.quantity) ||
    !/^\d{1,32}(?:\.\d{1,96})?$/.test(state.price) ||
    !new D(state.price).gt(0)
  )
    throw new Error('拆股编号、数量或单价无效。')
  if (state.applied.includes(event.id)) return state
  const quantity = event.quantityAdjusted
    ? state.quantity
    : splitQuantity(new D(state.quantity), event.factor).toFixed()
  const price = event.priceAdjusted
    ? state.price
    : new D(state.price).div(ratio).toDecimalPlaces(48).toFixed()
  if (!new D(price).gt(0)) throw new Error('拆股后价格精度不够，未作调整。')
  return { quantity, price, applied: [...state.applied, event.id] }
}

export function validateSplit(tx: Transaction) {
  const action = tx.split
  if (
    !action ||
    !tx.assetId ||
    typeof action.id !== 'string' ||
    !eventId.test(action.id) ||
    !['demo', 'market'].includes(action.mode) ||
    typeof action.quantityAdjusted !== 'boolean' ||
    tx.type !== 'split' ||
    tx.price !== '1' ||
    tx.quantity !== '1' ||
    tx.fxRate !== '1' ||
    tx.fee !== '0' ||
    !Number.isFinite(Date.parse(tx.timestamp))
  )
    throw new Error('拆股事件无效。')
  multiplier(action.factor)
  return action
}

/** Append once per asset and event. Refuse conflicting revisions rather
 * than rewriting either a historical ledger or a captured snapshot. */
export function appendSplit(
  p: Portfolio,
  asset: Pick<Quote, 'id' | 'currency' | 'kind'>,
  timestamp: string,
  action: SplitRecord,
): Portfolio {
  const row: Transaction = {
    id: crypto.randomUUID(),
    type: 'split',
    assetId: asset.id,
    timestamp,
    currency: asset.currency,
    quantity: '1',
    price: '1',
    fxRate: '1',
    fee: '0',
    split: { ...action },
  }
  validateSplit(row)
  if (!['stock', 'etf'].includes(asset.kind)) throw new Error('仅支持股票和 ETF 拆股。')
  for (const tx of p.transactions) {
    if (!tx.split) continue
    if (tx.split.mode !== action.mode) throw new Error('模拟拆股与真实拆股不可混合。')
    if (tx.assetId !== asset.id) continue
    if (tx.split.id === action.id) {
      if (
        !new D(tx.split.factor).eq(action.factor) ||
        tx.split.quantityAdjusted !== action.quantityAdjusted ||
        Date.parse(tx.timestamp) !== Date.parse(timestamp)
      )
        throw new Error('该拆股编号已存在，生效时间、口径或倍数不一致。')
      return p
    }
    if (splitDay(asset.currency, tx.timestamp) === splitDay(asset.currency, timestamp))
      throw new Error('该资产当日已记录拆股。')
  }
  return { ...p, transactions: [...p.transactions, row] }
}

/** The demo stream is a fixed, unadjusted tape. Only convert that tape
 * for the local practice copy. Live quotes and saved marks are never scaled. */
export function demoSplitQuotes(p: Portfolio, raw: Quote[]) {
  const divisors = new Map<string, Decimal>()
  for (const tx of p.transactions) {
    if (tx.split?.mode !== 'demo' || tx.split.quantityAdjusted || !tx.assetId) continue
    const current = divisors.get(tx.assetId) ?? new D(1)
    const ratio = current.mul(multiplier(tx.split.factor))
    if (ratio.gt('1e12')) throw new Error('累计拆股倍数过高，无法可靠表示模拟单价。')
    divisors.set(tx.assetId, ratio)
  }
  if (!divisors.size) return raw
  return raw.map((q) => {
    const factor = divisors.get(q.id)
    if (!factor || q.mode !== 'demo') return q
    const price = new D(q.price).div(factor).toNumber()
    if (!Number.isFinite(price) || price <= 0) throw new Error('模拟拆股价格无效。')
    return { ...q, price, absoluteChange: undefined, source: '本地拆股演示' }
  })
}
