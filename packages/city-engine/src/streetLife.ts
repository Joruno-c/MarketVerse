import type { Market } from '@marketverse/shared'
import type { Prop } from './landmark'
import { pitch, seedOf } from './layout'
import { sunX, sunZ } from './sunlight'

export type District = Market | 'empire'

// Snapshot identities (and user city IDs) aren't market names. Use the
// neutral city palette for these scenes in both the WebGL and Canvas paths.
export function districtFor(scene: string, personal = false): District {
  if (!personal && (scene === 'US' || scene === 'HK' || scene === 'CN' || scene === 'CRYPTO'))
    return scene
  return 'empire'
}
export const roadY = -0.06
export const lampOffset = 1.52
export const treeOffset = 1.508
const lamps = {
  lantern: { kind: 'lantern', head: lampOffset, y: 0.5, bloom: 1, tint: 0xff6024 },
  violet: { kind: 'violet', head: lampOffset, y: 0.48, bloom: 0.96, tint: 0x9c4dff },
  arm: { kind: 'arm', head: 1.79, y: 0.412, bloom: 0.59, tint: 0xffaf54 },
} as const
export const cornerLamp = (theme: District) =>
  theme === 'CN' ? lamps.lantern : theme === 'CRYPTO' ? lamps.violet : lamps.arm
export const fixtureRadius = (high: boolean) => (high ? 6 : 3)
export type Objects = { fixtures: Prop[]; leaves: Prop[]; spots: Prop[] }
export type Rng = () => number

// A stream belongs to one physical feature, so changing a nearby holding,
// zoom level, lighting or park cannot roll the traffic or trees again.
export function stream(name: string, i = 0, j = 0): Rng {
  let n = seedOf(name + '/' + i + '/' + j)
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0
    return n / 4294967296
  }
}

const canopy = [0x558a61, 0x92ad66, 0x528470, 0x6a9955, 0xb59543]
const canopyNight = [0x226253, 0x388364, 0x245655, 0x477854, 0xa47a43]

export function tree(
  layers: Objects,
  random: Rng,
  x: number,
  z: number,
  size: number,
  day: boolean,
  clustered: boolean,
  ground = 0,
  clearance = 0,
) {
  const { leaves, fixtures, spots } = layers
  const species = Math.floor(random() * 4.26)
  const palette = day ? canopy : canopyNight
  const width = size * (0.72 + random() * 0.35)
  const h = size * (1 + random() * 0.56)
  const trunk = Math.min(0.064, size * 0.115)
  const trunkHeight = size * 0.74 + clearance
  fixtures.push([x, ground + trunkHeight / 2, z, trunk, trunkHeight, trunk, 0x574538])
  const base = ground + clearance
  if (clearance && ground === 0) {
    // Flush tree well within the existing blocked trunk footprint.
    const metal = day ? 0x4c6271 : 0x344e66
    fixtures.push(
      [x, ground + 0.004, z, 0.111, 0.008, 0.111, metal],
      [x, ground + 0.009, z, 0.091, 0.004, 0.091, 0x222e36],
    )
    if (clustered) {
      for (const side of [-1, 1]) {
        fixtures.push(
          [x + side * 0.025, ground + 0.012, z, 0.006, 0.004, 0.085, metal],
          [
            x + side * size * 0.103,
            base + size * 0.65,
            z,
            trunk * 0.56,
            size * 0.392,
            trunk * 0.56,
            0x684c35,
            -side * 0.54,
          ],
        )
      }
    }
  }
  leaves.push([x, base + size, z, width, h, width, palette[species]])
  if (clustered) {
    const sign = random() < 0.5 ? -1 : 1
    leaves.push(
      [
        x + sign * width * 0.29,
        base + size * 0.84,
        z + width * 0.23,
        width * 0.78,
        h * 0.74,
        width * 0.74,
        palette[species === 4 ? 1 : 0],
      ],
      [
        x - sign * width * 0.28,
        base + size * 0.83,
        z - width * 0.25,
        width * 0.79,
        h * 0.72,
        width * 0.77,
        palette[species === 4 ? 4 : 2],
      ],
    )
  }
  if (day) {
    // Use the world sun even on a quarter-turned garden. The crown's
    // centre, not the height of the soil beneath it, sets the offset.
    const rise = size + clearance
    spots.push([
      x + rise * sunX,
      ground + 0.005,
      z - rise * sunZ,
      width * 1.99,
      1,
      width * 2.32,
      0x14263b,
    ])
  }
}

export function walker(layers: Objects, x: number, z: number, y: number, coat: number) {
  layers.fixtures.push(
    [x, y + 0.106, z, 0.05, 0.064, 0.034, coat],
    [x, y + 0.152, z, 0.033, 0.033, 0.032, 0xefb88c],
    [x, y + 0.17, z, 0.036, 0.012, 0.037, 0x493235],
  )
  for (const side of [-1, 1])
    layers.fixtures.push(
      [x + side * 0.013, y + 0.042, z, 0.019, 0.08, 0.018, 0x192638],
      [x + side * 0.013, y + 0.006, z, 0.021, 0.012, 0.027, 0x101828],
      [x + side * 0.031, y + 0.105, z, 0.015, 0.054, 0.014, coat, side * 0.21],
    )
}

export type Traffic = {
  center: number
  offset: number
  direction: number
  kind: 'car' | 'taxi' | 'bus'
}

// The two street axes use the same road coordinate conventions as paintParcel.
// center is the signed resting position of a car at a red light.
export function vehicle(
  i: number,
  j: number,
  alongX: boolean,
  district: District,
): Traffic | undefined {
  const random = stream(alongX ? 'east-west' : 'north-south', i, j)
  if (random() > (district === 'empire' ? 0.91 : 0.82)) return
  const direction = random() < 0.5 ? -1 : 1
  const mix = random()
  const kind = mix < 0.12 ? 'bus' : mix < 0.33 ? 'taxi' : 'car'
  const lane = kind === 'bus' || random() < 0.5 ? 0.395 : 0.157
  const offset = lane * direction * (alongX ? 1 : -1) * (district === 'HK' ? -1 : 1)
  const center = direction * (1.18 - (kind === 'bus' ? 0.365 : 0.17) - random() * 0.147)
  return { center, offset, direction, kind }
}

export function streetCorner(
  layers: Objects,
  i: number,
  j: number,
  _radius: number,
  theme: District,
  day: boolean,
  detail: boolean,
) {
  const { fixtures, spots } = layers
  const lamp = cornerLamp(theme)
  const x = i * pitch,
    z = j * pitch
  for (const side of [-1, 1]) {
    const p = side * lampOffset
    if (lamp.kind === 'lantern') {
      fixtures.push(
        [x + p, 0.25, z + p, 0.04, 0.5, 0.04, 0x944b34],
        [x + p, 0.49, z + p, 0.17, 0.19, 0.17, 0xff4536],
        [x + p, 0.59, z + p, 0.2, 0.045, 0.2, 0xffc968],
        [x + p, 0.398, z + p, 0.15, 0.037, 0.15, 0xffd876],
      )
    } else if (lamp.kind === 'violet') {
      fixtures.push(
        [x + p, 0.23, z + p, 0.074, 0.46, 0.074, 0x996fff],
        [x + p, 0.47, z + p, 0.086, 0.11, 0.086, 0x8df8ff],
      )
    } else {
      const warm = day ? 0xf0eee2 : 0xffdd9e
      const iron = day ? 0x5b697c : 0x526880
      const head = z + side * lamp.head
      fixtures.push(
        [x + p, 0.227, z + p, 0.022, 0.454, 0.022, iron],
        [x + p, 0.444, z + side * 1.657, 0.025, 0.021, 0.298, iron],
        [x + p, 0.423, head, 0.084, 0.024, 0.136, warm],
      )
      if (detail) {
        fixtures.push(
          [x + p, 0.038, z + p, 0.041, 0.076, 0.041, iron],
          [x + p, 0.081, z + p, 0.038, 0.012, 0.038, 0xb2bcc9],
          [x + p, 0.105, z + p, 0.027, 0.01, 0.027, 0xfed473],
          [x + p, 0.446, head, 0.098, 0.022, 0.153, 0x34465b],
          [x + p, 0.458, head, 0.071, 0.01, 0.131, iron],
          [x + p, 0.412, head, 0.066, 0.011, 0.122, day ? 0xffffff : 0xfff9db],
        )
      }
    }
    if (!day)
      spots.push([x + p, lamp.y, z + side * lamp.head, lamp.bloom, 1, lamp.bloom, lamp.tint])
    tree(
      layers,
      stream('corner' + side, i, j),
      x + side * treeOffset,
      z - side * treeOffset,
      0.264,
      day,
      detail && side === 1,
      0,
      0.121,
    )
    if (detail) {
      const random = stream('trees' + side, i, j)
      tree(layers, random, x - side * 0.72, z + side * treeOffset, 0.232, day, true, 0, 0.126)
      tree(layers, random, x + side * treeOffset, z - side * 0.71, 0.225, day, true, 0, 0.126)
    }
  }
}
