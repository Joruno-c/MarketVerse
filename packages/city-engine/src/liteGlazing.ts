// Draw in the wall's projected unit square. The caller supplies its two
// axes, so narrow foreshortened faces need no mask or intermediate canvas.
type Pen = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D
const soffits = ['#f6bd79', '#8bd9ff', '#ffb477', '#baa2ff']
const interiors = ['#ffedc6', '#d2f5ff', '#ffd3ac', '#b9cfff']

export function glazedHall(
  ctx: Pen,
  width: number,
  day: boolean,
  lobby: boolean,
  entry: boolean,
  style: number,
) {
  const lamps = interiors[style] ?? interiors[1]
  const rim = soffits[style] ?? soffits[1]
  const falloff = ctx.createLinearGradient(0, 0, 0, 1)
  falloff.addColorStop(0, day ? '#426383' : '#142840')
  falloff.addColorStop(0.19, day ? '#b1cdd4' : lamps)
  falloff.addColorStop(0.46, day ? '#7295a8' : lobby ? '#856753' : '#487394')
  falloff.addColorStop(0.87, day ? '#3a617c' : '#162c48')
  falloff.addColorStop(1, day ? '#22465d' : '#0c1b35')
  ctx.fillStyle = falloff
  ctx.fillRect(0, 0, 1, 1)
  const panes = Math.min(10, Math.max(3, Math.round(width / (lobby ? 14 : 10))))
  const frame = Math.min(0.049, 1.2 / width)
  // The mullions continue down to the sill. Warm pools of light are
  // architectural lighting, independent of the office activity signal.
  for (let i = 0; i < panes; i++) {
    const x = i / panes
    ctx.fillStyle = '#0c223eaf'
    ctx.fillRect(x, 0, frame, 1)
    if (lobby && width > 36) {
      ctx.fillStyle = day ? '#f4ffffa6' : lamps
      ctx.fillRect(x + 0.24 / panes, 0.176, 0.55 / panes, 0.061)
      ctx.fillStyle = '#10284378'
      ctx.fillRect(x + 0.072 / panes, 0.676, 0.86 / panes, 0.197)
      if (width > 74 && i % 2 === 0) {
        // A recessed display niche and a lit counter below each pendant.
        ctx.fillStyle = day ? '#1c475daf' : '#102840d9'
        ctx.fillRect(x + 0.143 / panes, 0.335, 0.66 / panes, 0.334)
        ctx.fillStyle = rim
        ctx.fillRect(x + 0.22 / panes, 0.405, 0.41 / panes, 0.065)
        ctx.fillRect(x + 0.13 / panes, 0.679, 0.73 / panes, 0.051)
      }
    }
  }
  ctx.fillStyle = day ? '#f7ffff47' : '#d4faff21'
  ctx.beginPath()
  ctx.moveTo(0.28, 0)
  ctx.lineTo(0.44, 0)
  ctx.lineTo(0.29, 1)
  ctx.lineTo(0.13, 1)
  ctx.fill()
  if (entry && width > 32) {
    ctx.fillStyle = day ? '#dbddd3' : rim
    ctx.fillRect(0.381, 0.196, 0.238, 0.804)
    ctx.fillStyle = day ? '#183c55' : '#17263b'
    ctx.fillRect(0.396, 0.259, 0.208, 0.741)
    if (width > 74) {
      ctx.fillStyle = day ? '#50879c' : '#ad7652'
      ctx.fillRect(0.411, 0.318, 0.178, 0.557)
      ctx.fillStyle = lamps
      ctx.fillRect(0.431, 0.377, 0.138, 0.048)
      ctx.fillRect(0.416, 0.806, 0.168, 0.044)
      ctx.fillStyle = '#1a3348'
      ctx.fillRect(0.432, 0.472, 0.136, 0.274)
    }
    ctx.fillStyle = day ? '#93c7d8' : '#ffe3a4'
    ctx.fillRect(0.5 - frame * 0.5, 0.275, frame, 0.704)
    ctx.fillRect(0.452, 0.581, 0.096, 0.035)
  }
  ctx.fillStyle = day ? '#ceeeff' : rim
  ctx.fillRect(0, 0.079, 1, 0.056)
  ctx.fillStyle = day ? '#ced4d3' : lobby ? '#cf9966' : '#d0f9ff'
  ctx.fillRect(0, 0.939, 1, 0.061)
}

// The angular specular peak follows the facing normal of each facet.
// Static colours keep metal highlights separate from the quote palette.
export function brassFacet(face: number, day: boolean) {
  const shine = Math.max(0, 1 - 4.6 * Math.abs(face - 0.799))
  const ambient = day ? 27 : 0
  const r = Math.min(255, Math.round(144 + face * 110 + shine * 56 + ambient))
  const g = Math.round(82 + face * 96 + shine * 55 + ambient)
  const b = Math.round(34 + face * 57 + shine * 58 + ambient)
  return 'rgb(' + r + ',' + g + ',' + b + ')'
}

// The transform supplied by the caller maps the unit circle to the
// actual projected ellipse, including roof taper, eccentricity and yaw.
export function brassSeal(ctx: Pen, large: boolean, round: boolean) {
  ctx.fillStyle = '#96592e'
  ctx.strokeStyle = '#ffdd96'
  ctx.lineWidth = 0.062
  ctx.beginPath()
  if (round) ctx.arc(0, 0, 0.833, 0, 2 * Math.PI)
  else ctx.rect(-0.833, -0.833, 1.666, 1.666)
  ctx.fill()
  ctx.stroke()
  if (!large) return
  ctx.beginPath()
  if (round) ctx.arc(0, 0, 0.224, 0, 2 * Math.PI)
  else ctx.rect(-0.224, -0.224, 0.448, 0.448)
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5,
      s = Math.sin(a),
      c = Math.cos(a)
    ctx.moveTo(c * 0.397, s * 0.397)
    ctx.lineTo(c * 0.661, s * 0.661)
  }
  ctx.stroke()
}
