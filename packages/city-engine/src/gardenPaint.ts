import { seedOf, type Grid } from './layout'
import { stream, type District } from './streetLife'
// Each garden has a permanent address. An empty lot never inherits the park
// that happened to precede it in the current list of portfolio holdings.
export const kinds = ['grove', 'plaza', 'lake', 'cafe', 'fountain', 'court'] as const
type Kind = (typeof kinds)[number]
export type Garden = Grid & { kind: Kind }
const downtown: Kind[][] = [
  ['grove', 'lake', 'cafe', 'grove', 'fountain'],
  ['court', 'grove', 'fountain', 'lake', 'cafe'],
  ['grove', 'cafe', 'lake', 'court', 'grove'],
  ['fountain', 'lake', 'grove', 'plaza', 'lake'],
  ['cafe', 'grove', 'fountain', 'grove', 'court'],
]
const perimeter: Kind[] = ['grove', 'grove', 'lake', 'grove', 'cafe', 'court', 'fountain']
export const half = 1.469
export const ground = 0.012

// Cardinal transforms are exact on both canvases and keep the furniture
// axis aligned. The plaza has a fixed, intentionally oriented sculpture.
const bearings = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
] as const
export function gardenAxes({ x, z, kind }: Garden) {
  if (kind === 'plaza' || kind === 'fountain') return bearings[0]
  const seed = seedOf('bearing:' + x + '/' + z)
  return bearings[(seed ^ (seed >>> 18)) & 3]
}

export function gardenSite(x: number, z: number, district: District): Garden {
  const kind =
    district === 'empire' && Math.max(Math.abs(x), Math.abs(z)) <= 2
      ? downtown[z + 2][x + 2]
      : perimeter[seedOf('park:' + x + '/' + z) % perimeter.length]
  return { x, z, kind }
}

function paint(c: CanvasRenderingContext2D, kind: Kind, day: boolean, flat: boolean) {
  const random = stream(kind)
  const rim = day ? '#e5d7bc' : '#8f8b80'
  const stone = day ? '#b3ae9f' : '#485669'
  const path = day ? '#d5c4a7' : '#746959'
  const stripe = day ? '#eeeada' : '#bbd6da'
  function rect(color: string, x: number, z: number, w: number, d: number) {
    c.fillStyle = color
    c.fillRect(x, z, w, d)
  }
  function disc(color: string, x: number, z: number, r: number) {
    c.fillStyle = color
    c.beginPath()
    c.arc(x, z, r, 0, 2 * Math.PI)
    c.fill()
  }
  function line(color: string, width: number, points: number[]) {
    c.strokeStyle = color
    c.lineWidth = width
    c.beginPath()
    c.moveTo(points[0], points[1])
    for (let k = 2; k < points.length; k += 2) c.lineTo(points[k], points[k + 1])
    c.stroke()
  }
  function glow(x: number, z: number, radius: number, tint: string) {
    const wash = c.createRadialGradient(x, z, 0, x, z, radius)
    wash.addColorStop(0, tint)
    wash.addColorStop(1, tint.slice(0, 7) + '00')
    c.fillStyle = wash
    c.fillRect(x - radius, z - radius, 2 * radius, 2 * radius)
  }
  const lawn = c.createRadialGradient(0, 0, 0, 0, 0, 1.84)
  lawn.addColorStop(0, day ? '#86a960' : '#235644')
  lawn.addColorStop(1, day ? '#537e54' : '#133b33')
  c.fillStyle = lawn
  c.fillRect(-half, -half, 2 * half, 2 * half)
  for (let q = 0; q < 380; q++)
    disc(
      q % 2 ? '#f2eeab0a' : '#08202a0f',
      random() * 3 - 1.5,
      random() * 3 - 1.5,
      random() * 0.151,
    )
  if (kind === 'grove' || kind === 'lake') {
    // A curved walking route instead of a cross-shaped grid on every site.
    for (const [ink, w] of [
      [rim, 0.23],
      [path, 0.186],
    ] as const) {
      c.strokeStyle = ink
      c.lineWidth = w
      c.beginPath()
      c.moveTo(-1.6, -0.2)
      c.bezierCurveTo(-0.75, -1.4, -0.4, 0.5, 0.2, 0.84)
      c.bezierCurveTo(0.86, 1.22, 0.89, -0.22, 1.61, 0.12)
      c.stroke()
    }
    if (kind === 'grove') {
      line(path, 0.18, [0.69, -1.6, 0.21, -0.16, 0.42, 0.91])
      line(path, 0.18, [-0.31, 0.16, -0.79, 1.6])
      for (const [x, z, radius] of [
        [-0.04, -0.76, 0.264],
        [-0.93, 0.36, 0.195],
        [0.78, -0.01, 0.221],
      ]) {
        glow(x, z, radius * 1.5, '#062722ce')
        disc(day ? '#ab986f' : '#827362', x, z, radius)
        disc(day ? '#466d43' : '#234531', x, z, radius - 0.021)
        for (let a = 0; a < 14; a++) {
          const angle = (a * Math.PI) / 7
          const spread = radius * (0.42 + random() * 0.24)
          disc(
            a % 3 ? (x > 0 ? '#b8c3ffa8' : '#edb275a8') : '#ff879ca0',
            x + Math.sin(angle) * spread,
            z + Math.cos(angle) * spread,
            0.032 + random() * 0.021,
          )
        }
        disc(day ? '#9ab853' : '#63964b', x, z, radius * 0.34)
        if (!day) glow(x, z, radius * 1.3, '#ffc65e4f')
      }
    } else {
      c.save()
      c.beginPath()
      c.moveTo(-0.95, -0.56)
      c.bezierCurveTo(-1.16, -1.27, 0.58, -1.44, 0.87, -0.83)
      c.bezierCurveTo(1.15, -0.21, 0.62, 0.86, 0.21, 0.71)
      c.bezierCurveTo(-0.14, 0.62, -0.23, -0.46, -0.95, -0.56)
      c.closePath()
      c.strokeStyle = stone
      c.lineWidth = 0.14
      c.stroke()
      c.clip()
      const water = c.createLinearGradient(0, -1.26, 0, 0.74)
      water.addColorStop(0, day ? '#317f83' : '#10384e')
      water.addColorStop(0.65, day ? '#53afa4' : '#1d808a')
      water.addColorStop(1, day ? '#93c6a6' : '#2a9e95')
      c.fillStyle = water
      c.fillRect(-1.3, -1.4, 2.6, 2.3)
      for (let k = 0; k < 290; k++)
        rect('#bef4ec50', random() * 2.5 - 1.3, random() * 2.2 - 1.35, random() * 0.128, 0.008)
      for (let k = 0; k < 22; k++)
        disc(
          k % 2 ? '#83af72' : '#4b9965',
          0.48 + random() * 0.38,
          -0.97 + random() * 0.43,
          0.023 + random() * 0.053,
        )
      c.restore()
      // A short timber footbridge. Its footprint is also visible when
      // the railing and deck instances have been culled in distant parks.
      rect('#102c3294', -1.219, -0.29, 2.313, 0.3)
      rect(day ? '#b58252' : '#815433', -1.215, -0.255, 2.31, 0.231)
      for (let i = 0; i < 26; i++) rect('#341c3478', -1.212 + i * 0.089, -0.246, 0.014, 0.212)
      for (const side of [-1, 1]) {
        rect(day ? '#eed29b' : '#ffc173', -1.16, -0.151 + side * 0.111, 2.2, 0.023)
        if (!day) for (const a of [-1, 0, 1]) glow(a, -0.14 + side * 0.111, 0.205, '#ffbd6678')
      }
    }
  } else if (kind === 'court') {
    rect(stone, -0.95, -1.39, 1.9, 2.78)
    rect(day ? '#519489' : '#265964', -0.88, -1.33, 1.76, 2.66)
    rect(day ? '#3971a6' : '#284a74', -0.575, -1.068, 1.15, 2.136)
    c.lineWidth = 0.018
    c.strokeStyle = stripe
    c.strokeRect(-0.575, -1.068, 1.15, 2.136)
    c.strokeRect(-0.429, -1.068, 0.858, 2.136)
    c.strokeRect(-0.429, -0.545, 0.858, 1.09)
    line(stripe, 0.013, [0, -0.545, 0, 0.545])
    line('#00000048', 0.06, [-0.68, 0.044, 0.68, 0.044])
    if (flat) {
      line(stripe, 0.027, [-0.676, 0, 0.676, 0])
      for (const sign of [-1, 1]) disc('#0f2738', sign * 0.676, 0, 0.04)
    }
  } else {
    rect(path, -1.49, -0.15, 2.98, 0.3)
    rect(path, -0.15, -1.49, 0.3, 2.98)
    if (kind === 'cafe') {
      rect(stone, -1.04, -1.06, 2.08, 2.14)
      for (let i = 0; i < 26; i++)
        rect(i % 2 ? '#d49b6844' : '#dfb38a61', -1.03 + i * 0.08, -1.04, 0.075, 2.1)
      rect('#1b203966', -0.79, -0.84, 1.58, 0.92)
      if (!day) glow(0, 0.16, 0.94, '#ffb357b0')
      if (flat) {
        // Top-down substitutes for the pergola and two parasols. They
        // share the furniture coordinates and cost no additional blits.
        rect(day ? '#3e6977' : '#192a3e', -0.785, -0.865, 1.57, 0.85)
        for (let i = -4; i <= 4; i++)
          rect(day ? '#be845d' : '#b5764a', i * 0.17 - 0.044, -0.87, 0.088, 0.86)
        rect(day ? '#ead092' : '#ffcb75', -0.784, -0.05, 1.568, 0.047)
        for (const side of [-1, 1]) {
          const x = side * 0.54
          glow(x, 0.56, 0.42, '#142330d8')
          disc(day ? '#754431' : '#392c35', x, 0.56, 0.29)
          for (let i = 0; i < 8; i++) {
            c.beginPath()
            c.moveTo(x, 0.56)
            c.arc(x, 0.56, 0.26, (i * Math.PI) / 4, ((i + 1) * Math.PI) / 4)
            c.fillStyle = i % 2 ? '#ffe3b3' : side === 1 ? '#c96446' : '#db9e47'
            c.fill()
          }
          disc('#fff8da', x, 0.56, 0.047)
        }
      }
    } else {
      disc(rim, 0, 0, 1.19)
      disc(stone, 0, 0, 1.14)
      for (let i = 0; i < 24; i++) {
        c.rotate(Math.PI / 12)
        rect('#24354645', 0.5, 0, 0.65, 0.012)
        if (i % 3 === 1) disc(rim, 0.96, 0, 0.043)
      }
      disc(rim, 0, 0, 0.78)
      disc(stone, 0, 0, 0.724)
      disc(day ? '#3398aa' : '#16567f', 0, 0, 0.674)
      glow(0, 0, 0.62, day ? '#adfff7bb' : '#59e8ffbe')
      c.strokeStyle = '#c6fff786'
      c.lineWidth = 0.009
      for (const r of [0.25, 0.34, 0.55, 0.59]) {
        c.beginPath()
        c.arc(0, 0, r, 0, Math.PI * 2)
        c.stroke()
      }
    }
  }
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      glow(a * 1.16, b * 1.1, 0.54, '#041c28c0')
      if (!day) glow(a * 1.19, b * 0.68, 0.56, '#ffb35173')
    }
  c.strokeStyle = day ? '#47674f' : '#263d49'
  c.lineWidth = 0.072
  c.strokeRect(-half, -half, 2 * half, 2 * half)
}

// All parks are a single static mesh. The two-pixel gutters isolate the
// atlas cells when the texture is minified at a shallow camera angle.
export function gardenCanvas(day: boolean, high: boolean, flat = false) {
  const canvas = document.createElement('canvas')
  const tile = high ? 256 : 128
  canvas.width = 3 * tile
  canvas.height = 2 * tile
  const ctx = canvas.getContext('2d', { willReadFrequently: flat })!
  kinds.forEach((kind, i) => {
    const x = (i % 3) * tile,
      z = Math.floor(i / 3) * tile
    ctx.save()
    ctx.beginPath()
    ctx.rect(x, z, tile, tile)
    ctx.clip()
    ctx.translate(x + tile * 0.5, z + tile * 0.5)
    ctx.scale(tile / (2 * half), tile / (2 * half))
    paint(ctx, kind, day, flat)
    ctx.restore()
  })
  return canvas
}
