import type { Market } from '@marketverse/shared'
import { scaled } from './layout'

export type Gain = 1 | 2
export const tiers = ['基础办公楼', '玻璃办公楼', '精装总部', '地标总部', '旗舰地标'] as const
const boundaries = [0.2, 0.4, 0.6, 0.8]
// Compute exact decimal thresholds once. 0.2 - 0.02 is slightly greater than 0.18.
const limits = [20, 40, 60, 80].map((n) => ({ up: (n + 2) / 100, down: (n - 2) / 100 }))
export function positive(value: unknown): value is number {
  return typeof value === 'number' && value > 0 && Number.isFinite(value)
}
export function baseSize(market: Market, cap: number | null) {
  if (cap === null) return 6.5
  if (!positive(cap)) throw new RangeError('基准市值必须为正数')
  const low = market === 'CRYPTO' ? 1e8 : 1e10
  const high = market === 'CRYPTO' ? 2.8e12 : market === 'US' ? 5e12 : 4e12
  return 3.2 + 7.2 * Math.pow(scaled(cap, low, high), 1.45)
}
export function target(
  price: number,
  basePrice: number,
  baseHeight: number,
  gain: Gain,
  longTerm = false,
) {
  if (![price, basePrice, baseHeight].every(positive) || ![1, 2].includes(gain)) return undefined
  const ratio = price / basePrice
  if (!positive(ratio)) return undefined
  // Long-term growth approaches the same limits gradually. The quote ratio,
  // visual gain preference and financial basis remain independent.
  const raw = longTerm ? 1 + (ratio >= 1 ? 0.8 : 0.4) * ((ratio - 1) / (ratio + 1)) : ratio ** gain
  const multiplier = Math.min(1.8, Math.max(0.6, raw))
  const height = baseHeight * multiplier
  if (!positive(height)) return undefined
  return {
    height,
    multiplier,
    growthReturn: ratio - 1,
    bound: longTerm ? undefined : raw >= 1.8 ? '封顶' : raw <= 0.6 ? '保底' : undefined,
    luxury: longTerm ? ratio / (1 + ratio) : Math.max(0, Math.min(1, 0.5 + 2.5 * Math.log(ratio))),
  }
}
export interface TierState {
  grade: number
  next?: number
  since?: number
}
export function gradeFor(score: number) {
  return boundaries.filter((boundary) => score >= boundary).length
}
// Track each crossed boundary separately. A bigger jump must not erase
// time already spent beyond the first boundary.
export class FinishClock {
  private since = new Map<number, number>()
  grade: number
  constructor(score: number) {
    this.grade = gradeFor(score)
  }
  observe(score: number, timeMs: number, frozen = false): TierState {
    if (frozen || !Number.isFinite(score) || !Number.isFinite(timeMs)) {
      this.since.clear()
      return { grade: this.grade }
    }
    const before = this.grade
    for (const [i, edge] of limits.entries()) {
      const enter = i >= before
      if (enter ? score <= edge.up : score >= edge.down) {
        this.since.delete(i)
        continue
      }
      const since = this.since.get(i)
      if (since === undefined || timeMs < since) this.since.set(i, timeMs)
      else if (timeMs - since >= 5000) {
        this.grade = enter ? Math.max(i + 1, this.grade) : Math.min(i, this.grade)
        this.since.delete(i)
      }
    }
    const i = this.since.has(this.grade) ? this.grade : this.grade - 1
    const since = this.since.get(i)
    return since === undefined
      ? { grade: this.grade }
      : { grade: this.grade, since, next: i === this.grade ? i + 1 : i }
  }
}

export type KnowledgeLayers = {
  direction?: { period: string; change: number }
  drawdown?: { from: string; to: string; peakHeight: number; fromPeak: number }
  volatility?: { frequency: string; window: string; value: number }
  vwap?: { from: string; to: string; price: number; approximate: boolean }
  turnover?: { period: string; basis: 'float' | 'total'; rate: number }
  dividend?: { recordedTransactionId: string; amount: string; currency: string }
}
