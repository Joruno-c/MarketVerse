import type { CityProps } from './City'
import { hit, type Aerial, type Eye, type Visible, home } from './liteProjection'
import { pitch, type Grid } from './layout'
import { bindCameraKeys } from './cameraKeys'
import { landmarkView, landmarkZoomLimit, streetFocus } from './landmarkView'

export type Lot = Grid & { valid: boolean }
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))
export const zoom = (n: number) => clamp(n, 0.14, landmarkZoomLimit)
export function startView(p: CityProps) {
  const eye = home()
  if (p.showGrowth && p.towers.length === 4)
    Object.assign(eye, { yaw: 0.39, x: -pitch * 0.5, z: -pitch * 0.5, y: p.plain ? 2.6 : 4 })
  else eye.y = p.construction ? 3.45 : 3.86
  if (!p.personal && p.towers.length > 140 && !p.benchmark && !p.showGrowth) eye.zoom = 0.64
  if (p.study) eye.y = (p.study - 3) * 0.45
  return eye
}
export function command(eye: Eye, next: CityProps, last?: CityProps) {
  const shift =
    last?.scene !== next.scene ||
    last?.personal !== next.personal ||
    (next.showGrowth && (last?.towers.length === 4) !== (next.towers.length === 4))
  if (shift) Object.assign(eye, startView(next))
  const action = next.cameraAction !== last?.cameraAction ? next.cameraAction?.action : undefined
  if (action === 'reset' || (action && next.cameraAction?.modelView === 'reset'))
    Object.assign(eye, startView(next))
  if (action === 'rotate') eye.yaw += Math.PI / 4
  if (action === 'in' || action === 'out')
    eye.zoom = zoom(eye.zoom * (action === 'in' ? 1.28 : 1 / 1.28))
  const focus =
    next.follow !== last?.follow
      ? next.follow
      : action === 'focus' || action === 'inspect'
        ? next.towers.find((t) => t.id === next.selected)
        : undefined
  if (!focus) return
  eye.x = focus.x * pitch
  eye.y = Math.max(1.2, focus.height * 0.42)
  eye.z = focus.z * pitch
  if (
    (next.towers.length === 1 &&
      ((action === 'inspect' && next.capView) || (action === 'focus' && next.soloPortrait))) ||
    (action === 'focus' && next.deskFrame)
  ) {
    const portrait = next.deskFrame
      ? streetFocus(focus.height)
      : landmarkView(focus.height, !!next.soloPortrait)
    eye.y = portrait.aim
    eye.tilt = portrait.tilt
    eye.zoom = portrait.zoom
  } else if (action === 'inspect') {
    eye.tilt = 1.226
    eye.zoom = 1.78
  }
}

export class Navigation {
  eye = home()
  view?: Aerial
  rows: Visible[] = []
  drop?: Lot
  movingUntil = 0
  private pendingMotion = false
  orbiting = false
  // A queued pointer change must get a moving frame even when the browser
  // stalls longer than the settling delay. Never extend that delay on idle.
  consumeMotion(now: number) {
    const active = this.pendingMotion || now < this.movingUntil
    this.pendingMotion = false
    return active
  }
  bind(canvas: HTMLCanvasElement, state: () => CityProps, redraw: () => void) {
    const touches = new Map<number, { x: number; y: number }>()
    const gesture = () => {
      const [a, b] = [...touches.values()]
      if (a && b) return Math.hypot(a.x - b.x, a.y - b.y)
    }
    let start:
      { id?: string; p: number; x: number; y: number; pan: boolean; moved: boolean } | undefined
    const toLocal = (e: PointerEvent) => {
      const bounds = canvas.getBoundingClientRect()
      return {
        x: ((e.clientX - bounds.left) * canvas.width) / bounds.width,
        y: ((e.clientY - bounds.top) * canvas.height) / bounds.height,
      }
    }
    const down = (e: PointerEvent) => {
      const p = state()
      p.onTowerHover?.()
      if (!this.view || e.button > 2) return
      canvas.setPointerCapture(e.pointerId)
      const xy = toLocal(e)
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
      const id =
        p.photo || e.button !== 0 || e.shiftKey ? undefined : hit(this.rows, xy.x, xy.y)?.id
      if (touches.size === 1)
        start = {
          id,
          p: e.pointerId,
          x: e.clientX,
          y: e.clientY,
          pan: e.button !== 0 || (e.pointerType !== 'touch' && !e.shiftKey && !(id && p.onMove)),
          moved: false,
        }
      else {
        start = undefined
        this.drop = undefined
      }
    }
    const motion = (orbiting = false) => {
      this.orbiting = orbiting
      this.pendingMotion = true
      this.movingUntil = performance.now() + 140
      redraw()
    }
    const pan = (dx: number, dy: number) => {
      const f = this.view
      if (!f || !canvas.clientWidth || !canvas.clientHeight) return
      const eye = this.eye
      const limit = f.radius - pitch
      const du = (dx * canvas.width) / (canvas.clientWidth * f.scale),
        dv = (dy * canvas.height) / (canvas.clientHeight * f.scale * f.up)
      eye.x = clamp(eye.x + du * f.cos + dv * f.sin, -limit, limit)
      eye.z = clamp(eye.z - du * f.sin + dv * f.cos, -limit, limit)
      motion()
    }
    const unbind = bindCameraKeys(canvas, (dx, dy) => {
      if (!touches.size) pan(dx, dy)
    })
    const move = (e: PointerEvent) => {
      const f = this.view,
        p = state()
      if (!f) return
      if (!touches.has(e.pointerId)) {
        const xy = toLocal(e)
        const id = !p.photo ? hit(this.rows, xy.x, xy.y)?.id : undefined
        if (e.pointerType === 'mouse') p.onTowerHover?.(id, e.clientX, e.clientY)
        canvas.style.cursor = id ? (p.onMove ? 'move' : 'pointer') : 'grab'
        return
      }
      const old = gesture()
      // Rotation and pinch use CSS pixels. Reading a canvas rectangle after
      // the labels moved can force the browser to lay out the whole scene.
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
      const after = gesture()
      const eye = this.eye
      if (old && after) {
        eye.zoom = zoom(eye.zoom * clamp(after / old, 0.75, 1.28))
        motion()
        return
      }
      if (!start || start.p !== e.pointerId) return
      const dx = e.clientX - start.x,
        dy = e.clientY - start.y
      if (!start.moved && Math.hypot(dx, dy) < 3) return
      start.x = e.clientX
      start.y = e.clientY
      start.moved = true
      if (!start.pan && p.onMove && start.id) {
        const xy = toLocal(e)
        const grid = f.unproject(xy.x, xy.y),
          x = Math.round(grid.x),
          z = Math.round(grid.z)
        const valid =
          Math.max(Math.abs(x), Math.abs(z)) <= f.radius / pitch - 2 &&
          !p.towers.some((t) => t.x === x && t.z === z) &&
          !(p.scene === 'HK' && x === 1)
        this.drop = { x, z, valid }
        redraw()
      } else if (start.pan) {
        pan(-dx, -dy)
      } else {
        eye.yaw -= dx * 0.0055
        eye.tilt = clamp(eye.tilt + dy * 0.004, 0.18, 1.38)
        motion(true)
      }
    }
    const end = (e: PointerEvent) => {
      if (!touches.delete(e.pointerId)) return
      const p = state()
      if (
        !p.photo &&
        start?.p === e.pointerId &&
        !start.moved &&
        !start.id &&
        e.type === 'pointerup' &&
        e.button === 0 &&
        !e.shiftKey &&
        !e.ctrlKey &&
        !e.metaKey
      ) {
        const xy = toLocal(e)
        if (!hit(this.rows, xy.x, xy.y)) p.onClearFocus?.()
      }
      if (!p.photo && start && start.p === e.pointerId && e.type === 'pointerup' && start.id) {
        if (!start.moved) p.onSelect(start.id)
        else if (this.drop?.valid) p.onMove?.(start.id, { x: this.drop.x, z: this.drop.z })
      }
      this.drop = undefined
      start = undefined
      redraw()
    }
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      this.eye.zoom = zoom(this.eye.zoom * Math.exp(-clamp(e.deltaY, -320, 320) * 0.0012))
      motion()
    }
    const key = (e: KeyboardEvent) => {
      if (e.target !== canvas || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return
      switch (e.key) {
        case '+':
          this.eye.zoom = zoom(this.eye.zoom * 1.15)
          break
        case '-':
          this.eye.zoom = zoom(this.eye.zoom / 1.15)
          break
        case 'Home':
          this.eye = startView(state())
          state().onClearFocus?.()
          break
        default:
          return
      }
      e.preventDefault()
      motion()
    }
    const forbid = (e: Event) => e.preventDefault()
    canvas.addEventListener('contextmenu', forbid)
    canvas.addEventListener('keydown', key)
    canvas.addEventListener('pointerdown', down)
    const leaveTower = () => state().onTowerHover?.()
    canvas.addEventListener('pointerleave', leaveTower)
    canvas.addEventListener('pointermove', move)
    canvas.addEventListener('pointerup', end)
    canvas.addEventListener('pointercancel', end)
    canvas.addEventListener('lostpointercapture', end)
    canvas.addEventListener('wheel', wheel, { passive: false })
    return () => {
      unbind()
      canvas.removeEventListener('contextmenu', forbid)
      canvas.removeEventListener('keydown', key)
      canvas.removeEventListener('pointerdown', down)
      canvas.removeEventListener('pointerleave', leaveTower)
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerup', end)
      canvas.removeEventListener('pointercancel', end)
      canvas.removeEventListener('lostpointercapture', end)
      canvas.removeEventListener('wheel', wheel)
    }
  }
}
