import { building, storefront } from './architecture'
import type { Tower } from './layout'

// Use (+X,-Z) on the ground. The sun azimuth agrees with the key light
// on the glass. Limit the length so even the penumbra fits in the four
// neighbouring texels already read by the road shader.
export const sunX = 0.239
export const sunZ = 0.478 * Math.sqrt(0.75)
export const maxRise = 11.55
export const sunRange = [2, 12, 4.5, 6.5] as const

export type Shadow = { base: number; rise: number; east: number; north: number }
type Support = { level: number; x: number; z: number }

function supports(t: Tower) {
  // Extract the positive extents of the two ends of each structural
  // volume. Offsets, setbacks, rotations and elliptical sections survive
  // this reduction; small rooftop accessories do not cast separate shadows.
  const ends: Support[] = []
  const template = { ...t, x: 0, z: 0, width: 1, height: 1 }
  for (const piece of building(template, false, false, true)) {
    const {
      pos: [x, y, z, w, h, d],
      round,
      yaw,
      profile,
    } = piece
    const c = Math.abs(Math.cos(yaw)),
      s = Math.abs(Math.sin(yaw))
    for (let k = 0; k < 2; k++) {
      const u = w * 0.5 * (profile?.[k * 2] ?? 1)
      const v = d * 0.5 * (profile?.[k * 2 + 1] ?? 1)
      ends.push({
        level: y + h * (k - 0.5),
        x: x + (round ? Math.hypot(c * u, s * v) : c * u + s * v),
        z: -z + (round ? Math.hypot(s * u, c * v) : s * u + c * v),
      })
    }
  }
  // Higher and wider at both axes means this end can never be outermost.
  return ends.filter(
    (p, i) =>
      !ends.some(
        (q, j) =>
          i !== j &&
          q.level >= p.level &&
          q.x >= p.x &&
          q.z >= p.z &&
          (j < i || q.level > p.level || q.x > p.x || q.z > p.z),
      ),
  )
}

function sameDesign(a: Tower, b: Tower) {
  return (
    a === b ||
    (a.symbol === b.symbol &&
      a.kind === b.kind &&
      a.sector === b.sector &&
      a.industry === b.industry &&
      a.siteStudy === b.siteStudy &&
      a.market === b.market &&
      a.seed === b.seed)
  )
}

// Scoped to a terrain atlas or a WebGL lighting field. Retargeting a quote
// creates a new Tower object, so cache by asset and topology, not object.
export class SolarProfiles {
  private entries = new Map<string, { tower: Tower; ends: Support[] }>()
  read(t: Tower): Shadow {
    let cached = this.entries.get(t.id)
    if (!cached || !sameDesign(cached.tower, t)) {
      if (this.entries.size >= 640) this.entries.delete(this.entries.keys().next().value!)
      cached = { tower: t, ends: supports(t) }
      this.entries.set(t.id, cached)
    }
    const { floor, wall } = storefront(t)
    const base = wall + 0.021
    const rise = Math.min(maxRise, t.height)
    let east = base + 0.014 + sunX * floor
    let north = base + 0.014 + sunZ * floor
    for (const edge of cached.ends) {
      const height = floor + edge.level * (rise - floor)
      east = Math.max(east, edge.x * t.width + sunX * height)
      north = Math.max(north, edge.z * t.width + sunZ * height)
    }
    return {
      base,
      rise,
      east: Math.min(base + sunX * rise, east),
      north: Math.min(base + sunZ * rise, north),
    }
  }
}

// Solar occupancy uses all four bytes in daylight. At night the last
// two bytes return to their original job of storing canopy and activity.
export function encodeShadow(bytes: Uint8Array, offset: number, box: Shadow) {
  bytes[offset] = Math.round((box.base * 255) / sunRange[0])
  bytes[offset + 1] = Math.round((box.rise * 255) / sunRange[1])
  bytes[offset + 2] = Math.round((box.east * 255) / sunRange[2])
  bytes[offset + 3] = Math.round((box.north * 255) / sunRange[3])
}
