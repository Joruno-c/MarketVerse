import { seedOf } from './layout'

// Empty lots have no issuer or quote. A family controls the local footprint,
// height and the top two ratios of the one-prism distant silhouette.
const families = [
  { kind: 'row', width: 0.94, depth: 0.75, rise: 0.79, topX: 0.76, topZ: 0.91 },
  { kind: 'court', width: 0.97, depth: 0.92, rise: 0.91, topX: 1, topZ: 1 },
  { kind: 'market', width: 0.96, depth: 0.84, rise: 0.61, topX: 0.91, topZ: 0.53 },
  { kind: 'terrace', width: 0.87, depth: 0.91, rise: 1, topX: 0.96, topZ: 0.57 },
  { kind: 'corner', width: 0.93, depth: 0.9, rise: 0.96, topX: 0.65, topZ: 1 },
  { kind: 'hall', width: 0.9, depth: 0.71, rise: 0.84, topX: 0.89, topZ: 0.86 },
] as const
const axes = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
] as const

// Mix high and low bits so adjacent addresses needn't share the same
// orientation, roof and window spacing. Group finishes in three-block runs.
export function sceneryLot(x: number, z: number, personal: boolean, seed = seedOf(x + '/' + z)) {
  const mix = Math.imul(seed ^ (seed >>> 16), 0x7feb352d)
  const n = (mix ^ (mix >>> 15)) >>> 0
  // Neighbours have a different phase on both street axes, even when
  // the hash happens to choose the same member of each family pair.
  const phase = (((x - z) % 3) + 3) % 3
  const family = families[phase + 3 * ((n >>> 6) & 1)]
  const turn = (n >>> 12) & 3
  const block = Math.floor(x / 3) * 5 + Math.floor(z / 3) * 7
  const color = (((block + ((n >>> 16) % 3)) % 6) + 6) % 6
  const width = 1.92 + ((n >>> 10) & 63) * 0.012
  const level = ((n >>> 20) & 255) / 255
  // Keep the first seven streets below two units. A taller peripheral
  // skyline never depends on prices, occupied neighbours or camera yaw.
  const ring = Math.max(0, Math.max(Math.abs(x), Math.abs(z)) - 3)
  const outer = Math.min(1, ring * 0.2)
  const height =
    family.rise * (1.05 + level * 0.91 + outer * (0.38 + level) * (personal ? 0.74 : 2.46))
  return { family, turn, axes: axes[turn], color, width, height, seed: n }
}
export type SceneryLot = ReturnType<typeof sceneryLot>
