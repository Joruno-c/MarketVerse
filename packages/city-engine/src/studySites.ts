import { surfaces, type Piece } from './architecture'
import { glazing } from './companyShapes'
import type { Brush, TowerKey, studyMaterial } from './studyFinish'

// The symbol alone cannot select a façade. An issuer may have two listings
// and the same listing may have a separate, industry-inspired street model.
export function siteMaterial(t: TowerKey, p: Piece, skin: number) {
  if (t.kind !== 'stock') return
  const [, , , w, h, d] = p.pos
  switch (t.id) {
    case 'NASDAQ:stock:GOOG:USD':
    case 'NASDAQ:stock:GOOGL:USD':
      if (p.profile && !p.round && skin === surfaces.solar) return 'scales'
      break
    case 'NASDAQ:stock:AMZN:USD':
      if (p.round && !p.ring && p.profile && skin === glazing.lattice) return 'sphere'
      break
    case 'NASDAQ:stock:MSFT:USD':
      if (!t.siteStudy) break
      if (skin === surfaces.atrium) return 'porch'
      if (skin === surfaces.enamel && w > 0.5 && d < w && h > 0.08) return 'boardwalk'
      break
    case 'HKEX:stock:0005.HK:HKD':
    case 'NYSE:stock:HSBC:USD':
      if (skin === surfaces.truss) return h > w ? 'mast' : 'sling'
      if (skin === surfaces.solid && h > w * 3 && h > d * 3) return 'column'
      break
    case 'SSE:stock:601318.SH:CNY':
    case 'HKEX:stock:2318.HK:HKD':
      if (p.profile && skin === 1) return 'ribs'
      if (p.profile && skin === glazing.lattice) return 'crown'
      break
    case 'SSE:stock:601398.SH:CNY':
    case 'HKEX:stock:1398.HK:HKD':
      if (!t.siteStudy) break
      if (p.ring && skin === glazing.ribbon) return 'drum'
      if (p.ring && skin === surfaces.solid) return 'oculus'
      if (skin === surfaces.atrium) return 'portico'
      break
    case 'NYSE:stock:BABA:USD':
    case 'HKEX:stock:9988.HK:HKD':
      if (t.siteStudy && (skin === glazing.ribbon || skin === glazing.lattice)) return 'arcade'
      if (t.siteStudy && skin === surfaces.garden && !p.round && !p.profile && h < 0.12)
        return 'grove'
      break
  }
}
type Material = NonNullable<ReturnType<typeof studyMaterial>>

// Keep ornament density stable when zooming or rotating. Draw odd courses
// with half panels at either end so no corner escapes the roof trapezoid.
function scales({ at, fill, line, rect }: Brush, day: boolean, wide: number, height: number) {
  const cols = wide > 30 ? 8 : 4
  const rows = height > 16 ? 6 : 3
  const glass = day
    ? ['#29618d', '#3682a6', '#2a7398', '#27577e']
    : ['#183e65', '#225578', '#163b56', '#244c60']
  rect(0, 0, 1, 1, day ? '#0f344d' : '#0b2138')
  for (let j = 0; j < rows; j++) {
    const v = j / rows,
      h = 1 / rows,
      shift = (j % 2) * 0.5
    for (let i = 0; i < cols + shift; i++) {
      const x = Math.max(0, (i - shift) / cols),
        u = Math.min(1, (i + 1 - shift) / cols),
        mid = (x + u) / 2
      const a = at(x, v),
        b = at(u, v),
        c = at(u, v + h * 0.66),
        d = at(mid, v + h * 0.98),
        e = at(x, v + h * 0.66)
      fill(glass[(i * 3 + j + (j % 3)) % 4], a, b, c, d, e)
      fill(day ? '#95eeff4d' : '#93c3e42a', a, b, d)
      line(x, v + h * 0.66, mid, v + h * 0.98, day ? '#a4d3e4' : '#4387ae', 0.62)
      line(mid, v + h * 0.98, u, v + h * 0.66, day ? '#79adc2' : '#3b637f', 0.65)
    }
  }
  for (const u of [0, 1]) line(u, 0, u, 1, day ? '#e4eff8' : '#94bcce', 1.7)
  line(0, 0.98, 1, 0.98, day ? '#c5e8f3' : '#ffcd7d', 2.2)
}

// Botanical silhouettes behind pale, branching glazing bars. Use the face
// number in model space, so highlights stay attached to the same bay.
export function greenhouse({ at, fill, line, rect }: Brush, day: boolean, i: number) {
  const bright = i % 3 === 1
  rect(0, 0, 1, 1, day ? (bright ? '#357e76e6' : '#1c5f63ed') : bright ? '#26726bee' : '#104553ed')
  const tip = ((i * 7) % 11) / 22 + 0.23
  fill(
    day ? '#184a45' : '#103e3e',
    at(0.02, 0.94),
    at(0.23, tip),
    at(0.53, 0.7),
    at(0.82, 0.3),
    at(0.96, 0.94),
  )
  fill(
    day ? '#91c8729c' : '#b5ca5387',
    at(0.2, 0.85),
    at(0.48, tip + 0.11),
    at(0.82, 0.76),
    at(0.54, 1),
  )
  if (i % 4 === 1)
    fill(day ? '#b8fcff4a' : '#9bedd944', at(0.12, 0), at(0.7, 0), at(0.44, 1), at(0, 1))
  const bar = day ? '#d0e6e2' : '#8cc0ae'
  line(0, 0.02, 1, 0.02, bar, 0.95)
  line(0, 0, 0.49, 0.36, bar, 1.2)
  line(1, 0, 0.49, 0.36, bar, 1.2)
  line(0.49, 0.36, 0.49, 0.68, bar, 1.25)
  line(0.49, 0.68, 0, 1, bar, 1.2)
  line(0.49, 0.68, 1, 1, bar, 1.2)
  if (!day && bright) line(0.22, 0.88, 0.8, 0.88, '#ffd78d', 1.35)
}

export function bankRing({ line, rect }: Brush, day: boolean, i: number, cap: boolean) {
  if (cap) {
    rect(0, 0.03, 1, 0.97, day ? '#d7cfb7' : '#746957')
    rect(0.035, 0.15, 0.965, 0.76, day ? '#aaa691' : '#4f5c6e')
    rect(0.11, 0.23, 0.89, 0.62, day ? '#72949a' : '#243c51')
    line(0, 0.85, 1, 0.85, day ? '#fff8df' : '#ffc570', 1.3)
    return
  }
  rect(0.01, 0, 0.99, 1, day ? '#426b7842' : '#22385338')
  line(0.05, 0, 0.05, 1, day ? '#dcd4b8' : '#938d79', 1.4)
  if (i % 4 === 0) line(0.19, 0, 0.19, 0.99, day ? '#fff5db' : '#f9bf71', 1)
  for (const v of [0.34, 0.68, 0.99]) line(0, v, 1, v, day ? '#afbea8' : '#8ca1a7', 1.1)
}

// The truss members are read in elevation. Vertical cores need their own
// bays, since using the short beam pattern down a tower draws giant bars.
function suspension(
  { rect, line }: Brush,
  day: boolean,
  material: 'mast' | 'sling' | 'column',
  width: number,
) {
  const steel = day ? '#daebed' : '#aecddd'
  const dark = day ? '#38516a' : '#192f46'
  if (material === 'column') {
    rect(0.06, 0, 0.94, 1, dark)
    for (const u of [0.06, 0.58]) {
      rect(u, 0, u + 0.34, 1, day ? '#93a8b3' : '#657984')
      line(u + 0.04, 0, u + 0.04, 1, steel, 1.15)
    }
    for (const v of [0.12, 0.38, 0.66, 0.91]) rect(0, v, 1, v + 0.02, steel)
    return
  }
  const mast = material === 'mast'
  rect(0, 0, 1, 1, dark)
  const bays = mast ? 5 : width > 36 ? 3 : 1
  const point = (u: number, v: number): [number, number] => (mast ? [v, u] : [u, v])
  const bar = (u: number, v: number, x: number, y: number, thick: number) => {
    const a = point(u, v),
      b = point(x, y)
    line(...a, ...b, day ? '#56778a' : '#223e4e', thick + 1.45)
    line(...a, ...b, steel, thick)
  }
  for (let i = 0; i < bays; i++) {
    const a = i / bays,
      b = (i + 1) / bays
    bar(a, 0.07, a, 0.93, 1.15)
    bar(a, 0.1, b, 0.9, mast ? 2.6 : 1.3)
    bar(a, 0.9, b, 0.1, mast ? 2.6 : 1.3)
  }
  for (const v of [0.03, 0.97]) bar(0, v, 1, v, mast ? 2.8 : 1.5)
  if (mast) {
    for (const u of [0.18, 0.5, 0.82]) bar(0, u, 1, u, 1.7)
  } else {
    line(0, 0.88, 1, 0.88, day ? '#e6bf75' : '#ffc169', 0.96)
  }
}

function spire({ at, fill, rect, line }: Brush, day: boolean, crown: boolean) {
  const edge = day ? '#dcf2ff' : '#92d0ee'
  rect(0, 0, 1, 1, day ? (crown ? '#376c88f4' : '#15435d78') : '#0f384d9c')
  fill(day ? '#cffcff34' : '#419ac545', at(0, 0), at(0.5, 0), at(0.5, 1), at(0.23, 1))
  fill(day ? '#0929455e' : '#071b3f87', at(1, 0), at(0.5, 0), at(0.5, 1), at(0.77, 1))
  if (crown) for (let j = 1; j <= 6; j++) line(0, j / 7, 1, j / 7, day ? '#81abbb' : '#3a6689', 0.9)
  for (let j = 0; j <= 10; j++) {
    const u = j / 10
    const thick = j === 0 || j === 10 || j === 5
    line(u, 0, u, 1, thick ? edge : day ? '#b1e6ff90' : '#72c8e3a0', thick ? 1.9 : 0.94)
  }
  if (crown) for (const u of [0.08, 0.92]) line(0.5, 0.02, u, 1, edge, 1.75)
  else for (const u of [0.02, 0.98]) line(u, 0.14, 0.5, 0.96, day ? '#badde5ac' : '#7fc0daaf', 1.15)
  if (!day) line(0.5, 0, 0.5, 0.99, '#d1f2ff', 1.25)
}

function wood({ rect, line }: Brush, day: boolean, bridge: boolean, width: number) {
  const wood = day ? '#9c613a' : '#965635'
  if (bridge) {
    rect(0, 0, 1, 1, day ? '#56818e' : '#dac17d')
    for (const v of [0.03, 0.83]) rect(0, v, 1, v + 0.13, wood)
    for (let i = 0; i <= 7; i++) line(i / 7, 0.06, i / 7, 0.91, day ? '#eff5db' : '#fff3c1', 1.38)
    line(0, 0.82, 1, 0.82, '#fcdb98', 1.38)
  } else {
    rect(0, 0, 1, 1, day ? '#36675f88' : '#2a4c3d65')
    const beams = width > 29 ? 6 : 3
    for (let i = 0; i <= beams; i++) {
      const u = i / beams
      line(u, 0, u, 1, wood, 3.5)
      line(u, 0.04, u, 0.97, day ? '#eecf8d' : '#eba44e', 1.24)
    }
    for (const v of [0.04, 0.29, 0.83]) line(0, v, 1, v, day ? '#e5d5a9' : '#ffcf7c', 1.26)
  }
}

function portico({ line, rect }: Brush, day: boolean) {
  rect(0, 0.04, 1, 0.95, day ? '#27404e65' : '#2236464a')
  for (let i = 0; i <= 8; i++) {
    const u = i / 8
    line(u, 0.06, u, 0.94, day ? '#d6d4c8' : '#bc9367', i % 2 ? 0.94 : 2.55)
  }
  for (const v of [0.03, 0.7, 0.78, 0.95]) line(0, v, 1, v, day ? '#fff2d6' : '#ffc464', 1.45)
  rect(0.34, 0.79, 0.66, 0.95, day ? '#183752' : '#dcab70')
  line(0.5, 0.79, 0.5, 0.95, day ? '#ffefcc' : '#605451', 1)
}

function arcade({ at, fill, rect, line }: Brush, day: boolean, height: number) {
  const rows = Math.max(1, Math.min(6, Math.round(height / 25)))
  rect(0, 0, 1, 1, day ? '#294c53a3' : '#0b314890')
  for (let j = 0; j < rows; j++) {
    const v = j / rows,
      h = 1 / rows
    rect(0, v + 0.03 * h, 1, v + 0.13 * h, day ? '#dfb687' : '#bc783e')
    for (const u of [0.05, 0.24, 0.43, 0.62, 0.81]) {
      rect(
        u,
        v + 0.2 * h,
        u + 0.133,
        v + 0.73 * h,
        day ? '#95bbc165' : (j + Math.round(u * 6)) % 3 === 1 ? '#ffd28dd9' : '#42738fa0',
      )
      line(u, v + 0.1 * h, u, v + 0.8 * h, day ? '#c2dde0' : '#688991', 0.8)
    }
    // Shallow planters leave most of the glazing visible.
    rect(0, v + 0.755 * h, 1, v + 0.855 * h, day ? '#385b45' : '#2f584a')
    for (let k = 0; k < 8; k++) {
      const u = k / 8,
        edge = v + h * 0.827
      const leaf = v + h * (0.707 - 0.057 * ((k * 7 + j) % 3))
      const shade = (k + j) % 2 ? (day ? '#54845e' : '#386447') : day ? '#709a57' : '#4b7757'
      fill(
        shade,
        at(u, edge),
        at(u + 0.013, leaf + 0.06 * h),
        at(u + 0.083, leaf),
        at(u + 0.125, leaf + 0.081 * h),
        at(u + 0.125, edge),
      )
      line(u + 0.018, leaf + 0.06 * h, u + 0.083, leaf, day ? '#a3b869' : '#67996e', 0.8)
    }
    rect(0, v + 0.84 * h, 1, v + 0.94 * h, day ? '#e6d5ad' : '#b5ac86')
    line(0, v + 0.92 * h, 1, v + 0.92 * h, day ? '#fff3db' : '#ffc372', 1)
  }
}

export function grove({ rect, line }: Brush, day: boolean) {
  rect(0, 0, 1, 1, day ? '#407860' : '#244d41')
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 3; j++) {
      const u = i * 0.24 + 0.035,
        v = j * 0.32 + 0.025
      rect(
        u,
        v,
        u + 0.207,
        v + 0.285,
        (i + j) % 2 ? (day ? '#789557' : '#396b52') : day ? '#519760' : '#3d6455',
      )
    }
  for (const v of [0.325, 0.65]) line(0.02, v, 0.99, v, day ? '#f2c694' : '#ffa968', 1.7)
  rect(0.34, 0.22, 0.68, 0.76, day ? '#e8dfca' : '#bfa172')
  rect(0.37, 0.27, 0.65, 0.71, day ? '#5794a6' : '#205574')
  line(0.51, 0.27, 0.51, 0.71, day ? '#a7c7d1' : '#93e1de', 1.15)
}

export function siteWall(
  brush: Brush,
  material: Material,
  day: boolean,
  wide: number,
  height: number,
) {
  switch (material) {
    case 'scales':
      return scales(brush, day, wide, height)
    case 'mast':
    case 'column':
    case 'sling':
      return suspension(brush, day, material, wide)
    case 'crown':
    case 'ribs':
      return spire(brush, day, material === 'crown')
    case 'boardwalk':
    case 'porch':
      return wood(brush, day, material === 'boardwalk', wide)
    case 'portico':
      return portico(brush, day)
    case 'arcade':
      return arcade(brush, day, height)
  }
}
