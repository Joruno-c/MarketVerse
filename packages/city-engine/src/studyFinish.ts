import { curveFlag, surfaces, type Piece } from './architecture'
import type { Tower } from './layout'
import type { Point } from './liteProjection'
import { outerWall } from './projectedWall'
import type { Prism } from './studyDepth'
import { addressedWall, siteScheme, focusWall } from './studyAddress'
import { elevationKit } from './studyKit'
import { flatWall, pitched, pitchFinish, ribbon, serviceRoof } from './studyReturns'
import { bentWall, rimSeam } from './studyBends'
import { curvedFacade, facadeMaterial, facadeRoof, facadeWall } from './studyFacades'
import { hillside } from './studyCivic'
import { bankRing, greenhouse, grove, siteMaterial, siteWall } from './studySites'

type Pen = CanvasRenderingContext2D
type XY = Pick<Point, 'x' | 'y'>
type Face = readonly [XY, XY, XY, XY]
export type TowerKey = Pick<Tower, 'id' | 'kind' | 'siteStudy' | 'height'>

// Ornament is attached to an existing face, inside that part's depth clip.
// Nothing is added to collision geometry, city batching or quote animation.
export function studyMaterial(t: TowerKey, piece: Piece) {
  const {
    pos: [x, , , w, h, d],
    color,
    round,
    profile,
  } = piece
  const skin = piece.attr[0] - (round ? curveFlag : 0)
  if (t.kind !== 'stock') return
  const site = facadeMaterial(t, piece, skin) ?? siteMaterial(t, piece, skin)
  if (site) return site
  if (addressedWall(t, piece, skin)) return 'siteDetail'
  if (t.id === 'NASDAQ:stock:AAPL:USD' && piece.ring && skin === surfaces.enamel) return 'canopy'
  if (round) return
  if (skin === surfaces.podium && !profile && piece.mount === 'base') {
    if (t.id === 'SSE:stock:600519.SH:CNY' && t.siteStudy) return 'court'
    if (t.id === 'NASDAQ:stock:AAPL:USD') return 'campus'
    return 'deck'
  }
  if (
    t.id === 'NASDAQ:stock:AAPL:USD' &&
    skin === surfaces.enamel &&
    piece.pos[1] > t.height * 0.8 &&
    h < 0.16
  )
    return 'pool'
  if (t.id === 'SSE:stock:600519.SH:CNY' && t.siteStudy) {
    if (profile && h > 0.2 && skin === surfaces.solid) return 'tiles'
    if (skin === surfaces.enamel) return color.r > color.g * 1.5 ? 'lacquer' : 'timber'
    if (skin === surfaces.solid && color.r > color.b && w > 0.46 && h > 0.2 && d < 0.1)
      return 'panel'
  }
  if (t.id === 'NASDAQ:stock:NVDA:USD' && t.siteStudy && profile && skin === surfaces.enamel)
    return 'triangles'
  if (
    t.id === 'HKEX:stock:0700.HK:HKD' &&
    Math.abs(x) < 0.01 &&
    color.r > color.b &&
    w > 0.5 &&
    h > 0.25
  )
    return 'copper'
  if (skin === surfaces.garden && Math.min(w, d) > 0.46) return 'garden'
}

function mix(a: XY, b: XY, t: number) {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
}
export function surfacePoint([a, b, c, d]: Face, u: number, v: number) {
  return mix(mix(a, b, u), mix(d, c, u), v)
}
function tools(ctx: Pen, quad: Face) {
  const at = (u: number, v: number) => surfacePoint(quad, u, v)
  const stroke = (a: XY, b: XY, color: string, width: number) => {
    ctx.beginPath()
    ctx.moveTo(a.x, a.y)
    ctx.lineTo(b.x, b.y)
    ctx.lineWidth = width
    ctx.strokeStyle = color
    ctx.stroke()
  }
  const line = (u: number, v: number, s: number, t: number, color: string, width = 1) =>
    stroke(at(u, v), at(s, t), color, width)
  const fill = (color: string, ...points: XY[]) => {
    ctx.beginPath()
    for (const p of points) ctx.lineTo(p.x, p.y)
    ctx.closePath()
    ctx.fillStyle = color
    ctx.fill()
  }
  const rect = (x0: number, y0: number, x1: number, y1: number, color: string) =>
    fill(color, at(x0, y0), at(x1, y0), at(x1, y1), at(x0, y1))
  return { at, stroke, line, fill, rect }
}
export type Brush = ReturnType<typeof tools>

function roofTiles({ line, rect }: Brush, day: boolean, wide: number) {
  rect(0, 0, 1, 1, day ? '#172c48b5' : '#172738a3')
  for (let i = 1; i <= 7; i++) line(0, i / 8, 1, i / 8, '#07111dae', 1.35)
  const ribs = Math.min(40, Math.max(8, Math.round(wide / 7)))
  for (let i = 0; i <= ribs; i++) {
    const u = i / ribs
    line(u, 0, u, 1, '#071522', 2.9)
    line(u, 0, u, 1, day ? '#91a4ae' : '#597692', 1)
  }
  for (const u of [0, 1]) {
    line(u, 0, u, 1, '#102130', 4.8)
    line(u, 0, u, 1, day ? '#b99865' : '#eab573', 1.6)
  }
  rect(0, 0.91, 1, 0.965, '#211b1a')
  rect(0, 0.945, 1, 0.971, day ? '#b5854d' : '#fdb657')
  line(0, 0, 1, 0, '#d6c4a7', 2.4)
}
function timber({ line, rect }: Brush, day: boolean, wide: number, height: number) {
  const base = day ? '#613728' : '#50282a'
  rect(0, 0, 1, 1, day ? '#e7dac1' : '#796966')
  rect(0, 0.85, 1, 1, day ? '#9b9787' : '#46474a')
  rect(0, 0.025, 1, 0.106, base)
  const floors = Math.min(5, Math.max(1, Math.round(height / 90)))
  const n = Math.min(9, Math.max(1, Math.round(wide / 41)))
  for (let i = 0; i < n; i++) {
    rect(i / n, 0, (i + 0.096) / n, 0.925, base)
    for (let j = 0; j < floors; j++) {
      const l = (i + 0.2) / n,
        r = (i + 0.89) / n,
        a = 0.13 + (0.73 * j) / floors,
        b = a + 0.54 / floors
      rect(l, a, r, b, base)
      rect(
        l + 0.04 / n,
        a + 0.04 / floors,
        r - 0.04 / n,
        b - 0.04 / floors,
        day ? '#334751' : (i + j) % 4 ? '#ffc579' : '#495965',
      )
      for (let k = 1; k < 4; k++)
        line(l + ((r - l) * k) / 4, a, l + ((r - l) * k) / 4, b, base, 1.5)
      for (let k = 1; k < 3; k++)
        line(l, a + ((b - a) * k) / 3, r, a + ((b - a) * k) / 3, base, 1.5)
      line(l, b, r, b, '#b05736', 2.1)
    }
  }
  rect(0.967, 0, 1, 0.925, base)
}
function foldedGlass({ rect, at, fill, line }: Brush, day: boolean) {
  // The skylight narrows towards the ridge. Interpolating both edge pairs
  // avoids a rectangular decal floating off the inclined surface.
  rect(0, 0, 1, 1, day ? '#cfe1e9cc' : '#607b95cd')
  for (let j = 0; j < 7; j++) {
    const v = j / 7,
      t = (j + 1) / 7
    for (let i = 0; i < 5; i++) {
      const a = i / 5,
        b = (i + 1) / 5,
        c = (i + 0.5) / 5
      const k = (i + 2 * j) % 5
      const shade = day
        ? ['#8dacc6', '#d1e0eb', '#5c8ba7', '#86bdc9', '#b4cfd9'][k]
        : ['#3f7396', '#36698c', '#213e57', '#7ec5cf', '#274259'][k]
      fill(shade, at(a, t), at(c, v), at(b, t))
      line(a, t, c, v, day ? '#f7ffffa9' : '#86cbd6b0', 1.45)
      line(c, v, b, t, day ? '#ebfcffac' : '#72c6ee96', 1.45)
    }
    line(0, v, 1, v, day ? '#f0f8ff' : '#6dc3e3', 1.35)
  }
  for (const u of [0.035, 0.965]) line(u, 0, u, 1, day ? '#eaf9ff' : '#79def5', 2.2)
  rect(0, 0.95, 1, 1, day ? '#bfd5e0' : '#488bb3')
}

// The upper face of the shared plinth is a terrace. Lay paving in parcel
// coordinates, so it stays below the volumes and rotates with their edges.
function terrace(
  { line, rect, at, fill }: Brush,
  day: boolean,
  material: 'court' | 'deck' | 'campus',
) {
  const warm = material === 'court'
  const path = day ? (warm ? '#c9b49a' : '#90aabb') : warm ? '#514344' : '#3a526b'
  const dark = day ? (warm ? '#6e6357' : '#465c71') : '#243346'
  const glow = warm ? (day ? '#f1d18a' : '#ffcc68') : day ? '#e4f5fd' : '#6adadd'
  rect(0, 0, 1, 1, path)
  for (let i = 1; i < 16; i++) {
    const u = i / 16
    line(u, 0, u, 1, day ? '#13284055' : '#081c3a77', 0.9)
    line(0, u, 1, u, day ? '#13284055' : '#081c3a77', 0.9)
  }
  for (const t of [0.012, 0.988]) {
    line(t, 0, t, 1, dark, 3)
    line(0, t, 1, t, dark, 3)
    line(t, 0, t, 1, glow, 1.05)
    line(0, t, 1, t, glow, 1.05)
  }
  if (material === 'campus') {
    // Lawn, circular walkway and four narrow approach paths to the ring.
    rect(0.055, 0.055, 0.945, 0.945, day ? '#497661' : '#224841')
    for (const half of [0.039, 0.031]) {
      const color = half > 0.035 ? dark : path
      rect(0.5 - half, 0, 0.5 + half, 1, color)
      rect(0, 0.5 - half, 1, 0.5 + half, color)
    }
    const point = (i: number, r: number) =>
      at(0.5 + r * Math.cos((Math.PI * i) / 32), 0.5 + r * Math.sin((Math.PI * i) / 32))
    for (let i = 0; i < 64; i++) {
      fill(path, point(i, 0.397), point(i, 0.432), point(i + 1, 0.432), point(i + 1, 0.397))
      if (i % 4 === 0)
        fill(glow, point(i, 0.409), point(i, 0.421), point(i + 0.32, 0.421), point(i + 0.32, 0.409))
    }
  } else if (warm) {
    rect(0.406, 0.51, 0.594, 1, dark)
    rect(0.421, 0.51, 0.579, 1, day ? '#94422e' : '#742829')
    for (const x of [0.43, 0.57]) line(x, 0.51, x, 1, glow, 2)
    for (const v of [0.634, 0.736, 0.838, 0.94]) {
      fill(
        day ? '#d19658' : '#fbc982',
        at(0.48, v),
        at(0.5, v - 0.02),
        at(0.52, v),
        at(0.5, v + 0.02),
      )
    }
  }
}
function pool({ rect, line, at, fill }: Brush, day: boolean) {
  rect(0, 0, 1, 1, day ? '#d3ded1' : '#7e959b')
  rect(0.06, 0.06, 0.94, 0.94, day ? '#498590' : '#32718d')
  for (let i = 0; i < 7; i++) {
    const x = 0.11 + ((i * 5) % 7) * 0.074,
      y = 0.15 + i * 0.113
    line(x, y, x + 0.2, y, '#bdede6', 1.4)
  }
  for (let i = 0; i < 5; i++) {
    const u = 0.08 + i * 0.21
    fill(
      day ? '#f4fcdf' : '#f5da8a',
      at(u, 0.01),
      at(u + 0.035, 0.01),
      at(u + 0.035, 0.05),
      at(u, 0.05),
    )
  }
}

function court({ rect, line }: Brush, day: boolean) {
  rect(0.04, 0.04, 0.96, 0.96, day ? '#447962' : '#23504d')
  for (let side = 0; side < 2; side++) {
    const x = 0.26 + side * 0.48
    rect(x - 0.08, 0.1, x + 0.08, 0.9, day ? '#99bb84' : '#578575')
    for (let i = 0; i < 9; i++) {
      const z = 0.115 + i * 0.087
      rect(x - 0.065, z, x + 0.065, z + 0.056, (i + side) % 2 ? '#2d6c4f' : '#41734a')
    }
    line(0.11, x, 0.89, x, day ? '#fbf6db' : '#e5cd85', 2.1)
    line(x, 0.11, x, 0.89, day ? '#ffe7b2' : '#9dd5cc', 1.4)
  }
  rect(0.38, 0.38, 0.62, 0.62, day ? '#e8e9cf' : '#90b5ae')
  rect(0.4, 0.4, 0.6, 0.6, day ? '#519aaf' : '#386884')
}

// Roof and wall marks are painted inside the existing depth clip. For a
// courtyard, the annular ledge has to be filled sector by sector: drawing
// the full bounding quad would seal the opening as the eye moves overhead.
function finishAddress(
  ctx: Pen,
  t: TowerKey,
  piece: Piece,
  { top, bottom, rim }: Prism,
  day: boolean,
) {
  const plan = siteScheme(t)
  if (!plan) return
  const main = focusWall(piece, plan)
  const [, , , w, h, d] = piece.pos
  const skin = piece.attr[0] - (piece.round ? curveFlag : 0)
  const kit = elevationKit(plan, day, w, h)
  if (piece.round || rim) {
    for (let i = 0; i < top.length; i++) {
      const j = (i + 1) % top.length
      if (rim && main) rimSeam(tools(ctx, [top[i], top[j], rim[j], rim[i]]), kit, i)
      if (Math.max(top[i].x - top[j].x, bottom[i].x - bottom[j].x) < 0.7) continue
      bentWall(tools(ctx, [top[i], top[j], bottom[j], bottom[i]]), kit, i, top.length, main, !!rim)
    }
    return
  }
  if (top.length !== 4) return
  if (main && Math.min(w, d) > 0.45 && !piece.profile)
    serviceRoof(tools(ctx, [top[0], top[1], top[2], top[3]]), kit)
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4
    if (Math.max(top[i].x - top[j].x, bottom[i].x - bottom[j].x) < 5) continue
    if (Math.max(Math.abs(bottom[i].y - top[i].y), Math.abs(bottom[j].y - top[j].y)) < 3) continue
    const pen = tools(ctx, [top[i], top[j], bottom[j], bottom[i]])
    const side = i % 2 === 0 ? kit : elevationKit(plan, day, d, h)
    if (pitched(piece)) pitchFinish(pen, side, skin)
    else if (h < 0.34 && side.w > h * 2.1 && plan[1] !== 'switch') ribbon(pen, side)
    else flatWall(pen, side, main, skin)
  }
}

export function finishStudy(ctx: Pen, t: TowerKey, piece: Piece, shape: Prism, day: boolean) {
  if (piece.leanX && piece.profile && shape.top.length === 4) {
    const { top, bottom } = shape
    const up = piece.profile[2] < piece.profile[0]
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      if (!outerWall(bottom[i], bottom[j], top[i], top[j], piece.leanX)) continue
      const { rect, line } = tools(ctx, [top[i], top[j], bottom[j], bottom[i]])
      rect(0, 0, 1, 1, i % 2 ? (day ? '#a3bcc9' : '#678699') : day ? '#f7faf5' : '#b3cedc')
      line(0.166, 0.02, 0.166, 0.98, day ? '#d0eaee' : '#7c9dae', 1)
      const band = up ? 0.13 : 0.79
      rect(0, band, 1, band + 0.08, day ? '#d3573e' : '#ee9663')
    }
    return
  }
  const material = studyMaterial(t, piece)
  if (!material) return
  if (material === 'siteDetail') return finishAddress(ctx, t, piece, shape, day)
  const { top, bottom, rim } = shape
  if (material === 'canopy' && rim) {
    const upper = piece.pos[1] > t.height * 0.96
    for (let i = 0; i < top.length; i++) {
      const j = (i + 1) % top.length
      const { line, rect } = tools(ctx, [top[i], top[j], rim[j], rim[i]])
      if (upper) {
        rect(0.03, 0.16, 0.97, 0.83, day ? '#3d6787' : '#24405b')
        rect(0.08, 0.19, 0.92, 0.36, day ? '#7f9eb6' : '#445f72')
        for (const v of [0.37, 0.59]) line(0, v, 1, v, day ? '#8cb3c6' : '#6ca8c1', 1)
        line(0, 0.895, 1, 0.895, day ? '#f9ffff' : '#9de6fd', 1.9)
      }
      line(0.025, 0.025, 0.025, 0.925, upper ? '#b5d3dd' : '#a6b9c582', 1.1)
    }
    return
  }
  if (material === 'oculus' && rim) {
    for (let i = 0; i < top.length; i++) {
      const j = (i + 1) % top.length
      bankRing(tools(ctx, [top[i], top[j], rim[j], rim[i]]), day, i, true)
    }
    return
  }
  const curve = piece.round ? curvedFacade(material) : undefined
  if (
    curve ||
    material === 'hillsideCrown' ||
    material === 'hillsideCurve' ||
    material === 'sphere' ||
    material === 'drum'
  ) {
    for (let i = 0; i < top.length; i++) {
      const j = (i + 1) % top.length
      // Do not paint the back half through the opening of the circular court.
      if (Math.max(top[i].x - top[j].x, bottom[i].x - bottom[j].x) < 0.7) continue
      const brush = tools(ctx, [top[i], top[j], bottom[j], bottom[i]])
      if (curve) curve(brush, material, day, i)
      else if (material === 'sphere') greenhouse(brush, day, i)
      else if (material === 'drum') bankRing(brush, day, i, false)
      else hillside(brush, day, i, material === 'hillsideCrown')
    }
    return
  }
  if (top.length !== 4) return
  const cap = [top[0], top[1], top[2], top[3]] as const
  if (material === 'court' || material === 'deck' || material === 'campus') {
    terrace(tools(ctx, cap), day, material)
    return
  }
  if (facadeRoof(tools(ctx, cap), material, day)) return
  if (material === 'grove') {
    grove(tools(ctx, cap), day)
    return
  }
  if (material === 'pool') {
    pool(tools(ctx, cap), day)
    return
  }
  if (material === 'garden' || material === 'miBase' || material === 'tianheBerm') {
    court(tools(ctx, cap), day)
    if (material === 'garden') return
  }
  if (material === 'tiles') {
    const { rect, line } = tools(ctx, cap)
    rect(0, 0, 1, 1, '#283747')
    for (const v of [0.1, 0.5, 0.9]) line(0, v, 1, v, day ? '#baa175' : '#e4bf72', 2.1)
  }
  if (material === 'copper') {
    const { rect, line } = tools(ctx, cap)
    rect(0.055, 0.055, 0.945, 0.945, day ? '#c17f47' : '#865432')
    rect(0.17, 0.13, 0.83, 0.87, day ? '#507885' : '#345876')
    for (let i = 1; i < 5; i++) line(0.17, i / 5, 0.83, i / 5, day ? '#c9e8e7' : '#fcd99d', 1.6)
  }
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4
    const wide = bottom[i].x - bottom[j].x
    if (wide < 5 && top[i].x - top[j].x < 5) continue
    const height = Math.max(Math.abs(bottom[i].y - top[i].y), Math.abs(bottom[j].y - top[j].y))
    if (height < 3) continue
    const brush = tools(ctx, [top[i], top[j], bottom[j], bottom[i]])
    const { line, rect } = brush
    // Pick the number of panes from world dimensions. Rotating the same
    // façade towards or away from the viewer must not change its divisions.
    facadeWall(brush, material, day, piece.pos[i % 2 === 0 ? 3 : 5], piece.pos[4])
    siteWall(brush, material, day, wide, height)
    if (material === 'triangles') foldedGlass(brush, day)
    if (material === 'tiles') roofTiles(brush, day, wide)
    if (material === 'timber') timber(brush, day, wide, height)
    if (material === 'lacquer') {
      rect(0.05, 0, 0.36, 1, day ? '#ffb57738' : '#f1402833')
      rect(0.81, 0, 1, 1, '#3519185f')
      for (const v of [0.04, 0.87]) {
        rect(0, v, 1, v + 0.065, '#411d1c')
        line(0, v + 0.024, 1, v + 0.024, '#e9b55a', 2)
      }
    }
    if (material === 'panel') {
      rect(0, 0, 1, 1, '#deaa5a')
      rect(0.035, 0.07, 0.965, 0.93, '#2c2420')
      line(0.065, 0.15, 0.935, 0.15, '#d39f51')
      line(0.065, 0.86, 0.935, 0.86, '#d39f51')
      for (const u of [0.25, 0.5, 0.75]) {
        line(u - 0.084, 0.5, u, 0.26, '#eec881', 2)
        line(u, 0.26, u + 0.084, 0.5, '#eec881', 2)
        line(u + 0.084, 0.5, u, 0.74, '#ffd78c', 2)
        line(u, 0.74, u - 0.084, 0.5, '#ffd78c', 2)
      }
    }
    if (material === 'copper') {
      rect(0.03, 0.14, 0.97, 0.83, day ? '#405668' : '#283c4d')
      for (let col = 0; col < 6; col++) {
        const u = 0.03 + col * 0.157
        rect(u + 0.02, 0.24, u + 0.143, 0.72, day ? '#578693' : col % 3 ? '#faca86' : '#628b9f')
        line(u, 0.15, u + 0.157, 0.83, '#d39b65', 2.1)
      }
      line(0, 0.09, 1, 0.09, day ? '#f5ba70' : '#ffdf99', 2)
      line(0, 0.88, 1, 0.88, '#c8854b', 3)
    }
  }
}
