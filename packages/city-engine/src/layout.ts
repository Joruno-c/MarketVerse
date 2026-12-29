import type { AssetKind, Market, Quote } from '@marketverse/shared'

export type Grid = { x: number; z: number }
export interface Tower extends Grid {
  id: string
  symbol: string
  name?: string
  changeMissing?: boolean
  sector: string
  industry?: string
  kind: AssetKind
  market: Market
  height: number
  width: number
  change: number
  activity: number
  level?: number
  luxury?: number
  grade?: number
  seed?: number
  busy?: number
  peak?: number
  growthLabel?: string
  rank?: number
  /** Local architectural study. This changes only the shell, never a quote or a holding. */
  siteStudy?: boolean
}

export const pitch = 4.6
export function seedOf(id: string) {
  let hash = 2166136261
  for (const c of id) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619)
  return hash >>> 0
}
export function scaled(value: number, low: number, high: number) {
  if (!Number.isFinite(value) || value <= low || low <= 0 || high <= low) return 0
  return Math.min(1, Math.log(value / low) / Math.log(high / low))
}
const blocks = [
  [0, 0],
  [-1, 0],
  [1, 0],
  [0, 1],
  [0, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
  [-1, -1],
  [-2, 0],
  [0, -2],
  [2, 0],
]
const offsets = [
  [0, 0],
  [-1, 0],
  [0, -1],
  [-1, -1],
]
export type HeightMode = 'price' | 'cap'

// Fixed in the market's native currency. Neither the current page nor the
// price-growth anchor participates in a capitalization comparison.
const capScale: Record<Market, { unit: number; ceiling: number }> = {
  US: { unit: 20e9, ceiling: 5e12 },
  HK: { unit: 10e9, ceiling: 4e12 },
  CN: { unit: 30e9, ceiling: 3.5e12 },
  CRYPTO: { unit: 1e8, ceiling: 2.8e12 },
}
// Width is part of the mesh key. Only rebuild when crossing a finish tier.
const capWidths = [1.52, 1.78, 2.05, 2.35, 2.65]
export function capDimensions(market: Market, cap: number) {
  if (!Number.isFinite(cap) || cap <= 0)
    return { height: 1.15, width: capWidths[0], grade: 0, luxury: 0 }
  const { unit, ceiling } = capScale[market]
  const luxury = Math.log1p(Math.min(cap, ceiling) / unit) / Math.log1p(ceiling / unit)
  const grade = Math.min(capWidths.length - 1, Math.floor(capWidths.length * luxury))
  return { height: 1.65 + 15 * luxury ** 1.25, width: capWidths[grade], grade, luxury }
}

export function marketLayout(
  quotes: Quote[],
  mode: HeightMode = 'price',
  slots?: string[],
  targets?: ReadonlyMap<string, Partial<Tower>>,
): Tower[] {
  const market = quotes[0]?.market
  const size = Math.ceil(Math.sqrt(quotes.length))
  const positions = new Map(slots?.map((id, i) => [id, i]))
  return quotes.map((q, index) => {
    const i = positions.get(q.id) ?? index
    const [bx, bz] = blocks[Math.floor(i / 4)] ?? [0, 0]
    const [ox, oz] = offsets[i % 4]
    const wide = quotes.length > 48
    const state = targets?.get(q.id)
    return {
      ...state,
      id: q.id,
      symbol: q.symbol,
      name: q.name,
      changeMissing: !Number.isFinite(q.change),
      sector: q.sector,
      industry: q.industry,
      market: q.market,
      kind: q.kind,
      x:
        state?.x ??
        (wide
          ? (i % size) - Math.floor(size / 2)
          : bx * 2 + ox + (market === 'HK' && bx > 0 ? 1 : 0)),
      z: state?.z ?? (wide ? Math.floor(i / size) - Math.floor(size / 2) : bz * 2 + oz),
      ...(mode === 'cap'
        ? capDimensions(q.market, q.marketCap)
        : {
            height: state?.height ?? 6.5,
            width:
              state?.width ??
              (!Number.isFinite(q.turnover) ? 2.28 : 1.52 + 1.17 * scaled(q.turnover, 4e7, 3e10)),
          }),
      change: Number.isFinite(q.change) ? q.change : 0,
      activity: state?.activity ?? (Number.isFinite(q.rvol) ? Math.max(0, q.rvol) : 1),
    }
  })
}
