import { actorReach, entranceReach, signalScale } from './liteGround'
import type { Aerial } from './liteProjection'
import { activityCell, nextSignalChange } from './routes'
import { roadY } from './streetLife'

// An empty frame alone is insufficient. A route could enter the viewport
// on the very next frame, including from an adjacent, unreported plot.
export function canRest(f: Aerial) {
  const { p } = f
  if (
    f.quick ||
    p.photo ||
    p.capture ||
    p.benchmark ||
    p.construction ||
    p.dividend ||
    p.overlay?.volatility !== undefined ||
    p.weather === 'rain' ||
    p.weather === 'snow'
  )
    return false

  // Include cars, pedestrians at every road elevation and entrance activity.
  // Under an orthographic camera the extrema occur at corners.
  // admits() only consults floor/ceil cells. Unknown plots can have traffic,
  // so require explicit zero activity throughout this whole rectangle.
  const pad = Math.max(entranceReach, actorReach + Math.abs(roadY)) * f.scale
  const corners = [
    f.unproject(-pad, -pad),
    f.unproject(f.w + pad, -pad),
    f.unproject(-pad, f.h + pad),
    f.unproject(f.w + pad, f.h + pad),
  ]
  const x0 = Math.floor(Math.min(...corners.map((c) => c.x)))
  const x1 = Math.ceil(Math.max(...corners.map((c) => c.x)))
  const z0 = Math.floor(Math.min(...corners.map((c) => c.z)))
  const z1 = Math.ceil(Math.max(...corners.map((c) => c.z)))
  const count = (x1 - x0 + 1) * (z1 - z0 + 1)
  if (count > p.towers.length) return false
  const occupied = new Set<number>()
  for (const { x, z, busy } of p.towers) {
    if (x < x0 || x > x1 || z < z0 || z > z1) continue
    if (busy !== 0 || !Number.isInteger(x) || !Number.isInteger(z)) return false
    occupied.add(activityCell(x, z))
  }
  return occupied.size === count
}

// Only the city clock advances while a still view is visible. Keep the
// missed wall time separate from camera and quote interpolation intervals.
export class RestClock {
  private since?: number
  private alarm?: ReturnType<typeof setTimeout>

  wait(frameTime: number, seconds: number, scale: number, redraw: () => void) {
    this.cancel()
    this.since = frameTime
    if (scale > signalScale) {
      const due = frameTime + nextSignalChange(seconds) * 1000
      this.alarm = setTimeout(redraw, Math.max(0, Math.ceil(due - performance.now())))
    }
  }

  resume() {
    if (this.since === undefined) return
    const now = performance.now()
    const seconds = Math.max(0, now - this.since) * 0.001
    this.cancel()
    return { now, seconds }
  }

  cancel() {
    if (this.alarm !== undefined) clearTimeout(this.alarm)
    this.alarm = undefined
    this.since = undefined
  }
}
