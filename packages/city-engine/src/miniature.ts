import { Facades } from './liteFacades'
import { home, projection, visible } from './liteProjection'
import { pitch, seedOf, type Tower } from './layout'
import type { CityProps } from './City'
import type { Market } from '@marketverse/shared'

type Silhouette = Pick<Tower, 'sector' | 'id' | 'symbol' | 'kind' | 'industry' | 'name'>
let shared: Facades | undefined
const strips: Record<Market, [string, string, string]> = {
  US: ['#759aff', '#9de5ff', '#275489'],
  HK: ['#51d2bf', '#a0ffe6', '#136459'],
  CN: ['#ed9e67', '#ffce91', '#8c5660'],
  CRYPTO: ['#c58aff', '#eec5ff', '#6134ae'],
}
const sites = [
  [0, 0, 7.5],
  [-0.86, 0.04, 5.2],
  [0.13, 0.84, 3.45],
  [0.87, -0.02, 4.34],
  [-0.9, 0.93, 2.42],
  [1, 0.85, 2.2],
]
/** Decorative small-scale study. It deliberately carries no price, yield or movement. */
export function miniature(
  canvas: HTMLCanvasElement,
  market: Market,
  list: Silhouette[],
  wide = false,
) {
  if (!list.length) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const h = wide ? 520 : 240,
    w = wide ? 570 : 310
  canvas.width = w
  canvas.height = h
  const [main, light, dark] = strips[market]
  const towers: Tower[] = sites.slice(0, wide ? 6 : 4).map(([x, z, height], i) => {
    const q = list[i % list.length],
      seed = seedOf(q.id)
    return {
      ...q,
      x,
      z,
      id: q.id + '-mini-' + i,
      seed,
      market,
      change: 0,
      changeMissing: true,
      activity: 0,
      width: i === 0 ? 2.85 : 2.33,
      height: (height + (seed % 11) * 0.125) * (wide ? 1.23 : 1),
      luxury: 0.81,
      grade: 4,
    }
  })
  const p: CityProps = {
    towers,
    selected: '',
    day: false,
    high: true,
    reduced: true,
    labels: false,
    panel: false,
    reverse: false,
    scene: market,
    hideMarks: true,
    photo: true,
    onSelect: () => {},
  }
  const f = projection(w, h, p, {
    ...home(),
    yaw: wide ? 0.48 : 0.66,
    tilt: 0.39,
    zoom: wide ? 1.55 : 1.65,
    x: -0.4,
    y: wide ? 4.5 : 3.6,
    z: 0.8,
  })
  const glow = ctx.createRadialGradient(w * 0.5, h * 0.5, 0, w * 0.5, h * 0.5, w * 0.5)
  glow.addColorStop(0, main + '64')
  glow.addColorStop(1, dark + '00')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, w, h)
  if (wide) {
    for (let i = 0; i < 25; i++) {
      const x = (i * w) / 25,
        seed = seedOf(market + i),
        height = (seed % 123) + 32
      ctx.fillStyle = dark + '65'
      ctx.fillRect(x, h * 0.74 - height, 17, height)
      ctx.fillStyle = main + '61'
      for (let j = 0; j < height - 8; j += 7)
        if ((j + seed) % 3) ctx.fillRect(x + 3, h * 0.74 - height + j + 4, 9, 1)
    }
  }
  const slab = (x: number, z: number, y: number, r: number, ink: string, line: string) => {
    ctx.beginPath()
    for (const [u, v] of [
      [1, -1],
      [1, 1],
      [-1, 1],
      [-1, -1],
    ]) {
      const a = f.project(x * pitch + u * r, y, z * pitch + v * r)
      ctx.lineTo(a.x, a.y)
    }
    ctx.closePath()
    ctx.fillStyle = ink
    ctx.fill()
    ctx.lineWidth = 1
    ctx.strokeStyle = line
    ctx.stroke()
  }
  for (const y of [-0.49, -0.29, -0.18])
    slab(0, 0.32, y, 5.95, '#0e1b32', y < -0.3 ? dark : main + 'a4')
  for (const { x, z } of towers) slab(x, z, -0.01, 1.7, '#203957', main + 'cf')
  shared ??= new Facades()
  shared.draw(ctx, f, visible(f))
  ctx.globalCompositeOperation = 'source-atop'
  ctx.fillStyle = main + '38'
  ctx.fillRect(0, 0, w, h)
  ctx.globalCompositeOperation = 'source-over'
  for (const t of towers) {
    const a = f.project(t.x * pitch, t.height + 0.18, t.z * pitch)
    const beacon = ctx.createRadialGradient(a.x, a.y, 0, a.x, a.y, wide ? 24 : 13)
    beacon.addColorStop(0, light + 'bd')
    beacon.addColorStop(1, main + '00')
    ctx.fillStyle = beacon
    ctx.fillRect(a.x - 24, a.y - 24, 48, 48)
    ctx.fillStyle = light
    ctx.fillRect(a.x - 1.5, a.y - 1.5, 3, 3)
  }
}
