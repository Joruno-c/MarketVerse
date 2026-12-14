import { CanvasTexture, Texture } from 'three'
import { stream } from './streetLife'

// A single optical mask shared by both lighting modes. Red is transmitted
// room light. Green marks emissive panels, lamps and monitors. Blue picks
// out reflective surfaces. Colour and occupancy stay in the wall shader.
let atlas: Texture | undefined
export function interiorAtlas(): Texture {
  if (atlas) return atlas
  if (typeof document === 'undefined') return new Texture()
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const c = canvas.getContext('2d')!
  for (let i = 0; i < 16; i++) {
    c.save()
    c.translate((i % 4) * 128, Math.floor(i / 4) * 128)
    c.beginPath()
    c.rect(0, 0, 128, 128)
    c.clip()
    office(c, i)
    c.restore()
  }
  atlas = new CanvasTexture(canvas)
  atlas.name = 'office-interiors'
  return atlas
}

function office(c: CanvasRenderingContext2D, index: number) {
  const rng = stream('desk', index)
  const rectangle = (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  const shade = c.createLinearGradient(0, 0, 0, 128)
  shade.addColorStop(0, '#541026')
  shade.addColorStop(0.27, '#ff3443')
  shade.addColorStop(0.56, '#e50b11')
  shade.addColorStop(0.83, '#9e0000')
  shade.addColorStop(1, '#290217')
  c.fillStyle = shade
  c.fillRect(0, 0, 128, 128)
  const wall = index % 2 === 1 ? 19 : 98
  rectangle(wall, 25, 5, 80, '#480018')
  rectangle(wall + 4, 25, 2, 80, '#a81775')
  for (let i = 0; i < 5; i++) {
    rectangle(i * 27, 30, 1, 76, '#69091866')
    rectangle(i * 27 + 1, 30, 1, 76, '#ff3c232e')
  }

  // Acoustic ceiling, rectangular ceiling lights and a recessed lintel.
  for (let i = 0; i < 3; i++) {
    const x = 14 + i * 39
    rectangle(x, 0, 1, 26, '#23022b99')
    if ((i + index) % 3 === 0) continue
    rectangle(x + 4, 18, 31, 6, '#722f47')
    rectangle(x + 5, 19, 29, 4, '#fffcba')
  }
  rectangle(0, 28, 128, 3, '#692141')
  rectangle(0, 31, 128, 2, '#f66024')

  if (index % 4 === 0) {
    // Open bookshelves.
    rectangle(37, 39, 58, 45, '#610325')
    for (let k = 0; k < 3; k++) {
      const y = 51 + k * 14
      for (let j = 0; j < 10; j++) {
        const h = 3 + rng() * 9
        rectangle(40 + j * 5, y - h, 3.6, h, rng() < 0.5 ? '#a2151b' : '#e2176c')
      }
      rectangle(35, y, 62, 2, '#290522')
    }
  } else {
    const h = 35 + Math.floor(8 * rng())
    rectangle(34, h, 44, 22, '#6b142d')
    rectangle(36, h + 2, 40, 18, '#be2857')
    rectangle(39, h + 4, 18, 14, '#be4848')
    rectangle(60, h + 5, 13, 1, '#f88273')
    rectangle(60, h + 9, 11, 1, '#f67d73')
    rectangle(60, h + 13, 12, 1, '#f88273')
  }
  const x = 12 + Math.floor(rng() * 38)
  // Desks, chairs and the profiles of office monitors.
  rectangle(0, 81, 128, 5, '#39001a')
  rectangle(0, 80, 128, 1.75, '#ca3a55')
  for (let i = 0; i < 2; i++) {
    const left = x + i * 49
    rectangle(left - 8, 86, 3, 22, '#2f0011')
    rectangle(left + 13, 66, 4, 14, '#360015')
    rectangle(left + 6, 78, 18, 2, '#49051a')
    if (index % 3 === i) continue
    rectangle(left, 59, 29, 17, '#200016')
    rectangle(left + 2, 61, 25, 13, i === 1 ? '#7149e0' : '#200025')
    if (i === 1) rectangle(left + 4, 62, 14, 2, '#9d9bea')
  }
  const chair = rng() < 0.5 ? 32 : 79
  rectangle(chair - 5, 95, 28, 5, '#28001b')
  rectangle(chair, 75, 19, 18, '#25001a')
  rectangle(chair + 8, 89, 4, 20, '#230317')
  if (index % 3 === 2) {
    c.fillStyle = '#240015'
    c.beginPath()
    c.ellipse(chair + 10, 63, 6, 8, -0.2, 0, Math.PI * 2)
    c.ellipse(chair + 10, 80, 12, 10, 0.2, 0, Math.PI * 2)
    c.fill()
  }
  if (index % 2 === 0) {
    const stem = wall < 50 ? 103 : 24
    for (let i = -2; i <= 2; i++) {
      c.fillStyle = i % 2 ? '#53032f' : '#371526'
      c.beginPath()
      c.ellipse(stem + 5 * i, 74 + Math.abs(i) * 4, 3.5, 14, i * 0.48, 0, Math.PI * 2)
      c.fill()
    }
    rectangle(stem - 8, 86, 16, 19, '#4f0312')
  }
  // Blinds partly drawn on selected panes.
  const length = [0, 4, 0, 11, 2, 3, 15, 0][index % 8]
  for (let i = 0; i < length; i++) {
    rectangle(0, 9 + i * 6, 128, 5, '#5d1a7ec7')
    rectangle(0, 9 + i * 6, 128, 1.4, '#9934accc')
  }
  const side = c.createLinearGradient(0, 0, 128, 0)
  side.addColorStop(0, '#210a00')
  side.addColorStop(0.19, '#18040a00')
  side.addColorStop(0.82, '#18040a00')
  side.addColorStop(1, '#200500')
  c.fillStyle = side
  c.fillRect(0, 0, 128, 128)
}
