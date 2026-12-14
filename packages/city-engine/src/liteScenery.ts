import type { GroundFrame } from './liteGround'
import type { SceneryLot } from './scenery'

export type RimLot = { x: number; z: number; lot: SceneryLot }
type Pen = CanvasRenderingContext2D
const dayWalls = [
  ['#678099', '#576d85', '#8396a8'],
  ['#688582', '#4c706f', '#849b98'],
  ['#938d7b', '#74766f', '#a8a391'],
  ['#987a70', '#765e5a', '#aa9084'],
  ['#837c90', '#68667a', '#9a93a4'],
  ['#527490', '#405f7b', '#7a95a8'],
]
const nightWalls = [
  ['#253b59', '#1c2d49', '#3c5371'],
  ['#26424a', '#1e3443', '#3a5661'],
  ['#40414a', '#2e3442', '#535765'],
  ['#433741', '#332839', '#584758'],
  ['#39374e', '#2a2b43', '#514d66'],
  ['#243755', '#182b43', '#35516b'],
]
const footprint = [
  [-1, 1],
  [1, 1],
  [1, -1],
  [-1, -1],
]
export function rimHeight(lot: SceneryLot) {
  return Math.min(1.875, 0.48 + lot.height * 0.383)
}
export function rimPlan(ctx: Pen, x: number, z: number, lot: SceneryLot, day: boolean) {
  const { family, turn, width, color } = lot
  const w = width * (turn % 2 ? family.depth : family.width)
  const d = width * (turn % 2 ? family.width : family.depth)
  const palette = (day ? dayWalls : nightWalls)[color]
  ctx.fillStyle = palette[2]
  ctx.fillRect(x - w * 0.5, z - d * 0.5, w, d)
  ctx.fillStyle = palette[0]
  ctx.fillRect(x - w * 0.32, z - d * 0.32, w * 0.64, d * 0.64)
}

// Draw the roof plan in a unit square mapped onto its four projected
// corners. The simplification costs a single prism even at close range.
function roof(c: Pen, lot: SceneryLot, day: boolean) {
  c.fillStyle = '#10213969'
  c.fillRect(0.056, 0.06, 0.888, 0.88)
  switch (lot.family.kind) {
    case 'row':
      c.fillStyle = day ? '#a57965' : '#61474b'
      for (let i = 0; i < 3; i++) c.fillRect(0.02 + i * 0.327, 0.018, 0.303, 0.964)
      c.fillStyle = '#140f274b'
      for (let i = 0; i < 3; i++) c.fillRect(0.178 + i * 0.327, 0.018, 0.145, 0.964)
      break
    case 'market':
      c.fillStyle = day ? '#93acb9' : '#4a6880'
      for (const x of [0.08, 0.54]) c.fillRect(x, 0.067, 0.377, 0.866)
      c.fillStyle = '#c6d9e599'
      for (const x of [0.17, 0.63]) c.fillRect(x, 0.067, 0.107, 0.866)
      break
    case 'court':
      c.fillStyle = day ? '#4e7f68' : '#2b5351'
      c.fillRect(0.253, 0, 0.494, 0.678)
      c.fillStyle = day ? '#b7b6a9' : '#88756b'
      c.fillRect(0.453, 0, 0.094, 0.525)
      break
    case 'terrace':
      c.fillStyle = day ? '#689767' : '#2d5d57'
      for (const y of [0.08, 0.36]) c.fillRect(0.074, y, 0.852, 0.145)
      c.fillStyle = '#c4d4d452'
      c.fillRect(0.09, 0.598, 0.82, 0.284)
      break
    case 'corner':
      c.fillStyle = '#b7c8dd77'
      c.fillRect(0.095, 0.11, 0.35, 0.78)
      c.fillRect(0.53, 0.16, 0.24, 0.25)
      break
    case 'hall':
      c.fillStyle = day ? '#abc9d7' : '#567798'
      c.fillRect(0.21, 0.35, 0.58, 0.3)
      c.fillStyle = '#d4f1ff59'
      for (let i = 0; i < 3; i++) c.fillRect(0.25 + i * 0.18, 0.36, 0.06, 0.28)
  }
}

export function drawRim(ctx: Pen, f: GroundFrame, rim: RimLot[]) {
  if (!rim.length) return
  ctx.save()
  const walls = f.p.day ? dayWalls : nightWalls
  const close = f.scale > 21
  const bands = close ? [0.3, 0.65] : [0.3]
  for (const { x, z, lot } of rim) {
    const { family, width, turn, color, seed } = lot
    const paint = walls[color]
    const w = width * family.width * 0.5,
      d = width * family.depth * 0.5
    // Bound the silhouette in the outer three rows of software scenery.
    const h = rimHeight(lot)
    const [cos, sin] = lot.axes
    const corners = footprint.map(([u, v]) => {
      const a = u * w,
        b = v * d
      return [
        f.project(x + cos * a - sin * b, 0, z + sin * a + cos * b),
        f.project(
          x + cos * a * family.topX - sin * b * family.topZ,
          h,
          z + sin * a * family.topX + cos * b * family.topZ,
        ),
      ]
    })
    for (let i = 0; i < 4; i++) {
      const [a, b] = corners[i],
        [d, c] = corners[(i + 1) % 4]
      if (d.x <= a.x) continue
      ctx.fillStyle = paint[(i + turn) % 2]
      ctx.beginPath()
      ctx.moveTo(a.x, a.y)
      ctx.lineTo(b.x, b.y)
      ctx.lineTo(c.x, c.y)
      ctx.lineTo(d.x, d.y)
      ctx.fill()
      if (f.scale > 13 && c.x - b.x > 6) {
        // Window bands follow the wall and never float over the eaves.
        ctx.lineWidth = Math.max(0.65, 0.09 * f.scale)
        for (const t of bands) {
          const left = b.x + (a.x - b.x) * t,
            top = b.y + (a.y - b.y) * t
          const dx = c.x + (d.x - c.x) * t - left,
            dy = c.y + (d.y - c.y) * t - top
          ctx.strokeStyle = t === 0.3 && seed % 3 !== 1 ? '#fac58578' : '#a2cbe05c'
          ctx.beginPath()
          for (let k = 0; k < 4; k++) {
            if (((seed >>> k) & 3) === 0) continue
            const q = 0.071 + k * 0.228
            ctx.moveTo(left + q * dx, top + q * dy)
            ctx.lineTo(left + (q + 0.158) * dx, top + (q + 0.158) * dy)
          }
          ctx.stroke()
        }
      }
    }
    ctx.fillStyle = paint[2]
    ctx.beginPath()
    for (const [, p] of corners) ctx.lineTo(p.x, p.y)
    ctx.fill()
    if (close) {
      const a = corners[0][1],
        b = corners[1][1],
        d = corners[3][1]
      ctx.save()
      ctx.transform(b.x - a.x, b.y - a.y, d.x - a.x, d.y - a.y, a.x, a.y)
      roof(ctx, lot, f.p.day)
      ctx.restore()
    }
  }
  ctx.restore()
}
