import type { Aerial, Point } from './liteProjection'
import { seedOf, type Tower } from './layout'
import { drawMark } from './marks'

// The miniature has a 3.46-wide square plinth. Keep the centre clear for
// the stock geometry. Border paving, planting and the optional viewer's
// plaque belong only to the still model, never the city or the pick mesh.
type Pen = CanvasRenderingContext2D
type Side = { x: number; z: number }
const sides: Side[] = [
  { x: 0, z: 1 },
  { x: 1, z: 0 },
  { x: 0, z: -1 },
  { x: -1, z: 0 },
]
const facing = (f: Aerial, s: Side) => f.sin * s.x + f.cos * s.z
const place = (f: Aerial, s: Side, u: number, y: number, r: number) =>
  f.project(s.x * r + s.z * u, y, s.z * r - s.x * u)

// Place a tilted plate on the near edge. Both axes are projected, including
// the foreshortening of the oblique face. Front lettering never reads backwards.
export function plaquePlane(f: Aerial) {
  const side = sides.reduce((best, s) => (facing(f, s) > facing(f, best) ? s : best))
  const at = (u: number, v: number) =>
    place(f, side, -0.81 + u * 0.54, 0.57 - v * 0.458, 1.39 + v * 0.286)
  return { side, origin: at(-0.5, 0), across: at(0.5, 0), down: at(-0.5, 1), far: at(0.5, 1) }
}

function polygon(ctx: Pen, color: string, points: Point[]) {
  ctx.fillStyle = color
  ctx.beginPath()
  for (const p of points) ctx.lineTo(p.x, p.y)
  ctx.closePath()
  ctx.fill()
}

function shade(ctx: Pen, at: Point, rx: number, ry: number, color: string) {
  ctx.beginPath()
  ctx.ellipse(at.x, at.y, rx, ry, 0, 0, 2 * Math.PI)
  ctx.fillStyle = color
  ctx.fill()
}

function plinth(
  ctx: Pen,
  f: Aerial,
  side: Side,
  u: number,
  r: number,
  w: number,
  d: number,
  h: number,
) {
  const ring = (height: number) =>
    [-1, 1].flatMap((s) =>
      [-1, 1].map((t) => place(f, side, u + s * w * 0.5, height, r + s * t * d * 0.5)),
    )
  const lower = ring(0),
    upper = ring(h)
  for (let i = 0; i < 4; i++) {
    const next = (i + 1) % 4
    if (upper[i].x < upper[next].x) continue
    polygon(ctx, f.p.day ? (i % 2 ? '#617580' : '#35475a') : '#172b3d', [
      lower[i],
      upper[i],
      upper[next],
      lower[next],
    ])
  }
  polygon(ctx, f.p.day ? '#b2c4c4' : '#53697a', upper)
}

function sign(ctx: Pen, f: Aerial, t: Tower) {
  const { side, origin, across, down, far } = plaquePlane(f)
  plinth(ctx, f, side, -0.81, 1.53, 0.59, 0.285, 0.085)
  const toBase = (a: Point) => ({ ...a, y: a.y + f.scale * 0.064 })
  polygon(ctx, '#152538', [down, far, toBase(far), toBase(down)])
  const lip = (a: Point) => ({ ...a, y: a.y + f.scale * 0.048 })
  polygon(ctx, '#324658', [origin, down, lip(down), lip(origin)])
  polygon(ctx, '#223448', [across, far, lip(far), lip(across)])
  ctx.save()
  ctx.transform(
    (across.x - origin.x) / 128,
    (across.y - origin.y) / 128,
    (down.x - origin.x) / 128,
    (down.y - origin.y) / 128,
    origin.x,
    origin.y,
  )
  ctx.fillStyle = '#0b1829'
  ctx.fillRect(0, 0, 128, 128)
  ctx.strokeStyle = f.p.day ? '#b3c9d8' : '#8afaff'
  ctx.lineWidth = 3.5
  if (!f.p.day) {
    ctx.shadowBlur = 8
    ctx.shadowColor = '#56e1ff'
  }
  ctx.strokeRect(1.75, 1.75, 124.5, 124.5)
  drawMark(ctx, t.symbol, t.name ?? '', 2, 2, 124, t.kind, t.id, t.market)
  ctx.restore()
}

export function paving(ctx: Pen, f: Aerial) {
  const { cos, sin, scale, up } = f
  const centre = f.project(0, 0, 0)
  const light = f.p.day
  ctx.save()
  ctx.transform(scale * cos, scale * up * sin, -scale * sin, scale * up * cos, centre.x, centre.y)
  const slab = ctx.createLinearGradient(-1.7, -1.7, 1.7, 1.7)
  slab.addColorStop(0, light ? '#647c88' : '#162944')
  slab.addColorStop(1, light ? '#c3d0cf' : '#41617b')
  ctx.fillStyle = slab
  ctx.fillRect(-1.712, -1.712, 3.424, 3.424)
  ctx.lineWidth = 0.008
  ctx.strokeStyle = light ? '#37516555' : '#0614309c'
  ctx.beginPath()
  for (let i = -7; i <= 7; i++) {
    const p = i * 0.22
    ctx.moveTo(-1.71, p)
    ctx.lineTo(1.71, p)
    ctx.moveTo(p, -1.71)
    ctx.lineTo(p, 1.71)
  }
  ctx.stroke()
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI * 0.5)
    ctx.fillStyle = light ? '#d4ddda' : '#7893a6'
    for (let n = 0; n < 3; n++) ctx.fillRect(-0.39, 1.51 + n * 0.067, 0.78, 0.038)
    for (const direction of [-1, 1]) {
      ctx.fillStyle = light ? '#3a586e' : '#12273f'
      ctx.fillRect(direction * 0.406 - 0.014, 1.474, 0.028, 0.214)
      ctx.fillStyle = light ? '#f5e9ba' : '#ffd493'
      ctx.fillRect(direction * 0.406 - 0.008, 1.505, 0.016, 0.146)
      ctx.fillStyle = light ? '#728d93' : '#89d5df'
      ctx.fillRect(direction * 0.925 - 0.445, 1.681, 0.89, 0.012)
    }
  }
  ctx.restore()
}

function tree(ctx: Pen, f: Aerial, side: Side, u: number, seed: number) {
  const size = f.scale
  const at = (y: number) => place(f, side, u, y, 1.51)
  shade(ctx, at(0), 0.191 * size, 0.129 * f.up * size, '#05162961')
  plinth(ctx, f, side, u, 1.51, 0.26, 0.24, 0.067)
  const p = at(0.07),
    h = 0.254 + (seed % 5) * 0.018
  const top = at(h)
  ctx.strokeStyle = f.p.day ? '#65513d' : '#293a45'
  ctx.lineWidth = size * 0.027
  ctx.beginPath()
  ctx.moveTo(p.x, p.y)
  ctx.lineTo(top.x, top.y)
  ctx.stroke()
  const gold = seed % 7 === 0
  const tint = f.p.day ? (gold ? '#f2c77c' : '#94c67b') : gold ? '#c89253' : '#55aa91'
  // Four overlapping masses are enough to give the crown a sunlit edge.
  for (const [dx, dy, radius] of [
    [0, 0, 0.139],
    [-0.079, 0.035, 0.089],
    [0.073, 0.062, 0.086],
    [-0.014, 0.12, 0.083],
  ]) {
    const point = at(h + dy)
    const x = point.x + dx * size,
      y = point.y,
      r = radius * size
    const green = ctx.createRadialGradient(x - r * 0.4, y - r * 0.56, 0, x, y, r)
    green.addColorStop(0, tint)
    green.addColorStop(0.56, f.p.day ? (gold ? '#bd8339' : '#50895c') : '#255e62')
    green.addColorStop(1, f.p.day ? (gold ? '#745431' : '#29524c') : '#142f3a')
    ctx.fillStyle = green
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
}

function walker(ctx: Pen, f: Aerial, side: Side, u: number, seed: number) {
  const at = (y: number) => place(f, side, u, y, 1.508)
  const scale = f.scale
  const point = at(0)
  shade(ctx, point, 0.036 * scale, 0.021 * scale * f.up, '#0e213699')
  const stride = seed % 2 === 0 ? 0.019 : 0.009
  ctx.save()
  ctx.lineCap = 'round'
  const stroke = (a: number, x: number, b: number, end: number, width: number, color: string) => {
    ctx.beginPath()
    ctx.moveTo(point.x + scale * x, at(a).y)
    ctx.lineTo(point.x + scale * end, at(b).y)
    ctx.lineWidth = width * scale
    ctx.strokeStyle = color
    ctx.stroke()
  }
  const coat = ['#5a79aa', '#ad5660', '#d6933c', '#46a59c', '#e7e6d2'][seed % 5]
  for (const d of [-1, 1]) {
    stroke(0.091, 0, 0.007, d * stride, 0.015, '#243348')
    stroke(0.137, 0.015 * d, 0.079, d * (0.025 + stride * 0.3), 0.013, coat)
  }
  stroke(0.139, 0, 0.089, 0, 0.044, coat)
  const head = at(0.178)
  shade(ctx, head, scale * 0.019, scale * 0.021, '#e2ac84')
  shade(
    ctx,
    { ...head, y: head.y - scale * 0.009 * f.run },
    scale * 0.02,
    scale * (0.012 + f.up * 0.009),
    '#3e3540',
  )
  ctx.restore()
}

// Back edges are drawn before the architecture. The two camera-facing
// edges are drawn after it, so rear trees can't show through the façade.
export function furnish(ctx: Pen, f: Aerial, t: Tower, front: boolean, marks: boolean) {
  const seed = seedOf(t.id)
  ctx.save()
  const edge = sides
    .filter((s) => facing(f, s) > 0 === front)
    .sort((a, b) => facing(f, a) - facing(f, b))
  for (const side of edge) {
    const n = seed + sides.indexOf(side) * 3
    tree(ctx, f, side, 1.44, n)
    tree(ctx, f, side, 1.004, n + 1)
    if (n % 2 === 0) tree(ctx, f, side, 0.62, n + 2)
    if (n % 3 !== 0) walker(ctx, f, side, 0.15, n)
    if (n % 4 === 0) walker(ctx, f, side, -0.012, n + 2)
    for (const u of [-0.437, 0.437]) {
      const bottom = place(f, side, u, 0, 1.519),
        top = place(f, side, u, 0.129, 1.519)
      ctx.strokeStyle = '#2a425d'
      ctx.lineWidth = f.scale * 0.032
      ctx.beginPath()
      ctx.moveTo(bottom.x, bottom.y)
      ctx.lineTo(top.x, top.y)
      ctx.stroke()
      if (!f.p.day) shade(ctx, top, 0.064 * f.scale, 0.056 * f.scale, '#ffc06c26')
      shade(ctx, top, 0.021 * f.scale, 0.018 * f.scale, f.p.day ? '#fffada' : '#fff2c3')
    }
  }
  if (front && marks) sign(ctx, f, t)
  ctx.restore()
}
