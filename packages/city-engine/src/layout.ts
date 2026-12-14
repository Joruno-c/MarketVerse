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
export function marketLayout(
  quotes: Quote[],
  mode: HeightMode = 'price',
  slots?: string[],
  targets?: ReadonlyMap<string, Partial<Tower>>,
): Tower[] {
  const market = quotes[0]?.market
  const max = market === 'US' ? 5e12 : market === 'CRYPTO' ? 2.8e12 : 4e12
  const min = market === 'CRYPTO' ? 1e8 : 1e10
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
      height:
        mode === 'price'
          ? (state?.height ?? 6.5)
          : 1.45 + 10.45 * Math.pow(scaled(q.marketCap, min, max), 1.45),
      width:
        state?.width ??
        (!Number.isFinite(q.turnover) ? 2.28 : 1.52 + 1.17 * scaled(q.turnover, 4e7, 3e10)),
      change: Number.isFinite(q.change) ? q.change : 0,
      activity: state?.activity ?? (Number.isFinite(q.rvol) ? Math.max(0, q.rvol) : 1),
    }
  })
}
