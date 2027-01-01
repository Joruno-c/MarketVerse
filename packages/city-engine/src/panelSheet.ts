import type { PanelStyle } from './panels'

// Glass and louvers share a transparent contact sheet. The original wall
// supplies the mullions, so brick, stone, brass and enamel keep their colour.
// Maximum of 4 layouts × 2 times of day × 2 activity levels per renderer.
export const cellWidth = 16
export const cellHeight = 12
export const maxBays = 16
export const maxFloors = 48

export function panelSheet(style: PanelStyle, day: boolean, bright: boolean, still: boolean) {
  const sheet = document.createElement('canvas')
  sheet.width = cellWidth * maxBays
  sheet.height = cellHeight * maxFloors
  const g = sheet.getContext('2d', still ? { willReadFrequently: true } : undefined)!
  const fin = style === 'Fin'
  const pier = style === 'Pier'
  const band = style === 'Band'
  const dx = pier ? 3 : band ? 0 : 2
  const dy = fin || pier ? 1 : band ? 3 : 2
  const width = cellWidth - 2 * dx
  const height = cellHeight - 2 * dy
  for (let row = 0; row < maxFloors; row++) {
    for (let col = 0; col < maxBays; col++) {
      const x = col * cellWidth + dx
      const y = row * cellHeight + dy
      if (fin) {
        g.fillStyle = day ? '#071c39aa' : '#031122be'
        g.fillRect(x, y, width, height)
        g.fillStyle = day ? '#deefffb7' : '#aacfe989'
        g.fillRect(x + 1, y, 2, height)
        g.fillStyle = '#6595b446'
        g.fillRect(x + 3, y, 4, height)
        continue
      }
      const tone = Math.imul(1 + (row + 11) * (col + 79), 2654435761) >>> 24
      const lit = !day && tone > (bright ? 185 : 227)
      g.fillStyle = lit
        ? col % 3 === 1
          ? '#a5d6ef'
          : '#ecb46d'
        : day
          ? tone < 128
            ? '#345875'
            : '#416986'
          : tone < 128
            ? '#102945'
            : '#1a3655'
      g.fillRect(x, y, width, height)
      g.fillStyle = '#07132288'
      g.fillRect(x, y, 1, height)
      g.fillRect(x, y, width, 2)
      g.fillStyle = '#c0e9ff41'
      g.fillRect(x + 1, y + height - 1, width - 1, 1)
      if (!pier) g.fillRect(x, y + height, width, 1)
      if (band) {
        g.fillStyle = '#10243991'
        g.fillRect(x + 8, y, 1, height)
      }
    }
  }
  return sheet
}
