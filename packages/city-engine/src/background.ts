import { surfaces, type Color, type Piece, type Profile } from './architecture'
import { pitch, seedOf, type Grid } from './layout'
import { sceneryLot, type SceneryLot } from './scenery'

// Stone, brick and slate finishes, deliberately separate from price colours.
const walls: Color[] = [
  { r: 0.46, g: 0.54, b: 0.65 },
  { r: 0.48, g: 0.59, b: 0.58 },
  { r: 0.65, g: 0.61, b: 0.52 },
  { r: 0.63, g: 0.48, b: 0.42 },
  { r: 0.55, g: 0.5, b: 0.56 },
  { r: 0.35, g: 0.48, b: 0.59 },
]
const clay = { r: 0.55, g: 0.32, b: 0.24 },
  zinc = { r: 0.34, g: 0.46, b: 0.52 },
  leaf = { r: 0.23, g: 0.42, b: 0.32 }
const { podium, garden, vent, atrium, solid } = surfaces

// One static box batch. Local coordinates are fractions of each lot's
// width or height; the quay and surrounding pavements are never occupied.
export function addScenery(out: Piece[], i: number, j: number, lot: SceneryLot, simple: boolean) {
  const { family, width, height, turn, seed, color } = lot
  const [c, s] = lot.axes
  const style = (seed >>> 8) & 3
  const wall = walls[color]
  function block(
    bottom: number,
    top: number,
    w: number,
    d: number,
    x = 0,
    z = 0,
    skin = style,
    tint = wall,
    profile?: Profile,
  ) {
    out.push({
      pos: [
        i * pitch + (c * x - s * z) * width,
        (top + bottom) * height * 0.5,
        j * pitch + (s * x + c * z) * width,
        w * width,
        (top - bottom) * height,
        d * width,
      ],
      color: tint,
      attr: [skin, (seed >>> 12) % 1021, -1, 0],
      yaw: (-turn * Math.PI) / 2,
      round: false,
      profile,
    })
  }
  if (simple) {
    block(0, 1, family.width, family.depth, 0, 0, style, wall, [1, 1, family.topX, family.topZ])
    return
  }
  switch (family.kind) {
    case 'row': {
      // Three attached houses with separate ridges and unequal depths.
      for (const k of [-1, 0, 1]) {
        const peak = k === 0 ? 1 : k < 0 ? 0.87 : 0.92
        const depth = k === 0 ? 0.78 : 0.69
        block(0, peak - 0.22, 0.302, depth, k * 0.315, 0, 0)
        block(
          peak - 0.22,
          peak,
          0.312,
          depth + 0.04,
          k * 0.315,
          0,
          podium,
          color % 3 === 1 ? zinc : clay,
          [1, 1, 0.057, 0.98],
        )
      }
      break
    }
    case 'court':
      // Connect two unequal wings around an open planted courtyard.
      block(0, 1, 0.956, 0.27, 0, -0.323)
      for (const side of [-1, 1])
        block(0, side < 0 ? 0.76 : 0.88, 0.256, 0.625, side * 0.35, 0.129, 1)
      block(0, 0.045, 0.4, 0.52, 0, 0.103, garden, leaf)
      block(0.045, 0.11, 0.3, 0.09, 0, 0.078, solid, zinc)
      break
    case 'market':
      block(0, 0.677, 0.94, 0.81, 0, 0, 3)
      for (const side of [-1, 1])
        block(0.677, 1, 0.45, 0.845, side * 0.231, 0, atrium, zinc, [1, 1, 0.26, 0.994])
      break
    case 'terrace':
      // Each planter occupies only the exposed part of its terrace.
      block(0, 0.39, 0.87, 0.91, 0, 0, 2)
      block(0.39, 0.72, 0.84, 0.673, 0, -0.107, 2)
      block(0.72, 1, 0.815, 0.432, 0, -0.219, 2)
      block(0.39, 0.443, 0.777, 0.136, 0, 0.349, garden, leaf)
      block(0.72, 0.773, 0.755, 0.136, 0, 0.114, garden, leaf)
      break
    case 'corner':
      block(0, 1, 0.422, 0.9, -0.243, 0, 1)
      block(0, 0.6, 0.485, 0.382, 0.216, 0.258, 3)
      block(0.6, 0.68, 0.215, 0.207, 0.204, 0.259, vent, zinc)
      block(0, 0.06, 0.422, 0.35, 0.186, -0.196, garden, leaf)
      break
    case 'hall':
      block(0, 0.46, 0.852, 0.658, 0, 0, 3)
      block(0.46, 0.525, 0.962, 0.793, 0, 0, solid, zinc)
      block(0.525, 0.92, 0.653, 0.573, -0.095, -0.025, 1)
      block(0.92, 1, 0.426, 0.201, -0.098, -0.043, atrium, zinc, [1, 1, 0.93, 0.6])
  }
}

export function scenery(
  plots: Grid[],
  radius: number,
  personal: boolean,
  high: boolean,
  harbor: boolean,
) {
  const taken = new Set(plots.map((t) => t.x + ',' + t.z))
  const parks: Grid[] = [],
    parts: Piece[] = []
  for (let x = -radius; x <= radius; x++)
    for (let z = -radius; z <= radius; z++) {
      if ((harbor && x === 1) || taken.has(x + ',' + z)) continue
      const seed = seedOf(x + '/' + z)
      if (
        (personal && Math.max(Math.abs(x), Math.abs(z)) <= 2) ||
        seed % 6 === 0 ||
        (x === -1 && z === -2) ||
        (x === 0 && z === -3)
      ) {
        parks.push({ x, z })
        continue
      }
      addScenery(
        parts,
        x,
        z,
        sceneryLot(x, z, personal, seed),
        !high || Math.abs(x) + Math.abs(z) > 9,
      )
    }
  return { parks, parts }
}
