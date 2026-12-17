import type { Market, Quote, RealPoint } from '@marketverse/shared'

export type StudyProps = {
  rows: Quote[]
  market: Market
  real: boolean
  choose: (quote: Quote) => void
  selected: string
  observations: Map<string, RealPoint[]>
}

// Work on the current feed only. An unknown change or cap is still a valid quote.
export function studyQuotes({ rows, market, real }: Pick<StudyProps, 'rows' | 'market' | 'real'>) {
  const unique = new Map<string, Quote>()
  for (const q of rows) {
    if (
      q.market !== market ||
      (q.mode === 'demo') === real ||
      !Number.isFinite(q.price) ||
      q.price <= 0 ||
      !Number.isFinite(Date.parse(q.timestamp))
    )
      continue
    const prior = unique.get(q.id)
    if (!prior || Date.parse(prior.timestamp) <= Date.parse(q.timestamp)) unique.set(q.id, q)
  }
  return [...unique.values()]
}

export function knownCap(q: Quote) {
  return Number.isFinite(q.marketCap) && q.marketCap > 0
}

type Tile = { x: number; y: number; width: number; height: number }
type Weighted = { id: string; weight: number }

/** Binary treemap. Split the longer side near half the weight, retaining true area ratios. */
export function tiles<T extends Weighted>(items: T[], area: Tile) {
  const result: (Tile & { item: T })[] = []
  const ordered = [...items].sort((a, b) => b.weight - a.weight || a.id.localeCompare(b.id))
  function place(list: T[], { x, y, width, height }: Tile) {
    if (!list.length) return
    if (list.length === 1) {
      result.push({ item: list[0], x, y, width, height })
      return
    }
    const total = list.reduce((sum, item) => sum + item.weight, 0)
    let left = list[0].weight,
      cut = 1
    while (cut < list.length - 1 && left * 2 + list[cut].weight <= total) {
      left += list[cut++].weight
    }
    const dx = width >= height ? (width * left) / total : 0
    const dy = height > width ? (height * left) / total : 0
    place(list.slice(0, cut), { x, y, width: dx || width, height: dy || height })
    place(list.slice(cut), { x: x + dx, y: y + dy, width: width - dx, height: height - dy })
  }
  place(ordered, area)
  return result
}

export function heatGroups(rows: Quote[], cap: boolean) {
  const groups = new Map<
    string,
    { id: string; weight: number; assets: { id: string; weight: number; q: Quote }[] }
  >()
  for (const q of rows) {
    if (cap && !knownCap(q)) continue
    const id = q.sector
    const weight = cap ? q.marketCap : 1
    const group = groups.get(id) ?? { id, weight: 0, assets: [] }
    group.assets.push({ id: q.id, weight, q })
    group.weight += weight
    groups.set(id, group)
  }
  return [...groups.values()]
}

export type ComparisonPoint = { time: number; prices: number[]; changes: number[] }

/**
 * Keep only observations common to every series. History uses exact UTC keys.
 * Session samples may arrive seconds apart, so use the last observation of each minute.
 */
export function comparePrices(series: RealPoint[][], session: boolean, span = Infinity) {
  const result: ComparisonPoint[] = []
  if (series.length < 2) return result
  let end = 0
  const data = series.map((points) => {
    const indexed = new Map<number, RealPoint>()
    for (const point of points) {
      const { time, value } = point
      if (!Number.isSafeInteger(time) || time <= 0 || !Number.isFinite(value) || value <= 0)
        continue
      const key = session ? Math.floor(time / 60) * 60 : time
      end = Math.max(end, key)
      if ((indexed.get(key)?.time ?? 0) <= time) indexed.set(key, point)
    }
    return indexed
  })
  const common = [...data[0].keys()]
    .filter((time) => time >= end - span && data.every((points) => points.has(time)))
    .sort((a, b) => a - b)
  for (const time of common) {
    const prices = data.map((points) => points.get(time)!.value)
    const base = result[0]?.prices ?? prices
    const changes = prices.map((value, i) => (value / base[i] - 1) * 100)
    if (changes.every(Number.isFinite)) result.push({ time, prices, changes })
  }
  return result
}
