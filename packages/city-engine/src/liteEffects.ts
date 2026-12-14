import type { Aerial } from './liteProjection'
import { progressAt, flightPoint } from './financeLayers'
import { pitch } from './layout'
import type { TowerMotion } from './towerMotion'

type Pen = CanvasRenderingContext2D
const tau = Math.PI * 2
function hazeLayer(ctx: Pen, p: Aerial['p'], w: number, h: number) {
  const night = !p.day
  const haze = ctx.createLinearGradient(0, 0, 0, h)
  if (p.weather === 'fog') {
    haze.addColorStop(0, night ? '#849bb7e9' : '#dde4e8f7')
    haze.addColorStop(1, night ? '#526a8739' : '#b8c3d062')
  } else {
    haze.addColorStop(0, night ? '#1b366874' : p.weather === 'clear' ? '#efd5ac63' : '#b7c8e598')
    haze.addColorStop(0.68, night ? '#101e3400' : '#d7eaff00')
    haze.addColorStop(1, night ? '#1025440a' : '#94add617')
  }
  ctx.fillStyle = haze
  ctx.fillRect(0, 0, w, h)
}

// The air tint varies vertically, not with the lens or the street clock.
// Keep one narrow, full-height strip per live canvas. Copy at 1:1 so there
// is no vertical filtering or full-screen scratch buffer on a CPU renderer.
const skies = new WeakMap<
  Pen,
  {
    strip: HTMLCanvasElement
    day: boolean
    weather: Aerial['p']['weather']
  }
>()
function haze(ctx: Pen, f: Aerial) {
  const { w, h, p } = f
  // Keep photographic output on the original single-pass gradient, and
  // avoid allocating a cache for a one-off still or reduced-motion view.
  if (p.photo || p.capture || (!f.quick && (p.reduced || p.animated === false)))
    return hazeLayer(ctx, p, w, h)
  let sky = skies.get(ctx)
  if (!sky || sky.strip.height !== h || sky.day !== p.day || sky.weather !== p.weather) {
    const strip = sky?.strip ?? document.createElement('canvas')
    if (!sky) strip.width = 128
    // Assigning height also clears the previous translucent colour.
    strip.height = h
    const pen = strip.getContext('2d')
    if (!pen) return hazeLayer(ctx, p, w, h)
    hazeLayer(pen, p, strip.width, h)
    sky = { strip, day: p.day, weather: p.weather }
    skies.set(ctx, sky)
  }
  for (let x = 0; x < w; x += sky.strip.width) ctx.drawImage(sky.strip, x, 0)
}

export function atmosphere(ctx: Pen, f: Aerial, seconds: number) {
  const { w, h, p } = f
  haze(ctx, f)
  if (p.weather === 'rain' || p.weather === 'snow') {
    const rain = p.weather === 'rain',
      wind = rain ? -37 : 11,
      fall = rain ? 350 : 35
    const n = Math.min(960, (w * h) / 1400)
    ctx.save()
    ctx.strokeStyle = rain ? '#bfdcfa63' : '#fcffffd4'
    ctx.lineCap = 'round'
    for (let j = 1; j <= 3; j++) {
      ctx.beginPath()
      ctx.lineWidth = rain ? 0.42 + j * 0.18 : j * 0.85
      for (let i = j; i < n; i += 3) {
        const speed = seconds * (0.47 + j * 0.23)
        const dx = rain ? 0 : Math.sin(seconds * 0.89 + i) * 12
        const x = (w + ((i * 727.7 + speed * wind + dx) % w)) % w
        const y = (i * 97.9 + speed * fall) % (h + 16)
        ctx.moveTo(x, y)
        ctx.lineTo(x + (rain ? 0.92 : 0.3), y - (rain ? 8 + j * 2 : 0.46))
      }
      ctx.stroke()
    }
    ctx.restore()
  }
}

export function overlays(ctx: Pen, f: Aerial, frame: TowerMotion, seconds: number, now: number) {
  const { p, scale, up, project } = f
  if (p.photo) return
  const animated = !p.reduced && p.animated !== false
  const m = p.overlay
  const t = m && frame.byId.get(m.id)
  if (m && t) {
    const x = t.x * pitch,
      z = t.z * pitch
    const arc = (y: number, radius: number, color: string, thickness: number, amount = 1) => {
      const at = project(x, y, z)
      ctx.beginPath()
      ctx.strokeStyle = color
      ctx.lineWidth = thickness
      ctx.ellipse(
        at.x,
        at.y,
        radius * scale,
        radius * scale * up,
        0,
        -Math.PI * 0.5,
        -Math.PI * 0.5 + amount * tau,
      )
      ctx.stroke()
    }
    ctx.save()
    if (m.turnover !== undefined) {
      arc(0.15, 1.7, '#196779', Math.max(2, scale * 0.12))
      arc(0.15, 1.7, '#5fdef5', Math.max(2, scale * 0.12), m.turnover)
    }
    if (m.volatility !== undefined) {
      const r = 0.96 + m.volatility * 0.69 + 0.052 * Math.sin(seconds * 3)
      arc(t.height + 0.38, r, '#ab83fd6e', Math.max(4, scale * 0.17))
      arc(t.height + 0.38, r, '#d6aaff', Math.max(1.2, scale * 0.054))
    }
    if (m.vwapHeight !== undefined) {
      arc(m.vwapHeight, t.width * 0.71, '#ffcd71', 2)
    }
    ctx.restore()
  }
  const d = p.dividend
  const progress = progressAt(animated ? d : undefined, now)
  if (!d || progress === undefined) return
  const from = frame.byId.get(d.fromId),
    to = frame.byId.get(d.toId)
  if (!from || !to) return
  ctx.save()
  for (let i = 22; i >= 0; i--) {
    const at = flightPoint(from, to, Math.max(0, progress - i * 0.005))
    const { x, y } = project(at.x, at.y, at.z)
    ctx.globalAlpha = (23 - i) / 23
    ctx.beginPath()
    ctx.arc(x, y, Math.max(1, scale * (i === 0 ? 0.26 : 0.11)), 0, tau)
    ctx.fillStyle = i === 0 ? '#fff2c1' : '#ffc451'
    ctx.fill()
    if (i === 0) {
      ctx.lineWidth = 2.8
      ctx.strokeStyle = '#ffa328'
      ctx.stroke()
      ctx.fillStyle = '#a96115'
      ctx.font = 'bold ' + Math.max(10, scale * 0.4) + 'px sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      const symbol = from.market === 'HK' ? 'HK$' : from.market === 'CN' ? '¥' : '$'
      ctx.fillText(symbol, x, y, Math.max(6, scale * 0.46))
    }
  }
  ctx.restore()
  return progress
}

export function crane(ctx: Pen, f: Aerial) {
  const c = f.p.construction?.crane
  if (!c) return
  ctx.save()
  const x = c.x * pitch - 1.49,
    z = c.z * pitch - 0.95,
    h = c.height + 1.12
  const a = f.project(x, 0, z),
    b = f.project(x, h, z)
  const boom = f.project(x + 2.4, h, z),
    end = f.project(x - 0.91, h, z)
  ctx.strokeStyle = '#f6b74c'
  ctx.lineWidth = Math.max(2, f.scale * 0.115)
  ctx.beginPath()
  ctx.moveTo(a.x, a.y)
  ctx.lineTo(b.x, b.y)
  ctx.moveTo(end.x, end.y)
  ctx.lineTo(boom.x, boom.y)
  ctx.stroke()
  ctx.lineWidth = 1
  ctx.strokeStyle = '#fbecce'
  ctx.beginPath()
  ctx.moveTo(end.x, end.y)
  ctx.lineTo(b.x, b.y - 0.51 * f.scale)
  ctx.lineTo(boom.x, boom.y)
  ctx.lineTo(boom.x, boom.y + f.scale * 0.8)
  ctx.stroke()
  ctx.fillStyle = '#ff9145'
  ctx.fillRect(end.x - 5, end.y - 3, 10, 7)
  ctx.restore()
}
