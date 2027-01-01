import { outerWall } from './projectedWall'
import type { Point } from './liteProjection'

// The model viewer and a settled solo city view use this pass. Dense scenes,
// camera movement and the low-power startup path keep their allocation budget.
export type Prism = {
  top: Point[]
  bottom: Point[]
  rim?: Point[]
  foot?: Point[]
  leanX?: number
}

type Source = (index: number) => Prism
export type Silhouettes = (
  width: number,
  height: number,
  count: number,
  project: Source,
) => (Path2D | undefined)[]

export function createStudyDepth(width: number, height: number) {
  const near = new Float32Array(width * height)
  // Index 0 is background. Even the most detailed model has fewer than 64 parts.
  const owners = new Uint8Array(width * height)
  let left = width,
    right = 0,
    first = height,
    last = 0

  // Orthographic projection makes depth linear across each triangle. Walk
  // horizontal pixel centres, clipping before touching either typed array.
  function triangle(a: Point, b: Point, c: Point, id: number) {
    if (a.y > b.y) [a, b] = [b, a]
    if (b.y > c.y) [b, c] = [c, b]
    if (a.y > b.y) [a, b] = [b, a]
    const start = Math.max(0, Math.ceil(a.y - 0.5)),
      end = Math.min(height, Math.ceil(c.y - 0.5))
    if (end <= start) return
    const dy = c.y - a.y,
      k = (c.x - a.x) / dy,
      kz = (c.depth - a.depth) / dy
    const w = b.x - a.x - k * (b.y - a.y)
    if (Math.abs(w) < 1e-7) return
    const dx = (b.depth - a.depth - kz * (b.y - a.y)) / w
    const upper = b.y - a.y,
      lower = c.y - b.y
    const u = upper ? (b.x - a.x) / upper : 0,
      v = lower ? (c.x - b.x) / lower : 0
    first = Math.min(first, start)
    last = Math.max(last, end)
    for (let y = start; y < end; y++) {
      const h = y + 0.5 - a.y,
        x0 = a.x + h * k
      const x1 = y + 0.5 < b.y ? a.x + h * u : b.x + (y + 0.5 - b.y) * v
      const l = Math.max(0, Math.ceil(Math.min(x0, x1) - 0.5))
      const r = Math.min(width, Math.ceil(Math.max(x0, x1) - 0.5))
      if (l >= r) continue
      left = Math.min(left, l)
      right = Math.max(right, r)
      let depth = a.depth + h * kz + (l + 0.5 - x0) * dx
      const hi = y * width + r
      for (let at = y * width + l; at < hi; at++, depth += dx) {
        // Keep the existing paint order for coincident trim and roof decals.
        if (depth + 1e-6 >= near[at]) {
          near[at] = depth
          owners[at] = id
        }
      }
    }
  }

  function draw(id: number, { top, bottom, rim, foot, leanX }: Prism) {
    for (let i = 0; i < top.length; i++) {
      const j = (i + 1) % top.length,
        a = top[i],
        b = top[j]
      if (outerWall(bottom[i], bottom[j], a, b, leanX)) {
        triangle(a, b, bottom[j], id)
        triangle(a, bottom[j], bottom[i], id)
      }
      if (rim && foot) {
        triangle(a, b, rim[j], id)
        triangle(a, rim[j], rim[i], id)
        if (rim[i].x <= rim[j].x) {
          triangle(rim[i], rim[j], foot[j], id)
          triangle(rim[i], foot[j], foot[i], id)
        }
      } else if (i > 0 && j) triangle(top[0], a, b, id)
    }
  }
  function scan(count: number, project: Source) {
    if (count >= 256) throw new RangeError('建筑单体零件数超过绘制上限')
    near.fill(-Infinity)
    owners.fill(0)
    left = width
    right = 0
    first = height
    last = 0
    for (let i = 0; i < count; i++) draw(i + 1, project(i))
    return owners
  }
  function spans(emit: (id: number, x: number, y: number, w: number) => void) {
    for (let y = first; y < last; y++) {
      const row = y * width
      for (let x = left; x < right;) {
        const id = owners[row + x],
          l = x++
        while (x < right && owners[row + x] === id) x++
        if (id) emit(id - 1, l, y, x - l)
      }
    }
  }
  return { scan, spans }
}

// Crop to the projected footprint, even when a single company fills a large
// viewport. Quantise only the buffer allocation. All vertex positions and
// pixel centres are still in the same physical coordinates as the canvas.
export function footprint(width: number, height: number, items: Prism[]) {
  let l = width,
    t = height,
    r = 0,
    b = 0
  for (const item of items) {
    for (const pts of [item.top, item.bottom]) {
      for (const p of pts) {
        if (p.x < l) l = p.x
        if (p.y < t) t = p.y
        if (p.x > r) r = p.x
        if (p.y > b) b = p.y
      }
    }
  }
  const originX = Math.max(0, Math.floor(l)),
    originY = Math.max(0, Math.floor(t))
  const w = Math.min(width, Math.ceil(r)) - originX,
    h = Math.min(height, Math.ceil(b)) - originY
  if (w < 1 || h < 1) return
  return { originX, originY, w: Math.ceil(w / 32) * 32, h: Math.ceil(h / 32) * 32 }
}

// At most one pair of buffers per live canvas. The cache never references
// an asset, projection, or portfolio. Paths are discarded after each paint.
const buffers = new WeakMap<
  HTMLCanvasElement,
  { w: number; h: number; depth: ReturnType<typeof createStudyDepth> }
>()
export function studySilhouettes(canvas: HTMLCanvasElement): Silhouettes | undefined {
  if (typeof Path2D === 'undefined') return
  return (width, height, count, project) => {
    const paths: (Path2D | undefined)[] = new Array(count)
    const items = Array.from({ length: count }, (_, i) => project(i))
    const bounds = footprint(width, height, items)
    if (!bounds) return paths
    const { originX, originY, w, h } = bounds
    let frame = buffers.get(canvas)
    if (!frame || frame.w !== w || frame.h !== h) {
      frame = { w, h, depth: createStudyDepth(w, h) }
      buffers.set(canvas, frame)
    }
    const offset = (points: Point[]) =>
      points.map((p) => ({ x: p.x - originX, y: p.y - originY, depth: p.depth }))
    frame.depth.scan(count, (i) => {
      const { top, bottom, rim, foot } = items[i]
      return {
        top: offset(top),
        bottom: offset(bottom),
        rim: rim && offset(rim),
        foot: foot && offset(foot),
      }
    })
    frame.depth.spans((id, x, y, width) => {
      const path = (paths[id] ??= new Path2D())
      path.rect(x + originX, y + originY, width, 1)
    })
    return paths
  }
}
