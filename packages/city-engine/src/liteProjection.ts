import { facadeHit } from './liteFacades'
import { portraitProjection, streetOffset } from './landmarkView'
import type { Piece } from './architecture'
import { pitch, type Tower } from './layout'
import type { CityProps } from './City'
import type { GroundFrame } from './liteGround'

export type Point = { x: number; y: number; depth: number }
export interface Aerial extends GroundFrame {
  sin: number
  cos: number
  up: number
  run: number
  unproject: (u: number, v: number) => { x: number; z: number }
  quick: boolean
  orbiting?: boolean
  districtMotion?: boolean
}
export type Eye = { yaw: number; tilt: number; zoom: number; x: number; y: number; z: number }
export const home = (): Eye => ({ yaw: 0.607, tilt: 0.65, zoom: 1, x: 0, y: 2.8, z: 0 })
export const radiusFor = (p: CityProps) =>
  Math.max(
    8,
    ...(p.construction?.sites ?? p.towers).map((t) => 2 + Math.max(Math.abs(t.x), Math.abs(t.z))),
  )
export function projection(
  w: number,
  h: number,
  p: CityProps,
  eye: Eye,
  quick = false,
  cssWidth = w,
): Aerial {
  const sin = Math.sin(eye.yaw),
    cos = Math.cos(eye.yaw),
    up = Math.sin(eye.tilt),
    run = Math.cos(eye.tilt)
  const panel = p.panel && !p.photo
  const narrow = cssWidth <= 800
  const study = p.showGrowth && p.towers.length === 4
  const pad = panel && !narrow ? Math.min(w * 0.36, (325 * w) / cssWidth) : 0
  const usable = panel && narrow ? h * 0.67 : h
  const compactCap = p.capView && (h * cssWidth) / w < 500
  const marketSpan = p.study || (p.capView ? (compactCap ? 34 : 26) : 25)
  const slot = portraitProjection(p.soloPortrait ?? p.deskFrame, w, h)
  const scale =
    eye.zoom *
    (slot?.baseline ??
      Math.min(
        (w - pad) / (p.study ? 6.5 : study ? 14 : 18),
        usable / (study ? (p.plain ? 13.9 : 18.3) : p.personal ? 20.2 : marketSpan),
      ))
  const cx = slot?.cx ?? (w - pad) * 0.5,
    cy = slot
      ? slot.cy
      : p.construction
        ? h * (narrow ? 0.415 : 0.464)
        : study && narrow
          ? h * 0.433
          : p.capView && !panel
            ? usable * (0.5 + streetOffset((h * cssWidth) / w))
            : usable * (compactCap ? 0.59 : p.capView ? 0.56 : 0.51)
  const { x: fx, y: fy, z: fz } = eye
  const project = (x: number, y: number, z: number) => {
    const a = x - fx,
      b = z - fz,
      dx = cos * a - sin * b,
      dz = sin * a + cos * b
    return {
      x: cx + dx * scale,
      y: cy + (up * dz - run * (y - fy)) * scale,
      depth: dz * run + (y - fy) * up,
    }
  }
  const unproject = (x: number, y: number) => {
    const dx = (x - cx) / scale,
      dz = ((y - cy) / scale - fy * run) / up
    return { x: (cos * dx + sin * dz + fx) / pitch, z: (cos * dz - sin * dx + fz) / pitch }
  }
  return {
    p,
    w,
    h,
    scale,
    sin,
    cos,
    up,
    run,
    project,
    unproject,
    radius: radiusFor(p) * pitch,
    quick,
  }
}
export interface Visible {
  t: Tower
  base: Point
  roof: Point
  half: number
  view: Aerial
  parts?: Piece[]
  miniatureCount?: number
}
export function visible(f: Aerial) {
  const out: Visible[] = []
  for (const t of f.p.towers) {
    const base = f.project(t.x * pitch, 0, t.z * pitch),
      half = t.width * f.scale * 0.72
    if (base.x + half < 0 || base.x - half > f.w || base.y + half < 0) continue
    const roof = f.project(t.x * pitch, t.height, t.z * pitch)
    if (roof.y - half > f.h) continue
    out.push({ t, base, roof, half, view: f })
  }
  return out.sort((a, b) => a.base.depth - b.base.depth)
}
export function hit(rows: Visible[], x: number, y: number) {
  const props = rows[0]?.view.p
  if (props?.focusSelected) {
    const focused = rows.find((row) => row.t.id === props.selected)
    if (focused && facadeHit(focused, x, y)) return focused.t
  }
  for (let i = rows.length - 1; i >= 0; i--) {
    const row = rows[i]
    if (props.focusSelected && row.t.id === props.selected) continue
    if (facadeHit(row, x, y)) return row.t
  }
}
