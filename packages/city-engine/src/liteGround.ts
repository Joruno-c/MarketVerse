import { gardenAxes, gardenCanvas, gardenSite, kinds } from './gardenPaint'
import { sceneryLot, type SceneryLot } from './scenery'
import { drawRim, rimPlan, rimHeight, type RimLot } from './liteScenery'
import { paintPaving } from './litePaving'
import { parcelCanvas } from './streetPaint'
import { districtCell, pavingFor, sectorAtlas } from './districtPaint'
import { frontage, frontageLights } from './frontage'
import { hasAwning, storefront } from './architecture'
import { SolarProfiles, sunX, sunZ, maxRise, type Shadow } from './sunlight'
import { pitch, seedOf, type Tower } from './layout'
import {
  activityCell,
  admits,
  cycle,
  phase,
  poseAt,
  routes,
  spanFor,
  signal,
  type Route,
  type Pose,
} from './routes'
import {
  districtFor,
  cornerLamp,
  lampOffset,
  stream,
  treeOffset,
  type District,
} from './streetLife'
import type { CityProps } from './City'

export type GroundFrame = {
  p: CityProps
  radius: number
  unproject?: (x: number, y: number) => { x: number; z: number }
  w: number
  h: number
  scale: number
  project: (x: number, y: number, z: number) => { x: number; y: number; depth: number }
  quick?: boolean
  economy?: boolean
}

type Context = CanvasRenderingContext2D
export const signalScale = 21
export const actorReach = 0.436
export const entranceReach = 1.86
const district = (p: CityProps): District => districtFor(p.scene, p.personal)
const key = (x: number, z: number) => x * 4096 + z
const hex = (color: number) => '#' + color.toString(16).padStart(6, '0')
const tau = 2 * Math.PI
const within = (f: GroundFrame, x: number, y: number, r: number) =>
  x + r >= 0 && x - r <= f.w && y + r >= 0 && y - r <= f.h

// The affine transform is exact for a horizontal plane under an orthographic
// lens, regardless of camera yaw. All road markings are shared with WebGL.
function plane(ctx: Context, f: GroundFrame) {
  const o = f.project(0, 0, 0),
    u = f.project(1, 0, 0),
    v = f.project(0, 0, 1)
  ctx.transform(u.x - o.x, u.y - o.y, v.x - o.x, v.y - o.y, o.x, o.y)
}

// Bound the four viewport corners in the inverse road plane. If they
// all lie inside the city, the opaque pavement covers sea and quays.
function inland(f: GroundFrame, r: number) {
  if (r <= 0) return false
  const o = f.project(0, 0, 0),
    u = f.project(r, 0, 0),
    v = f.project(0, 0, r)
  const ux = u.x - o.x,
    uy = u.y - o.y,
    vx = v.x - o.x,
    vy = v.y - o.y
  const w = f.w * 0.5,
    h = f.h * 0.5,
    x = w - o.x,
    y = h - o.y
  const det = Math.abs(ux * vy - uy * vx)
  return (
    Math.abs(x * vy - y * vx) + w * Math.abs(vy) + h * Math.abs(vx) < det &&
    Math.abs(y * ux - x * uy) + w * Math.abs(uy) + h * Math.abs(ux) < det
  )
}
function image(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}
function glow(c: Context, x: number, z: number, size: number, color: string) {
  const ramp = c.createRadialGradient(x, z, 0, x, z, size)
  ramp.addColorStop(0, color)
  ramp.addColorStop(0.35, color + '66')
  ramp.addColorStop(1, color + '00')
  c.fillStyle = ramp
  c.fillRect(x - size, z - size, size * 2, size * 2)
}

// The two positive faces have projecting canopies. Bake the glass-door
// light and mullion shadow once for each direction; avoid gradients and
// additional transforms per tower when rebuilding a stopped camera view.
function entranceLight(theme: District, side: boolean) {
  const color = {
    US: '#ffcb79',
    CN: '#ff9549',
    HK: '#84d5ff',
    CRYPTO: '#8d98ff',
    empire: '#ffd17e',
  }[theme]
  const canvas = image(side ? 64 : 128, side ? 128 : 64)
  const c = canvas.getContext('2d', { willReadFrequently: true })!
  if (side) c.transform(0, 1, 1, 0, 0, 0)
  glow(c, 64, 0, 64, color)
  const spill = c.createLinearGradient(0, 0, 0, 61)
  spill.addColorStop(0, '#fff0b7d6')
  spill.addColorStop(0.42, color + '91')
  spill.addColorStop(1, color + '00')
  c.fillStyle = spill
  for (const sign of [-1, 1]) {
    c.beginPath()
    c.moveTo(64 + sign * 1.7, 0)
    c.lineTo(64 + sign * 17, 0)
    c.lineTo(64 + sign * 38, 61)
    c.lineTo(64 + sign * 4, 61)
    c.fill()
  }
  c.fillStyle = '#fff2b58a'
  c.fillRect(37, 6, 54, 2)
  return canvas
}

function foliage(day: boolean, variant: number, snow: boolean) {
  const canvas = image(64, 73),
    c = canvas.getContext('2d', { willReadFrequently: true })!
  const rand = stream('lite-tree', variant)
  c.fillStyle = day ? '#132c464d' : '#0114278c'
  c.beginPath()
  c.ellipse(32, 58, 29, 12, 0, 0, tau)
  c.fill()
  c.fillStyle = '#553c31'
  c.fillRect(29, 29, 6, 32)
  const colors = day
    ? ['#33574e', '#497b57', '#649253', '#7ea259', '#b6b660']
    : ['#173239', '#114336', '#195145', '#257560', '#849451']
  for (let i = 0; i < 12; i++) {
    const x = 32 + Math.sin(i * 1.437) * 14
    const y = 44 - i * 2.64
    const r = 8 + rand() * 8
    c.fillStyle = colors[Math.min(4, (variant === 3 ? 1 : 0) + Math.floor(i / 3))]
    c.beginPath()
    for (let j = 0; j < 7; j++)
      c.lineTo(x + Math.cos((j * tau) / 7) * r, y + Math.sin((j * tau) / 7) * r)
    c.fill()
    if (snow && i > 6) {
      c.fillStyle = day ? '#f3fbff' : '#89acc5'
      c.beginPath()
      c.ellipse(x, y - r * 0.41, r * 0.83, r * 0.56, 0, 0, tau)
      c.fill()
    }
  }
  return canvas
}

function square(day: boolean, variant: number) {
  const canvas = image(160, 160),
    c = canvas.getContext('2d', { willReadFrequently: true })!
  c.fillStyle = day ? '#8c9da0' : '#2b4056'
  c.fillRect(0, 0, 160, 160)
  c.fillStyle = '#0b192934'
  for (let i = 0; i < 10; i++) {
    c.fillRect(i * 16, 0, 1, 160)
    c.fillRect(0, i * 16, 160, 1)
  }
  c.fillStyle = day ? '#c3c5b9' : '#4e5e71'
  c.fillRect(12, 12, 136, 136)
  c.fillStyle = day ? '#818e91' : '#253750'
  c.fillRect(16, 16, 128, 128)
  if (variant === 0) {
    // Public car court with parked vehicles in inset bays.
    for (let j = 0; j < 2; j++) {
      for (let i = 0; i < 7; i++) {
        c.fillStyle = '#dde5e177'
        c.fillRect(23 + i * 19, 27 + 64 * j, 1, 37)
        if ((i + j) % 3 !== 1 && i < 6) {
          c.fillStyle = ['#20324d', '#c3b99d', '#40688a', '#48756a'][(i + j) % 4]
          c.fillRect(26 + i * 19, 31 + 64 * j, 13, 26)
          c.fillStyle = '#162944'
          c.fillRect(27 + i * 19, 35 + 64 * j, 11, 6)
        }
      }
    }
  } else {
    for (const x of [21, 93])
      for (const y of [21, 93]) {
        c.fillStyle = day ? '#52826a' : '#214c40'
        c.fillRect(x, y, 46, 46)
        c.fillStyle = day ? '#476e51' : '#163943'
        c.fillRect(x + 4, y + 4, 38, 38)
      }
    c.fillStyle = day ? '#92b5ba' : '#668598'
    c.beginPath()
    c.arc(80, 80, 29, 0, tau)
    c.fill()
    c.fillStyle = day ? '#609caa' : '#216080'
    c.beginPath()
    c.arc(80, 80, 24, 0, tau)
    c.fill()
    glow(c, 80, 80, 16, '#a3e7f0')
  }
  return canvas
}

// Pre-filter the pavement before rotation. Asking Canvas to resample an
// entire city at medium quality on every camera turn is much costlier.
function levels(sheet: HTMLCanvasElement, minimum = 96, opaque = false) {
  const result = [sheet]
  while (sheet.width >= minimum) {
    const small = image(sheet.width / 2, sheet.height / 2)
    small
      .getContext('2d', { alpha: !opaque, willReadFrequently: true })!
      .drawImage(sheet, 0, 0, small.width, small.height)
    result.push(small)
    sheet = small
  }
  return (width: number) =>
    result[Math.max(0, Math.min(result.length - 1, Math.round(Math.log2(result[0].width / width))))]
}
// Soft contact ring. Its inner edge meets the stone podium, even on the
// narrowest lots. One small stamp per visible building, baked into terrain.
function contact() {
  const tile = image(128, 128)
  const c = tile.getContext('2d', { willReadFrequently: true })!
  c.fillStyle = '#04142c0c'
  for (let i = 0; i < 12; i++) {
    const b = i * 1.48
    c.beginPath()
    c.roundRect(b, b, 128 - 2 * b, 128 - 2 * b, 11 - i * 0.71)
    c.fill()
  }
  return tile
}
// Keep one set of theme-independent bitmaps per active daylight, snow and
// resolution choice. A different market needs a new road and entrance light,
// not new copies of the parks, paving legends, trees and storefront pads.
function commonBrushes(day: boolean, snow: boolean, large: boolean) {
  let sectors: HTMLCanvasElement | undefined
  let gardens: ReturnType<typeof levels> | undefined
  let squares: ReturnType<typeof levels>[] | undefined
  let pad: HTMLCanvasElement | undefined
  return {
    get sectors() {
      return (sectors ??= sectorAtlas(day, true))
    },
    // Dense close-ups may contain only occupied lots. Build each atlas
    // on its first visible tile, scoped to this light and resolution.
    get gardens() {
      return (gardens ??= levels(gardenCanvas(day, large, true)))
    },
    get squares() {
      return (squares ??= [levels(square(day, 0)), levels(square(day, 1))])
    },
    pad: () => (pad ??= contact()),
    trees: [0, 1, 2, 3].map((i) => foliage(day, i, snow)),
  }
}
function brushes(
  day: boolean,
  theme: District,
  large: boolean,
  common: ReturnType<typeof commonBrushes>,
) {
  const pavement = levels(parcelCanvas(day, large, theme, true), 96, true)
  let doors: HTMLCanvasElement[] | undefined
  const spots = new Map<number, HTMLCanvasElement>()
  return {
    common,
    pavement,
    entrance: () => (doors ??= [entranceLight(theme, false), entranceLight(theme, true)]),
    // One small stamp per tint. Lamplight, shop spill and tree shadows
    // use this only when baking a stationary, close street view.
    spot(color: number) {
      let tile = spots.get(color)
      if (!tile) {
        tile = image(56, 56)
        const c = tile.getContext('2d', { willReadFrequently: true })!
        const fade = c.createRadialGradient(28, 28, 0, 28, 28, 28)
        const tint = hex(color)
        fade.addColorStop(0, tint + 'bc')
        fade.addColorStop(0.35, tint + '68')
        fade.addColorStop(0.68, tint + '21')
        fade.addColorStop(1, tint + '00')
        c.fillStyle = fade
        c.fillRect(0, 0, 56, 56)
        spots.set(color, tile)
      }
      return tile
    },
    profiles: new SolarProfiles(),
  }
}
type Tiles = ReturnType<typeof brushes>
const cache = new WeakMap<Context, { id: string; baseId: string; tiles: Tiles }>()
function atlas(ctx: Context, p: CityProps, large: boolean, owner?: Context) {
  const theme = district(p)
  const snow = p.weather === 'snow'
  const baseId = [p.day, snow, large].join('/')
  const id = theme + '/' + baseId
  const current = cache.get(ctx)
  if (current?.id === id) return current.tiles
  // The stationary ground usually already has this exact set of textures.
  // Borrow it on first motion without evicting a higher-resolution atlas.
  const shared = owner && cache.get(owner)
  if (shared?.id === id) return shared.tiles
  const same = current?.baseId === baseId ? current : shared?.baseId === baseId ? shared : undefined
  const tiles = brushes(
    p.day,
    theme,
    large,
    same?.tiles.common ?? commonBrushes(p.day, snow, large),
  )
  cache.set(ctx, { id, baseId, tiles })
  return tiles
}

type Plot = {
  x: number
  z: number
  seed: number
  depth: number
  usage: 'park' | 'square' | 'site' | 'tower' | 'rim'
  tower?: Tower
  lot?: SceneryLot
  fixtures?: ReturnType<typeof frontage>
}
function plots(f: GroundFrame) {
  const occupied = new Map(f.p.towers.map((t) => [key(t.x, t.z), t]))
  const sites = new Set(f.p.construction?.sites.map((t) => key(t.x, t.z)))
  const radius = Math.round(f.radius / pitch)
  const visible: Plot[] = []
  for (let i = -radius; i <= radius; i++) {
    if (f.p.scene === 'HK' && !f.p.personal && i === 1) continue
    for (let j = -radius; j <= radius; j++) {
      const x = i * pitch,
        z = j * pitch
      const v = f.project(x, 0, z)
      if (!within(f, v.x, v.y, f.scale * 3.68)) continue
      const id = key(i, j),
        seed = seedOf(i + '/' + j)
      const tower = occupied.get(id)
      const ring = Math.max(Math.abs(i), Math.abs(j))
      const usage = tower
        ? 'tower'
        : sites.has(id)
          ? 'site'
          : ring >= radius - 2 && seed % 5 !== 0
            ? 'rim'
            : f.p.personal || seed % 7 < 4
              ? 'park'
              : 'square'
      const lot = usage === 'rim' ? sceneryLot(i, j, !!f.p.personal, seed) : undefined
      visible.push({ x, z, seed, depth: v.depth, usage, tower, lot })
    }
  }
  return visible.sort((a, b) => a.depth - b.depth)
}

function port(c: Context, f: GroundFrame) {
  const r = f.radius + pitch * 0.5
  const left = pitch * 0.5
  const day = f.p.day
  c.save()
  c.beginPath()
  c.rect(-r, -r, r * 2, r * 2)
  c.clip()
  const sea = c.createLinearGradient(left, 0, left + pitch, 0)
  sea.addColorStop(0, day ? '#1f455c' : '#0a1834')
  sea.addColorStop(0.24, day ? '#38758a' : '#173859')
  sea.addColorStop(0.68, day ? '#578f9e' : '#20507a')
  sea.addColorStop(1, day ? '#2b6276' : '#142740')
  c.fillStyle = sea
  c.fillRect(left, -r, pitch, r * 2)
  const rand = stream('lite-harbour')
  c.fillStyle = '#9ad9f04f'
  for (let i = 0; i < r * 14; i++) {
    const x = left + 0.122 + rand() * 3.93,
      z = rand() * 2 * r - r
    c.fillRect(x, z, 0.069 + rand() * 0.4, 0.011 + rand() * 0.031)
  }
  for (const side of [-1, 1]) {
    const x = pitch + side * (pitch * 0.5 - 0.076)
    c.fillStyle = '#718593'
    c.fillRect(x - 0.059, -r, 0.118, 2 * r)
    for (let i = -r; i <= r; i += 0.71) {
      c.fillStyle = day ? '#c5bda4' : '#ffcd83'
      c.fillRect(x - 0.042, i, 0.084, 0.064)
    }
  }
  for (let i = -Math.ceil(r / (pitch * 4)); i <= Math.ceil(r / (pitch * 4)); i++) {
    const z = (i * 4 + 0.5) * pitch
    c.fillStyle = '#020c2177'
    c.fillRect(left, z - 0.876, pitch, 0.811)
    c.fillStyle = day ? '#485a70' : '#243450'
    c.fillRect(left - 0.062, z - 0.57, pitch + 0.124, 1.14)
    c.fillStyle = '#ddb377'
    c.fillRect(left, z - 0.015, pitch, 0.03)
    for (const s of [-1, 1]) {
      c.fillStyle = '#b0babe'
      c.fillRect(left, z + s * 0.55 - 0.039, pitch, 0.078)
      for (let j = -3; j <= 3; j++) {
        c.fillStyle = day ? '#63717e' : '#ffd688'
        c.fillRect(pitch + j * 0.63 - 0.047, z + s * 0.55 - 0.048, 0.094, 0.096)
        c.fillStyle = '#dce5e87b'
        c.fillRect(pitch + j * 0.63 - 0.12, z + s * 0.261, 0.24, 0.021)
      }
      const dock = z + s * 1.86
      c.fillStyle = '#7b695d'
      c.fillRect(pitch + s * 1.97 - 0.328, dock - 0.84, 0.656, 1.68)
      c.fillStyle = '#cfdde5'
      c.fillRect(pitch + s * 1.466 - 0.132, dock - 0.431, 0.264, 0.862)
      c.fillStyle = '#31536f'
      c.fillRect(pitch + s * 1.466 - 0.105, dock - 0.28, 0.21, 0.56)
      c.fillStyle = '#ffb144'
      c.fillRect(pitch + s * 1.466 - 0.061, dock - 0.221, 0.122, 0.442)
    }
  }
  c.restore()
}

function tile(c: Context, f: GroundFrame, o: Plot, brush: Tiles) {
  const { x, z, usage, seed } = o
  if (usage === 'tower') return
  if (o.lot) {
    if (f.quick) rimPlan(c, x, z, o.lot, f.p.day)
    return
  }
  if (usage === 'site') {
    c.fillStyle = f.p.day ? '#87999f' : '#485e75'
    c.fillRect(x - 1.285, z - 1.285, 2.57, 2.57)
    c.fillStyle = '#17283971'
    for (let i = -2; i <= 2; i++) {
      c.fillRect(x - 1.26, z + i * 0.51 - 0.017, 2.52, 0.034)
      c.fillRect(x + i * 0.51 - 0.017, z - 1.26, 0.034, 2.52)
    }
    c.fillStyle = '#f0b75c'
    for (const side of [-1, 1])
      for (let i = -5; i <= 5; i++)
        c.fillRect(x + i * 0.215 - 0.053, z + side * 1.243, 0.108, 0.058)
    return
  }
  if (usage === 'square') {
    const square = brush.common.squares[seed % 2](f.scale * 3.2)
    if (seed % 2 === 0 && (seed >>> 11) & 1) {
      c.save()
      c.transform(0, 1, -1, 0, x, z)
      c.drawImage(square, -1.398, -1.398, 2.796, 2.796)
      c.restore()
    } else c.drawImage(square, x - 1.398, z - 1.398, 2.796, 2.796)
    return
  }
  const park = gardenSite(Math.round(x / pitch), Math.round(z / pitch), district(f.p))
  const index = kinds.indexOf(park.kind)
  const [cos, sin] = gardenAxes(park)
  const atlas = brush.common.gardens(f.scale * 9.7)
  const n = atlas.height / 2
  const margin = Math.min(2, n / 81)
  c.save()
  c.transform(cos, sin, -sin, cos, x, z)
  c.drawImage(
    atlas,
    n * (index % 3) + margin,
    n * Math.floor(index / 3) + margin,
    n - margin * 2,
    n - margin * 2,
    -1.457,
    -1.457,
    2.914,
    2.914,
  )
  c.restore()
}

function shadow(c: Context, x: number, z: number, box: Shadow, dim: boolean, soften = false) {
  const { base: a, rise, east, north } = box
  const neckX = east - 2 * Math.max(0, east - rise * sunX)
  const neckZ = north - 2 * Math.max(0, north - rise * sunZ)
  // Widen the penumbra towards the far end, holding the near corners at
  // the podium. Additional taps only for close, sunlit, detailed views.
  const steps = soften ? 8 : 2
  c.fillStyle = dim ? '#0b214813' : soften ? '#0d213612' : '#0d213642'
  for (let i = 0; i < steps; i++) {
    const spread = rise * 0.038 * ((i + 0.5) / steps - 0.5)
    const u = Math.max(a, east + spread)
    const v = Math.max(a, north + spread)
    c.beginPath()
    c.moveTo(x - a, z - a)
    c.lineTo(x + Math.min(u, neckX - spread), z - v)
    c.lineTo(x + u, z - v)
    c.lineTo(x + u, z - Math.min(v, neckZ - spread))
    c.lineTo(x + a, z + a)
    c.lineTo(x - a, z + a)
    c.closePath()
    c.fill()
  }
}

function towerLights(ctx: Context, f: GroundFrame, tiles: Tiles) {
  const { p, scale } = f
  if (!p.day && scale <= 11) return
  const dim = !!p.weather && p.weather !== 'clear'
  const soften = !dim && p.high && scale > 34 && p.towers.length <= 96
  const doors = p.day ? undefined : tiles.entrance()
  ctx.save()
  plane(ctx, f)
  for (const t of p.towers) {
    const x = t.x * pitch,
      z = t.z * pitch
    const v = f.project(x, 0, z)
    // Even when the base is offscreen a long shadow can still cross the road.
    if (!within(f, v.x, v.y, scale * (doors ? 1.86 : 7.65))) continue
    if (!doors) {
      shadow(ctx, x, z, tiles.profiles.read(t), dim, soften)
      continue
    }
    const { wall, signWidth } = storefront(t)
    const span = signWidth + 0.46
    const reach = Math.min(0.71, 1.71 - wall)
    ctx.globalAlpha = 0.48 + (t.busy ?? 0.34) * 0.33
    ctx.drawImage(doors[0], x - span * 0.5, z + wall, span, reach)
    if (hasAwning(t, 1)) ctx.drawImage(doors[1], x + wall, z - span * 0.5, reach, span)
  }
  ctx.restore()
}

function services(ctx: Context, f: GroundFrame, elements: ReturnType<typeof frontage>) {
  for (const [x, y, z, w, h, d, color] of elements) {
    const top = y + h * 0.5,
      bottom = y - h * 0.5
    const points = [
      [-1, 1],
      [1, 1],
      [1, -1],
      [-1, -1],
    ].map(([u, v]) => f.project(x + u * w * 0.5, top, z + v * d * 0.5))
    const height = points[0].y - f.project(x - w * 0.5, bottom, z + d * 0.5).y
    if (height < -0.44) {
      ctx.fillStyle = hex(color)
      ctx.beginPath()
      for (let i = 0; i < 4; i++) {
        const a = points[i],
          b = points[(i + 1) % 4]
        if (a.x > b.x) continue
        ctx.moveTo(a.x, a.y)
        ctx.lineTo(b.x, b.y)
        ctx.lineTo(b.x, b.y - height)
        ctx.lineTo(a.x, a.y - height)
        ctx.closePath()
      }
      ctx.fill()
      ctx.fillStyle = '#0b21433f'
      ctx.fill()
    }
    ctx.fillStyle = hex(color)
    ctx.beginPath()
    for (const p of points) ctx.lineTo(p.x, p.y)
    ctx.fill()
  }
}

function lamppost(
  ctx: Context,
  f: GroundFrame,
  tile: Tiles,
  lamp: ReturnType<typeof cornerLamp>,
  plot: Plot,
  side: number,
) {
  const { scale, project, p } = f
  const x = plot.x + side * lampOffset,
    z = plot.z + side * lampOffset
  const y = lamp.kind === 'arm' ? 0.444 : lamp.y
  const top = project(x, y, z),
    foot = project(x, 0, z)
  const iron = p.day ? '#425163' : '#8a9bb6'
  const span = Math.max(
    1,
    scale * (lamp.kind === 'violet' ? 0.064 : lamp.kind === 'lantern' ? 0.04 : 0.021),
  )
  ctx.fillStyle = lamp.kind === 'violet' ? '#936fff' : lamp.kind === 'lantern' ? '#a65236' : iron
  ctx.fillRect(foot.x - span * 0.5, top.y, span, foot.y - top.y)
  if (scale < 32) {
    ctx.fillStyle =
      lamp.kind === 'lantern' ? '#ff7953' : lamp.kind === 'violet' ? '#99f2ff' : '#ffdb89'
    ctx.fillRect(top.x - scale * 0.042, top.y - scale * 0.03, scale * 0.084, scale * 0.055)
    return
  }
  const bulb = project(x, lamp.y, plot.z + side * lamp.head)
  if (lamp.kind === 'arm') {
    const elbow = project(x, y, plot.z + side * lamp.head)
    ctx.beginPath()
    ctx.moveTo(top.x, top.y)
    ctx.lineTo(elbow.x, elbow.y)
    ctx.lineWidth = span
    ctx.strokeStyle = iron
    ctx.stroke()
    ctx.fillStyle = '#354359'
    ctx.fillRect(bulb.x - scale * 0.066, elbow.y - scale * 0.023, scale * 0.132, scale * 0.054)
  }
  if (!p.day) {
    const radius = scale * lamp.bloom * 0.371
    ctx.drawImage(tile.spot(lamp.tint), bulb.x - radius, bulb.y - radius, radius * 2, radius * 2)
  }
  if (lamp.kind === 'lantern') {
    ctx.fillStyle = p.day ? '#e64030' : '#ff5029'
    ctx.fillRect(bulb.x - scale * 0.083, bulb.y - scale * 0.079, scale * 0.166, scale * 0.158)
    ctx.fillStyle = '#ffc75b'
    ctx.fillRect(bulb.x - scale * 0.098, bulb.y - scale * 0.108, scale * 0.196, scale * 0.041)
    ctx.fillRect(bulb.x - scale * 0.073, bulb.y + scale * 0.073, scale * 0.146, scale * 0.033)
    ctx.fillStyle = '#ff9956'
    ctx.fillRect(bulb.x - scale * 0.036, bulb.y - scale * 0.066, scale * 0.037, scale * 0.128)
  } else {
    const h = scale * (lamp.kind === 'violet' ? 0.086 : 0.036)
    ctx.fillStyle = lamp.kind === 'violet' ? '#b3ffff' : '#fff2bf'
    ctx.fillRect(bulb.x - scale * 0.052, bulb.y - h * 0.5, scale * 0.104, h)
  }
}

function detailed(
  ctx: Context,
  f: GroundFrame,
  deferred?: RimLot[],
  live = false,
  owner?: Context,
  stage?: CityProps['firstLayer'],
) {
  const { scale, p } = f
  if (scale <= 0 || f.radius <= 0) return
  const visible = plots(f)
  stage?.('blocks')
  const tiles = atlas(ctx, p, scale > 90, owner)
  stage?.('brushes')
  const r = f.radius + pitch * 0.5
  const coast = !inland(f, r - 2 / scale)
  ctx.save()
  if (coast) {
    const sea = ctx.createLinearGradient(0, 0, 0, f.h)
    sea.addColorStop(0, p.day ? '#aed1db' : '#253968')
    sea.addColorStop(0.46, p.day ? '#6394ac' : '#142d48')
    sea.addColorStop(1, p.day ? '#4b7e99' : '#0a1834')
    ctx.fillStyle = sea
    ctx.fillRect(0, 0, f.w, f.h)
  }
  ctx.save()
  plane(ctx, f)
  if (coast) {
    if (!f.quick) {
      const rand = stream('seawater')
      ctx.fillStyle = p.day ? '#aad9df80' : '#70c8ef45'
      for (let i = 0; i < 2600; i++) {
        const x = (rand() - 0.5) * r * 4,
          z = (rand() - 0.5) * r * 4
        if (Math.max(Math.abs(x), Math.abs(z)) > r) {
          const width = 0.11 + rand() * 0.54,
            depth = 0.014 + rand() * 0.036
          const p = f.project(x, 0, z)
          if (within(f, p.x, p.y, 0.69 * scale)) ctx.fillRect(x, z, width, depth)
        }
      }
    }
    // Only the perimeter is visible. Do not rasterise three hidden
    // city-sized rectangles beneath a fully opaque pavement.
    ctx.fillStyle = '#03193456'
    ctx.fillRect(r, -r + 0.57, 0.43, 2 * r + 0.23)
    ctx.fillRect(-r + 0.29, r, 2 * r - 0.29, 0.8)
    ctx.strokeStyle = p.day ? '#536c7b' : '#0b2036'
    ctx.lineWidth = 0.164
    ctx.strokeRect(-r - 0.06, -r - 0.06, 2 * r + 0.12, 2 * r + 0.12)
    ctx.strokeStyle = p.day ? '#b4c4c3' : '#416886'
    ctx.lineWidth = 0.138
    ctx.strokeRect(-r, -r, 2 * r, 2 * r)
  }
  stage?.('coast')
  const pavement = tiles.pavement(f.scale * pitch * 1.08)
  const compact = !f.quick && p.ensureFirstPaint && paintPaving(ctx, f, pavement)
  const asphalt = compact ? null : ctx.createPattern(pavement, 'repeat')
  if (compact) stage?.('pavedView')
  if (asphalt) {
    ctx.save()
    // Only the top-down survey has an integer number of pixels per lot.
    // Filter the repeating pavement once (including its wrapped edges)
    // along one row, then copy whole rows without a second resampling.
    const strip = f.quick ? surveyRow(asphalt, pavement.width, scale, f.w) : null
    if (strip) {
      ctx.resetTransform()
      ctx.imageSmoothingEnabled = false
      for (let z = 0; z < f.h; z += strip.height) ctx.drawImage(strip, 0, z)
    } else {
      const unit = pitch / pavement.width
      ctx.translate(-r, -r)
      ctx.scale(unit, unit)
      ctx.fillStyle = asphalt
      ctx.fillRect(0, 0, (2 * r) / unit, (2 * r) / unit)
    }
    ctx.restore()
  }
  stage?.('asphalt')
  if (p.scene === 'HK' && !p.personal) port(ctx, f)
  stage?.('paving')
  for (const o of visible) tile(ctx, f, o, tiles)
  stage?.('gardens')
  if (p.weather === 'snow' || p.weather === 'rain') {
    ctx.fillStyle = p.weather === 'snow' ? '#d7e3f25c' : '#3d75a71f'
    ctx.fillRect(-r, -r, 2 * r, 2 * r)
  }
  const lamp = cornerLamp(district(p))
  const close = !f.quick && scale >= 32
  const shade = close && p.day ? tiles.spot(0x14263b) : null
  for (const plot of visible) {
    const { x, z, lot, tower } = plot
    if (tower && scale > 6) {
      const n = pavingFor(tower)
      if (n)
        ctx.drawImage(
          tiles.common.sectors,
          (n % 4) * districtCell,
          (n >> 2) * districtCell,
          districtCell,
          districtCell,
          x - pitch / 2,
          z - pitch / 2,
          pitch,
          pitch,
        )
    }
    if (!f.quick && tower && scale > 6) {
      const r = (storefront(tower).wall + 0.021) * 1.36
      ctx.drawImage(tiles.common.pad(), x - r, z - r, r * 2, r * 2)
      if (scale >= 15 && Math.max(Math.abs(tower.x), Math.abs(tower.z)) <= (p.high ? 3 : 1)) {
        plot.fixtures = frontage(tower, p.day)
        if (close)
          for (const [u, , v, w, , d, color] of frontageLights(plot.fixtures, p.day))
            ctx.drawImage(tiles.spot(color), u - w * 0.5, v - d * 0.5, w, d)
      }
    }
    if (shade) {
      // Shadows remain on the ground as the camera rotates; the tree
      // sprites themselves stay upright. Omit cast shade under cloud.
      const reach = !p.weather || p.weather === 'clear' ? 1 : 0
      const size = 0.284 + (plot.seed % 41) * 0.002
      for (const side of [-1, 1]) {
        const u = x + side * treeOffset + 0.385 * sunX * reach
        const v = z - side * treeOffset - 0.385 * sunZ * reach
        ctx.drawImage(shade, u - size, v - size * 1.16, size * 2, size * 2.32)
        if (plot.usage === 'park') {
          const r = 0.39 + (plot.seed % 11) * 0.013
          for (const sign of [-1, 1])
            ctx.drawImage(
              shade,
              x + side * 1.125 + r * (sunX * reach - 1),
              z + sign * 1.14 - r * (sunZ * reach + 1.16),
              r * 2,
              r * 2.32,
            )
        }
      }
    }
    // A rotating map retains the inexpensive block projection in its one
    // survey image. Full building profiles return when the camera settles.
    if (!p.day || !(lot || (tower && f.quick))) continue
    const base =
      (lot ? lot.width * Math.max(lot.family.width, lot.family.depth) : tower!.width) * 0.491
    const rise = lot ? rimHeight(lot) : Math.min(tower!.height, maxRise)
    shadow(
      ctx,
      x,
      z,
      { base, rise, east: base + rise * sunX, north: base + rise * sunZ },
      !!p.weather && p.weather !== 'clear',
    )
  }
  ctx.restore()
  stage?.('plots')
  const rim = deferred ?? []
  for (const o of visible) {
    if (o.lot && !f.quick) rim.push({ x: o.x, z: o.z, lot: o.lot })
    if (o.fixtures) services(ctx, f, o.fixtures)
    const green = o.usage === 'park'
    if (scale < 7 || (f.quick && !green)) continue
    for (const side of [-1, 1]) {
      const x = o.x + side * treeOffset,
        z = o.z - side * treeOffset
      const tree = f.project(x, 0.223, z),
        size = scale * (0.284 + (o.seed % 41) * 0.002)
      ctx.drawImage(
        tiles.common.trees[o.seed % 4],
        tree.x - size * 0.5,
        tree.y - size * 0.66,
        size,
        size * 1.32,
      )
      if (green)
        for (const sign of [-1, 1]) {
          const pt = f.project(o.x + side * 1.125, 0.35, o.z + sign * 1.14),
            r = scale * (0.39 + (o.seed % 11) * 0.013)
          ctx.drawImage(
            tiles.common.trees[(o.seed + sign + 4) % 4],
            pt.x - r * 0.5,
            pt.y - r * 0.63,
            r,
            1.26 * r,
          )
        }
      if (f.quick || scale < 14) continue
      lamppost(ctx, f, tiles, lamp, o, side)
    }
  }
  if (!deferred && rim.length) drawRim(ctx, f, rim)
  stage?.('trees')
  if (!f.quick && (coast || !inland(f, r - 2.67 * pitch))) {
    // Give the patch a shallow mist towards its outer rows. A projected
    // gradient follows the world boundary as the view turns around it.
    ctx.save()
    plane(ctx, f)
    for (const horizontal of [false, true])
      for (const side of [-1, 1]) {
        const start = (r - 2.67 * pitch) * side
        const finish = (r + 0.14) * side
        const air = horizontal
          ? ctx.createLinearGradient(start, 0, finish, 0)
          : ctx.createLinearGradient(0, start, 0, finish)
        const tint = p.day ? '#bcd5df' : '#32507a'
        air.addColorStop(0, tint + '00')
        air.addColorStop(1, tint + '76')
        ctx.fillStyle = air
        if (horizontal) ctx.fillRect(start, -r, finish - start, 2 * r)
        else ctx.fillRect(-r, start, 2 * r, finish - start)
      }
    ctx.restore()
  }
  ctx.restore()
  if (!f.quick) {
    if (live) return (target: Context, frame: GroundFrame) => towerLights(target, frame, tiles)
    towerLights(ctx, f, tiles)
  }
}

function surveyRow(asphalt: CanvasPattern, width: number, scale: number, size: number) {
  const n = Math.round(scale * pitch)
  const strip = image(size, n)
  const brush = strip.getContext('2d', { alpha: false })
  if (!brush) return null
  brush.scale(n / width, n / width)
  brush.fillStyle = asphalt
  brush.fillRect(0, 0, (width * size) / n, width)
  return strip
}

// While the eye is moving, project a bounded top-down raster in one draw.
// The raster key deliberately ignores quote changes and includes every
// occupied or reserved site. A camera stop restores the 3D props and shadows.
const surveys = new WeakMap<Context, { id: string; sheet: HTMLCanvasElement }>()
function survey(ctx: Context, f: GroundFrame, owner?: Context) {
  const { p, radius } = f
  let hash = 2166136261
  const sites = p.construction?.sites ?? []
  for (const t of p.towers) hash = Math.imul(hash ^ key(t.x, t.z) ^ (pavingFor(t) << 24), 16777619)
  for (const t of sites) hash = Math.imul(hash ^ key(t.x, t.z), 0x4c1b51)
  const id = [p.day, p.weather, district(p), radius, p.towers.length, sites.length, hash].join('/')
  const cached = surveys.get(ctx)
  if (cached?.id === id) return cached.sheet
  const count = 2 * Math.round(radius / pitch) + 1
  const tile = Math.max(1, Math.min(88, Math.floor(1820 / count)))
  const total = tile * count
  const sheet = cached?.sheet ?? image(total, total)
  sheet.width = sheet.height = total
  const scale = tile / pitch
  const flat: GroundFrame = {
    ...f,
    quick: true,
    w: total,
    h: total,
    scale,
    project: (x, _y, z) => ({ x: x * scale + total * 0.5, y: z * scale + total * 0.5, depth: z }),
  }
  detailed(sheet.getContext('2d', { alpha: false })!, flat, undefined, false, owner)
  surveys.set(ctx, { id, sheet })
  return sheet
}
export function ground(
  ctx: Context,
  f: GroundFrame,
  rim?: RimLot[],
  live = false,
  stage?: CityProps['firstLayer'],
) {
  if (rim) rim.length = 0
  if (!f.quick) return detailed(ctx, f, rim, live, undefined, stage)
  movingGround(ctx, f)
}
export function movingGround(ctx: Context, f: GroundFrame, owner?: Context) {
  if (f.scale <= 0 || f.radius <= 0) return
  const sheet = survey(ctx, f, owner)
  const r = f.radius + pitch * 0.5
  ctx.save()
  ctx.fillStyle = f.p.day ? '#78a5b9' : '#172d4b'
  ctx.fillRect(0, 0, f.w, f.h)
  plane(ctx, f)
  ctx.imageSmoothingEnabled = !!f.p.high && !f.economy && f.w * f.h <= 600_000
  ctx.drawImage(sheet, -r, -r, 2 * r, 2 * r)
  ctx.restore()
}

// Car silhouettes are painted once, then projected onto the road plane.
// Traffic remains live when the surrounding district comes from a cached image.
function vehicleImage(actor: Route, day: boolean, brake: boolean) {
  const bus = actor.kind === 'bus',
    taxi = actor.kind === 'taxi'
  const size = bus ? 176 : 120
  const canvas = image(size, 72)
  // This sprite is read repeatedly while producing progressively smaller
  // copies. Only the chosen level needs uploading for each viewport.
  const c = canvas.getContext('2d', { willReadFrequently: true })!
  c.translate(size * 0.5, 36)
  const l = bus ? 94 : 44
  if (!day) {
    glow(c, l * 0.5 + 12, 0, 26, '#b4dfff')
    glow(c, -l * 0.5 - 3, 0, brake ? 19 : 10, '#ff4e32')
  }
  c.fillStyle = '#0712259e'
  c.fillRect(-l * 0.5 + 1, -10, l + 3, 25)
  c.fillStyle = hex(actor.tint)
  c.beginPath()
  c.roundRect(-l * 0.5, -10, l, 20, 4)
  c.fill()
  c.fillStyle = '#15324c'
  c.fillRect(-l * 0.36, -9, l * 0.658, 18)
  c.fillStyle = hex(actor.tint)
  c.fillRect(-l * 0.296, -8, l * 0.465, 16)
  if (bus) {
    c.fillStyle = '#bbcace'
    c.fillRect(-l * 0.433, -7, l * 0.831, 14)
    c.fillStyle = '#697f98'
    c.fillRect(-14, -5, 12, 10)
    c.fillRect(7, -5, 12, 10)
  }
  if (taxi) {
    c.fillStyle = '#fff1a3'
    c.fillRect(-5, -5, 6, 10)
  }
  if (!bus && !taxi && actor.variation > 0.71) {
    c.fillStyle = '#243c52'
    c.fillRect(-10, -6, 13, 12)
  }
  c.fillStyle = day ? '#c2d5dc' : '#f4f8ff'
  for (const side of [-1, 1]) {
    c.fillRect(l * 0.5 - 4, side * 6 - 2.5, 4, 5)
    c.fillStyle = brake ? '#ff7155' : '#be3020'
    c.fillRect(-l * 0.5, side * 6 - 2.5, 4, 5)
    c.fillStyle = day ? '#c2d5dc' : '#f4f8ff'
  }
  return canvas
}
type Fleet = {
  name: string
  day: boolean
  routes: Route[]
  ordinary?: Route[]
  silent?: { sites: Tower[]; xLap: number; zLap: number; routes: Route[] }
  atlas: Map<string, ReturnType<typeof levels>>
  activity: Map<number, number>
}
const fleets = new WeakMap<Context, Fleet>()

// During one signal cycle an actor advances from slot + offset to
// slot + offset + 1 along its direction of travel. admits() samples the
// two adjacent cells, so the union is exactly three lots. Never skip an
// unknown lot, or a lane that might wrap around the edge of the map.
export function silentRoute(a: Route, span: number, lap: number, activity: Map<number, number>) {
  if (!(a.atRest > 0 && a.atRest < pitch)) return false
  const origin = a.slot + a.direction * lap
  const slot = origin - span * Math.round(origin / span)
  if (Math.abs(slot) + 2 >= span / 2) return false
  const track = Math.round(a.track / pitch)
  for (let i = 0; i <= 2; i++) {
    const cell = slot + i * a.direction
    if (activity.get(a.alongX ? activityCell(cell, track) : activityCell(track, cell)) !== 0)
      return false
  }
  return true
}

function dispersed(radius: number, theme: District) {
  const actors = routes(radius, theme, true)
  // At city scale the draw budget can be smaller than the active fleet.
  // A stable interleaving keeps all four quadrants represented.
  const random = stream('aerial-interleave')
  for (let i = actors.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    const last = actors[i]
    actors[i] = actors[j]
    actors[j] = last
  }
  return actors
}

export function traffic(ctx: Context, f: GroundFrame, seconds: number) {
  const { p, scale } = f
  if (scale <= 0 || f.radius <= 0) return
  const radius = Math.round(f.radius / pitch)
  const name = [radius, p.day, district(p)].join('/')
  let fleet = fleets.get(ctx)
  if (!fleet || fleet.name !== name) {
    // Routes, junctions and crowd levels belong to this district. Sprite
    // pixels depend only on lighting and the visible vehicle details below.
    // Retain a single bounded palette for this canvas across market switches.
    fleet = {
      name,
      day: p.day,
      routes: dispersed(radius, district(p)),
      atlas: fleet?.day === p.day ? fleet.atlas : new Map(),
      activity: new Map(),
    }
    fleets.set(ctx, fleet)
  }
  const { activity, atlas } = fleet
  activity.clear()
  let peak = 0
  for (const t of p.towers)
    if (t.busy !== undefined) {
      activity.set(activityCell(t.x, t.z), t.busy)
      peak = Math.max(peak, t.busy)
    }
  const span = spanFor(radius)
  const bound = f.radius + pitch * 0.393
  const stats = { vehicles: 0, pedestrians: 0, entrances: 0 }
  const person = (x: number, z: number, y: number, color: string, entry = false) => {
    if (stats.pedestrians >= 288) return
    const a = f.project(x, y + 0.106, z)
    if (!within(f, a.x, a.y, scale * 0.122)) return
    const w = Math.max(0.89, scale * 0.049),
      h = Math.max(1.36, scale * 0.098)
    ctx.fillStyle = color
    ctx.fillRect(a.x - w * 0.5, a.y - h * 0.4, w, h)
    if (scale > 19 && !f.quick) {
      ctx.fillStyle = '#edbf86'
      ctx.fillRect(a.x - w * 0.39, a.y - h * 0.69, w * 0.78, w * 0.78)
      ctx.fillStyle = '#0b1839'
      ctx.fillRect(a.x - w * 0.46, a.y + h * 0.54, w * 0.92, w * 0.64)
      if (p.weather === 'rain' && !entry && scale > 27) {
        ctx.fillStyle = color
        ctx.beginPath()
        ctx.ellipse(a.x, a.y - h * 0.68, w * 1.34, w * 0.88, 0, 0, tau)
        ctx.fill()
      }
    }
    if (entry) stats.entrances++
    stats.pedestrians++
  }
  ctx.save()
  if (scale > 15 && !f.quick) {
    // Keep the network pulse on the traffic clock, including pause,
    // reduced motion and photography. The static nodes remain on the map.
    ctx.fillStyle = p.day ? '#9c66ff' : '#c5d4ff'
    for (const t of p.towers) {
      if (t.kind !== 'crypto') continue
      const x = t.x * pitch,
        z = t.z * pitch
      const centre = f.project(x, 0, z)
      if (!within(f, centre.x, centre.y, scale * 2.3)) continue
      const offset = (((seconds * 0.29 + 0.071 * t.x + 0.039 * t.z + 12) % 1) - 0.5) * 2.938
      for (const sign of [-1, 1]) {
        const point = f.project(x + sign * offset, 0.017, z + sign * 1.472)
        ctx.beginPath()
        ctx.arc(point.x, point.y, Math.max(0.81, scale * 0.041), 0, tau)
        ctx.fill()
      }
    }
  }
  if (scale > signalScale && !f.quick)
    for (const side of [-1, 1]) {
      const state = signal(seconds, side === 1)
      const ink = state === 'red' ? '#ff6648' : state === 'amber' ? '#ffdb48' : '#49ffd5'
      const r = Math.max(1.17, scale * 0.041)
      for (let i = -radius; i <= radius; i++) {
        if (!p.personal && p.scene === 'HK' && i === 1) continue
        for (let j = -radius; j <= radius; j++) {
          const v = f.project(i * pitch + 1.514 * side, 0.293, j * pitch + 1.514 * side)
          if (!within(f, v.x, v.y, r * 2)) continue
          ctx.fillStyle = '#0f2334'
          ctx.fillRect(v.x - r, v.y - r, 2 * r, 2.41 * r)
          ctx.fillStyle = ink
          ctx.fillRect(v.x - r * 0.72, v.y - r * 0.32, 1.44 * r, 1.32 * r)
        }
      }
    }
  const q: Pose = { x: 0, z: 0, ground: 0, step: 0, stride: 0, braking: false }
  const small = scale < 10 || f.quick
  const vehicleLimit = f.economy ? 56 : 192
  const pedestrianLimit = f.economy ? 72 : 224
  // Linear interpolation cannot exceed both endpoints. If even the busiest
  // plot is at or below the empty-lot baseline, no reserve actor can pass.
  // Filter after interleaving so drawing order and crowd limits stay intact.
  let active =
    peak <= 0.36 ? (fleet.ordinary ??= fleet.routes.filter((a) => !a.reserve)) : fleet.routes
  // TowerMotion replaces its row array on each retarget, even when plots
  // only move. A positive quote immediately bypasses this static subset.
  if (!peak && activity.size === p.towers.length && activity.size > 96) {
    const xLap = Math.floor(phase(seconds, true) / cycle)
    const zLap = Math.floor(phase(seconds, false) / cycle)
    const subset = fleet.silent
    if (!subset || subset.sites !== p.towers || subset.xLap !== xLap || subset.zLap !== zLap) {
      fleet.silent = {
        sites: p.towers,
        xLap,
        zLap,
        routes: active.filter((a) => !silentRoute(a, span, a.alongX ? xLap : zLap, activity)),
      }
    }
    active = fleet.silent!.routes
  } else fleet.silent = undefined
  for (const a of active) {
    if (stats.pedestrians >= pedestrianLimit && stats.vehicles >= vehicleLimit) break
    if (
      a.kind === 'pedestrian'
        ? stats.pedestrians >= pedestrianLimit
        : stats.vehicles >= vehicleLimit
    )
      continue
    poseAt(a, seconds, span, q)
    if (Math.max(Math.abs(q.x), Math.abs(q.z)) > bound) continue
    const pt = f.project(q.x, q.ground, q.z)
    if (!within(f, pt.x, pt.y, actorReach * scale)) continue
    if (!admits(a, q, activity)) continue
    if (a.kind === 'pedestrian') {
      person(q.x, q.z, q.ground, hex(a.tint))
      continue
    }
    if (scale < 10 || (f.economy && scale < 16)) {
      ctx.fillStyle = hex(a.tint)
      ctx.fillRect(
        pt.x - 1.1,
        pt.y - 0.68,
        Math.max(2.1, scale * 0.297),
        Math.max(1.36, scale * 0.137),
      )
    } else {
      const sunroof = a.kind === 'car' && a.variation > 0.71
      const id = a.kind + '/' + a.tint + '/' + q.braking + '/' + sunroof
      let resolve = atlas.get(id)
      if (!resolve) {
        resolve = levels(vehicleImage(a, p.day, q.braking), 24)
        atlas.set(id, resolve)
      }
      const width = (a.kind === 'bus' ? 176 : 120) / 128
      const sprite = resolve(width * scale)
      const ratio = width / sprite.width
      const d = a.direction
      const dx = a.alongX ? d : 0,
        dz = a.alongX ? 0 : d
      const u = f.project(q.x + dx, q.ground, q.z + dz),
        v = f.project(q.x - dz, q.ground, q.z + dx)
      ctx.save()
      ctx.transform(
        (u.x - pt.x) * ratio,
        (u.y - pt.y) * ratio,
        (v.x - pt.x) * ratio,
        (v.y - pt.y) * ratio,
        pt.x,
        pt.y,
      )
      ctx.drawImage(sprite, -sprite.width * 0.5, -sprite.height * 0.5)
      ctx.restore()
    }
    stats.vehicles++
  }
  for (const t of p.towers) {
    if (stats.pedestrians >= 288) break
    if (!t.busy || t.height < 1.1) continue
    const count = Math.round(t.busy * (small ? 2 : 6))
    if (count === 0) continue
    const center = f.project(t.x * pitch, 0, t.z * pitch)
    if (!within(f, center.x, center.y, scale * entranceReach)) continue
    const reach = storefront(t).wall
    for (let i = 0; i < count; i++) {
      const phase = (i + seconds * 0.54) / count + (t.seed ?? seedOf(t.id)) * 0.000014
      const step = 2 * (phase - Math.floor(phase)) - 1
      const r = reach + (1.633 - reach) * Math.abs(step)
      const offset = step < 0 ? -0.163 : 0.163
      person(
        t.x * pitch + (i % 2 ? offset : r),
        t.z * pitch + (i % 2 ? r : offset),
        0,
        i % 2 ? '#e8c16f' : '#f8e1c8',
        true,
      )
    }
  }
  ctx.restore()
  return stats
}
