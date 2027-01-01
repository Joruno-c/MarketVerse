import type { Piece } from './architecture'

// Budget the pixel buffer, in addition to the number of detached surfaces.
// A 500-company scene often has more than 150 different plans visible at
// once. An insertion-order pool of 96 would recreate every tile on a pan.
const maxPixels = (12 * 1024 * 1024) / 4
export class MiniatureCache<T> {
  private readonly tiles = new Map<string, { tile: T; pixels: number }>()
  private capacity = 96
  private used = 0

  get pixels() {
    return this.used
  }
  get size() {
    return this.tiles.size
  }

  district(enabled: boolean) {
    this.capacity = enabled ? 512 : 96
    this.fit(0, 0)
  }
  get(key: string) {
    const entry = this.tiles.get(key)
    if (entry) {
      this.tiles.delete(key)
      this.tiles.set(key, entry)
    }
    return entry?.tile
  }
  set(key: string, tile: T, pixels: number) {
    const old = this.tiles.get(key)
    if (old) {
      this.tiles.delete(key)
      this.used -= old.pixels
    }
    if (!Number.isSafeInteger(pixels) || pixels < 1 || pixels > maxPixels) return
    this.fit(1, pixels)
    this.tiles.set(key, { tile, pixels })
    this.used += pixels
  }
  clear() {
    this.tiles.clear()
    this.used = 0
  }
  private fit(count: number, pixels: number) {
    while (this.tiles.size + count > this.capacity || this.used + pixels > maxPixels) {
      const [key, entry] = this.tiles.entries().next().value!
      this.tiles.delete(key)
      this.used -= entry.pixels
    }
  }
}

// The miniature is two world units wide and uses 16 pixels per unit.
// Transform each prism's centre into its local axes. Its farthest corner
// lies at the half-extents added *away* from the origin. The same bound
// covers tapered floors, rotated wings and inscribed circular sections.
export function miniatureBounds(parts: readonly Piece[], size: number) {
  let squared = 0,
    extension = 0
  for (const piece of parts) {
    const [x, y, z, w, h, d] = piece.pos
    const c = Math.cos(piece.yaw),
      s = Math.sin(piece.yaw)
    const profile = piece.profile
    const a =
      Math.abs(c * x - s * z) +
      0.5 * Math.abs(piece.leanX ?? 0) +
      0.5 * w * (profile ? Math.max(profile[0], profile[2]) : 1)
    const b = Math.abs(s * x + c * z) + 0.5 * d * (profile ? Math.max(profile[1], profile[3]) : 1)
    squared = Math.max(squared, a * a + b * b)
    extension = Math.max(extension, 0.5 * h - y, y + 0.5 * h - size)
  }
  const radius = Math.sqrt(squared)
  // For a fixed tilt, both ground and roof are inset by the same amount.
  // Keep whole texels, with a two-pixel gutter for outlines and filtering.
  const padding = Math.min(28, Math.ceil((radius + extension) * 16) + 2)
  return { radius, side: padding * 2 }
}
