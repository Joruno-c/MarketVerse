import { capDimensions, type Tower } from '@marketverse/city-engine'
import type { Quote } from '@marketverse/shared'
import { explainGrowth } from './explain'
import { growthDate, type GrowthView } from './store'

export type GuideBasis = 'short' | 'long' | 'cap'

// The market, guide and building panel must refer to one listing and one
// observation. Never read the comparison portrait's fixed height or infer
// growth from the day's return. The personal city has a separate scale.
export function guideHeight(
  q: Quote,
  tower: Tower,
  view: GrowthView | undefined,
  basis: GuideBasis,
  real: boolean,
  frozen: boolean,
) {
  const wait = (text: string) => ({ kind: 'wait' as const, text })
  const recalculating = '等待这笔报价与街区楼高同步。'
  if (
    q.id !== tower.id ||
    q.symbol !== tower.symbol ||
    q.market !== tower.market ||
    q.kind !== tower.kind ||
    (q.mode === 'demo') === real
  )
    return wait('当前挂牌或行情模式已变，请重新选楼。')
  if (frozen) return wait('当前缺少报价，楼高暂停更新。')
  if (basis === 'cap') {
    if (real) return wait('真实行情请按可比价格核对楼高。')
    if (!Number.isFinite(q.marketCap) || q.marketCap <= 0)
      return wait('这项资产缺少市值。街区只保留占位楼，不能用来比较规模。')
    const { height } = capDimensions(q.market, q.marketCap)
    if (height !== tower.height) return wait(recalculating)
    return { kind: 'cap' as const, cap: q.marketCap, height }
  }
  const result = explainGrowth(q, view, false, false)
  if (!result.ok) return wait(result.reason)
  const { view: v, growth, daily, reason, multiplier } = result
  const start = growthDate(v)
  if (
    !start ||
    v.longTerm !== (basis === 'long') ||
    v.height !== tower.height ||
    !Object.is(v.quote.change, q.change) ||
    !Object.is(v.quote.absoluteChange, q.absoluteChange) ||
    !Number.isFinite(growth) ||
    !Number.isFinite(growth * 100) ||
    ![v.point.baseHeight, v.height, multiplier].every((n) => Number.isFinite(n) && n > 0) ||
    Math.abs(v.point.baseHeight * multiplier - v.height) > 1e-7
  )
    return wait(recalculating)
  return {
    kind: 'price' as const,
    since: start,
    height: v.height,
    initial: v.point.baseHeight,
    growth,
    daily,
    reason,
    bound: v.bound,
    mode: v.info.mode,
  }
}
