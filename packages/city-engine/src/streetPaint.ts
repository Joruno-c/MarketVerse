import { pitch } from './layout'
import { cornerLamp, lampOffset, treeOffset, stream, type District } from './streetLife'

// The junction centre lies exactly on a tile corner. Draw the same complete
// pattern from each corner and let the canvas clip it into four seamless
// quarters. The centre stroke also closes the half-box alongside the quay.
function harbourJunctions(c: CanvasRenderingContext2D, day: boolean) {
  const half = 0.504
  const step = half / 2
  const edge = pitch / 2
  for (const x of [-edge, edge]) {
    for (const z of [-edge, edge]) {
      c.save()
      c.translate(x, z)
      c.strokeStyle = day ? '#ffd356f0' : '#f6bb4fdb'
      c.lineWidth = 0.024
      c.beginPath()
      for (const slope of [-1, 1]) {
        for (let i = -3; i <= 3; i++) {
          const dx = step * i
          const a = Math.max(-half, -half - dx)
          const b = Math.min(half, half - dx)
          c.moveTo(a, (a + dx) * slope)
          c.lineTo(b, (b + dx) * slope)
        }
      }
      c.moveTo(0, -half)
      c.lineTo(0, half)
      c.stroke()
      c.lineWidth = 0.036
      c.strokeRect(-half, -half, half * 2, half * 2)
      c.restore()
    }
  }
}

// Paint one parcel, including half the roadway on each side. Mipmapping
// keeps the lane dividers and stone joints stable when zooming out.
export function parcelCanvas(day: boolean, high: boolean, theme: District, software = false) {
  const neon = theme === 'CRYPTO'
  const gold = theme === 'CN'
  const harbour = theme === 'HK'
  const empire = theme === 'empire'
  const canvas = document.createElement('canvas')
  const size = high ? 1024 : 384
  canvas.width = canvas.height = size
  const c = canvas.getContext('2d', { alpha: false, willReadFrequently: software })!
  c.translate(size / 2, size / 2)
  c.scale(size / pitch, size / pitch)
  const rect = (color: string, x: number, z: number, w: number, d: number) => {
    c.fillStyle = color
    c.fillRect(x, z, w, d)
  }
  const square = (half: number, radius: number, color: string) => {
    c.fillStyle = color
    c.beginPath()
    c.roundRect(-half, -half, 2 * half, 2 * half, radius)
    c.fill()
  }
  const light = (x: number, z: number, radius: number, color: string) => {
    const glow = c.createRadialGradient(x, z, 0, x, z, radius)
    glow.addColorStop(0, color)
    glow.addColorStop(1, color.slice(0, 7) + '00')
    c.fillStyle = glow
    c.fillRect(x - radius, z - radius, 2 * radius, 2 * radius)
  }

  // A continuous asphalt bed below all four approaches, including the
  // junctions. The stop line is only on incoming lanes; HK drives left.
  const left = theme === 'HK'
  const paint = day ? '#e2e2da' : neon ? '#8bd9fa' : gold ? '#c1b09e' : '#95a7b6'
  const center = neon ? '#b566ff' : day ? '#ffce73' : harbour ? '#efb450' : '#d5a469'
  const asphalt = day
    ? harbour
      ? '#51636d'
      : '#59646e'
    : neon
      ? '#211949'
      : gold
        ? '#232737'
        : harbour
          ? '#132a3b'
          : empire
            ? '#212837'
            : '#1a293b'
  rect(asphalt, -2.3, -2.3, pitch, pitch)
  // Four identical quadrants meet at the tile corners. Extend the tyre
  // bands along the straight approaches and keep all wear below the paint.
  const edge = pitch / 2
  const tyre = c.createLinearGradient(-edge, 0, edge, 0)
  tyre.addColorStop(0, '#030f2105')
  tyre.addColorStop(0.14, '#030f210d')
  tyre.addColorStop(0.5, '#030f2128')
  tyre.addColorStop(0.86, '#030f210d')
  tyre.addColorStop(1, '#030f2105')
  for (const x of [-edge, edge])
    for (const z of [-edge, edge]) light(x, z, 0.94, day ? '#e3deca2e' : '#95afd12c')
  if (harbour) harbourJunctions(c, day)
  const roadGlow = c.createLinearGradient(0, 1.7, 0, 2.3)
  roadGlow.addColorStop(0, '#071426b5')
  roadGlow.addColorStop(0.23, '#07142619')
  roadGlow.addColorStop(0.8, day ? '#abc1d516' : '#819dbe15')
  roadGlow.addColorStop(1, '#16203108')
  for (let side = 0; side < 4; side++) {
    c.rotate(Math.PI / 2)
    c.fillStyle = roadGlow
    c.fillRect(-1.55, 1.71, 3.1, 0.59)
    for (const lane of [1.9, 2.146]) {
      for (const offset of [-0.062, 0.062]) {
        c.fillStyle = tyre
        c.fillRect(-edge, lane + offset - 0.024, pitch, 0.048)
        if (high) {
          c.strokeStyle = '#05132820'
          c.lineWidth = 0.044
          c.beginPath()
          c.arc(1.51, 1.51, lane + offset - 1.51, 0, Math.PI / 2)
          c.stroke()
        }
      }
      c.save()
      c.translate((left ? 1 : -1) * 0.875, lane)
      c.scale(left ? 1 : -1, 1)
      c.fillStyle = paint
      c.beginPath()
      c.moveTo(0.12, 0)
      c.lineTo(0.011, 0.06)
      c.lineTo(0.034, 0.017)
      c.lineTo(-0.113, 0.017)
      c.lineTo(-0.113, -0.017)
      c.lineTo(0.034, -0.017)
      c.lineTo(0.011, -0.06)
      c.closePath()
      c.fill()
      c.restore()
    }
    rect(paint, -1.264, 1.77, 2.528, 0.015)
    rect(center, -1.275, 2.251, 2.55, neon ? 0.032 : 0.021)
    for (let i = -2; i <= 2; i++) rect(paint, i * 0.447 - 0.09, 2.017, 0.18, 0.02)
    rect(paint, (left ? 1 : -1) * 1.252 - 0.021, 1.76, 0.042, 0.534)
    for (const sign of [-1, 1]) {
      for (let i = 0; i < 5; i++) rect(paint, sign * 1.544 - 0.142, 1.78 + i * 0.107, 0.284, 0.061)
      // Kerb drains are recessed into the shaded shoulder.
      rect('#102337', sign * 0.49 - 0.07, 1.714, 0.14, 0.062)
      for (let j = -2; j <= 2; j++) rect('#69788b', sign * 0.49 + 0.025 * j, 1.723, 0.01, 0.044)
    }
  }
  square(1.755, 0.24, day ? '#2f3d4e' : '#050d18')
  square(1.71, 0.2, neon ? '#a180ff' : gold ? '#bd875e' : day ? '#e4e2d1' : '#617896')
  square(1.66, 0.15, day ? '#b0b5b5' : neon ? '#372e66' : gold ? '#493c43' : '#33445b')
  for (let i = -5; i <= 5; i++) {
    rect('#0c1d3433', -1.65, 0.3 * i, 3.3, 0.013)
    rect('#0c1d3433', 0.3 * i, -1.65, 0.013, 3.3)
  }
  for (let i = 0; i < 4; i++) {
    c.rotate(Math.PI / 2)
    for (const sign of [-1, 1]) {
      // Sloped kerb edge, kept clear of the two diagonal tree wells.
      const x = sign * 1.504
      rect(day ? '#858d93' : '#243449', x - 0.113, 1.604, 0.226, 0.075)
      rect(day ? '#d6d5c7' : '#657386', x - 0.098, 1.636, 0.196, 0.044)
      rect(day ? '#b1b4ae' : '#465666', x - 0.09, 1.68, 0.18, 0.022)
      rect(day ? '#f2eddb' : '#9ca6af', x - 0.086, 1.696, 0.172, 0.01)
      rect(day ? '#cab071' : '#9b8461', sign * 1.504 - 0.096, 1.608, 0.192, 0.048)
    }
    rect(day ? '#ffffff20' : '#c5d6ff14', -0.352, 1.365, 0.704, 0.258)
    // Paired tile insets, each ending short of the tactile crossing.
    const edging = neon
      ? '#8ceafa'
      : gold
        ? '#e5ae5f'
        : harbour
          ? '#7bbecd'
          : empire
            ? '#edc583'
            : '#9ab7cf'
    for (const side of [-1, 1]) {
      rect('#14233761', side * 0.953 - 0.339, 1.397, 0.678, 0.162)
      rect(edging, side * 0.953 - 0.287, 1.414, 0.574, 0.019)
      rect(edging, side * 0.953 - 0.287, 1.523, 0.574, 0.018)
    }
    if (harbour)
      for (const sign of [-1, 1]) {
        rect('#e2b15a', sign * 0.917 - 0.261, 1.743, 0.522, 0.022)
        rect('#e2b15a', sign * 0.917 - 0.261, 1.79, 0.522, 0.015)
      }
  }
  // A small amount of baked ambient shade remains at map scale. The
  // close view supplies contact shadows sized to the actual building.
  for (let j = 0; j < 6; j++) square(1.57 - j * 0.08, 0.12, '#0513290c')
  if (day) {
    c.save()
    c.translate(0.11, -0.19)
    for (let j = 0; j < 4; j++) square(1.414 - j * 0.079, 0.13, '#14283a08')
    c.restore()
  }
  for (const sign of [-1, 1]) {
    const x = sign * treeOffset,
      z = -x
    rect(day ? '#8c9ba0' : '#7785a0', x - 0.083, z - 0.083, 0.166, 0.166)
    rect(day ? '#39434a' : '#1d293b', x - 0.074, z - 0.074, 0.148, 0.148)
    if (high) {
      for (let i = -3; i <= 3; i++) rect('#7a8a96', x + i * 0.019 - 0.004, z - 0.064, 0.008, 0.128)
      rect('#152531', x - 0.035, z - 0.035, 0.07, 0.07)
    }
    // Opposite the tree well, the lamp is set into a separate brushed
    // steel shoe. Keep the pad visible when distant poles are culled.
    const p = sign * lampOffset
    rect(day ? '#657684' : '#202934', p - 0.066, p - 0.066, 0.132, 0.132)
    rect(day ? '#394953' : '#0b1d2c', p - 0.054, p - 0.054, 0.108, 0.108)
    if (high)
      for (const u of [-0.044, 0.044])
        for (const v of [-0.044, 0.044]) rect('#bbc7ce', p + u - 0.006, p + v - 0.006, 0.012, 0.012)
  }
  if (neon) {
    for (let side = 0; side < 4; side++) {
      c.rotate(Math.PI / 2)
      rect('#69e4ff', -0.55, 1.48, 1.1, 0.03)
      rect('#69e4ff', 0.55, 1.38, 0.03, 0.13)
      rect('#69e4ff', 0.55, 1.38, 0.36, 0.03)
      rect('#d5feff', 0.91, 1.35, 0.09, 0.09)
    }
  }
  if (!day) {
    const lamp = cornerLamp(theme)
    const lightColor = neon ? '#bc66ff' : gold ? '#ff7631' : harbour ? '#80ceea' : '#ffbe79'
    for (const sign of [-1, 1]) {
      const p = sign * lampOffset
      // An extended arm hangs over the crossing. Its outer falloff is
      // also visible across the centreline, in the neighbouring tile.
      const z = sign * lamp.head
      const reach = lamp.kind === 'arm' ? 0.925 : 0.877
      for (const dx of [0, -sign * pitch])
        for (const dz of [0, -sign * pitch]) light(p + dx, z + dz, reach, lightColor + '68')
      light(p, z, 0.337, neon ? '#97fcff87' : '#ffe6b18a')
      // Rim highlights just along the two tactile ramps nearest the post.
      for (const k of [-1, 1]) {
        rect(lightColor + 'b0', p + k * 0.091 - 0.013, sign * 1.671 - 0.03, 0.026, 0.06)
        rect(lightColor + '91', sign * 1.671 - 0.03, p + k * 0.091 - 0.013, 0.06, 0.026)
      }
      light(sign * 1.22, 0, 0.76, neon ? '#6ba7f440' : '#ffc77336')
      light(0, sign * 1.27, 0.69, neon ? '#b761e44d' : '#ffba6252')
      light(p, p, 0.24, neon ? '#ebcbffcc' : '#ffda9488')
      light(-p, p, 0.69, gold ? '#ffbb4044' : '#76baff44')
    }
  }
  if (high) {
    // Stamped utility hatch between the tire tracks and painted tactile pavers.
    c.save()
    c.translate(-0.27, 1.9)
    c.rotate(0.47)
    for (const [i, color] of [day ? '#263848' : '#030b17', asphalt].entries()) {
      c.beginPath()
      c.arc(0, 0, i === 0 ? 0.059 : 0.052, 0, Math.PI * 2)
      c.fillStyle = color
      c.fill()
    }
    for (let i = -2; i <= 2; i++) rect('#0113308c', -0.034, i * 0.013 - 0.003, 0.068, 0.006)
    c.restore()
    for (let side = 0; side < 4; side++) {
      c.rotate(Math.PI / 2)
      // Reflective lane studs, granite edge blocks and curb joints.
      for (let n = -4; n <= 4; n++) {
        const x = 0.299 * n
        rect(day ? '#656d73' : '#132237', x - 0.008, 1.663, 0.016, 0.047)
        rect(day ? '#e9edf1' : '#8a9fbb', x + 0.008, 1.663, 0.005, 0.047)
        rect(day ? '#485460' : '#132137', x - 0.018, 2.272, 0.036, 0.021)
        rect(day ? '#c6b471' : '#ffda91', x - 0.012, 2.275, 0.024, 0.011)
        if (!day) light(x, 2.279, 0.069, '#ff9d3041')
      }
      for (const sign of [-1, 1]) {
        for (let n = -4; n <= 4; n++)
          for (const offset of [-0.01, 0.01])
            rect('#fbe7ac99', sign * 1.504 + n * 0.021 - 0.005, 1.626 + offset, 0.009, 0.009)
      }
    }
  }
  const random = stream('asphalt')
  for (let i = 0; i < (high ? 3900 : 900); i++) {
    const ox = random() * pitch - pitch / 2,
      oz = random() * pitch - pitch / 2
    if (Math.max(Math.abs(ox), Math.abs(oz)) > 1.72)
      rect(i % 2 ? '#0009152b' : '#e7d9c420', ox, oz, random() * 0.021 + 0.002, 0.011)
  }
  return canvas
}
