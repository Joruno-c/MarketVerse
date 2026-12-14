// Each lighting condition needs a single 128px tile. Its left half is
// a backlit service rack, its upper-right quadrant a rooftop exhaust fan.
const plates = new Map<boolean, HTMLCanvasElement>()

export function serverPlate(day: boolean) {
  const cached = plates.get(day)
  if (cached) return cached
  const sheet = document.createElement('canvas')
  sheet.width = sheet.height = 128
  const c = sheet.getContext('2d')!
  const rim = day ? '#c0d0de' : '#7292aa'
  const blue = day ? '#278997' : '#43efff'
  const gold = day ? '#cc873c' : '#ffcb70'
  c.fillStyle = day ? '#263f55' : '#071a32'
  c.fillRect(0, 0, 128, 128)
  const alloy = c.createLinearGradient(0, 0, 64, 0)
  alloy.addColorStop(0, rim)
  alloy.addColorStop(0.23, day ? '#4d6d88' : '#16324c')
  alloy.addColorStop(0.77, day ? '#304962' : '#0b233d')
  alloy.addColorStop(1, rim)
  c.fillStyle = alloy
  c.fillRect(0, 0, 64, 128)
  for (const edge of [5, 56]) {
    c.fillStyle = blue
    c.fillRect(edge, 4, 3, 120)
  }
  for (let row = 0; row < 9; row++) {
    const y = 7 + row * 13
    c.fillStyle = '#051426'
    c.shadowBlur = 0
    c.fillRect(10, y, 44, 11)
    c.fillStyle = rim
    c.fillRect(10, y, 44, 1)
    for (let x = 13; x <= 28; x += 4) c.fillRect(x, y + 3, 2, 6)
    for (let i = 0; i < 3; i++) {
      c.fillStyle = (row + i) % 4 === 0 ? gold : (row * 3 + i) % 5 === 2 ? '#375471' : blue
      if (!day) {
        c.shadowColor = c.fillStyle
        c.shadowBlur = 4
      }
      c.fillRect(33 + i * 7, y + 4, 5, 4)
    }
  }
  c.shadowBlur = 0
  c.translate(96, 32)
  function disc(radius: number, color: string) {
    c.beginPath()
    c.arc(0, 0, radius, 0, 2 * Math.PI)
    c.fillStyle = color
    c.fill()
  }
  const casing = c.createLinearGradient(-27, -24, 30, 32)
  casing.addColorStop(0, rim)
  casing.addColorStop(0.56, day ? '#59758a' : '#203957')
  casing.addColorStop(1, rim)
  c.fillStyle = casing
  c.fillRect(-30, -30, 60, 60)
  c.fillStyle = '#152640'
  for (const x of [-25, 22]) for (const y of [-25, 22]) c.fillRect(x, y, 3, 3)
  disc(28, '#152640')
  disc(26, gold)
  disc(23, '#08172d')
  const blades = c.createRadialGradient(0, 0, 5, 0, 0, 22)
  blades.addColorStop(0, '#1a344d')
  blades.addColorStop(0.7, day ? '#bde5eb' : '#69c5e9')
  blades.addColorStop(1, '#335972')
  c.fillStyle = blades
  for (let i = 0; i < 7; i++) {
    c.rotate((Math.PI * 2) / 7)
    c.beginPath()
    c.moveTo(-3, -4)
    c.quadraticCurveTo(-11, -16, -2, -21)
    c.lineTo(7, -19)
    c.quadraticCurveTo(-2, -14, 2, -4)
    c.fill()
  }
  c.strokeStyle = '#041320ac'
  c.lineWidth = 1
  for (const radius of [11, 16, 20]) {
    c.beginPath()
    c.arc(0, 0, radius, 0, 2 * Math.PI)
    c.stroke()
  }
  disc(7, '#12263a')
  disc(5, rim)
  plates.set(day, sheet)
  return sheet
}
