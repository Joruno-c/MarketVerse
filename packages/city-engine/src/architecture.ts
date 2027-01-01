import { fundFamily, fundShape } from './fundShape'
import type { Panel } from './panels'
import { companyStructure } from './companyStructure'
import { companyShape, glazing } from './companyShapes'
import { companyGrowth } from './companyGrowth'
import { buildingDesign, isDebtDesign, type BuildingDesign } from './industry'
import { industryShape } from './industryShapes'
import { stockShape } from './stockShapes'
import { pitch, seedOf, type Tower } from './layout'

// Bottom X/Z and top X/Z scales are bounded by the picking and culling box.
export type Profile = [number, number, number, number]
// Optional painter order for buildings with independent, parallel wings.
// A shared podium comes first, then the wings, then any spanning roof.
type Wing = readonly [tier: number, x: number, z: number]
export const curveFlag = 32
export const courtyardRatio = 0.624
export type Piece = {
  /** Upper minus lower centre in local X, in world units, for inclined bars. */
  leanX?: number
  panel?: Panel
  profile?: Profile
  wing?: Wing
  exposedTop?: boolean
  pos: [number, number, number, number, number, number]
  color: Color
  attr: [number, number, number, number]
  id?: string
  yaw: number
  round: boolean
  ring?: true
  paint?: 'glass' | 'strip'
  stage?: number
  lift?: number
  mount?: 'base' | 'body' | 'roof'
  rest?: [number, number]
}

// Keep the procedural shapes and display colours independent of WebGL. Both
// projection paths consume this list of prisms and normalized sRGB values.
export type Color = { r: number; g: number; b: number }
function rgb(hex: string): Color {
  const n = parseInt(hex.slice(1), 16)
  return { r: (n >> 16) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255 }
}
const bronze = rgb('#d1a66d'),
  gold = rgb('#ffce80'),
  stone = rgb('#607997'),
  steel = rgb('#92b1ca'),
  dark = rgb('#20365a')
const pearl = rgb('#c9deed'),
  leaf = rgb('#3b8d74'),
  nickel = rgb('#bbced8'),
  brass = rgb('#e8b268')
export function colorFor(c: number, reverse: boolean) {
  return !Number.isFinite(c) || Math.abs(c) < 0.05
    ? '#78aefb'
    : c > 0 !== reverse
      ? '#19f2bc'
      : '#ff445f'
}
export function tintChange(t: Tower) {
  return t.changeMissing || !Number.isFinite(t.change) ? 0 : t.change
}
const palette = new Map<string, Color>()
export function tintFor(change: number, reverse: boolean) {
  const shade = colorFor(change, reverse)
  if (!palette.has(shade)) palette.set(shade, rgb(shade))
  return palette.get(shade)!
}

// Non-negative surface codes are glazing styles. Negative codes are special
// finishes in facade.ts. curveFlag marks curved walls (including their UV seam).
export const surfaces = {
  solid: -1,
  edge: -2,
  chip: -3,
  solar: -4,
  tank: -5,
  coin: -6,
  clinic: -7,
  lobby: -8,
  vent: -9,
  atrium: -10,
  garden: -11,
  chimney: -12,
  basin: -13,
  podium: -14,
  vault: -15,
  screen: -16,
  portal: -17,
  truss: -18,
  editor: -19,
  rack: -20,
  cooler: -21,
  enamel: -22,
  courtyard: -23,
  clock: -24,
} as const
const {
  solid,
  edge,
  chip,
  solar,
  tank,
  coin,
  clinic,
  lobby,
  vent,
  atrium,
  garden,
  chimney,
  basin,
  podium,
  vault,
  screen,
  portal,
} = surfaces
type Placement = { x?: number; z?: number; yaw?: number; round?: boolean }
export type Finish = Placement & {
  /** Upper minus lower centre along local X, as a fraction of the plot width. */
  leanX?: number
  panel?: Panel
  /** An exposed thin surface (pool, yard) needs a filled top in the 2D painter. */
  exposedTop?: true
  ring?: true
  color?: Color
  skin?: number
  profile?: Profile
  stage?: number
  lift?: number
  wing?: Wing
}
const taper = (x: number, z = x): Profile => [1, 1, x, z]
const flare = (x: number, z = x): Profile => [x, z, 1, 1]
export type Volume = Finish & { cap?: number }

function lobbyVariant(t: Tower, design: BuildingDesign) {
  if (t.kind === 'crypto') return 3
  if (
    isDebtDesign(design) ||
    [
      '金融',
      '商业银行',
      '信贷服务',
      '保险',
      '证券交易',
      '结算中心',
      '指数基金',
      '地产信托',
    ].includes(design)
  )
    return 0
  if (
    [
      '生物科技',
      '生物制品',
      '医药流通',
      '商务服务',
      '电子仪器',
      '半导体',
      '医疗器械',
      '医药研发',
      '制剂生产',
      '电气设备',
      '电力供应',
      '环境服务',
      '油气田',
      '通信设备',
      '汽车零部件',
      '光学',
      '软件园区',
      '云计算中心',
      '圆环研发楼',
      '信息技术',
    ].includes(design)
  )
    return 1
  if (
    [
      '服饰',
      '餐饮',
      '酒店',
      '连锁零售',
      '食品加工',
      '文娱',
      '灌装',
      '酿造',
      '商业街区',
      '租赁住宅',
      '地产开发',
    ].includes(design)
  )
    return 2
  if (design === '高速公路') return 1
  if (t.kind === 'cash' || t.kind === 'etf' || t.sector === '金融') return 0
  if (['信息技术', '互联网', '通信服务', '医疗健康', '工业', '新能源'].includes(t.sector)) return 1
  if (['消费', '可选消费', '必选消费', '房地产'].includes(t.sector)) return 2
  return (t.seed ?? seedOf(t.id)) % 4
}

// Keep the structural awnings and lobby frames inside their own parcel.
export function storefront(t: Tower) {
  const floor = Math.min(0.5, t.height * 0.25)
  const wall = Math.min(t.width * 0.493, 1.325)
  const canopy = Math.min(1.411, wall + 0.144)
  const lintel = floor * 0.67
  const signHeight = floor * 0.207
  const signWidth = Math.min(t.width * 0.38, 0.88)
  return { floor, wall, canopy, lintel, signHeight, signWidth, threshold: floor * 0.115 }
}

type Front = 0 | 1
export function hasAwning(t: Tower, side: Front) {
  return side === 0 || (side === 1 && t.kind !== 'cash')
}

// Bronze jambs use the front awning footprint at every price.
function portalFrame(t: Tower, side: Front): Piece[] {
  if (t.luxury === undefined || t.kind === 'cash') return []
  const { wall, canopy, lintel, signHeight, signWidth, floor } = storefront(t)
  const yaw = (side * Math.PI) / 2
  const dx = Math.sin(yaw),
    dz = Math.cos(yaw)
  const depth = (wall + canopy) * 0.5
  return [0, -1, 1].map((s) => {
    const x = s * signWidth * 0.465
    const h = s ? lintel : Math.min(0.02, floor * 0.06)
    return {
      id: t.id,
      pos: [
        t.x * pitch + x * dz + depth * dx,
        (s ? 0 : lintel + signHeight) + h / 2,
        t.z * pitch - x * dx + depth * dz,
        s ? 0.034 * t.width : signWidth * 1.09,
        h,
        (canopy - wall) * 0.94,
      ],
      attr: [s ? portal : edge, 0, 0, 0],
      color: s ? brass : gold,
      stage: s ? 2 : 1,
      mount: 'base',
      rest: [floor, t.height],
      round: false,
      yaw,
    }
  })
}

export function building(
  t: Tower,
  selected: boolean,
  reverse: boolean,
  simple: boolean,
  pooled = false,
) {
  const parts: Piece[] = []
  const company = companyStructure(t)
  const identity = company && !pooled ? seedOf(t.id) : (t.seed ?? seedOf(t.id))
  const seed = identity % 1000
  const design = company?.form ?? buildingDesign(t)
  // Fit each workshop as a whole. Scaling the attachments with the shafts
  // keeps the edges of skylights, walkways and process pipes in contact.
  // The quadratic remapping is monotone, fixes both endpoints and applies
  // to intermediate floors only. Neither quote nor camera is an input.
  const fit = company?.form !== undefined && !(company.bespoke && design === '云计算中心')
  const parcelScale = fit ? 0.865 + (identity & 1023) * (0.135 / 1023) : 1
  const bias = fit ? (((identity >>> 10) & 1023) / 1023 - 0.5) * 0.53 : 0
  const glazingStyle = [glazing.lattice, glazing.ribbon, glazing.circuit, 3][(identity >>> 20) & 3]
  const levelAt = (y: number) => y + y * (1 - y) * bias
  const change = tintChange(t)
  const tint = tintFor(change, reverse)
  const strength = selected ? 1 : Math.min(1, 0.19 + Math.abs(change) * 0.23)
  const gain = 0.42 + strength * 0.61
  const led = { r: tint.r * gain, g: tint.g * gain, b: tint.b * gain }
  const style = (seedOf(t.sector) + (seed % 2)) % 4
  const floor = simple ? 0 : storefront(t).floor
  const rise = t.height - floor
  const step = Math.min(0.061, rise * 0.038)
  const mirror = seed % 2 ? 1 : -1
  const variant = Math.floor(seed / 7) % 4
  const drift = ((seed % 7) - 3) * 0.014
  const metal = { skin: solid, color: stone }
  const rail = { skin: solid, color: steel }
  const light = { skin: edge, color: led }
  const radial = { round: true }
  // Horizontal dimensions are fractions of parcel width. The podium and
  // decorative trims stay thin even on very tall assets.
  function add(y: number, h: number, w: number, d: number, opts: Finish) {
    const { x = 0, z = 0, yaw = 0, round = false, color = tint, skin = style } = opts
    const width = y + h <= floor + 1e-8 ? t.width : t.width * parcelScale
    const finish = fit && skin === 3 ? glazingStyle : skin
    parts.push({
      pos: [t.x * pitch + x * width, y + h / 2, t.z * pitch + z * width, w * width, h, d * width],
      attr: [
        finish + (round ? curveFlag : 0),
        skin === lobby ? lobbyVariant(t, design) : seed,
        strength,
        Number.isFinite(t.activity) ? Math.min(t.activity, 2.5) : 1,
      ],
      profile: opts.profile,
      ring: opts.ring,
      wing: opts.wing,
      paint: color === tint ? 'glass' : color === led ? 'strip' : undefined,
      stage: opts.stage,
      lift: opts.lift,
      mount: y + h <= floor + 1e-8 ? 'base' : y >= t.height - 1e-8 ? 'roof' : 'body',
      rest: [floor, t.height],
      color,
      round,
      yaw,
      id: t.id,
    })
    if (opts.leanX) parts[parts.length - 1].leanX = width * opts.leanX
    if (opts.exposedTop) parts[parts.length - 1].exposedTop = true
    if (opts.panel && !round && !opts.profile && (skin === solid || skin === surfaces.enamel))
      parts[parts.length - 1].panel = opts.panel
  }
  // Every occupied volume uses [0,1] above the podium. Keep silhouettes at
  // low detail, excluding the separate caps, machinery, louvers and lights.
  function volume(low: number, high: number, w: number, d: number, opts: Volume = {}) {
    const start = levelAt(low)
    const y = floor + start * rise,
      span = (levelAt(high) - start) * rise
    const cap = simple ? undefined : opts.cap
    const lip = cap === undefined ? 0 : Math.min(step, span * 0.32)
    add(y, span - lip, w, d, opts)
    if (cap !== undefined) {
      const { x, z, yaw, round } = opts
      const color =
        cap === coin || cap === vault
          ? gold
          : cap === solid
            ? steel
            : cap === vent
              ? stone
              : cap === garden
                ? leaf
                : led
      const [, , sx = 1, sz = 1] = opts.profile ?? []
      add(y + span - lip, lip, w * sx + 0.025, d * sz + 0.025, {
        x,
        z,
        yaw,
        round,
        skin: cap,
        ring: opts.ring,
        wing: opts.wing,
        color,
      })
    }
  }
  function belt(level: number, w: number, d: number, opts: Finish = light) {
    if (!simple) add(floor + levelAt(level) * rise - step / 2, step, w, d, opts)
  }
  function antenna(x: number, z: number, h = 0.48) {
    if (simple) return
    const m = Math.min(h, rise * 0.28)
    add(t.height, m * 0.89, 0.023, 0.023, { x, z, ...rail })
    add(t.height + m * 0.89, m * 0.11, 0.036, 0.036, {
      x,
      z,
      skin: edge,
      color: Math.abs(change) >= 3 || t.activity >= 2 ? rgb('#ff7358') : led,
    })
  }
  if (!simple) {
    const premium = (t.level ?? 0) >= 5
    const { wall, canopy, lintel, signHeight, signWidth, threshold } = storefront(t)
    const base = ((wall + 0.021) * 2) / t.width
    add(0, threshold, base, base, { skin: podium, color: stone, profile: taper(0.99) })
    add(threshold, floor * 0.88 - threshold, (wall * 2) / t.width, (wall * 2) / t.width, {
      skin: lobby,
    })
    const rim = Math.min(1.058, 2.9 / t.width)
    add(floor * 0.88, floor * 0.12, rim, rim, { skin: podium, color: premium ? bronze : stone })
    // A pair of entrance awnings, facing the two pedestrian approaches.
    for (const side of [0, 1] as const) {
      if (!hasAwning(t, side)) continue
      const offset = ((wall + canopy) * 0.5) / t.width
      const depth = (canopy - wall) / t.width
      const span = signWidth / t.width
      add(lintel, signHeight, side ? depth : span, side ? span : depth, {
        x: side ? offset : 0,
        z: side ? 0 : offset,
        skin: premium ? edge : solid,
        color: premium ? gold : nickel,
      })
    }
  }

  function shapeBuilder() {
    return {
      volume,
      belt,
      antenna,
      light,
      metal,
      rail,
      bronze,
      dark,
      leaf,
      pearl,
      surfaces,
      simple,
      mirror,
      variant,
      drift,
      taper,
      flare,
    }
  }
  // Old standalone model examples carry just a ticker. A fully qualified
  // listing goes through companyStructure and cannot claim these by name alone.
  const example = t.kind === 'stock' && !t.id.includes(':') ? t.symbol : undefined
  const form = company?.theme ?? (company?.plan ? { company: company.plan } : design)
  switch (form) {
    case '圆环研发楼': {
      // A seamless ring of glass wraps the recessed executive floor.
      const ring = example === 'AAPL'
      const drum = ring ? 0.855 : 0.721
      const ledge = ring ? 0.69 : 0.57
      volume(0, ledge, drum, drum, { ...radial, skin: 1, cap: edge })
      volume(ledge, 0.825, 0.653, 0.653, { ...radial, skin: 2 })
      volume(0.825, 0.871, 0.989, 0.989, {
        ...radial,
        profile: flare(0.69),
        ...rail,
        color: nickel,
      })
      volume(0.871, 0.969, 0.989, 0.989, { ...radial, skin: 3, cap: edge })
      volume(0.969, 1, 0.575, 0.575, { ...radial, skin: atrium, profile: taper(0.87) })
      belt(0.872, 1.016, 1.016, { ...radial, ...rail, color: pearl })
      belt(ledge, drum + 0.05, drum + 0.05, { ...radial, ...rail, color: nickel })
      if (!simple) {
        for (let i = 0; i < 3; i++)
          belt((i + 1) * ledge * 0.25, drum + 0.037, drum + 0.037, { ...radial, ...rail })
        for (let i = 0; i < 4; i++) {
          const a = i * Math.PI * 0.5
          volume(ledge, 0.853, 0.043, 0.043, {
            x: Math.sin(a) * 0.39,
            z: Math.cos(a) * 0.39,
            ...rail,
          })
        }
      }
      break
    }
    case '云计算中心': {
      // Each hall presents its service rack to a different street. Keep
      // the service gallery, vents and racks on the existing box budget.
      const interconnect = company?.bespoke && t.symbol === 'EQIX'
      const cloudGarden = company?.bespoke && t.symbol === 'MSFT'
      const start = interconnect ? 0.19 : cloudGarden ? 0.253 : 0.34
      const ends = interconnect
        ? [1, 0.944, 0.654, 0.582]
        : cloudGarden
          ? [1, 0.844, 0.707, 0.55]
          : [1, 0.91, 0.842, 0.713 + drift]
      volume(0, start, 0.963, 0.963, { skin: 3, cap: cloudGarden ? garden : edge })
      for (let i = 0; i < 4; i++) {
        const x = i % 2 ? 0.241 : -0.241,
          z = (i > 1 ? 0.241 : -0.241) + (interconnect ? 0.06 : 0)
        const end = ends[i]
        const wing: Wing | undefined = simple ? undefined : [1, x, z]
        volume(start, end, 0.407, interconnect ? (i > 1 ? 0.287 : 0.527) : 0.407, {
          x,
          z,
          wing,
          skin: i % 2 ? 1 : 2,
          cap: i === 0 ? solar : cloudGarden ? garden : edge,
        })
        if (!simple) {
          if (i > 0)
            volume(
              end,
              end + 0.043,
              cloudGarden ? 0.193 : 0.332,
              interconnect && i > 1 ? 0.257 : cloudGarden ? 0.193 : 0.332,
              {
                x,
                z,
                wing,
                skin: surfaces.cooler,
                color: steel,
              },
            )
          const side = i === 0 || i === 3
          const rx = side ? Math.sign(x) * 0.457 : x
          const rz = side ? z : Math.sign(z) * 0.457
          volume(start + 0.021, end - 0.039, interconnect && i === 3 ? 0.23 : 0.31, 0.036, {
            x: rx,
            z: rz,
            yaw: side ? Math.PI / 2 : 0,
            wing: [1, rx, rz],
            skin: surfaces.rack,
            color: pearl,
          })
        }
      }
      if (!simple)
        volume(interconnect ? 0.31 : 0.454, interconnect ? 0.406 : 0.587, 0.118, 0.887, {
          skin: atrium,
          color: pearl,
          wing: [1, 0, 0],
        })
      break
    }
    case '双塔传媒': {
      // Two elliptical newsrooms, a glazed sky lobby and a roof aerial.
      for (const i of [-1, 1]) {
        const x = i * 0.259,
          z = i * 0.064
        const end = i === mirror ? 1 : 0.808 + drift
        volume(0, end, 0.464, 0.781, { x, z, ...radial, skin: i === mirror ? 1 : 3, cap: edge })
        if (!simple) {
          for (const f of [0.68, 0.867]) belt(end * f, 0.495, 0.82, { x, z, ...radial, ...rail })
          volume(0.09, end * 0.94, 0.042, 0.038, { x, z: z + 0.389, ...light })
        }
      }
      volume(0.42, 0.495, 0.444, 0.39, { skin: 3, cap: solid })
      volume(0.66, 0.737, 0.644, 0.51, { skin: atrium, cap: edge })
      antenna(mirror * 0.259, mirror * 0.064, 0.51)
      break
    }
    case '影像中心': {
      volume(0, 0.719, 0.949, 0.824, { skin: 3, cap: edge })
      volume(0.719, 1, 0.68, 0.524, { z: -0.116, skin: 0, cap: solar })
      if (!simple) {
        for (const i of [-1, 1]) {
          volume(0.23, 0.61, 0.776, 0.034, { z: i * 0.422, skin: screen })
          volume(0.18, 0.687, 0.051, 0.916, { x: i * 0.422, ...rail })
          volume(0.719, 0.754, 0.196, 0.166, { x: i * 0.242, z: 0.272, skin: vent, color: nickel })
        }
        belt(0.17, 0.986, 0.894)
      }
      break
    }
    case '物流枢纽': {
      // Daylit distribution sheds with a rear dispatch tower.
      volume(0, 0.411, 0.968, 0.968, { skin: 3, cap: solid })
      volume(0.411, 1, 0.847, 0.344, { z: -0.29, skin: 1, cap: edge })
      for (const i of [-1, 0, 1]) {
        const x = i * 0.315
        volume(0.411, 0.514, 0.306, 0.562, { x, z: 0.174, profile: taper(0.23, 1), skin: atrium })
        if (!simple) {
          volume(0.012, 0.171, 0.238, 0.019, { x, z: 0.49, skin: vent, color: steel })
          volume(0.171, 0.191, 0.263, 0.065, { x, z: 0.493, ...metal, color: brass })
          volume(0.632, 0.94, 0.031, 0.049, { x, z: -0.108, ...light })
        }
      }
      break
    }
    case '酿造': {
      // Cellar, round fermentation hall and two copper hip roofs.
      volume(0, 0.277, 0.95, 0.918, { skin: 3, cap: solid })
      volume(0.277, 0.658, 0.751, 0.751, { ...radial, skin: 1, cap: edge })
      volume(0.658, 0.77, 0.994, 0.994, { profile: taper(0.49), ...metal, color: bronze })
      volume(0.77, 0.879, 0.488, 0.488, { skin: 0, cap: edge })
      volume(0.879, 0.971, 0.735, 0.735, { profile: taper(0.154), ...metal, color: brass })
      volume(0.971, 1, 0.113, 0.113, { ...radial, ...metal, color: gold })
      belt(0.658, 1.003, 1.003, { ...metal, color: dark })
      belt(0.879, 0.748, 0.748, { ...metal, color: dark })
      if (!simple)
        for (const i of [-1, 1])
          for (const j of [-1, 1]) {
            volume(0.277, 0.658, 0.047, 0.047, {
              x: i * 0.31,
              z: j * 0.31,
              ...metal,
              color: bronze,
            })
          }
      break
    }
    case '灌装': {
      // Three fluted, necked fermentation vessels on the bottling floor.
      volume(0, 0.27, 0.951, 0.944, { skin: 3, cap: solid })
      volume(0.27, 1, 0.933, 0.361, { z: -0.273, skin: 0, cap: edge })
      for (const i of [-1, 0, 1]) {
        const x = i * 0.311,
          z = 0.187,
          end = 0.567 + (i === 0 ? 0.097 : 0) + i * drift
        volume(0.27, end, 0.303, 0.466, { x, z, ...radial, skin: tank, color: nickel, cap: edge })
        if (!simple) {
          volume(end, end + 0.06, 0.303, 0.466, { x, z, ...radial, profile: taper(0.435), ...rail })
          volume(end + 0.06, end + 0.104, 0.132, 0.203, {
            x,
            z,
            ...radial,
            skin: vent,
            color: brass,
          })
        }
      }
      break
    }
    case '工程机械': {
      volume(0, 0.55, 0.949, 0.928, { skin: 2, cap: solid })
      volume(0.55, 1, 0.346, 0.864, { x: -0.269, skin: 1, cap: edge })
      for (const i of [-1, 0, 1]) {
        volume(0.55, 0.676, 0.535, 0.298, {
          x: 0.176,
          z: i * 0.31,
          profile: taper(1, 0.145),
          skin: atrium,
        })
        if (!simple)
          volume(0.053, 0.39, 0.037, 0.221, { x: 0.475, z: i * 0.31, skin: vent, color: nickel })
      }
      if (!simple) {
        for (const x of [-0.426, -0.138])
          volume(0.023, 0.99, 0.047, 0.052, { x, z: 0.454, ...metal, color: brass })
        volume(0.13, 0.167, 0.974, 0.956, { ...metal, color: brass })
        belt(0.444, 0.984, 0.965)
      }
      break
    }
    case '电池': {
      // A row of cylindrical storage cells under a shared busbar.
      volume(0, 0.166, 0.965, 0.96, { skin: 3, cap: edge })
      volume(0.166, 1, 0.31, 0.894, { x: -0.309, skin: 1, cap: solar })
      for (const i of [-1, 1])
        for (const j of [-1, 1]) {
          const x = 0.158 + i * 0.155,
            z = j * 0.221,
            end = i < 0 ? 0.833 : 0.646 + drift
          volume(0.166, end, 0.299, 0.404, {
            x,
            z,
            ...radial,
            skin: tank,
            color: i < 0 ? nickel : steel,
            cap: edge,
          })
          if (!simple)
            volume(end, end + 0.04, 0.137, 0.176, { x, z, ...radial, ...metal, color: brass })
        }
      if (!simple)
        for (const i of [-1, 1]) {
          const end = i < 0 ? 0.833 : 0.646 + drift
          volume(end + 0.035, end + 0.051, 0.082, 0.509, {
            x: 0.158 + i * 0.155,
            ...metal,
            color: bronze,
          })
        }
      break
    }
    case '结算中心': {
      volume(0, 0.56, 0.953, 0.916, { skin: 1, cap: solid })
      volume(0.56, 0.73, 0.917, 0.87, { profile: taper(0.75), skin: atrium, cap: edge })
      volume(0.73, 0.952, 0.68, 0.644, { skin: 1, cap: solid })
      volume(0.952, 1, 0.453, 0.446, { ...radial, ...metal, color: bronze, cap: vault })
      if (!simple)
        for (const i of [-2, -1, 0, 1, 2]) {
          volume(0, 0.54, 0.039, 0.053, { x: i * 0.2, z: 0.469, ...metal, color: bronze })
          volume(0, 0.54, 0.053, 0.039, { x: 0.485, z: i * 0.19, ...metal, color: bronze })
        }
      break
    }
    case '轨道交通': {
      // Daylit platforms, sheltered tracks and a dispatch core.
      volume(0, 0.386, 0.968, 0.96, { skin: 0, cap: solid })
      volume(0.386, 1, 0.327, 0.923, { x: -0.305, skin: 1, cap: edge })
      for (const x of [0.024, 0.328]) {
        volume(0.386, 0.51, 0.294, 0.932, { x, skin: 1, cap: edge })
        volume(0.51, 0.58, 0.294, 0.932, { x, skin: atrium, profile: taper(0.445, 1) })
        if (!simple) {
          volume(0.259, 0.49, 0.198, 0.062, { x, z: 0.465, ...metal, color: dark })
          for (const dx of [-0.074, 0.074])
            volume(0.248, 0.285, 0.033, 0.09, { x: x + dx, z: 0.468, ...rail })
          volume(0.476, 0.499, 0.242, 0.072, { x, z: 0.468, ...light })
        }
      }
      break
    }
    case '水电': {
      // Turbine hall behind a sloping intake and four parallel penstocks.
      volume(0, 1, 0.927, 0.357, { z: -0.287, skin: 1, cap: edge })
      volume(0, 0.697, 0.924, 0.548, { z: 0.16, skin: 0, profile: taper(1, 0.37), cap: solid })
      volume(0, 0.258, 0.979, 0.312, { z: 0.329, skin: 3, cap: solar })
      if (!simple)
        for (let i = 0; i < 4; i++) {
          const x = (i - 1.5) * 0.218
          volume(0.261, 0.619, 0.127, 0.328, { x, z: 0.211, profile: taper(1, 0.468), ...rail })
          volume(0.697, 0.742, 0.153, 0.153, { x, z: 0.155, skin: vent, color: nickel })
        }
      break
    }
    case '信息技术': {
      // A recessed light channel separates the service blade from the core.
      const blade = example === 'AVGO' || (example !== 'NVDA' && seed % 3 === 1)
      const side = blade ? 0.63 : 0.88
      const x = blade ? -0.15 * mirror : 0
      volume(0, 0.94, side, 0.86, { x, skin: 1, cap: edge })
      if (blade) {
        volume(0, 0.7 + drift, 0.255, 0.76, { x: 0.328 * mirror, z: 0.07, skin: 2, cap: edge })
        if (!simple)
          for (const z of [-0.128, 0.223]) {
            volume(0.7 + drift, 0.731 + drift, 0.169, 0.159, {
              x: 0.328 * mirror,
              z,
              skin: vent,
              color: steel,
            })
          }
      }
      volume(0.94, 1, side * 0.978, 0.846, {
        x,
        ...metal,
        color: dark,
        profile: taper(0.842),
        cap: chip,
      })
      if (!simple) {
        for (const sign of [-1, 1]) {
          volume(0.1, 0.92, 0.032, 0.055, { x: x + sign * side * 0.365, z: 0.444, ...light })
          volume(0.24, 0.7, 0.055, 0.045, { x: x + sign * side * 0.5, z: -0.17, ...rail })
        }
        belt(0.74, side + 0.015, 0.88, { x, ...metal, color: dark })
      }
      antenna(x - side * 0.325, -0.28)
      if (example === 'NVDA' && !simple)
        for (const i of [-1, 1])
          volume(0.16, 0.79, 0.071, 0.261, {
            x: i * 0.454,
            z: 0.145,
            skin: 1,
            profile: taper(0.43, 1),
            cap: edge,
          })
      break
    }
    case '通信服务':
      volume(0, 0.58, 0.824, 0.824, { ...radial, skin: 1, profile: taper(0.639), cap: edge })
      volume(0.58, 0.97, 0.42, 0.42, { ...radial, skin: 2, cap: solid })
      volume(0.635, 0.69, 0.95, 0.95, { ...radial, ...rail, profile: flare(0.455) })
      volume(0.69, 0.81 + drift, 0.95, 0.95, { ...radial, skin: 3, cap: edge })
      volume(0.88, 0.93, 0.65, 0.65, { ...radial, ...metal, cap: edge })
      volume(0.97, 1, 0.26, 0.26, { ...radial, ...rail })
      belt(0.69, 0.98, 0.98, { ...radial, ...rail })
      antenna(0, 0, 0.55)
      break
    case '互联网':
    case '指数基金': {
      const data = design !== '指数基金'
      const family = data ? undefined : fundFamily(t)
      if (family) {
        fundShape(family, shapeBuilder())
        break
      }
      const curved = variant === 1
      for (const sign of [-1, 1]) {
        const end = sign === mirror ? 1 : (data ? 0.82 : 0.7) + drift
        const x = sign * (data ? 0.31 : 0.257)
        const z = sign * 0.045
        const w = data ? 0.31 : 0.421
        const wing: Wing | undefined = data || simple ? undefined : [1, x, z]
        volume(0, end, w, 0.85, {
          x,
          z,
          round: curved,
          wing,
          skin: data ? 3 : 2,
          cap: edge,
        })
        if (!simple) {
          volume(0.03, end - 0.055, 0.032, 0.083, {
            wing,
            x: x + sign * w * 0.5,
            z,
            ...metal,
          })
          if (data) {
            volume(end * 0.12, end * 0.94, 0.038, 0.046, { x, z: z + 0.425, ...light })
          } else {
            for (const f of [0.273, 0.85])
              belt(f * end, w + 0.032, 0.889, { x, z, wing, round: curved, ...rail })
          }
        }
      }
      for (const y of data ? [0.26, 0.51, 0.71] : variant === 3 ? [0.27, 0.56] : [0.48]) {
        volume(y, y + 0.056, 0.38, data ? 0.48 : 0.71, {
          skin: data ? atrium : solid,
          wing: data || simple ? undefined : [1, 0, 0],
          color: data ? steel : bronze,
          cap: edge,
        })
      }
      break
    }
    case '金融': {
      // Receding limestone setbacks with fluted vertical piers.
      const shoulder = 0.53 + drift
      const crown = [0.918, 0.86, 0.898, 0.803][variant]
      const round = variant === 1 || variant === 3
      volume(0, shoulder, 0.94, 0.9, { skin: 1, cap: solid })
      volume(shoulder, 0.73, 0.76, 0.73, { skin: 1, cap: edge })
      volume(0.73, crown, 0.633, 0.618, { round, skin: 0, cap: solid })
      volume(crown, 1, 0.532, 0.515, {
        round,
        ...metal,
        color: variant === 2 ? nickel : bronze,
        profile: taper([0.48, 0.758, 0.31, 0.168][variant]),
        cap: round ? vault : coin,
      })
      antenna(0, 0, 0.436)
      if (!simple) {
        for (const x of [-0.36, -0.13, 0.13, 0.36]) {
          volume(0, shoulder - 0.012, 0.039, 0.036, { x, z: 0.452, ...rail })
          volume(0, shoulder - 0.012, 0.036, 0.039, { x: 0.472, z: x, ...rail })
        }
        belt(0.745, 0.661, 0.643, { round, ...metal, color: bronze })
      }
      break
    }
    case '保险':
      volume(0, 0.9, 0.72, 0.78, { ...radial, skin: 0 })
      for (const sign of [-1, 1]) {
        volume(0, 0.91, 0.146, 0.58, { x: sign * 0.367, skin: 1, cap: solid })
      }
      volume(0.9, 0.96, 0.99, 0.84, { ...radial, profile: flare(0.84), skin: 3, cap: edge })
      volume(0.96, 1, 0.786, 0.658, { ...radial, skin: atrium, profile: taper(0.48) })
      for (const f of [0.33, 0.68]) belt(f, 0.754, 0.817, { ...radial, ...rail })
      if (!simple)
        for (const sign of [-1, 1]) {
          volume(0.08, 0.884, 0.052, 0.044, { x: sign * 0.371, z: 0.289, ...rail })
          volume(0.08, 0.884, 0.038, 0.032, { x: sign * 0.447, z: 0.118, ...light })
        }
      break
    case '医疗健康': {
      const wing = 0.66 + drift
      volume(0, wing, 0.97, 0.44, { skin: 3, cap: solid })
      volume(0, 0.92, 0.48, 0.97, { skin: 0, cap: edge })
      volume(0.92, 1, 0.67, 0.67, { ...radial, ...rail, profile: flare(0.8), cap: clinic })
      if (!simple) {
        for (const sign of [-1, 1]) {
          volume(0.08, wing - 0.03, 0.054, 0.46, { x: 0.42 * sign, ...metal, color: pearl })
          for (const z of [-0.105, 0.105])
            volume(wing, wing + 0.039, 0.142, 0.142, {
              x: 0.367 * sign,
              z,
              skin: vent,
              color: steel,
            })
          volume(0.08, 0.88, 0.05, 0.04, { x: 0.175 * sign, z: 0.49, ...metal, color: pearl })
        }
      }
      break
    }
    case '能源':
      // Process tower, catwalks and two lower, banded storage vessels.
      volume(0, 1, 0.49, 0.49, {
        x: -0.18,
        z: -0.2,
        round: variant !== 3,
        skin: 2,
        cap: variant === 0 ? solar : edge,
      })
      for (const sign of [-1, 1]) {
        const x = sign * 0.246,
          z = sign === 1 ? 0.075 : 0.264,
          end = sign === 1 ? 0.637 + drift : 0.381 + variant * 0.089
        const diameter = sign === 1 ? 0.486 : 0.42
        volume(0, end, diameter, diameter, {
          x,
          z,
          round: true,
          skin: tank,
          color: steel,
          cap: edge,
        })
        if (!simple) {
          volume(end, end + 0.052, diameter, diameter, {
            x,
            z,
            ...radial,
            ...rail,
            profile: taper(0.398),
          })
          volume(end + 0.052, end + 0.094, 0.15, 0.15, {
            x,
            z,
            ...radial,
            skin: vent,
            color: steel,
          })
          volume(end + 0.066, end + 0.081, 0.037, z + 0.2, {
            x,
            z: (z - 0.2) / 2,
            ...metal,
            color: brass,
          })
          volume(0, end + 0.081, 0.049, 0.049, { x, z: -0.2, ...metal, color: brass })
        }
      }
      for (const y of [0.48, 0.74, 0.91])
        belt(y, 0.55, 0.55, { x: -0.18, z: -0.2, round: variant !== 3, ...rail })
      if (!simple) {
        volume(0, 0.91, 0.06, 0.06, { x: 0.11, z: -0.33, ...metal, color: bronze })
        volume(0.884, 0.908, 0.192, 0.041, { x: 0.038, z: -0.326, ...metal, color: brass })
      }
      break
    case '工业':
      volume(0, 0.61, 0.94, 0.94, { skin: 2, cap: solid })
      for (const i of [-1, 0, 1])
        volume(0.61, 0.704, 0.295, 0.521, {
          x: i * 0.309,
          z: 0.176,
          skin: atrium,
          profile: taper(0.17, 1),
        })
      for (const i of [-1, 1]) {
        const x = 0.219 * i,
          end = i === mirror ? 1 : 0.89
        volume(0.61, end, 0.212, 0.212, {
          x,
          z: -0.263,
          ...radial,
          skin: chimney,
          color: nickel,
          profile: taper(0.653),
          cap: basin,
        })
        if (!simple) volume(0.61, 0.668, 0.31, 0.319, { x, z: -0.263, ...metal })
        belt(end - 0.048, 0.176, 0.176, { x, z: -0.263, ...radial, ...rail })
      }
      break
    case '公用事业':
      volume(0, 1, 0.37, 0.93, { x: -0.275 * mirror, skin: 1, cap: variant === 1 ? edge : solar })
      for (const z of [-0.24, 0.24]) {
        const end = z < 0 ? 0.87 : 0.513 + variant * 0.113 + drift
        const neck = end * 0.709
        // Matching cross-sections close the cooling tower's waist.
        const shell = { x: 0.212 * mirror, z, ...radial, skin: tank, color: nickel }
        volume(0, neck, 0.471, 0.471, { ...shell, profile: taper(0.632) })
        volume(neck, end, 0.388, 0.388, {
          ...shell,
          profile: flare((0.632 * 0.471) / 0.388),
          cap: basin,
        })
        belt(end * 0.094, 0.468, 0.468, { ...shell, ...metal })
        belt(end * 0.934, 0.383, 0.383, { ...shell, ...light })
      }
      break
    case '原材料':
      for (let i = 0; i < 4; i++) {
        const side = 0.79 - i * 0.095
        const levels = [0, 0.4, 0.67, 0.86, 1]
        volume(levels[i], levels[i + 1], side, side, {
          yaw: i % 2 ? Math.PI / 4 : 0,
          skin: 2,
          profile: i % 2 ? taper(0.79) : flare(0.88),
          cap: i % 2 ? coin : edge,
        })
      }
      break
    case '房地产': {
      const round = variant === 3
      const wing = 0.59 + drift * 2.51
      const main = { x: -0.15 * mirror, round }
      volume(0, 1, 0.58, 0.85, { ...main, skin: 0, cap: edge })
      volume(0, wing, 0.27, 0.78, { x: 0.288 * mirror, z: 0.075, skin: 1, cap: solid })
      if (!simple) {
        for (let i = 1; i <= 5; i++) belt(i * 0.177, 0.65, 0.935, { ...main, ...rail })
        volume(wing, wing + 0.03, 0.23, 0.69, {
          x: 0.288 * mirror,
          z: 0.075,
          color: leaf,
          skin: garden,
        })
        for (const y of [0.162, 0.348])
          volume(y, y + 0.044, 0.294, 0.827, { x: 0.288 * mirror, z: 0.065, ...rail })
      }
      break
    }
    case '新能源':
      for (const i of [-1, 0, 1]) {
        const end = i === -mirror ? 1 : i === 0 ? 0.76 : 0.5
        volume(0, end, 0.292, 0.885, { x: i * 0.326, skin: 1, cap: solar })
        belt(end - 0.08, 0.3, 0.902, { x: i * 0.326, ...light })
      }
      break
    case '汽车':
      volume(0, 0.796 + drift * 2, 0.97, 0.73, { ...radial, skin: 3, cap: edge })
      volume(0.796 + drift * 2, 0.946, 0.86, 0.56, { ...radial, skin: 1, cap: solid })
      volume(0.946, 1, 0.809, 0.488, { ...radial, skin: atrium, profile: taper(0.713) })
      for (const y of [0.29, 0.35, 0.692 + drift]) belt(y, 1.02, 0.79, { ...radial, ...rail })
      if (!simple) {
        volume(0.1, 0.935, 0.16, 0.69, { x: -0.18, skin: 1, cap: edge })
        volume(0.072, 0.81, 0.046, 0.103, { x: 0.476, z: 0.04, ...light })
      }
      break
    case '必选消费':
      volume(0, 0.53 + drift * 2, 0.96, 0.94, { skin: 3, cap: edge })
      volume(0.53 + drift * 2, 1, 0.87, 0.63, {
        z: -0.122,
        skin: 0,
        cap: example === 'WMT' ? solar : solid,
        profile: variant === 2 ? taper(0.737) : undefined,
      })
      if (!simple) {
        for (const i of [-1, 0, 1])
          volume(0.53 + drift * 2, 0.593 + drift * 2, 0.196, 0.15, {
            x: i * 0.254,
            z: 0.33,
            skin: vent,
            color: nickel,
          })
        belt(0.21, 1.01, 0.97, { ...metal, color: bronze })
      }
      break
    case '可选消费':
      volume(0, 0.44, 0.915, 0.95, { skin: 3, cap: edge })
      volume(0.44, 0.82, 0.76, 0.71, { x: 0.061, skin: 0, cap: solid })
      volume(0.82, 0.934, 0.62, 0.62, { x: 0.061, round: variant < 2, skin: 1, cap: edge })
      volume(0.934, 1, 0.561, 0.561, {
        x: 0.061,
        round: variant < 2,
        skin: atrium,
        profile: taper(variant === 3 ? 0.235 : 0.538),
      })
      for (const y of [0.24, 0.31, 0.38])
        belt(y, 0.978, 1.02, { ...metal, color: y === 0.31 ? bronze : steel })
      break
    case '消费':
      volume(0, 0.68, 0.78, 0.78, { ...radial, skin: 1, cap: solid })
      volume(0.68, 1, 0.955, 0.955, { ...radial, skin: 3, cap: edge })
      for (const y of [0.28, 0.54]) belt(y, 0.93, 0.93, { ...radial, ...light })
      break
    case '主流资产':
      volume(0, 0.72, 0.91, 0.91, { ...radial, skin: 1, cap: edge })
      volume(0.72, 0.91, 0.77, 0.77, { ...radial, skin: 3, cap: edge })
      volume(0.91, 1, 0.719, 0.719, {
        ...radial,
        skin: tank,
        color: bronze,
        profile: flare(0.864),
        cap: vault,
      })
      for (const y of [0.18, 0.64, 0.68])
        belt(y, 0.958, 0.958, { ...radial, ...metal, color: bronze })
      if (!simple)
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3
          volume(0.18, 0.64, 0.028, 0.028, {
            x: 0.451 * Math.sin(a),
            z: 0.451 * Math.cos(a),
            ...metal,
            color: bronze,
          })
        }
      break
    case '以太':
      for (const sign of [-1, 1]) {
        volume(0, 0.69, 0.28, 0.28, { x: sign * 0.316, yaw: Math.PI / 4, skin: 1, cap: solid })
      }
      volume(0, 0.545, 0.627, 0.627, { yaw: Math.PI / 4, skin: 1, cap: edge })
      volume(0.545, 0.776, 0.746, 0.746, {
        yaw: Math.PI / 4,
        skin: 3,
        profile: flare(0.822),
        cap: edge,
      })
      volume(0.776, 1, 0.746, 0.746, {
        yaw: Math.PI / 4,
        skin: atrium,
        profile: taper(0.047),
        cap: edge,
      })
      break
    case '索拉纳':
    case '智能合约': {
      const sol = design === '索拉纳'
      for (let i = 0; i < 3; i++) {
        const d = i - 1
        volume(i / 3, (i + 1) / 3, sol ? 0.782 : 0.714, sol ? 0.82 : 0.714, {
          x: sol ? 0.115 * (i === 1 ? -1 : 1) : 0,
          yaw: sol ? -0.095 : d * mirror * (0.372 + drift),
          skin: sol ? 3 : 2,
          profile: sol ? flare(0.867, 1) : undefined,
          cap: edge,
        })
      }
      break
    }
    case '去中心化金融':
      volume(0, 1, 0.548, 0.548, { ...radial, skin: 1, cap: coin })
      for (let i = 0; i < 3; i++) {
        const y = 0.26 * i + 0.173,
          width = 0.965 - i * 0.066
        volume(y, y + 0.134, width, width, { ...radial, skin: 3, cap: edge })
      }
      break
    case '支付网络':
      for (const sign of [-1, 1]) {
        volume(0, sign === mirror ? 1 : 0.79 + drift, 0.471, 0.82, {
          x: sign * 0.231,
          z: sign * 0.082,
          ...radial,
          skin: 1,
          cap: edge,
        })
      }
      for (const y of [0.18, 0.64])
        volume(y, y + 0.079, 0.984, 0.89, { ...radial, skin: 3, cap: edge })
      break
    case '扩容网络':
      for (let i = 0; i < 3; i++) {
        const w = 0.536 + 0.19 * i
        volume(i / 3, (i + 1) / 3, w, 0.68 + i * 0.086, {
          x: (i - 2) * 0.073 * mirror,
          skin: 3,
          cap: edge,
        })
      }
      break
    case '跨链网络':
      for (const sign of [-1, 1]) {
        volume(0, 1, 0.271, 0.74, { x: sign * 0.327, skin: 1, cap: edge })
      }
      volume(0.704, 0.89, 0.429, 0.597, { skin: 3, cap: edge })
      if (!simple) volume(0.232, 0.292, 0.444, 0.286, { ...metal, color: bronze })
      break
    case '域名解析塔': {
      // A single address trunk forks at the transfer floor. Keep the
      // apertures between the three terminals open even in distant views.
      const rear = -0.156
      const start = parts.length
      const first = t.symbol === 'ENS' ? -1 : 1
      const arm: Volume = { ...rail, wing: [1, 0, 0] }
      if (!simple)
        volume(0, 0.138, 0.73, 0.73, {
          ...radial,
          skin: 3,
          cap: solid,
          profile: taper(0.77),
        })
      volume(simple ? 0 : 0.138, simple ? 0.556 : 0.476, 0.49, 0.49, {
        ...radial,
        skin: 2,
        profile: taper(0.74),
      })
      if (!simple) {
        volume(0.476, 0.556, 0.62, 0.62, {
          ...radial,
          ...metal,
          profile: flare(0.58),
          cap: edge,
        })
      }
      volume(0.556, 0.636, 0.93, 0.256, { ...arm, z: rear })
      volume(0.556, 0.636, 0.258, 0.49, { ...arm, z: 0.217 })
      if (!simple) {
        const route = { skin: edge, color: rgb('#67edff'), wing: [1, 0, 0] as const }
        volume(0.636, 0.656, 0.408, 0.043, { ...route, z: rear })
        volume(0.636, 0.656, 0.043, 0.336, { ...route, z: 0.0335 })
        volume(0.636, 0.7, 0.148, 0.148, {
          z: rear,
          ...radial,
          ...metal,
          color: gold,
          wing: [1, 0, 0],
        })
      }
      for (const i of [-1, 1, 0]) {
        const x = i * 0.312
        const z = i ? rear : 0.316
        const end = !i ? 0.836 : i === first ? 1 : 0.919
        const wing: Wing = [2, x, z]
        const lip = simple ? end : end - 0.058
        volume(0.636, lip, 0.305, 0.305, {
          x,
          z,
          wing,
          ...radial,
          skin: 1,
          profile: flare(0.74),
        })
        if (!simple)
          volume(lip, end, 0.334, 0.334, {
            x,
            z,
            wing,
            ...radial,
            ...metal,
            color: bronze,
            cap: edge,
          })
      }
      // Even a thin terminal cap or optical link has a real top face,
      // unlike a band wrapping an uninterrupted office tower.
      if (!simple) for (let i = start; i < parts.length; i++) parts[i].exposedTop = true
      break
    }
    case '链上数据':
      for (const i of [-1, 0, 1]) {
        const end = i === mirror ? 1 : i === 0 ? 0.703 : 0.42 + drift
        volume(0, end, 0.24, 0.62, { x: i * 0.331, z: -i * mirror * 0.103, skin: 2, cap: edge })
      }
      break
    case '分布式存储':
      volume(0, 1, 0.74, 0.74, { ...radial, skin: 3, cap: edge })
      for (let i = 0; i < 4; i++) {
        const y = 0.049 + i * 0.244
        volume(y, y + 0.157, 0.924, 0.924, {
          ...radial,
          skin: i === 3 ? 1 : tank,
          color: i === 3 ? tint : stone,
          cap: edge,
        })
      }
      break
    case '智能计算':
      volume(0, 1, 0.667, 0.703, { skin: 2, cap: chip })
      for (const sign of [-1, 1]) {
        volume(0, 0.82, 0.136, 0.797, { x: sign * 0.387, skin: 1, cap: edge })
        if (!simple)
          for (let i = 0; i < 3; i++) {
            volume(0.11, 0.738, 0.052, 0.078, { x: sign * 0.466, z: (i - 1) * 0.212, ...rail })
          }
      }
      break
    case '社区代币':
      volume(0, 1, 0.52, 0.52, { ...radial, skin: 0, cap: edge })
      for (let i = 0; i < 4; i++) {
        const x = (i % 2 ? 1 : -1) * 0.268,
          z = (i < 2 ? 1 : -1) * 0.268
        volume(0, 0.42 + ((seed + i) % 4) * 0.121, 0.371, 0.371, {
          x,
          z,
          ...radial,
          skin: 3,
          cap: solid,
        })
      }
      break
    case '游戏世界':
      volume(0, 0.737, 0.846, 0.846, { skin: 0, cap: edge })
      for (const x of [-0.345, 0.345])
        for (const z of [-0.345, 0.345]) {
          volume(0.69, 1, 0.247, 0.247, { x, z, skin: 2, cap: edge })
        }
      break
    case '现金':
    case '稳定币': {
      const cash = t.kind === 'cash'
      volume(0, 0.85, 0.828, 0.828, { ...radial, skin: 1, color: cash ? gold : tint })
      volume(0.85, 0.936, 0.983, 0.983, {
        ...radial,
        ...metal,
        color: cash ? bronze : steel,
        cap: edge,
      })
      volume(0.936, 1, 0.701, 0.701, { ...radial, ...metal, color: dark, cap: vault })
      if (!simple) {
        const count = cash ? 12 : 4
        for (let i = 0; i < count; i++) {
          const a = (i * 2 * Math.PI) / count + Math.PI / 4
          const w = cash ? 0.047 : 0.102
          volume(0, 0.85, w, w, {
            x: 0.438 * Math.sin(a),
            z: 0.438 * Math.cos(a),
            ...metal,
            color: cash ? bronze : steel,
          })
        }
      }
      break
    }
    default:
      if (typeof form === 'string') industryShape(form, shapeBuilder())
      else if ('company' in form) companyShape(form.company, shapeBuilder())
      else stockShape(form, shapeBuilder())
  }
  if (!simple && t.luxury !== undefined && t.kind !== 'cash') {
    // Keep the lobby and structural awning in every state.
    // The extra frame is anchored at the edges of the original canopy.
    parts.push(...portalFrame(t, 0), ...portalFrame(t, 1))
    const studio = company?.bespoke && t.symbol === 'MSFT' && !company.plan ? 'MSFT' : company?.plan
    if (companyGrowth(studio, shapeBuilder())) return parts

    // These shafts start at the occupied floor. All four stay strictly
    // below the measured peak and co-move with the main structure. Keep
    // them off the centreline so light wells and skybridges stay open.
    for (const i of [-1, 1]) {
      volume(0, 0.218, 0.251, 0.18, {
        x: i * 0.381,
        z: -i * 0.417,
        skin: glazing.ribbon,
        stage: 2,
        wing: [1, i * 0.381, -i * 0.417],
      })
      volume(0, i < 0 ? 0.616 : 0.479, 0.179, 0.248, {
        x: i * 0.418,
        z: i * 0.382,
        skin: glazing.lattice,
        stage: 5,
        profile: taper(0.744, 0.806),
        wing: [1, i * 0.418, i * 0.382],
      })
    }

    // Plant one terrace and a lookout on the largest structural roof.
    // An annular building has only a narrow strip of roof to build on.
    const roof = parts
      .filter((p) => !p.stage && Math.abs(p.pos[1] + p.pos[4] / 2 - t.height) < 0.00001)
      .sort((a, b) => b.pos[3] * b.pos[5] - a.pos[3] * a.pos[5])[0]
    if (roof) {
      const {
        pos: [x, , z, w, , d],
        yaw,
        profile,
        round,
        ring,
      } = roof
      const width = t.width * parcelScale
      const span = Math.min(w * (profile?.[2] ?? 1), d * (profile?.[3] ?? 1)) / width
      const pad = ring ? span * (1 - courtyardRatio) * 0.442 : span * 0.698
      const balcony = (offset: number, side = 0) => ({
        x: (x - t.x * pitch) / width + offset * Math.cos(yaw) + side * Math.sin(yaw),
        z: (z - t.z * pitch) / width - offset * Math.sin(yaw) + side * Math.cos(yaw),
        yaw,
      })
      const shift = ring ? span * (1 + courtyardRatio) * 0.25 : 0
      const shoulder = { ...balcony(shift), round: round && !ring }
      add(t.height, 0.066, pad, pad, { ...shoulder, skin: garden, color: leaf, stage: 3 })
      // The two corner gardens rise on opposite sides of the courtyard.
      for (const i of [-1, 1]) {
        const pos = ring ? balcony(-0.9 * shift, i * span * 0.151) : balcony(i * span * 0.418)
        add(t.height, 0.118, span * 0.111, span * (ring ? 0.188 : 0.256), {
          ...pos,
          skin: garden,
          color: leaf,
          stage: 3,
        })
      }
      add(t.height + 0.066, 0.171, pad * 0.527, pad * 0.527, {
        ...shoulder,
        skin: atrium,
        color: pearl,
        profile: taper(0.766),
        stage: 4,
      })
      add(t.height + 0.237, 0.04, pad * 0.469, pad * 0.469, {
        ...shoulder,
        skin: edge,
        color: gold,
        stage: 4,
        lift: 0.171,
      })
    }
  }
  return parts
}
