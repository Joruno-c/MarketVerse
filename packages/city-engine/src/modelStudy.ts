import { studyDimensions } from './studyScale'
import { paving, furnish } from './studyPlaza'
import { finishStudy } from './studyFinish'
import { drawMark } from './marks'
import { studySilhouettes } from './studyDepth'
import { Facades } from './liteFacades'
import { home, projection, visible } from './liteProjection'
import type { Tower } from './layout'
import type { CityProps } from './City'

export type StudyFrame = 'whole' | 'roof' | 'base'

// Keep a fixed orthographic scale across issuers. The full and overhead
// views include the entire pedestal even at diagonal yaw. The close views
// crop the opposite end of the tower, never the selected end.
const lenses = {
  whole: { tilt: 0.52, y: 2.02, zoom: 3.29 },
  aerial: { tilt: 1.309, y: 1.8, zoom: 3.8 },
  roof: { tilt: 0.88, y: 4.05, zoom: 5.28 },
  base: { tilt: 0.39, y: 0.91, zoom: 5.54 },
  small: { tilt: 0.52, y: 2.25, zoom: 3.32 },
}

export function studyEye(step: number, aerial: boolean, frame?: StudyFrame) {
  const lens = frame && frame !== 'whole' ? frame : aerial ? 'aerial' : (frame ?? 'small')
  return { ...home(), ...lenses[lens], yaw: 0.6 + (Math.PI / 4) * step }
}

// Draw on demand. Only the identity, design and seed are taken from the
// active plot. Neither price nor traffic changes the comparative scale.
export function paintStudy(
  canvas: HTMLCanvasElement,
  source: Pick<
    Tower,
    'id' | 'kind' | 'market' | 'symbol' | 'name' | 'sector' | 'industry' | 'seed' | 'siteStudy'
  >,
  step: number,
  day: boolean,
  marks: boolean,
  aerial = false,
  frame?: StudyFrame | 'tile',
) {
  // A study is a still, repainted only on user input. Keep its raster path
  // stable when a visitor compares the same angle after a full turn.
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return false
  // The album uses the same camera and geometry as the closeup. Bound
  // each static preview instead of keeping six full-size studies in memory.
  const tile = frame === 'tile'
  const w = (canvas.width = tile ? 320 : frame ? 860 : 640),
    h = (canvas.height = tile ? 320 : frame ? 860 : 520)
  const tower: Tower = {
    ...source,
    x: 0,
    z: 0,
    ...studyDimensions,
    change: 0,
    changeMissing: true,
    activity: 0,
    busy: 0,
    grade: 0,
    luxury: 0,
  }
  const plaza = !!frame && frame !== 'roof'
  const p: CityProps = {
    towers: [tower],
    scene: source.market,
    selected: '',
    day,
    high: true,
    reduced: true,
    labels: false,
    panel: false,
    reverse: false,
    photo: true,
    hideMarks: !marks || plaza || frame === 'roof',
    onSelect: () => {},
  }
  const f = projection(w, h, p, studyEye(step, aerial, tile ? 'whole' : frame))
  // The size reset already clears any previous clip and transform. Keep this
  // dedicated canvas at its default drawing state for subsequent consumers.
  const painter = new Facades(true)
  ctx.save()
  try {
    const glow = ctx.createRadialGradient(
      w / 2,
      h / 2 - (tile ? 2 : 5),
      tile ? 9 : 24,
      w / 2,
      h / 2,
      tile ? 238 : frame ? 640 : 430,
    )
    glow.addColorStop(0, day ? '#bcd9e8' : '#244565')
    glow.addColorStop(1, day ? '#66829e' : '#091628')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, w, h)
    // Survey grid fixed to the ground plane.
    ctx.beginPath()
    for (let i = -12; i <= 12; i++) {
      for (const k of [false, true]) {
        const a = f.project(k ? i : -14, -0.18, k ? -14 : i),
          b = f.project(k ? i : 14, -0.18, k ? 14 : i)
        ctx.moveTo(a.x, a.y)
        ctx.lineTo(b.x, b.y)
      }
    }
    ctx.strokeStyle = day ? '#ffffff2b' : '#92c8ff18'
    ctx.lineWidth = tile ? 0.56 : frame ? 1.4 : 1
    ctx.stroke()
    if (frame) {
      // A soft contact patch under the plinth, with the same orientation
      // as the ground plane. No external texture or animation loop.
      const centre = f.project(0, -0.28, 0)
      ctx.save()
      ctx.translate(centre.x, centre.y)
      ctx.scale(f.scale, f.scale * f.up)
      const shade = ctx.createRadialGradient(0, 0, 1.3, 0, 0, 2.78)
      shade.addColorStop(0, '#081727b0')
      shade.addColorStop(1, '#08172700')
      ctx.fillStyle = shade
      ctx.fillRect(-3, -3, 6, 6)
      ctx.restore()
    }
    for (const y of [-0.2, -0.11, 0]) {
      ctx.beginPath()
      for (const [x, z] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        const at = f.project(x * 1.73, y, z * 1.73)
        ctx.lineTo(at.x, at.y)
      }
      ctx.closePath()
      ctx.fillStyle = y < 0 ? '#132741' : day ? '#5d7686' : '#243850'
      ctx.fill()
      ctx.strokeStyle = y === -0.11 ? '#75e0e3' : '#94b0d0'
      ctx.lineWidth = tile ? 1.1 : frame ? 3 : 2
      ctx.stroke()
    }
    if (plaza) {
      paving(ctx, f)
      furnish(ctx, f, tower, false, marks)
    }
    painter.draw(
      ctx,
      f,
      visible(f),
      studySilhouettes(canvas),
      frame ? (piece, shape) => finishStudy(ctx, tower, piece, shape, day) : undefined,
    )
    if (plaza) furnish(ctx, f, tower, true, marks)
    // The roof lens crops out the entrance. If the user opts into a mark,
    // keep both the crown and its equipment clear as the model turns.
    if (frame === 'roof' && marks)
      drawMark(ctx, tower.symbol, tower.name ?? '', 24, 24, 84, tower.kind, tower.id, tower.market)
  } finally {
    painter.dispose()
    ctx.restore()
    ctx.beginPath()
  }
  return true
}
