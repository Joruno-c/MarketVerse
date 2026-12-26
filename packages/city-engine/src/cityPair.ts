import type { CityProps } from './City'
import { Facades } from './liteFacades'
import { home, projection, visible } from './liteProjection'
import { pitch, type Tower } from './layout'

// Two observations share an orthographic camera fitted to their combined bounds.
// For the private report only. Never feed this canvas into public exports.
export function paintCityPair(
  canvas: HTMLCanvasElement,
  towers: Tower[],
  other: Tower[],
  outlineStart = false,
) {
  const c = canvas.getContext('2d')
  if (!c) return
  const w = (canvas.width = 680),
    h = (canvas.height = 420)
  if (!towers.length) return
  const props: CityProps = {
    towers,
    selected: '',
    day: false,
    high: true,
    reduced: true,
    labels: false,
    panel: false,
    reverse: false,
    scene: 'personal-report',
    personal: true,
    photo: true,
    hideMarks: true,
    onSelect: () => {},
  }
  const eye = { ...home(), yaw: 0.54, tilt: 0.55, x: 0, y: 0, z: 0 }
  const view = projection(w, h, props, eye)
  const { sin, cos, up, run } = view
  let left = Infinity,
    right = -Infinity,
    top = Infinity,
    bottom = -Infinity
  for (const t of [...towers, ...other]) {
    const x = t.x * pitch,
      z = t.z * pitch
    const a = cos * x - sin * z,
      b = (sin * x + cos * z) * up
    left = Math.min(left, a - 3)
    right = Math.max(right, a + 3)
    top = Math.min(top, b - t.height * run - 2.3)
    bottom = Math.max(bottom, b + 1.8)
  }
  const mid = (left + right) / 2
  const frame = projection(w, h, props, {
    ...eye,
    x: mid * cos,
    z: -mid * sin,
    y: -(top + bottom) / (2 * run),
    zoom: (0.93 * Math.min(w / (right - left), h / (bottom - top))) / view.scale,
  })
  const glow = c.createRadialGradient(w * 0.49, h * 0.55, 10, w * 0.5, h * 0.62, 390)
  glow.addColorStop(0, '#275171')
  glow.addColorStop(1, '#0b192a')
  c.fillStyle = glow
  c.fillRect(0, 0, w, h)
  const R = frame.radius + pitch
  c.strokeStyle = '#a7d7ff21'
  c.lineWidth = 1.5
  c.beginPath()
  for (let i = -R; i <= R; i += pitch) {
    for (const side of [true, false]) {
      const a = frame.project(side ? i : -R, -0.15, side ? -R : i)
      const b = frame.project(side ? i : R, -0.15, side ? R : i)
      c.moveTo(a.x, a.y)
      c.lineTo(b.x, b.y)
    }
  }
  c.stroke()
  c.fillStyle = '#223e55'
  c.strokeStyle = '#5988a8'
  for (const t of towers) {
    c.beginPath()
    for (const [u, v] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      const p = frame.project(t.x * pitch + u * 1.72, -0.04, t.z * pitch + v * 1.72)
      c.lineTo(p.x, p.y)
    }
    c.closePath()
    c.fill()
    c.stroke()
  }
  const painter = new Facades()
  try {
    painter.draw(c, frame, visible(frame))
    if (outlineStart && other.length === 1 && towers.length === 1) {
      const past = { ...frame, p: { ...frame.p, towers: other } }
      drawOutline(c, painter, past)
    }
  } finally {
    painter.dispose()
  }
}

// A single static mask reuses the historical facade geometry and projected
// pixels. Capture the outer silhouette only, never individual windows.
function drawOutline(
  c: CanvasRenderingContext2D,
  painter: Facades,
  frame: ReturnType<typeof projection>,
) {
  const mask = document.createElement('canvas')
  const w = (mask.width = frame.w),
    h = (mask.height = frame.h)
  const ctx = mask.getContext('2d', { willReadFrequently: true })
  if (!ctx) return
  painter.draw(ctx, frame, visible(frame))
  const pixels = ctx.getImageData(0, 0, w, h).data
  const edge = new Path2D()
  const right: number[] = []
  for (let y = 0; y < h; y++) {
    const row = y * w * 4 + 3
    let x = 0,
      z = w - 1
    while (x < w && pixels[row + x * 4] < 64) x++
    if (x === w) continue
    while (z > x && pixels[row + z * 4] < 64) z--
    if (!right.length) edge.moveTo(x, y)
    else edge.lineTo(x, y)
    right.push(z, y)
  }
  for (let i = right.length - 2; i >= 0; i -= 2) edge.lineTo(right[i], right[i + 1])
  edge.closePath()
  c.save()
  c.setLineDash([13, 8])
  c.lineJoin = 'round'
  c.strokeStyle = '#102239'
  c.lineWidth = 7
  c.stroke(edge)
  c.strokeStyle = '#ffd78b'
  c.lineWidth = 4
  c.stroke(edge)
  c.restore()
}
