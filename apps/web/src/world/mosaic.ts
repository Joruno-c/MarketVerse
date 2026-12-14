import type { WorldItem } from '@marketverse/shared'

export type Group = { name: string; rows: WorldItem[] }
export type Rect = { x: number; y: number; w: number; h: number }
export type Block = Group & Rect

/** Every security has a cell. Rare classifications share their outer label on
 * small viewports but remain individually addressable in the same ordering. */
export function groups(list: WorldItem[], limit: number): Group[] {
  const parts = new Map<string, WorldItem[]>()
  for (const item of list) {
    const k = item.sector || item.category
    const group = parts.get(k)
    if (group) group.push(item)
    else parts.set(k, [item])
  }
  const ranked = Array.from(parts, ([name, rows]) => ({ name, rows })).sort(
    (a, b) => b.rows.length - a.rows.length,
  )
  if (ranked.length < 2) return ranked
  const keep = Math.max(
    1,
    ranked.filter((g, i) => g.rows.length / list.length > 0.014 && i < limit - 1).length,
  )
  if (keep >= ranked.length) return ranked
  const tail = ranked.slice(keep)
  const combined =
    tail.length === 1 ? tail[0] : { name: '其余行业', rows: tail.flatMap((g) => g.rows) }
  return [...ranked.slice(0, keep), combined]
}

// Balanced binary subdivision over a blend of population and minimum label area.
export function divide(list: Group[], width: number, height: number): Block[] {
  const total = list.reduce((n, g) => n + g.rows.length, 0),
    min = total * 0.022
  const weight = (g: Group) => min + g.rows.length
  const result: Block[] = []
  function split(groups: Group[], r: Rect) {
    if (!groups.length) return
    if (groups.length === 1) {
      result.push({ ...groups[0], ...r })
      return
    }
    const mass = groups.reduce((n, g) => n + weight(g), 0)
    let n = 1,
      a = weight(groups[0])
    while (
      n < groups.length - 1 &&
      Math.abs(a + weight(groups[n]) - mass / 2) < Math.abs(a - mass / 2)
    )
      a += weight(groups[n++])
    const { x, y, w, h } = r
    if (w >= h) {
      const u = Math.round((w * a) / mass)
      split(groups.slice(0, n), { x, y, w: u, h })
      split(groups.slice(n), { x: x + u, y, w: w - u, h })
    } else {
      const v = Math.round((h * a) / mass)
      split(groups.slice(0, n), { x, y, w, h: v })
      split(groups.slice(n), { x, y: y + v, w, h: h - v })
    }
  }
  split(list, { x: 0, y: 0, w: width, h: height })
  return result
}
export function tiles(g: Block) {
  const w = Math.max(1, g.w - 8),
    top = Math.min(27, g.h * 0.26),
    h = Math.max(1, g.h - top - 6)
  const cols = Math.max(1, Math.min(g.rows.length, Math.round(Math.sqrt((g.rows.length * w) / h))))
  const rows = Math.ceil(g.rows.length / cols),
    dx = w / cols,
    dy = h / rows
  return { x: g.x + 3, y: g.y + top, w, h, cols, rows, dx, dy }
}
export function cellAt(blocks: Block[], x: number, y: number) {
  for (const g of blocks) {
    if (x < g.x || x >= g.x + g.w || y < g.y || y >= g.y + g.h) continue
    const t = tiles(g)
    const i = Math.floor((x - t.x) / t.dx),
      j = Math.floor((y - t.y) / t.dy)
    if (i >= 0 && j >= 0 && i < t.cols && j < t.rows) return g.rows[i + j * t.cols]
  }
}
export function heat(value: number | undefined, reverse: boolean) {
  if (value === undefined || !Number.isFinite(value)) return '#222e42'
  if (value === 0) return '#51627b'
  const high = Math.abs(value)
  const i = high >= 7 ? 4 : high >= 3 ? 3 : high >= 1 ? 2 : high >= 0.4 ? 1 : 0
  return (
    value > 0 !== reverse
      ? ['#115454', '#137467', '#11a385', '#16c59a', '#5af1bf']
      : ['#622e48', '#8e3853', '#b94359', '#e54e63', '#ff8290']
  )[i]
}
