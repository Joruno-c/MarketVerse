import type { Brush } from './studyFinish'
import type { Kit } from './studyKit'
import { divisions } from './studyKit'

// Each sector has a stable index around the footprint. Adjacent sectors
// meet at the very same ordinate on spiral stairs and petal-shaped fins.
export function bentWall(b: Brush, k: Kit, i: number, count: number, main: boolean, ring: boolean) {
  const { rect, line, at, fill } = b
  const {
    day,
    theme,
    trim,
    ink,
    chalk,
    metal,
    lit,
    glint,
    wash,
    edge,
    snow,
    copper,
    rust,
    rows,
    rhythm,
    leaf,
  } = k
  const start = i / count,
    end = (i + 1) / count
  const rail = day ? snow : lit
  const maxRows = divisions(rows, 1, 6)
  const lights = i % rhythm === 1 ? lit : glint
  const hoop = (v: number, paint: string, thickness = 1.35) => line(0, v, 1, v, paint, thickness)
  // Keep the prism's side shading and the metallic strips underneath.
  const m = main
    ? theme
    : ring
      ? 'hoop'
      : trim === 'vent' || trim === 'rail'
        ? 'tank'
        : trim === 'gantry' || trim === 'grille'
          ? 'coil'
          : 'drum'
  if (m === 'tank' || m === 'supply' || m === 'kiln' || m === 'furnace') {
    rect(0, 0, 1, 1, (m === 'kiln' || m === 'furnace' ? copper : metal) + (i % 2 ? '80' : '63'))
    line(0.035, 0.08, 0.035, 0.92, ink + 'b6', 0.95)
    for (const y of [0.09, 0.16, 0.74, 0.92]) hoop(y, y === 0.16 ? rail : ink)
    if (i % rhythm === 0) {
      rect(0.22, 0.19, 0.71, 0.74, wash + 'af')
      for (let j = 0; j < 5; j++) line(0.19, 0.245 + j * 0.1, 0.76, 0.245 + j * 0.1, metal, 1.2)
      for (const x of [0.13, 0.81]) line(x, 0.04, x, 0.74, ink, 1.2)
    }
    if (m === 'furnace' || m === 'kiln') rect(0, 0.75, 1, 0.89, i % 3 ? rust : edge)
    return
  }
  if (m === 'coil' || m === 'rotor' || m === 'blades' || m === 'gate') {
    const stripe = m === 'gate' ? edge : copper
    rect(0, 0, 1, 1, ink + (i % 2 ? '74' : 'ae'))
    for (let j = 0; j < 5; j++) {
      const y = j * 0.173 + 0.043
      const roll = m === 'coil' ? start * 0.16 : 0
      const next = m === 'coil' ? end * 0.16 : 0
      line(0, y + roll, 1, y + next, j % 2 ? metal : stripe, 2.2)
    }
    fill(
      i % 3 ? metal + '90' : stripe + 'ce',
      at(0, 0.11),
      at(0.49, 0.18),
      at(1, 0.89),
      at(0.5, 0.78),
    )
    hoop(0.08, ink, 1.8)
    hoop(0.925, ink, 1.8)
    return
  }
  if (m === 'dome' || m === 'pod' || m === 'sail') {
    rect(0, 0, 1, 1, wash + 'a7')
    const point = (u: number) => 0.31 + 0.22 * Math.cos(2 * Math.PI * divisions(rhythm, 3, 6) * u)
    const a = point(start),
      z = point(end)
    fill(glint + '78', at(0, a), at(1, z), at(1, 0.94), at(0, 0.94))
    line(0, a, 1, z, rail, 1.9)
    line(0, 0.02, 0, 0.97, i % 2 ? metal : chalk, 1.4)
    for (let r = 0; r < maxRows; r++) {
      const v = 0.58 + (0.35 * r) / maxRows
      line(0.03, v, 0.98, v, lights + 'ba', 1.2)
    }
    if (m === 'dome') hoop(0.86, edge, 2)
    return
  }
  const level = m === 'hoop' ? divisions(maxRows * 0.85, 1, 4) : maxRows
  for (let j = 0; j < level; j++) {
    const y = (j + 0.08) / level,
      hi = (j + 0.86) / level
    rect(0.02, y, 0.98, hi, wash + (i % 2 ? 'b9' : '93'))
    rect(0.04, y, 0.96, y + 0.185 / level, glint + (day ? '98' : '4e'))
    if ((i + 2 * j) % rhythm === 0)
      rect(0.15, y + 0.09 / level, 0.84, hi - 0.06 / level, lights + '7e')
    hoop(hi, metal)
  }
  if (m === 'hoop' || m === 'veranda' || m === 'garden') {
    const a = 0.935 - 0.84 * start,
      z = 0.935 - 0.84 * end
    line(0, a, 1, z, m === 'garden' ? leaf : ink, 4)
    line(0, a - 0.014, 1, z - 0.014, snow, 2.4)
    line(0, a - 0.05, 1, z - 0.05, rail, 1.24)
    line(0.02, a - 0.05, 0.02, a - 0.015, metal)
  } else if (m === 'wave' || m === 'fiber' || m === 'cable') {
    const arc = (p: number) => 0.48 + 0.24 * Math.sin(p * Math.PI * 4)
    line(0, arc(start), 1, arc(end), rail, 2.1)
  }
  line(0.02, 0, 0.02, 0.98, i % 3 === 0 ? chalk : ink, 1.2)
  hoop(0.04, rail, 1.3)
  hoop(0.968, ink, 1.7)
}

export function rimSeam({ line, rect }: Brush, k: Kit, i: number) {
  rect(0, 0.04, 1, 0.93, k.wash + '65')
  line(0, 0.15, 1, 0.15, k.metal, 1.1)
  line(0, 0.9, 1, 0.9, k.day ? k.snow : k.lit, 1.3)
  if (i % 2 === 0) line(0.17, 0.13, 0.17, 0.88, k.ink, 1.35)
}
