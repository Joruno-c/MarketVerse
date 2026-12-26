import type { FxRates, Quote } from '@marketverse/shared'
import type { Holding, Portfolio, Summary } from './types'
import { D, zero, checkRate, dollars, replay, type Book } from './ledger'
import { booksByPrefix } from './history'
import { portfolioAssets } from './assets'

export * from './types'
export { portfolioAssets, auditLedger } from './assets'
export { applySplit, appendSplit, demoSplitQuotes, splitDay, type SplitState } from './split'
export { positionValue, positionChange, type PositionPoint } from './position'
export { snapshotBasis } from './snapshotBasis'
export { snapshotAttribution } from './snapshotAttribution'
export { compareTimestamps, postSplitPrice } from './ledger'
export { buildHistory, bookAtCost, type HistoryStep, type History } from './history'
export {
  concentration,
  snapshotMetrics,
  snapshotPath,
  leadingDistrict,
  type Concentration,
  type SnapshotMetrics,
} from './metrics'

export const defaultThresholds = [1_000, 5_000, 10_000, 25_000, 50_000, 100_000, 500_000]

export function buildingLevel(value: number, thresholds = defaultThresholds): number {
  if (
    thresholds.length !== 7 ||
    thresholds.some((n, i) => !Number.isFinite(n) || n <= (thresholds[i - 1] ?? 0))
  ) {
    throw new Error('请按从小到大的顺序填写七个正数门槛。')
  }
  return 1 + thresholds.filter((n) => Number.isFinite(value) && value >= n).length
}

/** The seven stored USD thresholds define a fixed piecewise log scale.
 * Preserve the v0.5 curve through level 7. The final level has a smooth
 * bounded tail so increasing a large position can still increase its height. */
export function positionHeight(value: number, thresholds = defaultThresholds) {
  if (!Number.isFinite(value) || value < 0) throw new Error('持仓体量只支持非负、有限的美元价值。')
  const level = buildingLevel(value, thresholds)
  const low = thresholds[level - 2] ?? 0
  const high = thresholds[level - 1]
  const progress =
    high === undefined
      ? 1 - 1 / (1 + Math.log1p((value - low) / low))
      : Math.log1p(9 * ((value - low) / (high - low))) / Math.LN10
  return 1.35 + 1.42 * (level - 1 + progress)
}

export function activePositions(portfolio: Portfolio, catalog: Quote[]) {
  const { positions } = replay(portfolio, portfolioAssets(portfolio, catalog))
  return Array.from(positions.values(), ({ quote, quantity }) => ({
    id: quote.id,
    symbol: quote.symbol,
    currency: quote.currency,
    quantity: quantity.toFixed(),
  }))
}

/** Replay from source strings. Rounded display values are never ledger inputs. */
export function summarize(
  portfolio: Portfolio,
  quotes: Quote[],
  rates: FxRates,
  shock = 0,
): Summary {
  if (!Number.isInteger(shock) || shock < -50 || shock > 50)
    throw new Error('模拟冲击范围为 −50% 到 +50%。')
  return valueBook(replay(portfolio, portfolioAssets(portfolio, quotes)), rates, shock)
}

/** Reuse the ledger only. Every call must supply a complete set of historical marks and FX. */
export function makeSnapshotValuer(p: Portfolio, catalog: Quote[]) {
  const at = booksByPrefix(p, catalog)
  return (size: number, marks: Quote[], rates: FxRates): Summary =>
    valueBook(at(size), rates, 0, new Map(marks.map((q) => [q.id, q])))
}

function valueBook(
  result: Book,
  rates: FxRates,
  shock: number,
  marks?: ReadonlyMap<string, Quote>,
): Summary {
  const scenario = new D(100 + shock).div(100)
  const { positions, cash, contributions, withdrawals, realized, dividends, fees } = result
  let fx = result.fx
  let unrealized = zero
  const holdings: Holding[] = []
  let total = cash
  for (const { quote: asset, quantity, localCost, usdCost } of positions.values()) {
    const quote = marks ? marks.get(asset.id) : asset
    if (!quote || quote.currency !== asset.currency) throw new Error('资产报价无效。')
    const currentRate = rates[quote.currency]
    if (!Number.isFinite(currentRate)) throw new Error('缺少有效的估值汇率。')
    const rate = new D(currentRate)
    checkRate(quote.currency, rate)
    if (!Number.isFinite(quote.price) || quote.price <= 0) throw new Error('资产报价无效。')
    const scenarioPrice = new D(quote.price).mul(scenario)
    const value = quantity.mul(scenarioPrice).mul(rate)
    const convertedBasis = localCost.mul(rate)
    const priceGain = value.minus(convertedBasis)
    const currencyGain = convertedBasis.minus(usdCost)
    unrealized = unrealized.plus(priceGain)
    fx = fx.plus(currencyGain)
    total = total.plus(value)
    holdings.push({
      quote: shock === 0 ? quote : { ...quote, price: scenarioPrice.toNumber() },
      quantity: quantity.toFixed(),
      avgPrice: localCost.div(quantity).toDecimalPlaces(12).toFixed(),
      avgFx: usdCost.div(localCost).toDecimalPlaces(12).toFixed(),
      cost: dollars(usdCost),
      value: dollars(value),
      unrealized: dollars(priceGain),
      fx: dollars(currencyGain),
    })
  }

  return {
    holdings,
    cash: dollars(cash),
    total: dollars(total),
    contributions: dollars(contributions),
    withdrawals: dollars(withdrawals),
    realized: dollars(realized),
    unrealized: dollars(unrealized),
    dividends: dollars(dividends),
    fees: dollars(fees),
    fx: dollars(fx),
    profit: dollars(total.minus(contributions).plus(withdrawals)),
  }
}
