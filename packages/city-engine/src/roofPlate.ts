// Local [-1, 1] roof coordinates. WebGL paints these into its shared atlas
// once. The software view uses the same drawing on a still, enlarged roof.
type Pen = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

function rim(c: Pen, round: boolean, radius: number, width: number, color: string) {
  c.strokeStyle = color
  c.lineWidth = width
  c.beginPath()
  if (round) c.arc(0, 0, radius, 0, Math.PI * 2)
  else c.rect(-radius, -radius, 2 * radius, 2 * radius)
  c.stroke()
}

// A fixed dielectric sheen crosses the square die grid. Use a single path
// for the lines, with endpoints on a smaller circle to avoid any clipping.
function wafer(c: Pen, day: boolean, fine: boolean) {
  const coat = c.createLinearGradient(-0.76, -0.48, 0.78, 0.46)
  coat.addColorStop(0, day ? '#366387' : '#1b4269')
  coat.addColorStop(0.21, day ? '#93e5e9' : '#4eb5c9')
  coat.addColorStop(0.44, day ? '#5074ba' : '#395390')
  coat.addColorStop(0.64, day ? '#ab98db' : '#8171c8')
  coat.addColorStop(0.86, day ? '#b7ded7' : '#69b3cd')
  coat.addColorStop(1, '#476097')
  c.fillStyle = coat
  c.beginPath()
  c.arc(0, 0, 0.935, 0, Math.PI * 2)
  c.fill()
  const count = fine ? 7 : 3
  c.beginPath()
  for (let i = -count; i <= count; i++) {
    const p = (0.84 * i) / count
    const end = Math.sqrt(0.894 * 0.894 - p * p)
    c.moveTo(p, -end)
    c.lineTo(p, end)
    c.moveTo(-end, p)
    c.lineTo(end, p)
  }
  c.lineWidth = fine ? 0.017 : 0.03
  c.strokeStyle = day ? '#133753b3' : '#0c2242aa'
  c.stroke()
  rim(c, true, 0.913, 0.039, '#bcecff')
}

export function roofPlate(c: Pen, day: boolean, round: boolean, chip: boolean, fine: boolean) {
  if (chip && round) {
    wafer(c, day, fine)
    return
  }
  c.fillStyle = chip ? '#0c2033' : '#124a69'
  if (round) {
    c.beginPath()
    c.arc(0, 0, 0.948, 0, 2 * Math.PI)
    c.fill()
  } else c.fillRect(-0.976, -0.976, 1.952, 1.952)
  if (chip) {
    const n = fine ? 3 : 1
    c.fillStyle = day ? '#ffd08b' : '#f4c778'
    for (let i = -n; i <= n; i++) {
      const p = (i * 0.55) / n
      for (const sign of [-1, 1]) {
        c.fillRect(p - 0.046, sign * 0.711 - 0.135, 0.092, 0.27)
        c.fillRect(sign * 0.711 - 0.135, p - 0.046, 0.27, 0.092)
      }
    }
    rim(c, false, 0.451, 0.078, '#4b94b9')
    c.fillStyle = '#1d5374'
    if (fine) for (let i = -3; i <= 3; i++) c.fillRect(i * 0.099 - 0.022, -0.34, 0.044, 0.68)
    else c.fillRect(-0.3, -0.3, 0.6, 0.6)
  } else {
    c.fillStyle = '#dffffa'
    c.fillRect(-0.438, -0.141, 0.876, 0.282)
    c.fillRect(-0.141, -0.438, 0.282, 0.876)
    rim(c, round, 0.671, 0.047, '#86e9f3')
  }
  rim(c, round, 0.87, 0.067, day ? '#aac7db' : '#7498b6')
}
