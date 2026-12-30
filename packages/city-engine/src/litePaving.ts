import { pitch } from './layout'

type Context = CanvasRenderingContext2D
type Corner = { x: number; z: number }
type View = {
  w: number
  h: number
  radius: number
  unproject?: (x: number, y: number) => Corner
}

// The orthographic camera maps the four viewport corners to a parallelogram.
// Snap its bounding box to whole lots. One screen pixel of guard space keeps
// bilinear filtering at an interior tile boundary away from the image edge.
export function visiblePaving({ w, h, radius, unproject }: View, size: number) {
  const extent = Math.round(radius / pitch)
  if (
    !unproject ||
    !(w > 0 && h > 0) ||
    !Number.isSafeInteger(extent) ||
    extent < 1 ||
    Math.abs(radius - extent * pitch) > 1e-6 ||
    !Number.isSafeInteger(size) ||
    size <= 0
  )
    return
  const corners = [
    unproject(-1, -1),
    unproject(-1, h + 1),
    unproject(w + 1, -1),
    unproject(w + 1, h + 1),
  ]
  if (corners.some(({ x, z }) => !Number.isFinite(x) || !Number.isFinite(z))) return
  function range(axis: 'x' | 'z') {
    const coord = corners.map((p) => p[axis] + 0.5)
    const start = Math.max(-extent, Math.floor(Math.min(...coord)))
    const count = Math.min(extent + 1, Math.ceil(Math.max(...coord))) - start
    return { start, count }
  }
  const x = range('x'),
    z = range('z')
  const cols = x.count,
    rows = z.count
  // Includes both the strip and the sheet, RGBA8. Retain only one sheet
  // per ground surface. Take the existing pattern path at high zoom.
  if (
    cols <= 0 ||
    rows <= 0 ||
    cols * rows > 512 ||
    size * Math.max(cols, rows) > 1536 ||
    size * size * cols * (rows + 1) > 1024 * 1024
  )
    return
  return { left: (x.start - 0.5) * pitch, top: (z.start - 0.5) * pitch, cols, rows }
}

type Street = { tile: HTMLCanvasElement; sheet: HTMLCanvasElement; cols: number; rows: number }
const streets = new WeakMap<Context, Street>()
function software(w: number, h: number) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  return canvas
}
function discard(canvas: HTMLCanvasElement) {
  canvas.width = 0
  canvas.height = 0
}

// Some WebViews stall on their first canvas pattern. Compose the visible
// pavement at the original texel density, then transform it once. Drawing
// each cell directly on the tilted plane would show seams as the camera pans.
export function paintPaving(ctx: Context, view: View, tile: HTMLCanvasElement) {
  const n = tile.width
  const region = visiblePaving(view, n)
  if (!region || tile.height !== n) return false
  const { left, top, cols, rows } = region
  const saved = streets.get(ctx)
  if (saved?.tile === tile && saved.cols >= cols && saved.rows >= rows) {
    try {
      const brush = saved.sheet.getContext('2d')
      if (brush && !brush.isContextLost?.()) {
        ctx.drawImage(saved.sheet, 0, 0, cols * n, rows * n, left, top, cols * pitch, rows * pitch)
        return true
      }
    } catch {
      // Recreate the sheet below if the browser reclaimed it.
    }
  }
  if (saved) {
    streets.delete(ctx)
    discard(saved.sheet)
  }
  const row = software(n * cols, n),
    sheet = software(n * cols, n * rows)
  try {
    const a = row.getContext('2d', { alpha: false, willReadFrequently: true }),
      b = sheet.getContext('2d', { alpha: false, willReadFrequently: true })
    if (!a || !b || a.isContextLost?.() || b.isContextLost?.()) return false
    for (let i = 0; i < cols; i++) a.drawImage(tile, i * n, 0)
    for (let j = 0; j < rows; j++) b.drawImage(row, 0, j * n)
    if (a.isContextLost?.() || b.isContextLost?.()) return false
    ctx.drawImage(sheet, left, top, cols * pitch, rows * pitch)
    streets.set(ctx, { tile, sheet, cols, rows })
    return true
  } catch {
    // A WebView can refuse a temporary surface under memory pressure.
    return false
  } finally {
    discard(row)
    if (!streets.has(ctx)) discard(sheet)
  }
}
