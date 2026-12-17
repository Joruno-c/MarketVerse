import { fx, quotes } from '@marketverse/market-engine'
import { concentration, type Portfolio } from '@marketverse/portfolio-engine'
import type { FxSnapshot, Quote } from '@marketverse/shared'
import { readExistingPortfolio, serialize } from '@marketverse/storage'
import type { GrowthView } from '../growth/store'
import { matchingView } from '../insights/matching'
import { mergePublicPrices, nextPriceExpiry } from '../world/assets'
import { reviewMarks } from './review'
import { openPositions, valuation } from './valuation'

type Valuation = ReturnType<typeof valuation>

/** These identifiers stay in the local selector. Only portfolioBrief's fixed
 * vocabulary and aggregate figures belong in the model context. */
export type PortfolioFocus = {
  readonly real: boolean
  readonly status: 'ready' | 'pending' | 'stress' | 'replay'
  readonly count: number
  readonly ids: readonly string[]
  readonly selected?: string
}

const sectorById = new Map(quotes.map((q) => [q.id, q.kind === 'crypto' ? '加密资产' : q.sector]))
const snapshots = new WeakMap<
  PortfolioFocus,
  { city: Portfolio; result: Valuation; review: boolean }
>()

export const citySelectionKey = 'marketverse-city-id'
let opened: { id: string; preference: string | null } | undefined

// The first visit can display a city without writing a preference. Keep that
// exact selection in this tab instead of inferring it from the full library.
export function rememberOpenedCity(id: string, preference: string | null) {
  opened = { id, preference }
}

function selectedId() {
  const preference = localStorage.getItem(citySelectionKey)
  if (!opened) return preference
  return opened.preference === preference ? opened.id : undefined
}

export function portfolioFocus(
  city: Portfolio,
  result: Valuation,
  data: Quote[],
  real: boolean,
  review: boolean,
  view?: { selected: string; stress: boolean; replay: boolean },
): PortfolioFocus {
  if (view?.replay || view?.stress)
    return { real, status: view.replay ? 'replay' : 'stress', count: 0, ids: [] }
  const usable = review || result.issue ? undefined : result.summary
  const page = new Map(data.map((quote) => [quote.id, { quote }]))
  const ids = usable
    ? usable.holdings
        .filter(({ quote }) => sectorById.has(quote.id) && matchingView(quote, page.get(quote.id)))
        .map(({ quote }) => quote.id)
    : []
  const focus: PortfolioFocus = {
    real,
    status: usable ? 'ready' : 'pending',
    count: result.rows.length,
    ids,
    selected: view && ids.includes(view.selected) ? view.selected : undefined,
  }
  snapshots.set(focus, { city, result, review })
  return focus
}

/** Called only on explicit opt-in outside the city. Use the page's own prices
 * and FX snapshot, without subscribing to any additional market or source. */
export async function loadPortfolioFocus(
  data: Quote[],
  real: boolean,
  rates: FxSnapshot | undefined,
  markets: ReadonlyMap<string, GrowthView>,
): Promise<PortfolioFocus | undefined> {
  try {
    const id = selectedId()
    if (!id) return
    const city = await readExistingPortfolio(id, quotes, fx)
    if (!city || selectedId() !== id) return
    const prices = real ? mergePublicPrices(city, data, new Map()) : data
    const result = valuation(city, openPositions(city), prices, real, rates)
    const review = real && !!result.summary && !!reviewMarks(city, result.summary, markets)
    return portfolioFocus(city, result, data, real, review)
  } catch {
    // Never pass storage errors, ledger messages or imported names to a model.
    return undefined
  }
}

/** Verify the selection and persisted ledger before and after inference.
 * A different tab can change either while the model is working. */
export async function portfolioCurrent(focus: PortfolioFocus): Promise<boolean> {
  const current = snapshots.get(focus)
  if (!current) return false
  const { city, result } = current
  try {
    if (selectedId() !== city.id) return false
    const stored = await readExistingPortfolio(city.id, quotes, fx)
    if (!stored || selectedId() !== city.id || serialize(stored) !== serialize(city)) return false
    const expiry = nextPriceExpiry(result.summary?.holdings.map((h) => h.quote) ?? [])
    return !expiry || Date.now() < expiry
  } catch {
    return false
  }
}

function unavailable(result: Valuation, review: boolean) {
  if (review) return '报价或拆股口径待核对'
  if (result.incompatible) return '拆股口径不同'
  const reasons = ['缺少报价', '缺少汇率', '等待拆股后报价'].flatMap((reason) => {
    const count = result.rows.filter((row) => row.status === reason).length
    return count ? [reason + ' ' + count + ' 项'] : []
  })
  return reasons.join('，') || '估值数据不完整'
}

// Summary amounts are already rounded to cents. Keep sector totals and the
// final half-up rounding in integer arithmetic. No ledger values are changed.
function cents(amount: number) {
  const [base, exponent = '0'] = String(amount).split('e+')
  const [whole, fraction = ''] = base.split('.')
  return BigInt(whole + fraction) * 10n ** BigInt(Number(exponent) + 2 - fraction.length)
}

const tenthsPercent = (part: bigint, total: bigint) => (part * 2000n + total) / (2n * total)
function weight(part: bigint, total: bigint) {
  return (Number(tenthsPercent(part, total)) / 10).toFixed(1) + '%'
}

export function portfolioBrief(focus: PortfolioFocus, symbolId?: string): string[] {
  const current = snapshots.get(focus)
  if (!current) return []
  const { result, review } = current
  const summary = result.summary
  const label = !focus.real
    ? '模拟估值'
    : summary?.holdings.some((h) => h.quote.mode === 'delayed')
      ? '真实行情，含延时'
      : '真实行情'
  const lines = [`个人组合（${label}）共 ${focus.count} 项持仓。`]
  if (!summary || focus.status !== 'ready') {
    lines.push(`${unavailable(result, review)}，组合暂不可估值。不能用成本补价或计算部分占比。`)
    return lines
  }
  const { holdings } = summary
  const total = cents(summary.total)
  const cash = cents(summary.cash)
  const sectors = new Map<string, bigint>()
  let invested = 0n
  for (const h of holdings) {
    const key = sectorById.get(h.quote.id)
    const value = cents(h.value)
    if (key) sectors.set(key, (sectors.get(key) ?? 0n) + value)
    invested += value
  }
  // Holdings and the total are rounded independently. Suppress ratios if
  // even the combined amount does not round back to 100.0% of the total.
  if (!total || holdings.some((h) => !h.value) || tenthsPercent(cash + invested, total) !== 1000n) {
    lines.push('总资产为零或金额精度不足，暂不计算占比与集中度。')
    return lines
  }
  lines.push(`现金占总资产 ${weight(cash, total)}。`)
  if (!holdings.length) return lines
  const risk = concentration(summary)
  lines.push(
    `按持仓市值计算（不含现金），最大单项占 ${risk.largest}%，前三项合计占 ${risk.top3}%。`,
  )
  const classified = holdings.every((h) => sectorById.has(h.quote.id))
  if (classified) {
    const [largest, size] = [...sectors].sort((a, b) => Number(b[1] - a[1]))[0]
    lines.push(`行业或资产类别中，${largest}占持仓市值 ${weight(size, invested)}，占比最高。`)
  } else lines.push('部分持仓的行业未知，暂不汇总行业占比。')
  if (symbolId && sectorById.has(symbolId)) {
    const held = holdings.find((h) => h.quote.id === symbolId)
    if (!held) lines.push('组合未持有当前标的。')
    else if (!focus.ids.includes(symbolId)) lines.push('持仓与当前行情口径不同，无法直接对比。')
    else {
      const largest = holdings.every((h) => cents(h.value) <= cents(held.value))
      lines.push(
        `当前标的占总资产 ${weight(cents(held.value), total)}。` +
          (largest ? '按持仓市值排名，该项为最大持仓（含并列）。' : ''),
      )
      const sector = sectorById.get(symbolId)!
      if (classified)
        lines.push(`所属类别${sector}占持仓市值 ${weight(sectors.get(sector)!, invested)}。`)
    }
  }
  return lines
}
