import {
  building,
  colorFor,
  curveFlag,
  courtyardRatio,
  hasAwning,
  surfaces,
  tintChange,
  type Piece,
  type Color,
} from './architecture'
import { growthProgress } from './streetProfile'
import { miniatureBounds, MiniatureCache } from './liteMiniature'
import { orbitSample, reuseMiniature, type MiniView } from './liteMotion'
import { brassFacet, brassSeal, glazedHall } from './liteGlazing'
import { roofPlate } from './roofPlate'
import { editorWall } from './editorWall'
import { serverPlate } from './serverPlate'
import { panelStyles, wallStyle, type PanelStyle } from './panels'
import { panelSheet, cellWidth, cellHeight, maxBays, maxFloors } from './panelSheet'
import { drawMark } from './marks'
import { buildingDesign } from './industry'
import { companyStructure } from './companyStructure'
import { glazing } from './companyShapes'
import { fundFamily } from './fundShape'
import { pitch, seedOf, type Tower } from './layout'
import { outerWall } from './projectedWall'
import type { Prism, Silhouettes } from './studyDepth'
import type { Aerial, Point, Visible } from './liteProjection'

type Pen = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D
type Sheet = HTMLCanvasElement

// Project only occupied stages. Match the instance transforms, including
// the shared rise of a stacked cap and its support during construction.
function projectedShell(
  t: Tower,
  selected: boolean,
  reverse: boolean,
  detail: boolean,
  step: number,
) {
  const rest = detail && t.level !== undefined && t.luxury === undefined ? { ...t, luxury: 0.5 } : t
  const pieces = building(rest, selected, reverse, !detail)
  if (!detail || (t.level === undefined && t.luxury === undefined)) return pieces
  let n = 0
  for (const p of pieces) {
    if (p.stage) {
      const f = Math.min(1, step - p.stage + 1)
      if (f < 0.00001) continue
      const ratio = f * (0.8 + 0.2 * (t.luxury ?? 0.5))
      const scale = p.mount === 'roof' ? Math.min(1, t.height / 1.4) : 1
      const pos = p.pos
      pos[3] *= ratio
      pos[5] *= ratio
      if (scale !== 1) pos[1] = t.height + (pos[1] - t.height) * scale
      pos[1] -= scale * (pos[4] * 0.5 + (p.lift ?? 0)) * (1 - f)
      pos[4] *= scale * f
    }
    pieces[n++] = p
  }
  pieces.length = n
  return pieces
}

// Interpolate along the actual edges, so the braces meet at the corners
// even on a tapered face. One path per wall, only for settled close-ups.
function facadePattern(
  ctx: Pen,
  day: boolean,
  skin: number,
  l: Point,
  r: Point,
  a: Point,
  b: Point,
  w: number,
  h: number,
  scale: number,
) {
  const across = Math.max(1, Math.round(w * 1.58))
  const rows = Math.max(1, Math.round(h * 1.58))
  const line = (x: number, y: number, u: number, v: number) => {
    const left = r.x + (l.x - r.x) * x
    const top = r.y + (l.y - r.y) * x
    const right = r.x + (l.x - r.x) * u
    const end = r.y + (l.y - r.y) * u
    ctx.moveTo(left + (b.x + (a.x - b.x) * x - left) * y, top + (b.y + (a.y - b.y) * x - top) * y)
    ctx.lineTo(right + (b.x + (a.x - b.x) * u - right) * v, end + (b.y + (a.y - b.y) * u - end) * v)
  }
  ctx.beginPath()
  if (skin === glazing.ribbon) {
    for (let i = 1; i < rows; i++) line(0, i / rows, 1, i / rows)
  } else {
    for (let i = 0; i < across; i++) {
      if (skin === glazing.circuit) {
        const x = (i + 0.335) / across,
          u = (i + 0.665) / across
        line(x, 0, x, 1)
        line(u, 0, u, 1)
        for (let j = 0; j < rows; j++) line(x, (j + 0.5) / rows, u, (j + 0.5) / rows)
      } else {
        for (let j = 0; j < rows; j++) {
          line(i / across, j / rows, (i + 1) / across, (j + 1) / rows)
          line((i + 1) / across, j / rows, i / across, (j + 1) / rows)
        }
      }
    }
  }
  ctx.strokeStyle = skin === glazing.circuit ? '#ffbe72c9' : day ? '#eafaffb5' : '#8ac6ebb5'
  ctx.lineWidth = Math.max(0.9, scale * (skin === glazing.ribbon ? 0.054 : 0.026))
  ctx.stroke()
}

// Crane braces share a single path, including the rungs. Interpolate both
// edges so the diagonals follow the mast's taper instead of its bounding box.
function lattice(
  ctx: Pen,
  left: Point,
  right: Point,
  endLeft: Point,
  endRight: Point,
  cells: number,
  line: number,
) {
  ctx.beginPath()
  for (let i = 0; i <= cells; i++) {
    const t = i / cells
    const ax = left.x + t * (endLeft.x - left.x),
      ay = left.y + t * (endLeft.y - left.y)
    const bx = right.x + t * (endRight.x - right.x),
      by = right.y + t * (endRight.y - right.y)
    if (i === 0) ctx.moveTo(bx, by)
    else ctx.lineTo(i % 2 ? ax : bx, i % 2 ? ay : by)
    ctx.lineTo(i % 2 ? bx : ax, i % 2 ? by : ay)
    // Start the next diagonal at the opposite end of the rung.
    ctx.moveTo(i % 2 ? ax : bx, i % 2 ? ay : by)
  }
  ctx.lineWidth = line
  ctx.stroke()
}

// Repeated drawImage calls on an HTML canvas can force the browser to
// prepare a DOM-backed source for each distant building. A small detached
// surface is sufficient. Some browsers expose the constructor but not 2D.
function miniaturePen(size: number, width: number): Pen {
  // The shaft is at most 16 × size, with equal margins at roof and base.
  const height = width + 16 * size
  if (typeof OffscreenCanvas === 'function') {
    try {
      const ctx = new OffscreenCanvas(width, height).getContext('2d')
      if (ctx) return ctx
    } catch {
      // Fall back to the same canvas used for full-size facades.
    }
  }
  const sheet = document.createElement('canvas')
  sheet.width = width
  sheet.height = height
  return sheet.getContext('2d')!
}
const range = (n: number) => Math.min(255, Math.max(0, Math.round(n)))
const shade = (c: Color, k: number, sky = 0) =>
  'rgb(' +
  range(c.r * k + sky * 0.65) +
  ',' +
  range(c.g * k + sky * 0.88) +
  ',' +
  range(c.b * k + sky) +
  ')'
const polygon = (ctx: Pen, pts: Point[]) => {
  ctx.beginPath()
  ctx.moveTo(pts[0].x, pts[0].y)
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y)
  ctx.closePath()
}
function atlas(seed: number, day: boolean, bright: boolean, warm: boolean, still: boolean) {
  const image = document.createElement('canvas')
  image.width = 112
  image.height = 384
  const g = image.getContext('2d', still ? { willReadFrequently: true } : undefined)!
  let n = seed * 1307 + 1
  const noise = () => {
    n = (Math.imul(n, 1664525) + 1013904223) | 0
    return (n >>> 0) / 4294967296
  }
  const bars = g.createLinearGradient(0, 0, 112, 0)
  bars.addColorStop(0, day ? '#2c4b61' : '#0b1d38')
  bars.addColorStop(0.45, day ? '#7396a7' : '#203454')
  bars.addColorStop(0.66, day ? '#486b7d' : '#122c4a')
  bars.addColorStop(1, day ? '#263e58' : '#0b152e')
  g.fillStyle = bars
  g.fillRect(0, 0, 112, 384)
  const gap = seed % 3 === 1 ? 1 : 2
  for (let j = 0; j < 32; j++) {
    const late = noise() > 0.82
    const muted = noise() < 0.3
    for (let i = 0; i < 14; i++) {
      const light = noise()
      const lit = light < (day ? 0.032 : late ? 0.58 : bright ? 0.28 : 0.12)
      g.fillStyle = lit
        ? warm || light < 0.08
          ? noise() > 0.55
            ? '#ffcd82'
            : '#f6ac68'
          : '#c7ecff'
        : day
          ? noise() > 0.45
            ? '#a7d7f5'
            : '#deebf2'
          : noise() > 0.52
            ? '#4d92ce'
            : '#97d6ff'
      g.globalAlpha = lit ? (muted ? 0.55 : 0.95) : muted ? 0.075 : 0.17 + noise() * 0.16
      g.fillRect(i * 8 + 1, j * 12 + 2, 8 - gap, 7 + (seed % 2))
    }
    g.globalAlpha = 0.56
    g.fillStyle = day ? '#efffff' : '#5686ae'
    g.fillRect(0, j * 12, 112, 1)
    g.fillStyle = '#081426'
    g.fillRect(0, j * 12 + 10, 112, 2)
  }
  g.globalAlpha = 0.37
  g.fillStyle = day ? '#deffff' : '#0b213e'
  for (let x = 0; x < 112; x += seed % 2 ? 24 : 16) g.fillRect(x, 0, 2, 384)
  return image
}

const unit = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
]
const ring = (n: number) =>
  Array.from({ length: n }, (_, i) => [
    Math.cos((i * 2 * Math.PI) / n),
    Math.sin((i * 2 * Math.PI) / n),
  ])
const courtyard = ring(36)
const full = ring(14),
  low = ring(8)
const plain = [1, 1, 1, 1]

// The picker uses the very same tapered vertices as the painter. Build
// polygons only for lots under the pointer, never a second canvas or atlas.
function makeLayer(f: Aerial, piece: Piece, detail: boolean, c: number, s: number) {
  const {
    pos: [x, , z, w, , d],
    round,
  } = piece
  const shape = piece.ring ? (detail ? courtyard : full) : round ? (detail ? full : low) : unit
  return function layer(y: number, u: number, v: number) {
    const offset = piece.leanX ? piece.leanX * (y > piece.pos[1] ? 0.5 : -0.5) : 0
    return shape.map((a) => {
      const dx = a[0] * w * 0.5 * u + offset,
        dz = a[1] * d * 0.5 * v
      return f.project(x + c * dx + s * dz, y, z + c * dz - s * dx)
    })
  }
}

function inside(poly: Point[], x: number, y: number) {
  let included = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[j],
      b = poly[i]
    if (a.y > y !== b.y > y && x < a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y))
      included = !included
  }
  return included
}

function wallHit(
  bottom: Point[],
  top: Point[],
  x: number,
  y: number,
  inner = false,
  leanX?: number,
) {
  for (let i = 0; i < top.length; i++) {
    const j = (i + 1) % top.length
    if (inner ? top[i].x > top[j].x : !outerWall(bottom[i], bottom[j], top[i], top[j], leanX))
      continue
    if (inside([bottom[i], bottom[j], top[j], top[i]], x, y)) return true
  }
  return false
}

function badgeSize({ view: { p, scale }, t, half, base, roof }: Visible, miniatureCount?: number) {
  if (p.hideMarks || (p.focusSelected && p.selected !== t.id) || half <= 11 || t.height <= 1.1)
    return 0
  if (miniatureCount !== undefined && (half <= 16 || miniatureCount > 64)) return 0
  return Math.min(half * 0.69, (base.y - roof.y) * 0.49, scale * 0.86)
}
function badgeY({ view, half, roof }: Visible) {
  return roof.y + Math.min(half * 0.52, view.scale * 0.66)
}

// Tall single-stock portraits on short phone displays can fall below
// 12 pixels per world unit even though the tower fills most of the street.
// Keep the same shell for drawing and hit testing at that scale.
function detailedView(f: Aerial) {
  return !f.quick && (f.scale > 12 || (!!f.p.capView && f.p.towers.length === 1 && !f.orbiting))
}

export function facadeHit(row: Visible, x: number, y: number) {
  const { t, base, roof, half, view: f } = row
  if (Math.abs(x - base.x) > half + 1 || y < roof.y - half - f.scale * 0.56 || y > base.y + half)
    return false
  const size = badgeSize(row, row.miniatureCount)
  if (size >= 8 && Math.abs(x - roof.x) <= size * 0.5 && Math.abs(y - badgeY(row)) <= size * 0.5)
    return true
  const chosen = t.id === f.p.selected
  const detail = detailedView(f) && (chosen || f.p.high || half > 28)
  const parts = row.parts ?? projectedShell(t, chosen, f.p.reverse, detail, growthProgress(t))
  for (const piece of parts) {
    const {
      pos: [, cy, , w, h],
      yaw,
    } = piece
    if (h * f.run * f.scale < 0.45 && w * f.scale < 1.5 && !piece.leanX) continue
    const profile = piece.profile ?? plain
    const layer = makeLayer(f, piece, detail, Math.cos(yaw), Math.sin(yaw))
    const bottom = layer(cy - h * 0.5, profile[0], profile[1])
    const top = layer(cy + h * 0.5, profile[2], profile[3])
    if (wallHit(bottom, top, x, y, false, piece.leanX)) return true
    if (!inside(top, x, y)) continue
    if (!piece.ring) return true
    const rims = layer(cy + h * 0.5, courtyardRatio * profile[2], courtyardRatio * profile[3])
    if (!inside(rims, x, y)) return true
    const feet = layer(cy - h * 0.5, courtyardRatio * profile[0], courtyardRatio * profile[1])
    if (wallHit(feet, rims, x, y, true)) return true
  }
  return false
}

// Small districts can draw every fund's two shafts directly. In a moving,
// crowded district, keeping a thumbnail for each theme, aspect and colour
// would evict tiles before the next frame. Only those distant funds share
// a neutral double tower. Selection, still frames and photos bypass this.
export function poolMiniature(
  t: Tower,
  count: number,
  half: number,
  economy = false,
  adaptive = false,
) {
  if (t.kind === 'etf' && t.industry && (t.market === 'CN' || fundFamily(t)))
    return count > 64 && (economy || (adaptive && half <= 17))
  return economy
}

// The tile key has a single ETF design shared across all markets. The
// first visible fund must not give its themed crown to every other fund.
export function miniatureModel(t: Tower, design: string, size: number): Tower {
  return {
    ...t,
    x: 0,
    z: 0,
    width: 2,
    height: size,
    seed: seedOf(design),
    industry: t.kind === 'etf' ? undefined : t.industry,
  }
}

export class Facades {
  constructor(private readonly still = false) {}
  private previous?: MiniView
  private sheets = new Map<number, Sheet>()
  private signs = new Map<string, Sheet>()
  private shells = new WeakMap<Tower, { id: string; pieces: Piece[] }>()
  private miniatures = new MiniatureCache<{
    pen: Pen
    view?: MiniView
    parts: Piece[]
    radius: number
  }>()
  private designs = new WeakMap<
    Tower,
    { design: string; key: string; tint: string; size: number; day: boolean }
  >()
  dispose() {
    this.previous = undefined
    this.sheets.clear()
    this.signs.clear()
    this.miniatures.clear()
    this.designs = new WeakMap()
    this.shells = new WeakMap()
  }
  panes(seed: number, day: boolean, bright: boolean, warm: boolean) {
    const key = (seed % 8) + 8 * Number(day) + 16 * Number(bright) + 32 * Number(warm)
    if (!this.sheets.has(key)) this.sheets.set(key, atlas(seed % 8, day, bright, warm, this.still))
    return this.sheets.get(key)!
  }
  private panelSheet(style: PanelStyle, day: boolean, bright: boolean) {
    bright = bright && !day && style !== 'Fin'
    const key = 64 + 4 * panelStyles[style] + 2 * Number(day) + Number(bright)
    let sheet = this.sheets.get(key)
    if (!sheet) {
      sheet = panelSheet(style, day, bright, this.still)
      this.sheets.set(key, sheet)
    }
    return sheet
  }
  private badge(ctx: Pen, t: Tower, x: number, y: number, width: number) {
    if (width < 8) return
    const key = t.id + '_' + t.symbol + '_' + t.name
    let plate = this.signs.get(key)
    if (!plate) {
      if (this.signs.size >= 640) this.signs.delete(this.signs.keys().next().value!)
      plate = document.createElement('canvas')
      plate.width = plate.height = 80
      // These small plates feed the CPU skyline buffer immediately. Leaving
      // them in GPU memory can force a synchronous readback for each logo.
      drawMark(
        plate.getContext('2d', { willReadFrequently: true })!,
        t.symbol,
        t.name ?? '',
        0,
        0,
        80,
        t.kind,
        t.id,
        t.market,
      )
      this.signs.set(key, plate)
    }
    ctx.drawImage(plate, x - width * 0.5, y - width * 0.5, width, width)
  }
  private piece(
    ctx: Pen,
    f: Aerial,
    t: Tower,
    piece: Piece,
    seed: number,
    detail: boolean,
    depthClipped = false,
  ) {
    const { pos, color, round, yaw, attr } = piece
    const [x, y, z, w, h, d] = pos
    const day = f.p.day
    const skin = attr[0] - (round ? curveFlag : 0)
    const glass = skin >= 0 || skin === surfaces.atrium || skin === surfaces.lobby
    const edge = skin === surfaces.edge || skin === surfaces.editor
    const width = w * f.scale,
      height = h * f.run * f.scale
    if (height < 0.45 && width < 1.5 && !piece.leanX) return
    const profile = piece.profile ?? plain
    const c = Math.cos(yaw),
      s = Math.sin(yaw)
    const layer = makeLayer(f, piece, detail, c, s)
    const bottom = layer(y - h * 0.5, profile[0], profile[1]),
      top = layer(y + h * 0.5, profile[2], profile[3])
    const sunny = day && f.p.weather === 'clear'
    const bright = (t.luxury ?? 0.5) > 0.57 || t.id === f.p.selected
    const finish = bright && growthProgress(t) >= 3
    const light = day ? 154 : 83
    const glassTone = piece.paint === 'glass' ? { r: 0.29, g: 0.62, b: 0.78 } : color
    const trim = shade(color, edge ? 261 : glass ? light : light * 1.24, day ? 29 : 13)
    const tint = colorFor(tintChange(t), f.p.reverse)
    const close = detail && f.scale >= 22
    const seal = skin === surfaces.coin || skin === surfaces.vault
    const brass =
      close &&
      (seal ||
        (!piece.paint &&
          color.r > color.b * 1.4 &&
          (skin === surfaces.solid || skin === surfaces.portal)))
    const stone = close && skin === surfaces.solid && color.r > 0.73 && color.b > color.r
    const lobby = skin === surfaces.lobby
    const gallery = skin === surfaces.atrium && !round && !piece.profile
    for (let i = 0; i < top.length; i++) {
      const j = (i + 1) % top.length,
        a = bottom[i],
        b = bottom[j],
        l = top[i],
        r = top[j]
      const delta = a.x - b.x
      if (!outerWall(a, b, l, r, piece.leanX)) continue
      const norm = (l.y - r.y) / (Math.hypot(l.x - r.x, (l.y - r.y) / f.up) * f.up || 1)
      const face = 0.65 - 0.35 * norm
      // A straight prism projects to a parallelogram. Draw the texture with
      // one affine transform while orbiting, avoiding path clipping per wall.
      if (f.quick && glass && !piece.profile && height > 3 && delta > 1.5) {
        const windows = this.panes(seed + i, day, bright, seed % 4 === 0)
        const sw = Math.min(112, Math.max(8, Math.round(w * 6) * 8))
        const sh = Math.min(384, Math.max(12, Math.round(h * 4.6) * 12))
        ctx.setTransform(delta / sw, (l.y - r.y) / sw, 0, height / sh, r.x, r.y)
        ctx.drawImage(windows, 0, 0, sw, sh, 0, 0, sw, sh)
        ctx.resetTransform()
        continue
      }
      polygon(ctx, [l, r, b, a])
      if (edge) ctx.fillStyle = trim
      else if (brass) ctx.fillStyle = brassFacet(face, day)
      else if (stone && !day) ctx.fillStyle = shade(color, 100 + face * 108, 18)
      else if (glass)
        ctx.fillStyle = shade(
          glassTone,
          (day ? 64 : 31) * face,
          day ? 78 + 37 * face : 21 + 20 * face,
        )
      else ctx.fillStyle = shade(color, (day ? 176 : 115) * face, day ? 41 : 13)
      ctx.fill()
      if (piece.panel && height > 3 && delta > 1.5) {
        const style = wallStyle(piece.panel, i)
        if (style) {
          const span = i % 2 ? d : w
          const density = style === 'Fin' ? 5.4 : style === 'Pier' ? 3.5 : 3.9
          const cols = Math.min(maxBays, Math.max(1, Math.round(span * density)))
          const rows = Math.min(maxFloors, Math.max(1, Math.round(h * 4.7)))
          const margin = Math.min(0.14, 0.026 / span)
          const ledge = Math.min(0.12, 0.026 / h)
          ctx.save()
          ctx.transform(delta, l.y - r.y, 0, height, r.x, r.y)
          ctx.drawImage(
            this.panelSheet(style, day, bright),
            0,
            (maxFloors - rows) * cellHeight,
            cols * cellWidth,
            rows * cellHeight,
            margin,
            ledge,
            1 - 2 * margin,
            1 - 2 * ledge,
          )
          ctx.restore()
        }
      }
      if (skin === surfaces.clock && delta > 2 && height > 2) {
        // Project a round face into the same wall plane as the glazing.
        // The static dial is a feature of the building, not a time source.
        const wall = i % 2 === 0 ? w : d
        const radius = 0.414 * Math.min(wall, h)
        ctx.save()
        ctx.transform(delta, l.y - r.y, 0, height, r.x, r.y)
        ctx.translate(0.5, 0.5)
        ctx.scale(radius / wall, radius / h)
        const disk = (size: number, fill: string) => {
          ctx.beginPath()
          ctx.arc(0, 0, size, 0, Math.PI * 2)
          ctx.fillStyle = fill
          ctx.fill()
        }
        disk(1.12, '#dfab6a')
        disk(1, '#152431')
        disk(0.89, day ? '#f2e9d0' : '#ffc474')
        ctx.fillStyle = '#152431'
        if (close && delta > 9 && height > 9)
          for (let tick = 0; tick < 12; tick++) {
            ctx.fillRect(-0.041, -0.89, 0.082, 0.166)
            ctx.rotate(Math.PI / 6)
          }
        ctx.strokeStyle = '#152431'
        ctx.lineWidth = 0.102
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(-0.477, -0.334)
        ctx.lineTo(0, 0)
        ctx.lineTo(0.624, -0.361)
        ctx.stroke()
        disk(0.085, '#152431')
        ctx.restore()
      }
      if (skin === surfaces.courtyard && delta > 3 && height > 3) {
        ctx.save()
        ctx.transform(delta, l.y - r.y, 0, height, r.x, r.y)
        ctx.fillStyle = day ? '#a32c1e' : '#7f2c20'
        ctx.fillRect(0, 0.067, 1, 0.11)
        ctx.fillRect(0, 0.875, 1, 0.044)
        for (let j = 0; j < 3; j++) {
          ctx.fillRect(j / 3, 0.06, 0.018, 0.857)
          ctx.fillStyle = '#182530'
          ctx.fillRect(j / 3 + 0.058, 0.256, 0.217, 0.506)
          ctx.fillStyle = day ? '#4d6476' : '#ffc16c'
          const n = delta > 45 && height > 28 ? 4 : 1
          for (let a = 0; a < n; a++)
            for (let b = 0; b < n; b++)
              ctx.fillRect(
                j / 3 + 0.077 + (a * 0.184) / n,
                0.294 + (b * 0.431) / n,
                0.15 / n,
                0.332 / n,
              )
          ctx.fillStyle = day ? '#a32c1e' : '#7f2c20'
        }
        ctx.restore()
      }
      if (skin === surfaces.rack && !(i % 2) && delta >= 1 && height >= 2) {
        ctx.save()
        ctx.transform(delta, l.y - r.y, 0, height, r.x, r.y)
        ctx.drawImage(serverPlate(day), 4, 4, 56, 120, 0, 0, 1, 1)
        ctx.restore()
      }
      if (skin === surfaces.editor && i % 2 && delta >= 1 && height >= 2) {
        ctx.save()
        ctx.transform(delta, l.y - r.y, 0, height, r.x, r.y)
        ctx.drawImage(editorWall(day), 4, 4, 120, 120, 0, 0, 1, 1)
        ctx.restore()
      }
      if (skin === surfaces.truss && close && !f.quick && Math.min(delta, height) > 5) {
        const span = i % 2 ? d : w
        const cells = Math.min(16, Math.max(1, Math.round(Math.max(h, span) / Math.min(h, span))))
        if (Math.max(delta, height) / cells > 4) {
          ctx.save()
          ctx.clip()
          ctx.fillStyle = '#22130797'
          ctx.fill()
          ctx.strokeStyle = day ? '#ffc870' : '#ffae36'
          const line = Math.max(1.2, Math.min(height, delta) * 0.16)
          ctx.lineWidth = line * 1.8
          ctx.stroke()
          if (span > h) lattice(ctx, r, b, l, a, cells, line)
          else lattice(ctx, l, r, a, b, cells, line)
          ctx.restore()
          polygon(ctx, [l, r, b, a])
        }
      }
      if (close && (lobby || gallery) && delta >= 12 && height >= 6) {
        ctx.save()
        ctx.transform(delta, l.y - r.y, 0, height, r.x, r.y)
        const entry = lobby && (i === 2 || (i === 1 && hasAwning(t, 1)))
        glazedHall(ctx, delta, day, lobby, entry, lobby ? attr[1] : 1)
        ctx.restore()
      } else if (glass && height > 4 && delta > 2.8) {
        const windows = this.panes(seed + i, day, bright, seed % 4 === 0)
        const topSpan = l.x - r.x
        const span = Math.max(delta, topSpan)
        const angle = (l.y - r.y) / (topSpan || 1)
        const left = Math.min(b.x, r.x)
        const shift = r.y + angle * (left - r.x)
        const sw = Math.min(112, Math.max(8, Math.round(w * 6) * 8)),
          sh = Math.min(384, Math.max(12, Math.round(h * 4.6) * 12))
        ctx.save()
        ctx.clip()
        ctx.transform(1, angle, 0, 1, left, shift)
        ctx.globalAlpha = 0.72 + face * 0.19
        ctx.drawImage(
          windows,
          ((seed % 3) * 8) % (113 - sw),
          0,
          sw,
          sh,
          -0.4,
          -1.2,
          span + 1,
          height + 3,
        )
        ctx.globalAlpha = 1
        ctx.fillStyle = shade(color, 174, 32)
        ctx.globalAlpha = piece.paint === 'glass' ? 0.032 : day ? 0.18 : 0.095
        ctx.fillRect(0, -4, span, height + 12)
        if (detail && span > 13 && height > 13) {
          ctx.globalAlpha = day ? 0.27 : 0.12
          ctx.fillStyle = sunny ? '#fff6dd' : '#b5d9ff'
          ctx.beginPath()
          ctx.moveTo(span * 0.15, 0)
          ctx.lineTo(span * 0.57, 0)
          ctx.lineTo(span * 0.24, height)
          ctx.lineTo(-span * 0.28, height)
          ctx.fill()
          ctx.globalAlpha = 0.75
          ctx.fillStyle = finish ? '#f4c680' : day ? '#b9d5e9' : '#497296'
          ctx.fillRect(0, 0, Math.max(1, span * 0.038), height)
          if (height > 36) ctx.fillRect(0, height * 0.67, span, Math.max(1, f.scale * 0.045))
        }
        ctx.restore()
      }
      if (close && skin >= glazing.lattice && delta > 7 && height > 9)
        facadePattern(ctx, day, skin, l, r, a, b, round ? 0 : i % 2 ? d : w, h, f.scale)
      if (detail && delta > 4 && !edge) {
        // Wall reflections replace the active path, even across a restore().
        if (glass) polygon(ctx, [l, r, b, a])
        ctx.strokeStyle = brass ? '#78461dbc' : day ? '#233e564d' : '#020f216e'
        ctx.lineWidth = 0.72
        ctx.stroke()
      }
      // Lit joints follow the actual slope of each flared stone cornice.
      if (stone && !round && piece.profile && delta > 24 && height > 6) {
        const sections = Math.min(12, Math.round(delta / 11))
        ctx.beginPath()
        for (let row = 1; row < sections; row++) {
          const u = row / sections
          ctx.moveTo(r.x + (l.x - r.x) * u, r.y + (l.y - r.y) * u)
          ctx.lineTo(b.x + delta * u, b.y + (a.y - b.y) * u)
        }
        ctx.lineWidth = 1.25
        ctx.strokeStyle = day ? '#ecf9ff93' : '#d2f4ff8b'
        ctx.stroke()
      }
    }
    // A decorative belt wraps a continuous tower. Only its front edge
    // should be visible. An opaque upper disc would cut the tower in two.
    const trimRing = brass && round && !seal && !piece.profile && h <= 0.075 * t.height
    const plate =
      close &&
      (skin === surfaces.chip || skin === surfaces.clinic) &&
      (round || y + h * 0.5 >= t.height - 0.075)
    if (
      detail &&
      !depthClipped &&
      !plate &&
      skin !== surfaces.cooler &&
      !piece.exposedTop &&
      !(piece.wing && (seal || skin === surfaces.solar || skin === surfaces.garden)) &&
      (h <= 0.065 || trimRing) &&
      y + h * 0.5 < t.height - 0.075 &&
      piece.mount === 'body'
    ) {
      ctx.strokeStyle = brass ? '#ffd288' : close && skin === surfaces.garden ? '#74c493' : trim
      ctx.lineWidth = Math.max(0.65, Math.min(1.45, f.scale * 0.026))
      ctx.beginPath()
      for (let i = 0; i < top.length; i++) {
        const a = top[i],
          b = top[(i + 1) % top.length]
        if (a.x <= b.x) continue
        ctx.moveTo(a.x, a.y)
        ctx.lineTo(b.x, b.y)
      }
      ctx.stroke()
      return
    }
    // A hollow roof reveals the actual courtyard drawn below it. Restrict
    // the back inner wall to the projected opening, even at grazing angles.
    if (piece.ring) {
      const rims = layer(y + h * 0.5, courtyardRatio * profile[2], courtyardRatio * profile[3])
      const feet = layer(y - h * 0.5, courtyardRatio * profile[0], courtyardRatio * profile[1])
      ctx.save()
      polygon(ctx, rims)
      ctx.clip()
      ctx.fillStyle = glass ? (day ? '#365269' : '#0e2137') : shade(color, day ? 139 : 104)
      for (let i = 0; i < rims.length; i++) {
        const j = (i + 1) % rims.length
        if (rims[i].x > rims[j].x) continue
        polygon(ctx, [rims[i], rims[j], feet[j], feet[i]])
        ctx.fill()
      }
      ctx.restore()
      polygon(ctx, top)
      ctx.moveTo(rims[0].x, rims[0].y)
      for (const p of rims) ctx.lineTo(p.x, p.y)
      ctx.closePath()
      ctx.fillStyle = glass
        ? day
          ? '#9fc2d4'
          : '#426980'
        : edge
          ? trim
          : shade(color, day ? 209 : 177, day ? 35 : 12)
      ctx.fill('evenodd')
      ctx.strokeStyle = glass ? tint : day ? '#ebf8ffbd' : '#a6cee6ad'
      ctx.lineWidth = Math.max(0.6, f.scale * 0.019)
      ctx.stroke()
      return
    }
    polygon(ctx, top)
    ctx.fillStyle = brass
      ? '#dda453'
      : edge
        ? shade(color, day ? 63 : 35, day ? 106 : 37)
        : glass
          ? shade(glassTone, day ? 65 : 36, day ? 108 : 50)
          : skin === surfaces.garden
            ? '#39725b'
            : shade(color, day ? 198 : 132, day ? 44 : 21)
    ctx.fill()
    if (width > 5) {
      ctx.strokeStyle = brass
        ? '#ffe49c'
        : glass
          ? tint
          : edge
            ? trim
            : day
              ? '#e7f8ff98'
              : '#7394aa8a'
      ctx.globalAlpha = glass || edge ? 0.95 : 0.68
      ctx.lineWidth = Math.max(0.65, Math.min(2.4, f.scale * (edge ? 0.055 : 0.034)))
      ctx.stroke()
      ctx.globalAlpha = 1
    }
    if (close && piece.mount === 'base') return
    if (plate || (brass && (round || seal))) {
      if ((plate || seal) && Math.min(w, d) * f.scale > 10) {
        const center = f.project(x, y + h * 0.5, z)
        const ax = w * profile[2] * 0.5,
          az = d * profile[3] * 0.5
        const u = f.project(x + c * ax, y + h * 0.5, z - s * ax)
        const v = f.project(x + s * az, y + h * 0.5, z + c * az)
        ctx.save()
        ctx.transform(
          u.x - center.x,
          u.y - center.y,
          v.x - center.x,
          v.y - center.y,
          center.x,
          center.y,
        )
        const radius = Math.min(ax, az) * f.scale
        if (plate) roofPlate(ctx, day, round, skin === surfaces.chip, radius > 23)
        else brassSeal(ctx, radius > 12, round)
        ctx.restore()
      }
      return
    }
    if (
      detail &&
      width > 14 &&
      d * f.scale > 9 &&
      skin !== surfaces.garden &&
      skin !== surfaces.enamel
    ) {
      // Recessed roofs, photovoltaic fins, water tanks and landing markings.
      const a = top[0],
        b = top[1],
        side = top[top.length - 1]
      const roof =
        edge || skin === surfaces.solar || skin === surfaces.vent || skin === surfaces.chip
      if (!round) {
        ctx.save()
        ctx.transform(b.x - a.x, b.y - a.y, side.x - a.x, side.y - a.y, a.x, a.y)
        if (skin === surfaces.cooler) {
          ctx.drawImage(serverPlate(day), 68, 4, 56, 56, 0, 0, 1, 1)
          ctx.restore()
          return
        }
        if (close && skin === surfaces.solar) {
          // Blue photovoltaic cells, separate from the grey ventilation fins.
          ctx.fillStyle = day ? '#1c558b' : '#0f355e'
          ctx.fillRect(0.039, 0.039, 0.922, 0.922)
          ctx.fillStyle = day ? '#96cbdd' : '#507f9f'
          for (let i = 1; i < 4; i++) ctx.fillRect(i / 4 - 0.011, 0.039, 0.022, 0.922)
          for (let i = 1; i < 8; i++) ctx.fillRect(0.039, i / 8 - 0.006, 0.922, 0.012)
          ctx.fillStyle = day ? '#80deef4a' : '#6cb7cf3a'
          ctx.fillRect(0.057, 0.05, 0.425, 0.896)
          ctx.restore()
          return
        }
        if (close && gallery) {
          ctx.fillStyle = day ? '#a6d7e7' : '#4884a9'
          ctx.fillRect(0.04, 0.064, 0.92, 0.872)
          ctx.fillStyle = day ? '#e6fdff' : '#b2edf7'
          for (let i = 1; i < 5; i++) ctx.fillRect(i * 0.2 - 0.014, 0.064, 0.028, 0.872)
          ctx.fillRect(0.04, 0.479, 0.92, 0.042)
          ctx.restore()
          return
        }
        ctx.fillStyle = day ? '#3650688a' : '#102237a9'
        ctx.fillRect(0.12, 0.13, 0.76, 0.74)
        ctx.fillStyle = day ? '#c0d7dd' : '#7792ac'
        if (roof || glass) {
          ctx.fillStyle = day ? '#436384' : '#19344d'
          ctx.fillRect(0.16, 0.18, 0.68, 0.64)
          ctx.fillStyle = day ? '#93b7d2' : '#507396'
          for (let j = 0; j < 4; j++) ctx.fillRect(0.18, 0.21 + j * 0.15, 0.64, 0.038)
          ctx.fillStyle = day ? '#e0e7d7' : '#afcddd'
          ctx.fillRect(0.49, 0.18, 0.025, 0.64)
        } else {
          ctx.fillRect(0.16, 0.17, 0.3, 0.26)
          ctx.fillRect(0.52, 0.53, 0.28, 0.24)
        }
        ctx.restore()
      } else {
        const metal = skin === surfaces.coin || skin === surfaces.vault || skin === surfaces.tank
        const at = f.project(x, y + h * 0.5, z)
        ctx.beginPath()
        ctx.ellipse(at.x, at.y, width * 0.31, width * 0.31 * f.up, 0, 0, 2 * Math.PI)
        ctx.lineWidth = Math.max(1, width * 0.07)
        ctx.fillStyle = day ? '#405c7790' : '#07162d88'
        ctx.fill()
        ctx.strokeStyle = metal ? '#edd59a' : day ? '#a3bcd4' : '#526b8c'
        ctx.stroke()
      }
    }
  }
  // In the slow tier, nearby lots can share a small projection of the same
  // industry, price direction and approximate aspect. Each lot still uses
  // its own projected width, roof, ground, depth and hit target. Camera
  // rotation regenerates a tile once, zoom only changes the destination.
  prepareDistrict(f: Aerial, row: Visible) {
    const t = row.t
    if (t.id !== f.p.selected && !t.peak && t.height > 1.1 && t.width > 0)
      this.miniature(undefined, f, row, true)
  }
  private miniature(ctx: Pen | undefined, f: Aerial, row: Visible, district: boolean) {
    const { t, base, roof, half } = row
    const size = Math.max(1, Math.min(12, Math.round((2 * t.height) / t.width)))
    const tint = colorFor(tintChange(t), f.p.reverse)
    const day = f.p.day
    // Cache the identifier, never the canvas. The bounded pool still owns
    // every raster and can evict older views while these lots remain live.
    let tag = this.designs.get(t)
    if (!tag || tag.tint !== tint || tag.size !== size || tag.day !== day) {
      // A stock with a dedicated plan cannot borrow a neighbour's silhouette.
      // Other distant stocks still share their industry's low-detail tile.
      const company = tag ? undefined : companyStructure(t)
      const design = tag?.design ?? (company?.bespoke ? t.id : (company?.form ?? buildingDesign(t)))
      // The two resolver landmarks intentionally have opposite skylines.
      const shape = t.siteStudy
        ? design + '-site'
        : design === '域名解析塔'
          ? design + '-' + t.symbol
          : design
      const key = shape + '-' + tint + '-' + size + '-' + Number(day)
      tag = { design, key, tint, size, day }
      this.designs.set(t, tag)
    }
    const { design, key } = tag
    let tile = this.miniatures.get(key)
    if (!tile) {
      const normalized = miniatureModel(t, design, size)
      const parts = building(normalized, false, f.p.reverse, true, design !== t.id)
      const { side: cropped, radius } = miniatureBounds(parts, size)
      const side = f.p.towers.length > 96 ? cropped : 56
      tile = { pen: miniaturePen(size, side), parts, radius }
      this.miniatures.set(key, tile, side * tile.pen.canvas.height)
    }
    const side = tile.pen.canvas.width,
      pad = side / 2
    // Convert the model bound into current backing pixels. The original
    // small-scene limit continues to apply outside moving districts.
    const radius = district && half <= 32 ? (tile.radius * t.width * f.scale) / 2 : half
    const aspect = (2 * t.height) / (t.width * size)
    if (!tile.view || !reuseMiniature(tile.view, f, radius, aspect, district)) {
      const angle = f.orbiting
        ? orbitSample(this.previous, f, radius, aspect, (seedOf(key) % 97) / 96, district)
        : f
      const hh = angle.run * size * 16
      const pen = tile.pen
      pen.clearRect(0, 0, side, pen.canvas.height)
      const template: Aerial = {
        ...f,
        ...angle,
        scale: 16,
        project: (x, y, z) => ({
          x: pad + (angle.cos * x - angle.sin * z) * 16,
          y: pad + hh + ((angle.sin * x + angle.cos * z) * angle.up - y * angle.run) * 16,
          depth: 0,
        }),
      }
      const seed = seedOf(design)
      for (const piece of tile.parts) this.piece(pen, template, t, piece, seed, false)
      tile.view = { cos: angle.cos, sin: angle.sin, up: angle.up, run: angle.run }
    }
    if (!ctx) return
    const hh = tile.view.run * size * 16
    const k = (f.scale * t.width) / 32
    const v = (base.y - roof.y) / hh
    ctx.drawImage(
      tile.pen.canvas,
      0,
      0,
      side,
      side + hh,
      base.x - pad * k,
      roof.y - pad * v,
      side * k,
      (side + hh) * v,
    )
  }
  draw(
    ctx: Pen,
    f: Aerial,
    rows: Visible[],
    silhouettes?: Silhouettes,
    finish?: (piece: Piece, shape: Prism, source: Piece[]) => void,
  ) {
    const { p, scale } = f,
      rich = detailedView(f)
    this.miniatures.district(p.towers.length > 96)
    // For a small neighbourhood a changing orientation can invalidate one
    // offscreen tile per plot. Drawing the real prisms once is cheaper.
    // Zoom and pan keep their filtered tiles as the orientation is stable.
    // Prime the pool on the first dense drag without lowering the
    // resolution or dropping traffic and lighting on faster devices.
    const district = rows.length > 96 && !!(f.economy || f.districtMotion)
    const direct = f.orbiting && rows.length <= 64
    const smooth = ctx.imageSmoothingEnabled
    let fast = false
    for (const row of rows) {
      row.view = f
      row.parts = undefined
      row.miniatureCount = undefined
      const { t, roof, half } = row
      const chosen = t.id === p.selected
      const detail = rich && (chosen || p.high || half > 28)
      if (
        f.quick &&
        !chosen &&
        !p.photo &&
        !t.peak &&
        scale < 33 &&
        t.height > 1.1 &&
        t.width > 0 &&
        !direct &&
        poolMiniature(t, rows.length, half, f.economy || district, p.adaptive)
      ) {
        // For a moving, distant district only. Keep the selected tower,
        // badges, close-ups, still frame and export at full filtering.
        const nearest = smooth && (half <= 17 || (district && half <= 27)) && rows.length > 64
        if (nearest !== fast) {
          ctx.imageSmoothingEnabled = !nearest
          fast = nearest
        }
        this.miniature(ctx, f, row, district)
        row.miniatureCount = rows.length
        const z = badgeSize(row, rows.length)
        if (z) this.badge(ctx, t, roof.x, badgeY(row), z)
        continue
      }
      if (fast) {
        ctx.imageSmoothingEnabled = smooth
        fast = false
      }
      const seed = t.seed ?? seedOf(t.id)
      const step = growthProgress(t)
      const key = [t.height, chosen, p.reverse, detail, step, t.luxury].join(':')
      let shell = this.shells.get(t)
      if (shell?.id !== key) {
        shell = { id: key, pieces: projectedShell(t, chosen, p.reverse, detail, step) }
        this.shells.set(t, shell)
      }
      const parts = shell.pieces
      row.parts = parts
      const a = t.x * pitch,
        b = t.z * pitch
      if (chosen && !p.photo) {
        const d = 1.56
        polygon(
          ctx,
          unit.map(([x, z]) => f.project(a + x * d, 0.08, b + z * d)),
        )
        ctx.lineWidth = Math.max(1.4, scale * 0.05)
        ctx.strokeStyle = '#a8e2ff'
        ctx.stroke()
      }
      const ordered = detail
        ? parts
            .map((part) => {
              const [x, y, z, , h] = part.pos
              // Sort detached wings as complete groups, so a rear tower's
              // belt or roof cannot cut through the nearer tower's glass.
              const w = part.wing
              const layer = w
                ? w[0] + (w[1] * f.sin + w[2] * f.cos) * 0.5
                : part.mount === 'roof'
                  ? 3
                  : 0
              return { part, layer, key: y - h * 0.5 + (f.sin * (x - a) + f.cos * (z - b)) * 0.63 }
            })
            .sort((a, b) => a.layer - b.layer || a.key - b.key)
            .map((x) => x.part)
        : parts
      if (silhouettes && detail) {
        // A fin may cross a second tower and be behind the first. Whole-part
        // sorting alone cannot resolve that case, especially in an overhead view.
        const faces: Prism[] | undefined = finish ? [] : undefined
        const paths = silhouettes(f.w, f.h, ordered.length, (index) => {
          const part = ordered[index]
          const {
            pos: [, y, , , h],
            yaw,
          } = part
          const [u, v, x, z] = part.profile ?? plain
          const layer = makeLayer(f, part, detail, Math.cos(yaw), Math.sin(yaw))
          const bottom = layer(y - h * 0.5, u, v),
            top = layer(y + h * 0.5, x, z)
          const shape = part.ring
            ? {
                top,
                bottom,
                rim: layer(y + h * 0.5, x * courtyardRatio, z * courtyardRatio),
                foot: layer(y - h * 0.5, u * courtyardRatio, v * courtyardRatio),
              }
            : { top, bottom, leanX: part.leanX }
          if (faces) faces[index] = shape
          return shape
        })
        for (const [i, piece] of ordered.entries()) {
          const path = paths[i]
          if (!path) continue
          ctx.save()
          try {
            ctx.clip(path)
            this.piece(ctx, f, t, piece, seed, detail, true)
            if (faces?.[i]) finish?.(piece, faces[i], parts)
          } finally {
            ctx.restore()
          }
        }
      } else for (const piece of ordered) this.piece(ctx, f, t, piece, seed, detail)
      const z = badgeSize(row)
      if (z) this.badge(ctx, t, roof.x, badgeY(row), z)
      if (!p.photo && t.peak && t.peak > t.height + 0.1) {
        ctx.save()
        ctx.strokeStyle = '#ffe69bd6'
        ctx.setLineDash([4, 4])
        ctx.lineWidth = 1.2
        const start = f.project(a, t.peak, b)
        for (const sign of [-1, 1]) {
          ctx.beginPath()
          ctx.moveTo(start.x, start.y - half * 0.4)
          ctx.lineTo(start.x + sign * half * 0.75, start.y)
          ctx.lineTo(roof.x + sign * half * 0.75, roof.y)
          ctx.stroke()
        }
        ctx.restore()
      }
    }
    if (fast) ctx.imageSmoothingEnabled = smooth
    this.previous = f.quick ? { cos: f.cos, sin: f.sin, up: f.up, run: f.run } : undefined
  }
}
