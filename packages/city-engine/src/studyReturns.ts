import type { Brush } from './studyFinish'
import { bays, beams, cross, inset, ribs } from './studyCladding'
import { band, divisions, lantern, type Kit } from './studyKit'
import { bentWall } from './studyBends'
import { streetWall } from './studyStreet'
import { worksWall } from './studyWorks'
import { surfaces, type Piece } from './architecture'

// Narrow service wings should not receive another complete front door.
// Recesses let the original colour and the depth of the wing read through.
function wings(b: Brush, k: Kit, skin: number) {
  const { day, w, n, tone, rows, metal, ink, wash, glint, lit, chalk } = k
  const { rect, line } = b
  if (skin >= 0 || skin === surfaces.atrium) {
    bays(b, day, tone, w, divisions(rows * 0.8, 1, 6), 3)
  } else if (skin === surfaces.truss) {
    cross(band(b, 0, 0.13, 1, 0.88), divisions(n / 2), 1, chalk, false, 2)
  } else if (skin === surfaces.cooler || skin === surfaces.rack) {
    rect(0.07, 0.07, 0.93, 0.93, ink + 'c7')
    beams(
      band(b, 0.09, 0.1, 0.91, 0.9),
      divisions(rows + 2, 3, 6),
      skin === surfaces.cooler ? metal : glint,
      0.35,
    )
  } else {
    rect(0.04, 0.14, 0.96, 0.76, wash + '4f')
    for (let i = 1; i < n; i++) {
      const x = i / n
      line(x, 0.16, x, 0.94, ink + '88', 0.9)
      line(x, 0.15, x, 0.57, metal + '9b', 0.9)
    }
    line(0.03, 0.125, 0.97, 0.125, metal, 1.4)
    line(0, 0.88, 1, 0.88, day ? ink : lit, 1.15)
  }
}

// Each return is a companion detail to the primary wall. Its outline also
// appears on the main block, including on buildings with just one prism.
function braid(b: Brush, k: Kit) {
  const { line, rect, fill, at } = b
  const {
    day,
    n,
    trim,
    ink,
    lit,
    chalk,
    wash,
    glint,
    metal,
    edge,
    copper,
    leaf,
    fern,
    snow,
    rust,
  } = k
  const c = divisions(n * 0.67, 2, 6)
  const rail = day ? chalk : lit
  switch (trim) {
    case 'canopy':
      fill(ink + '84', at(0, 0.675), at(0.995, 0.675), at(0.88, 0.767), at(0.12, 0.767))
      rect(0.04, 0.644, 0.96, 0.697, copper)
      line(0.03, 0.658, 0.97, 0.658, edge, 1.8)
      for (const x of [0.09, 0.91]) line(x, 0.69, x, 0.96, metal, 1.8)
      break
    case 'fins':
      for (const x of [0.046, 0.104, 0.867, 0.925]) {
        rect(x, 0, x + 0.026, 0.94, chalk)
        line(x + 0.026, 0.02, x + 0.026, 0.94, ink, 1.3)
      }
      break
    case 'ledge':
      for (const y of [0.029, 0.093, 0.85]) {
        rect(0, y, 1, y + 0.028, metal)
        line(0, y + 0.028, 1, y + 0.028, ink, 1.8)
      }
      break
    case 'trellis': {
      const top = band(b, 0, 0.016, 1, 0.18)
      top.rect(0, 0, 1, 1, leaf + 'b0')
      cross(top, c, 1, chalk, true, 1.2)
      for (let i = 0; i < c; i++) {
        const u = i / c
        rect(u + 0.05 / c, 0.118, u + 0.65 / c, 0.19, i % 2 ? fern : leaf)
      }
      line(0, 0.18, 1, 0.18, snow, 1.7)
      break
    }
    case 'parcel':
      for (let i = 0; i < c; i++) {
        const u = i / c,
          y = i % 3 ? 0.87 : 0.8
        rect(u + 0.05 / c, y, u + 0.94 / c, 0.976, [copper, wash, rust][i % 3])
        line(u + 0.5 / c, y, u + 0.5 / c, 0.976, edge, 1.6)
        line(u + 0.05 / c, y, u + 0.95 / c, y, chalk, 1.2)
      }
      break
    case 'cove':
      rect(0, 0.04, 1, 0.17, ink + '8d')
      line(0.017, 0.116, 0.983, 0.116, rail, 2.1)
      line(0.017, 0.163, 0.983, 0.163, metal, 1.6)
      line(0, 0.81, 1, 0.81, glint, 1.4)
      break
    case 'tracery':
      for (let i = 0; i < c; i++) {
        const x = i / c
        line(x, 0, x + 0.5 / c, 0.157, metal, 1.8)
        line(x + 0.5 / c, 0.157, (i + 1) / c, 0, rail, 1.6)
      }
      break
    case 'steel':
      for (const x of [0.024, 0.976]) line(x, 0, x, 1, ink, 2.2)
      rect(0, 0.03, 1, 0.075, metal)
      for (let i = 0; i < c; i++) lantern(b, (i + 0.5) / c, 0.052, 0.014, snow)
      break
    case 'rib':
      ribs(b, day, c, metal, 0.096, 0.01, 0.995)
      break
    case 'tiles':
      rect(0, 0, 1, 0.153, ink)
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n
        line(u, 0.015, u, 0.13, metal, 1.8)
        line(u - 0.08 / n, 0.015, u - 0.08 / n, 0.13, glint)
      }
      line(0, 0.145, 1, 0.145, edge, 1.45)
      break
    case 'gantry':
      cross(band(b, 0, 0.02, 1, 0.185), c, 1, day ? copper : edge, false, 2)
      for (const y of [0.018, 0.19]) line(0, y, 1, y, snow, 2.1)
      break
    case 'circuit':
      for (const x of [0.073, 0.927]) {
        line(x, 0.08, x, 0.79, edge, 1.6)
        const u = x < 0.5 ? 0.19 : 0.81
        line(x, 0.79, u, 0.857, edge, 1.4)
        lantern(b, u, 0.857, 0.033, rail)
      }
      break
    case 'vent':
      for (const x of [0.037, 0.716]) {
        rect(x, 0.028, x + 0.247, 0.176, ink)
        beams(band(b, x + 0.02, 0.038, x + 0.227, 0.163), 3, metal, 0.4)
      }
      break
    case 'grille':
      rect(0, 0.827, 1, 0.982, ink + 'cb')
      ribs(band(b, 0, 0.835, 1, 0.973), day, n, glint, 0.41)
      break
    case 'terraces':
      rect(0.018, 0.815, 0.982, 0.921, leaf)
      for (let i = 0; i < c; i++) {
        const x = i / c
        rect(x + 0.14 / c, i % 2 ? 0.776 : 0.727, x + 0.69 / c, 0.875, i % 2 ? fern : leaf)
        line(x, 0.8, x, 0.96, ink, 1.2)
      }
      line(0, 0.8, 1, 0.8, chalk, 1)
      line(0, 0.947, 1, 0.947, snow, 2.7)
      break
    case 'rail':
      for (const v of [0.65, 0.74]) line(0, v, 1, v, edge, 1.7)
      for (let i = 0; i <= c; i++) line(i / c, 0.64, i / c, 0.77, metal, 1.55)
      line(0, 0.766, 1, 0.766, ink, 2.9)
      break
    case 'glow':
      rect(0.03, 0.02, 0.97, 0.13, glint + '6b')
      for (let i = 0; i < c; i++)
        line((i + 0.045) / c, 0.085, (i + 0.955) / c, 0.085, i % 2 ? rail : glint, 2.8)
      line(0.11, 0.927, 0.89, 0.927, rail, 1.5)
      break
    case 'slot':
      rect(0.41, 0.08, 0.59, 0.94, ink + 'bc')
      for (let i = 0; i < 4; i++)
        rect(0.46, 0.13 + i * 0.19, 0.54, 0.27 + i * 0.19, i === 1 ? rail : glint)
      break
    case 'ember':
      rect(0.05, 0, 0.104, 0.96, day ? '#cc4141' : '#c93351')
      line(0.052, 0, 0.052, 0.96, day ? '#f76c52' : '#ff8267', 1.9)
      line(0.063, 0.959, 0.36, 0.959, rust, 2.7)
      break
    case 'weave':
      for (const u of [0, 0.84]) cross(band(b, u, 0.01, u + 0.16, 0.99), 1, 5, metal, false, 1.8)
      break
    case 'arch':
      for (let i = 0; i < c; i++) {
        const x = i / c
        line(x, 0.226, x + 0.19 / c, 0.088, metal, 1.8)
        line(x + 0.19 / c, 0.088, x + 0.81 / c, 0.088, edge, 2.1)
        line(x + 0.81 / c, 0.088, (i + 1) / c, 0.226, metal, 1.8)
      }
      break
    case 'louvre':
      for (let i = 0; i < 3; i++) {
        const v = 0.063 + i * 0.037
        line(0, v, 1, v, ink, 2.8)
        line(0, v, 1, v, metal, 1.5)
      }
      break
    case 'keel':
      line(0, 0.09, 0.5, 0.325, ink, 4)
      line(0.5, 0.325, 1, 0.09, ink, 4)
      line(0, 0.075, 0.5, 0.31, rail, 2.2)
      line(0.5, 0.31, 1, 0.075, rail, 2.2)
      break
    case 'lattice':
      rect(0, 0.031, 1, 0.26, wash + 'a9')
      cross(band(b, 0, 0.031, 1, 0.26), c, 1, chalk, true, 1.2)
      line(0, 0.26, 1, 0.26, rail, 1.5)
      break
  }
}

export function flatWall(b: Brush, k: Kit, main: boolean, skin: number) {
  if (!main) wings(b, k, skin)
  else if (!streetWall(b, k) && !worksWall(b, k)) {
    // Some tanks, glass tubes or drums are set into rectangular halls.
    // Show the same spiral or shell across a single unfolded span.
    const sectors = divisions(k.n + 1, 4, 9)
    for (let i = 0; i < sectors; i++) {
      bentWall(band(b, i / sectors, 0, (i + 1) / sectors, 1), k, i, sectors, true, false)
    }
  }
  braid(b, k)
}

// A hipped or gabled roof can be a body part of the real site. Painting
// the main elevation on these pitched faces would push doors up the slope.
export function pitched(p: Pick<Piece, 'pos' | 'profile' | 'round'>) {
  if (!p.profile || p.round) return false
  const [bx, bz, tx, tz] = p.profile
  const [, , , w, h, d] = p.pos
  return (tx < bx * 0.4 || tz < bz * 0.4) && h < Math.max(w, d) * 0.84
}

export function pitchFinish(b: Brush, k: Kit, skin: number) {
  const { rect, line } = b
  const { trim, n, ink, day, metal, lit, wash, glint, chalk, edge, theme } = k
  // Slope seams are independent of the aspect ratio on screen.
  const glazed = skin >= 0 || skin === surfaces.atrium
  const terra = trim === 'tiles' || theme === 'arcade' || theme === 'brick'
  const cap = glazed ? glint : terra ? edge : metal
  rect(0, 0, 1, 1, (glazed ? wash : ink) + (glazed ? '74' : '30'))
  if (glazed) {
    for (const u of [0.13, 0.56]) {
      rect(u, 0.16, u + 0.31, 0.82, wash + 'ba')
      rect(u, 0.16, u + 0.31, 0.32, glint + 'a7')
      line(u, 0.16, u, 0.82, metal, 1.5)
      line(u, 0.16, u + 0.31, 0.16, day ? chalk : lit, 1.5)
    }
  }
  if (terra) {
    for (let j = 1; j < 7; j++) {
      const v = j / 7
      line(0, v, 1, v, ink + 'ac', 1.6)
      line(0, v - 0.016, 1, v - 0.016, cap + 'ac', 0.8)
    }
  }
  const count = n + (terra ? 5 : 1)
  for (let i = 0; i <= count; i++) {
    const x = i / count
    line(x, 0, x, 1, ink + 'a3', 2.1)
    line(x, 0, x, 1, cap + '9a', 0.85)
  }
  line(0, 0.055, 1, 0.055, cap, 2.3)
  line(0, 0.956, 1, 0.956, day ? cap : lit, 2.3)
}

export function ribbon(b: Brush, k: Kit) {
  const { ink, metal, trim, n, lit, day, leaf, edge } = k
  const { rect, line } = b
  rect(0, 0.46, 1, 0.95, ink + '65')
  line(0, 0.092, 1, 0.092, metal, 1.35)
  line(0, 0.806, 1, 0.806, day ? edge : lit, 1.35)
  for (let i = 0; i < n; i++) {
    const x = (i + 0.32) / n
    if (trim === 'terraces' || trim === 'trellis') rect(x, 0.18, x + 0.58 / n, 0.62, leaf)
    else line(x, 0.15, x, 0.62, metal, 1.25)
  }
}

export function serviceRoof(b: Brush, k: Kit) {
  const { line, rect } = b
  const { day, trim, metal, ink, chalk, copper, leaf, fern, glint, tone, n, lit } = k
  const count = divisions(n * 0.5, 2, 4)
  switch (trim) {
    case 'trellis':
    case 'terraces':
      for (const x of [0.075, 0.68]) {
        rect(x, 0.09, x + 0.245, 0.93, leaf + 'be')
        for (let i = 0; i < 4; i++) {
          rect(x + 0.026, 0.12 + i * 0.2, x + 0.22, 0.27 + i * 0.2, i % 2 ? leaf : fern)
        }
        line(x, 0.087, x + 0.25, 0.087, chalk, 1.4)
      }
      inset(b, day, tone, 0.38, 0.16, 0.62, 0.84)
      break
    case 'vent':
    case 'grille':
    case 'louvre':
      for (let i = 0; i < count; i++) {
        const g = band(b, (i + 0.1) / count, 0.31, (i + 0.9) / count, 0.75)
        g.rect(0, 0, 1, 1, metal)
        g.rect(0.07, 0.054, 0.93, 0.915, ink)
        beams(band(g, 0.1, 0.12, 0.9, 0.86), 4, glint, 0.5)
      }
      break
    case 'rib':
    case 'lattice':
    case 'tracery':
      inset(b, day, tone, 0.17, 0.17, 0.83, 0.83)
      cross(band(b, 0.19, 0.19, 0.81, 0.81), count, 1, metal, false, 1.3)
      break
    case 'tiles':
      rect(0, 0.045, 1, 0.955, ink + 'a5')
      for (let i = 0; i < n; i++) line((i + 0.5) / n, 0.07, (i + 0.5) / n, 0.93, metal, 1.3)
      line(0, 0.49, 1, 0.49, copper, 2.8)
      break
    case 'rail':
    case 'gantry':
      for (const y of [0.12, 0.86]) {
        line(0.09, y, 0.91, y, ink, 3)
        line(0.09, y, 0.91, y, day ? metal : lit, 1.5)
      }
      break
    default:
      line(0.095, 0.08, 0.9, 0.08, metal, 1.7)
      line(0.095, 0.08, 0.095, 0.88, metal, 1.3)
      line(0.095, 0.88, 0.9, 0.88, ink, 1.5)
      line(0.9, 0.08, 0.9, 0.88, ink, 1.4)
  }
}
