import type { Scheme } from './studyAddress'
import type { Brush } from './studyFinish'
import { shades } from './studyCladding'

export function divisions(f: number, min = 1, max = 8) {
  return Math.max(min, Math.min(max, Math.round(f)))
}

export function elevationKit(plan: Scheme, day: boolean, w: number, h: number) {
  const [, theme, tone, trim, rhythm] = plan
  const n = divisions(w * rhythm, 2, 9)
  const rows = divisions(h * 2.3)
  const p = shades(tone, day)
  const rust = day ? '#ae5940' : '#843b38'
  const copper = day ? '#bd8050' : '#925636'
  const edge = day ? '#ffe1a1' : '#ffc96b'
  const leaf = day ? '#346454' : '#193b41'
  const fern = day ? '#71a468' : '#45856f'
  const snow = day ? '#efefdf' : '#8198ac'
  const ocean = day ? '#599ab9' : '#286890'
  return {
    w,
    h,
    day,
    theme,
    tone,
    trim,
    n,
    rhythm,
    rows,
    ...p,
    rust,
    copper,
    edge,
    leaf,
    fern,
    snow,
    ocean,
  }
}
export type Kit = ReturnType<typeof elevationKit>

// Inset details stay in the face's local coordinates even on a tapered
// or rotated wing. Brush.at already projects into the parent quadrilateral.
export function band(b: Brush, u: number, v: number, s: number, t: number): Brush {
  const x = (a: number) => u + a * (s - u),
    y = (a: number) => v + a * (t - v)
  return {
    at: (a, c) => b.at(x(a), y(c)),
    line: (a, c, d, e, color, width) => b.line(x(a), y(c), x(d), y(e), color, width),
    stroke: b.stroke,
    fill: b.fill,
    rect: (a, c, d, e, color) => b.rect(x(a), y(c), x(d), y(e), color),
  }
}

export function lantern({ at, fill, line }: Brush, x: number, y: number, r: number, glow: string) {
  fill(
    glow,
    at(x - r, y),
    at(x - r * 0.5, y - r),
    at(x + r * 0.5, y - r),
    at(x + r, y),
    at(x + r * 0.5, y + r),
    at(x - r * 0.5, y + r),
  )
  line(x - r * 0.56, y - r, x + r * 0.56, y - r, '#f4fbffe2', 1.1)
}
