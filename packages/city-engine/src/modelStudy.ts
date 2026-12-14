import { buildingDesign } from './industry'
import { fundFamily } from './fundShape'
import { Facades } from './liteFacades'
import { home, projection, visible } from './liteProjection'
import type { Tower } from './layout'
import type { CityProps } from './City'

export function modelTitle(t: Tower) {
  const form = buildingDesign(t)
  if (form !== '指数基金') return form
  const theme = fundFamily(t)
  return theme ? theme + '双塔' : '基金双塔'
}

// Draw on demand. Only the identity, design and seed are taken from the
// active plot. Neither price nor traffic changes the comparative scale.
export function paintStudy(
  canvas: HTMLCanvasElement,
  source: Pick<
    Tower,
    'id' | 'kind' | 'market' | 'symbol' | 'name' | 'sector' | 'industry' | 'seed'
  >,
  step: number,
  day: boolean,
  marks: boolean,
) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return false
  const w = (canvas.width = 640),
    h = (canvas.height = 520)
  const tower: Tower = {
    ...source,
    x: 0,
    z: 0,
    height: 4.6,
    width: 2.7,
    change: 0,
    changeMissing: true,
    activity: 0,
    busy: 0,
    grade: 0,
    luxury: 0,
  }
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
    hideMarks: !marks,
    onSelect: () => {},
  }
  const f = projection(w, h, p, {
    ...home(),
    tilt: 0.52,
    yaw: 0.6 + (Math.PI / 4) * step,
    y: 2.25,
    zoom: 3.32,
  })
  // The size reset already clears any previous clip and transform. Keep this
  // dedicated canvas at its default drawing state for subsequent consumers.
  const painter = new Facades()
  ctx.save()
  try {
    const glow = ctx.createRadialGradient(320, 255, 24, 320, 260, 430)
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
    ctx.stroke()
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
      ctx.lineWidth = 2
      ctx.stroke()
    }
    painter.draw(ctx, f, visible(f))
  } finally {
    painter.dispose()
    ctx.restore()
    ctx.beginPath()
  }
  return true
}
