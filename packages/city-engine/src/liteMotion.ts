import type { CityProps } from './City'

// Use CSS pixels for framing and hit-testing. Only the backing store changes
// when a gesture ends. Keep a small, stable budget for the selected company
// even as its price changes, without resampling on every quote.
export function drawingScale(
  p: Pick<
    CityProps,
    | 'high'
    | 'adaptive'
    | 'soloPortrait'
    | 'focusSelected'
    | 'ensureFirstPaint'
    | 'photo'
    | 'capture'
  >,
  count: number,
  quick: boolean,
  pixels: number,
  density: number,
) {
  if (p.soloPortrait && !quick && count === 1) return Math.min(density || 1, 1.6)
  if (p.high) return Math.min(density || 1, 1.4)
  if (
    quick ||
    !p.adaptive ||
    !p.focusSelected ||
    !p.ensureFirstPaint ||
    p.photo ||
    p.capture ||
    !count ||
    count > 96
  )
    return 0.7
  return Math.max(0.7, Math.min(density || 1, 1.25, Math.sqrt(350000 / Math.max(1, pixels))))
}

// Use the time between frames as well as JavaScript time. Canvas can defer
// rasterisation until after requestAnimationFrame returns. Timings that
// straddle a pause, camera stop or photo must never lower the next frame.
const limits = [980, 794, 608, 432]
export class MotionBudget {
  private level = 0
  private slow = 0
  private fast = 0
  private recent: number[] = []
  private severe = 0
  get width() {
    return limits[this.level]
  }
  get economy() {
    return this.level > 0
  }
  // Full districts can have hundreds of distinct company silhouettes.
  // A normal neighbourhood never uses the last, emergency-only level.
  movingWidth(district: boolean, high = false) {
    return Math.max(this.width, !district ? 608 : high ? 520 : 432)
  }
  sample(continuous: boolean, interval: number, work: number, district = false) {
    if (!district && this.level > 2) this.level = 2
    if (!continuous || !district || this.level !== 2) {
      this.recent.length = 0
      this.severe = 0
    }
    if (!continuous) {
      this.slow = this.fast = this.severe = 0
      return
    }
    this.slow =
      work > 23 || interval >= 30 ? Math.min(4, this.slow + 1) : Math.max(0, this.slow - 1)
    // Four expensive frames out of six catch alternating bursts while
    // preserving detail after an isolated slow frame or a pointer pause.
    if (district && this.level === 2) {
      const missed = Number(interval >= 46 || work >= 40)
      this.recent.push(missed)
      this.severe += missed
      if (this.recent.length > 6) this.severe -= this.recent.shift()!
    }
    this.fast = work < 7 && interval < 19 ? this.fast + 1 : 0
    if (this.severe >= 4) {
      this.level = 3
      this.slow = this.severe = 0
    } else if (this.slow >= 4 && this.level < 2) {
      this.level++
      this.slow = 0
    } else if (this.fast >= 70) {
      this.level = Math.max(0, this.level - 1)
      this.slow = this.fast = this.severe = 0
    }
  }
}

export type MiniView = { cos: number; sin: number; up: number; run: number }

// The roof and ground centres follow the current view exactly. Bound the
// projected displacement of footprint corners relative to those centres.
// Compare against the last raster, not the last frame, so small steps add up.
export function reuseMiniature(
  old: MiniView,
  next: MiniView,
  half: number,
  aspect: number,
  district = false,
) {
  if (old.cos === next.cos && old.sin === next.sin && old.up === next.up) return true
  if (half > (district ? 32 : 17) || half <= 0 || old.run <= 0) return false
  const x = old.cos - next.cos,
    z = old.sin - next.sin
  // Scaling a cached image to the new projected height also scales its
  // roof depth. Account for this when the camera tilt changes.
  const ratio = (old.up * next.run) / old.run
  const u = (ratio * old.sin - next.up * next.sin) * aspect
  const v = (ratio * old.cos - next.up * next.cos) * aspect
  // The two rows of the screen-space error are (x, -z) and (u, v).
  // A corner can't move by both rows' separate maxima at once unless
  // they are parallel. Require I - half² M Mᵀ to be positive definite:
  // this bounds *every* direction within the same radius by < 1 pixel.
  const r2 = half * half
  const marginX = 1 - (x * x + z * z) * r2
  if (marginX <= 0) return false
  const cross = (x * u - z * v) * r2
  return marginX * (1 - (u * u + v * v) * r2) > cross * cross
}

// A distant tile is valid over a short arc around the view it represents.
// While orbiting place a new raster slightly inside that arc instead of
// touching the trailing edge. Check each candidate with the same subpixel
// bound used by reuse, even if the user reverses direction on the next frame.
export function orbitSample(
  old: MiniView | undefined,
  view: MiniView,
  half: number,
  aspect: number,
  phase: number,
  district = false,
): MiniView {
  if (!old || half <= 0 || half > (district ? 32 : 17) || view.run <= 0) return view
  const yaw = Math.atan2(
    view.sin * old.cos - view.cos * old.sin,
    view.cos * old.cos + view.sin * old.sin,
  )
  const tilt = Math.atan2(
    view.up * old.run - view.run * old.up,
    view.run * old.run + view.up * old.up,
  )
  const distance = Math.hypot(yaw, (tilt * aspect) / view.run) * half
  if (!distance || distance > 2.5) return view
  const lead = district
    ? Math.min(8, (0.72 + phase * 0.255) / distance)
    : Math.min(2.75, (0.56 + phase * 0.35) / distance)
  const a = Math.atan2(view.sin, view.cos) + yaw * lead
  const b = Math.atan2(view.up, view.run) + tilt * lead
  if (b < 0.18 || b > 1.38) return view
  const sample = { sin: Math.sin(a), cos: Math.cos(a), run: Math.cos(b), up: Math.sin(b) }
  return reuseMiniature(sample, view, half, aspect, district) ? sample : view
}
