import type { Brush } from './studyFinish'

// A bay is measured on the model. The perspective transform and the depth
// mask are applied by the study renderer, including on tapered walls.
const glass = {
  glacier: ['#2a5368', '#89bdd1', '#0e2b4a', '#91dcf7'],
  cobalt: ['#173d70', '#5789c9', '#10234c', '#73cdff'],
  lagoon: ['#15535d', '#6bb1b7', '#103048', '#83ead8'],
  slate: ['#354558', '#899ba7', '#15223b', '#f8d298'],
  bronze: ['#634438', '#cb996b', '#372439', '#ffc973'],
  honey: ['#885c22', '#e3bf68', '#483242', '#ffe090'],
  olive: ['#315848', '#91ae89', '#122f35', '#edf1ae'],
  spruce: ['#244859', '#6a9198', '#102944', '#f6cd90'],
  violet: ['#393d6c', '#9da8cc', '#1c254b', '#c2ccff'],
} as const
export type Glass = keyof typeof glass
export function shades(tone: Glass, day: boolean) {
  const [deep, sky, dark, light] = glass[tone]
  return {
    wash: day ? deep : dark,
    glint: day ? sky : light,
    lit: light,
    metal: day ? '#cad8d9' : '#527282',
    ink: day ? '#25394d' : '#081e32',
    chalk: day ? '#f4f1e3' : '#8eadbb',
    lamp: day ? '#eadebd' : '#ffd995',
  }
}

// Keep broad areas of the shaded concrete or glass underneath. Cap the
// number of bays and emit only a handful of lit rooms, even for a tall wall.
export function bays(
  b: Brush,
  day: boolean,
  tone: Glass,
  width: number,
  rows: number,
  columns: number,
  pier = 0.07,
  spandrel = 0.22,
) {
  const { wash, glint, lit, ink, metal } = shades(tone, day)
  const { rect, line, fill, at } = b
  const n = Math.max(1, Math.min(12, Math.round(width * columns)))
  const x = pier / n,
    h = (1 - spandrel) / rows
  rect(0, 0, 1, 1, ink + '68')
  for (let r = 0; r < rows; r++) {
    const y = (r + spandrel * 0.5) / rows
    rect(x, y, 1 - x, y + h, wash + 'e8')
    rect(x, y, 1 - x, y + h * 0.24, glint + (day ? '92' : '23'))
    if (n > 1 && (r * 7 + n) % 5 !== 1) {
      const j = (r * 3 + Math.floor(r * 0.5) + 1) % n
      rect(j / n + x, y, (j + 1) / n - x, y + h * 0.79, lit + (r % 4 === 1 ? '8b' : '57'))
    }
    line(0, y + h, 1, y + h, metal + 'ab', 0.85)
  }
  if (n > 2)
    fill(day ? '#deffff1e' : '#78d8ff10', at(0.09, 0), at(0.46, 0), at(0.81, 1), at(0.58, 1))
  for (let c = 0; c <= n; c++) {
    const u = c / n
    const a = Math.max(0, u - x),
      z = Math.min(1, u + x)
    rect(a, 0, z, 1, metal + '9a')
    line(a, 0, a, 1, ink + 'da', 0.75)
  }
}

export function ribs(
  { rect, line }: Brush,
  day: boolean,
  count: number,
  color: string,
  span = 0.24,
  start = 0,
  end = 1,
) {
  const edge = day ? '#fff9eaca' : '#b0cce5af'
  const shadow = day ? '#203349bf' : '#051a34ce'
  for (let i = 0; i < count; i++) {
    const x = (i + 0.5) / count,
      half = (span * 0.5) / count
    rect(x - half, start, x + half, end, color)
    line(x - half, start, x - half, end, edge, 1)
    line(x + half, start, x + half, end, shadow, 1.25)
  }
}

export function beams({ line, rect }: Brush, count: number, color: string, span = 0.19) {
  for (let i = 0; i < count; i++) {
    const y = (i + 0.5) / count,
      half = (span * 0.5) / count
    rect(0, y - half, 1, y + half, color)
    line(0, y - half, 1, y - half, '#e8fbff9b', 0.93)
    line(0, y + half, 1, y + half, '#112139c2', 1.3)
  }
}

// Alternating diagonals can cross a folded edge without assuming it is
// horizontal in the camera's coordinates.
export function cross(
  { line }: Brush,
  cols: number,
  rows: number,
  paint: string,
  paired = true,
  weight = 1.65,
) {
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      const a = x / cols,
        b = (x + 1) / cols,
        lo = y / rows,
        hi = (y + 1) / rows
      if (paired || (x + y) % 2 === 0) line(a, lo, b, hi, paint, weight)
      if (paired || (x + y) % 2 === 1) line(a, hi, b, lo, paint, weight)
    }
}

export function cells(
  { rect, line }: Brush,
  day: boolean,
  cols: number,
  rows: number,
  silver = false,
) {
  const rail = day ? '#dde5dd' : '#6b90b4'
  rect(0, 0, 1, 1, day ? '#5c7787' : '#1a3550')
  for (let i = 0; i < cols; i++)
    for (let j = 0; j < rows; j++) {
      const x = (i + 0.07) / cols,
        z = (i + 0.93) / cols,
        y = (j + 0.07) / rows,
        w = (j + 0.93) / rows
      rect(x, y, z, w, silver ? (day ? '#91b7bb' : '#3b6070') : day ? '#27446b' : '#142644')
      for (let k = 1; k <= 3; k++) {
        const u = x + ((z - x) * k) / 4
        line(u, y, u, w, day ? '#9abdc398' : '#68a1bb66', 0.75)
      }
      line(x, y, z, y, rail, 1.15)
      line(x, (y + w) / 2, z, (y + w) / 2, day ? '#bcdbda8d' : '#5381a28c', 0.8)
    }
}

export function portals(
  { rect, line, at, fill }: Brush,
  day: boolean,
  tone: Glass,
  n: number,
  arch = false,
) {
  const { wash, glint, metal, ink } = shades(tone, day)
  for (let i = 0; i < n; i++) {
    const a = (i + 0.09) / n,
      z = (i + 0.91) / n,
      x = (i + 0.5) / n
    const y = arch ? 0.34 : 0.13
    rect(a, y, z, 0.91, wash)
    if (arch)
      fill(
        wash,
        at(a, y),
        at(a, 0.26),
        at(x - 0.22 / n, 0.14),
        at(x, 0.09),
        at(x + 0.22 / n, 0.14),
        at(z, 0.26),
        at(z, y),
      )
    rect(a, y, z, y + 0.1, glint + 'ae')
    rect(x - 0.15 / n, 0.63, x + 0.15 / n, 0.91, ink)
    line(a, 0.57, z, 0.57, metal, 1.4)
    line(x, arch ? 0.095 : y, x, 0.92, metal, 1.1)
    line(a, y, a, 0.92, ink, 0.95)
    line(a, 0.92, z, 0.92, metal, 1.3)
  }
}

export function inset(
  { line, rect }: Brush,
  day: boolean,
  tone: Glass,
  x: number,
  y: number,
  z: number,
  w: number,
) {
  const { wash, glint, metal, ink } = shades(tone, day)
  rect(x, y, z, w, wash)
  rect(x, y, z, y + (w - y) * 0.29, glint + '9b')
  line(x, y, z, y, ink, 1.5)
  line(x, y, x, w, ink, 1.1)
  line(z, y, z, w, metal, 1.2)
  line(x, w, z, w, metal, 1.2)
}

export function frame({ rect, line }: Brush, day: boolean, t: number) {
  const { metal, ink } = shades('slate', day)
  rect(0, 0, 1, t, metal)
  rect(0, 1 - t, 1, 1, metal)
  rect(0, 0, t, 1, metal)
  rect(1 - t, 0, 1, 1, metal)
  line(t, t, 1 - t, t, ink, 1.2)
  line(t, t, t, 1 - t, ink, 1)
}
