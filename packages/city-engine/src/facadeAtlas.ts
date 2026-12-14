import { CanvasTexture, Texture } from 'three'
import { surfaces } from './architecture'
import { roofPlate } from './roofPlate'
import { editorWall } from './editorWall'
import { serverPlate } from './serverPlate'

// All lobbies are rectangular. Use the otherwise empty curved lobby
// slot for a wall panel, keeping the city on its existing 1024px atlas.
export const editorSlot = 16 - surfaces.lobby - 1
// As with the lobby, the structural podium is always rectangular.
export const serverSlot = 16 - surfaces.podium - 1

// One immutable atlas per lighting condition, shared by all the city's chunks.
// Roof cells occupy four rows. The next four contain full-width retail fronts.
// The two-pixel inset keeps mip filtering from pulling in the adjacent tile.
const atlases = new Map<boolean, Texture>()
const tile = 128
type Painter = CanvasRenderingContext2D

export function facadeAtlas(day: boolean): Texture {
  const cached = atlases.get(day)
  if (cached) return cached
  // Math and raycasting tests do not require WebGL or an HTML document.
  if (typeof document === 'undefined') return new Texture()
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = tile * 8
  const c = canvas.getContext('2d')!
  for (const finish of Object.values(surfaces)) {
    // The first sixteen surfaces have dedicated roof tiles. The remaining
    // finishes are procedural or share an unused cell below.
    if (finish < -16) continue
    for (const curved of [false, true]) {
      const slot = -finish - 1 + (curved ? 16 : 0)
      c.save()
      c.translate((slot % 8) * tile + 64, Math.floor(slot / 8) * tile + 64)
      c.beginPath()
      c.rect(-64, -64, 128, 128)
      c.clip()
      if (slot === editorSlot) c.drawImage(editorWall(day), -64, -64)
      else if (slot === serverSlot) c.drawImage(serverPlate(day), -64, -64)
      else roof(c, day, finish, curved)
      c.restore()
    }
  }
  for (let i = 0; i < 4; i++) {
    c.save()
    c.translate(0, (4 + i) * tile)
    c.beginPath()
    c.rect(0, 0, 1024, tile)
    c.clip()
    shop(c, day, i)
    c.restore()
  }
  const atlas = new CanvasTexture(canvas)
  // Values are painted directly in the display palette used by facade.ts.
  atlas.name = day ? 'facade-day' : 'facade-night'
  atlases.set(day, atlas)
  return atlas
}

function roof(c: Painter, day: boolean, finish: number, curved: boolean) {
  const slate = day ? '#8098ad' : '#394d69'
  const dark = day ? '#32465b' : '#16253f'
  const frame = day ? '#abbfd1' : '#6987a3'
  function edge(r: number, color: string, width: number) {
    c.strokeStyle = color
    c.lineWidth = width
    c.beginPath()
    if (curved) c.arc(0, 0, r, 0, Math.PI * 2)
    else c.rect(-r, -r, r * 2, r * 2)
    c.stroke()
  }
  const grad = c.createLinearGradient(-40, -64, 36, 64)
  grad.addColorStop(0, slate)
  grad.addColorStop(1, dark)
  c.fillStyle = grad
  c.fillRect(-64, -64, 128, 128)
  const {
    coin,
    vault,
    basin,
    chimney,
    vent,
    garden,
    clinic,
    solar,
    atrium,
    chip,
    edge: trim,
  } = surfaces
  if (finish === coin || finish === vault) {
    c.fillStyle = '#ab6833'
    c.fillRect(-64, -64, 128, 128)
    edge(50, '#573d29', 12)
    edge(57, '#edbe68', 8)
    edge(40, '#ffd481', 5)
    if (finish === vault) {
      edge(14, '#f7d687', 5)
      c.fillStyle = '#edbb69'
      for (let i = 0; i < 12; i++) {
        c.fillRect(-2, 21, 4, 12)
        c.rotate(Math.PI / 6)
      }
    }
    return
  }
  if (finish === basin || finish === chimney) {
    c.fillStyle = '#050f1d'
    c.fillRect(-64, -64, 128, 128)
    edge(55, slate, 21)
    edge(44, dark, 4)
    edge(58, frame, 4)
    return
  }
  if (finish === garden) {
    for (let i = 0; i < 16; i++)
      for (let j = 0; j < 15; j++) {
        c.fillStyle = ['#115141', '#287654', '#4f9361', '#63a677'][
          (i * j + 3 * i + 5 * j + (i ^ j)) % 4
        ]
        c.fillRect(i * 8 - 64, j * 9 - 64, 8, 9)
      }
    edge(57, frame, 9)
    return
  }
  if (finish === clinic || finish === chip) {
    c.scale(64, 64)
    roofPlate(c, day, curved, finish === chip, true)
    return
  }
  if (finish === solar || finish === atrium) {
    c.fillStyle = finish === solar ? '#20476b' : '#586e86'
    c.fillRect(-64, -64, 128, 128)
    c.fillStyle = '#94b4cd'
    for (let i = -60; i < 64; i += finish === solar ? 40 : 20) c.fillRect(i, -60, 2, 120)
    for (let i = -60; i < 64; i += finish === solar ? 17 : 30) c.fillRect(-60, i, 120, 2)
    c.fillStyle = '#ffffff32'
    c.rotate(-0.6)
    c.fillRect(-21, -100, 13, 200)
    c.fillRect(-3, -100, 5, 200)
    c.rotate(0.6)
  } else if (finish === trim || finish === vent) {
    const large = finish === vent
    const r = large ? 38 : 12
    c.fillStyle = dark
    c.fillRect(-r * (large ? 1.2 : 2.5), -r * 1.2, r * (large ? 2.4 : 5), r * 2.4)
    for (const x of large ? [0] : [-15, 15]) {
      c.fillStyle = frame
      c.beginPath()
      c.arc(x, 0, r, 0, Math.PI * 2)
      c.fill()
      c.fillStyle = dark
      c.beginPath()
      c.arc(x, 0, r * 0.82, 0, Math.PI * 2)
      c.fill()
      c.save()
      c.translate(x, 0)
      c.fillStyle = slate
      for (let i = 0; i < 8; i++) {
        c.fillRect(0, 0, r * 0.68, r * 0.19)
        c.rotate(Math.PI / 4)
      }
      c.restore()
    }
  } else {
    for (let i = 10; i < 60; i += 20) edge(i, '#04163322', 2)
  }
  edge(52, dark, 3)
  edge(58, frame, 5)
}

function shop(c: Painter, day: boolean, style: number) {
  const color = ['#ffdca2', '#9de5ff', '#ffc080', '#c5c5ff'][style]
  const deep = ['#412836', '#13354d', '#472735', '#1e2a50'][style]
  const rect = (x: number, y: number, w: number, h: number, fill: string) => {
    c.fillStyle = fill
    c.fillRect(x, y, w, h)
  }
  // Cabinet and lamp silhouettes sit behind the glass. Reflections cross
  // multiple bays but stop at the vertical mullions and entrance door.
  const interior = c.createLinearGradient(0, 0, 0, 128)
  interior.addColorStop(0.08, deep)
  interior.addColorStop(0.35, color)
  interior.addColorStop(0.79, deep)
  interior.addColorStop(1, color)
  c.fillStyle = interior
  c.fillRect(0, 0, 1024, 128)
  for (let i = 0; i < 12; i++) {
    const x = i * 85 + 2
    rect(x, 21, 85, 4, '#1e293a66')
    if (style === 0 && i % 3 === 0) {
      // Bronze vault door with a spoked wheel and recessed floor lighting.
      rect(x + 6, 26, 73, 74, deep)
      c.save()
      c.translate(x + 42, 63)
      for (const radius of [32, 28, 14]) {
        c.strokeStyle = color
        c.lineWidth = radius === 32 ? 4 : 2
        c.beginPath()
        c.arc(0, 0, radius, 0, 2 * Math.PI)
        c.stroke()
      }
      for (let j = 0; j < 6; j++) {
        rect(-1, 0, 3, 20, color)
        c.rotate(Math.PI / 3)
      }
      c.restore()
      rect(x + 10, 100, 62, 3, color)
    } else if (style === 1 && i % 2 === 0) {
      // Stacked server racks with independently lit status lamps.
      rect(x + 11, 26, 62, 77, '#061b32')
      for (let row = 0; row < 7; row++) {
        const y = 31 + row * 10
        rect(x + 15, y, 54, 7, '#27506a')
        rect(x + 18, y + 2, 23, 2, '#12243d')
        rect(x + 52, y + 2, 3, 3, (i + row) % 3 === 0 ? '#ffc991' : '#45ffee')
        rect(x + 60, y + 2, 3, 3, '#a8c6d3')
      }
      rect(x + 15, 101, 54, 2, color)
    } else if (style === 3 && i % 2 === 1) {
      // A faceted gallery exhibit on a narrow lit display stand.
      rect(x + 12, 24, 60, 73, deep)
      rect(x + 33, 78, 19, 20, '#8d80bd')
      rect(x + 25, 76, 35, 3, color)
      for (const sign of [-1, 1]) {
        c.fillStyle = sign > 0 ? '#9398eb' : '#ffe8ae'
        c.beginPath()
        c.moveTo(x + 42, 30)
        c.lineTo(x + 42 + sign * 14, 55)
        c.lineTo(x + 42, 72)
        c.fill()
      }
      rect(x + 32, 25, 21, 3, '#fff2dc')
    } else if (style === 2 && i % 3 !== 1) {
      rect(x + 9, 27, 66, 63, deep)
      for (let j = 0; j < 3; j++) {
        const y = 41 + j * 19
        rect(x + 13, y, 57, 2, color)
        for (let k = 0; k < 6; k++) {
          const h = 5 + ((i + 2 * j + 5 * k) % 8)
          rect(
            x + 16 + k * 9,
            y - h,
            6,
            h,
            ['#88cadd', '#ffa78c', '#ffecb2', '#bcb3dd'][(k + j + i) % 4],
          )
        }
      }
    } else {
      rect(x + 8, 32, 67, 40, deep)
      rect(x + 10, 34, 63, 36, '#416c84')
      for (let j = 0; j < 8; j++) {
        const h = 4 + (((i + style + 3 * j) * 13) % 25)
        rect(x + 12 + j * 7, 68 - h, 5, h, '#8db6c9')
      }
      rect(x + 11, 82, 61, 18, deep)
      rect(x + 9, 80, 65, 4, color)
      rect(x + 22, 68, 20, 11, '#1d3149')
      rect(x + 24, 70, 16, 7, '#82cadd')
      rect(x + 59, 9, 2, 25, deep)
      rect(x + 54, 32, 12, 6, '#fff6ce')
    }
    if (i % 4 === 1) {
      rect(x + 15, 85, 19, 21, '#a8907d')
      for (let j = -2; j <= 2; j++) {
        c.fillStyle = j % 2 ? '#49877a' : '#285b5a'
        c.beginPath()
        c.ellipse(x + 24 + j * 4, 75 + Math.abs(j) * 3, 4, 13, j * 0.42, 0, Math.PI * 2)
        c.fill()
      }
    }
  }
  rect(0, 0, 1024, 126, day ? '#34587974' : '#18436434')
  // Recessed foyer behind the two entrance doors. Paint the receding
  // ceiling and stone paving with a common vanishing point.
  rect(426, 17, 172, 96, '#162336')
  const lobby = c.createLinearGradient(0, 24, 0, 110)
  lobby.addColorStop(0, deep)
  lobby.addColorStop(0.44, color)
  lobby.addColorStop(0.77, '#405970')
  lobby.addColorStop(1, deep)
  c.fillStyle = lobby
  c.fillRect(433, 24, 158, 87)
  const sidePanel = (sign: number) => {
    const edge = 512 + sign * 79
    const interior = 512 + sign * 33
    c.fillStyle = deep
    c.beginPath()
    c.moveTo(edge, 24)
    c.lineTo(interior, 51)
    c.lineTo(interior, 83)
    c.lineTo(edge, 111)
    c.fill()
    for (const offset of [0, 16, 29, 38]) {
      const height = offset * 0.6
      const x = edge - sign * (3 + offset)
      rect(x, 26 + height, 1.5, 82 - height * 2, color + '96')
      rect(x - 3 * sign, 34 + height, 1, 67 - height * 2, color + '46')
    }
  }
  sidePanel(-1)
  sidePanel(1)
  for (let i = 0; i < 4; i++) {
    const w = 34 - i * 7
    rect(513 - w, 27 + i * 6, 2 * w, 2.5, '#ffefd5')
    rect(512 - w, 106 - i * 6, 2 * w, 1.5, color + '56')
  }
  rect(479, 52, 66, 28, deep + 'ac')
  rect(486, 67, 54, 16, '#142135')
  rect(483, 66, 60, 3, color)
  rect(500, 56, 24, 2, color)
  for (const x of [485, 531]) {
    rect(x, 73, 4, 18, '#34455b')
    rect(x, 71, 4, 4, color)
  }
  rect(433, 24, 158, 87, '#192e455e')
  c.save()
  c.transform(1, 0, -0.74, 1, 0, 0)
  for (let x = 22; x < 1200; x += 227) {
    rect(x, 0, 34, 127, '#d5feff1e')
    rect(x + 44, 0, 5, 127, '#efffff31')
  }
  c.restore()
  for (let i = 0; i <= 12; i++) {
    const x = i * 85
    rect(x - 2, 0, 9, 128, '#14263a')
    rect(x, 0, 2, 128, '#7a9ab0')
  }
  for (const x of [496, 524]) {
    rect(x - 2, 60, 7, 27, '#122940')
    rect(x, 61, 4, 24, '#c4e0e7')
    rect(x + 1, 61, 1.2, 24, '#fff4e2')
  }
  rect(0, 0, 1024, 17, '#182941')
  rect(0, 17, 1024, 4, color)
  rect(0, 111, 1024, 4, color)
  rect(0, 115, 1024, 13, '#14263c')
  // Carry the door glass all the way down to the stone landing.
  rect(433, 107, 158, 21, '#122c42')
  // Reflected strips on the two leaves meet the landing's light pools.
  for (const x of [440, 518]) {
    rect(x, 105, 66, 14, color + '58')
    rect(x + 4, 107, 58, 3, color)
    rect(x + 11, 112, 44, 4, '#fff1b286')
  }
  rect(509, 107, 5, 21, '#56728a')
  rect(433, 121, 158, 4, '#94aecc')
  for (let i = 0; i < 12; i++) {
    rect(i * 85 + 14, 10, 61, 2, '#94aecc')
    const x = i * 85 + 44
    const wash = c.createRadialGradient(x, 22, 0, x, 22, 31)
    wash.addColorStop(0, '#ffe3a6a8')
    wash.addColorStop(1, '#ffdc9f00')
    c.fillStyle = wash
    c.fillRect(x - 32, 0, 64, 55)
    rect(x - 6, 14, 12, 2, '#fff8d7')
  }
}
