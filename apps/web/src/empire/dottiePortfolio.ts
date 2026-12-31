import { fx, quotes } from '@marketverse/market-engine'
import { concentration, type Portfolio } from '@marketverse/portfolio-engine'
import type { FxSnapshot, Quote } from '@marketverse/shared'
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
    // Keep the database out of ordinary quote checks, including on phones.
    // The user may switch cities while the local chunk is being opened.
    const { readExistingPortfolio } = await import('@marketverse/storage')
    if (selectedId() !== id) return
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
    const { readExistingPortfolio, serialize } = await import('@marketverse/storage')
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

function percentUnits(part: bigint, total: bigint, decimals: 1 | 2 = 1) {
  return (part * 200n * 10n ** BigInt(decimals) + total) / (2n * total)
}

function weight(part: bigint, total: bigint, decimals: 1 | 2 = 1) {
  // Match the concentration calculation (hundredths) for a holding's share
  // of invested assets. The city shows shares of total assets in tenths.
  const value = Number(percentUnits(part, total, decimals)) / 10 ** decimals
  const note =
    value === 0 && part > 0n
      ? '（四舍五入后显示为零，实际非零）'
      : value === 100 && part < total
        ? '（四舍五入后显示为全部，仍有其他部分）'
        : ''
  return (decimals === 2 ? String(value) : value.toFixed(1)) + '%' + note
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
  const lines = [
    `个人组合（${label}）共 ${focus.count} 项持仓。`,
    '本次组合摘要不含金额、各项持有数量、成本、流水、分红、损益或历史净值，无法推算收益率或回撤。',
  ]
  if (!summary || focus.status !== 'ready') {
    lines.push(`${unavailable(result, review)}，组合暂不可估值。不能用成本补价或计算部分占比。`)
    return lines
  }
  const { holdings } = summary
  if (!holdings.length) lines.push('组合没有持仓，无法计算持仓集中度和行业占比。')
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
  if (!total || holdings.some((h) => !h.value) || percentUnits(cash + invested, total) !== 1000n) {
    lines.push('总资产为零或金额精度不足，暂不计算占比与集中度。')
    return lines
  }
  const roundedApart = percentUnits(cash, total) + percentUnits(invested, total) !== 1000n
  lines.push(
    `现金占总资产 ${weight(cash, total)}。总资产包含现金和持仓市值。`,
    `持仓市值占总资产 ${weight(invested, total)}。分子是全部持仓市值，分母包含现金。` +
      (roundedApart ? '现金和持仓占比分别四舍五入，合计有尾差。' : ''),
  )
  if (!holdings.length) return lines
  const risk = concentration(summary)
  const roundedToAll =
    (risk.largest === 100 && holdings.length > 1) || (risk.top3 === 100 && holdings.length > 3)
  lines.push(
    `按持仓市值计算（不含现金），最大单项占 ${risk.largest}%，前三项合计占 ${risk.top3}%。` +
      (holdings.length < 3 ? `持仓不足三项，合计按实际的 ${holdings.length} 项计算。` : '') +
      (roundedToAll ? '占比经过四舍五入，其他持仓仍有市值。' : ''),
  )
  const classified = holdings.every((h) => sectorById.has(h.quote.id))
  if (classified) {
    const size = [...sectors.values()].reduce((a, b) => (a > b ? a : b))
    const leaders = [...sectors].filter(([, value]) => value === size).map(([key]) => key)
    const shares = weight(size, invested)
    lines.push(
      leaders.length === 1
        ? `行业或资产类别中，${leaders[0]}占持仓市值 ${shares}，占比最高。`
        : `行业或资产类别中，${leaders.join('、')}各占持仓市值 ${shares}，并列最高。`,
    )
  } else lines.push('部分持仓的行业未知，暂不汇总行业占比。')
  if (symbolId && sectorById.has(symbolId)) {
    const held = holdings.find((h) => h.quote.id === symbolId)
    if (!held) lines.push('组合未持有当前标的。')
    else if (!focus.ids.includes(symbolId)) lines.push('持仓与当前行情口径不同，无法直接对比。')
    else {
      const value = cents(held.value)
      const largest = holdings.every((h) => h.value <= held.value)
      const tied = largest && holdings.some((h) => h !== held && h.value === held.value)
      lines.push(
        `当前标的占总资产 ${weight(value, total)}。总资产包含现金。`,
        `当前标的占持仓市值 ${weight(value, invested, 2)}，不含现金。` +
          (tied
            ? '该项与其他持仓并列最大。'
            : largest
              ? '该项为最大持仓。'
              : '另有市值更高的持仓。'),
      )
      const sector = sectorById.get(symbolId)!
      if (classified)
        lines.push(`所属类别${sector}占持仓市值 ${weight(sectors.get(sector)!, invested)}。`)
    }
  }
  return lines
}
