// Two static plates for the whole district. The recessed mullions,
// indented courses of light and bronze rails share the same artwork in
// the lightweight view and in the WebGL atlas, with no per-window geometry.
const plates = new Map<boolean, HTMLCanvasElement>()
export function editorWall(day: boolean) {
  const cached = plates.get(day)
  if (cached) return cached
  const plate = document.createElement('canvas')
  plate.width = plate.height = 128
  const c = plate.getContext('2d')!
  const glass = c.createLinearGradient(0, 0, 128, 28)
  glass.addColorStop(0, day ? '#284357' : '#071831')
  glass.addColorStop(0.36, day ? '#416d83' : '#113950')
  glass.addColorStop(1, day ? '#1c354c' : '#071129')
  c.fillStyle = glass
  c.fillRect(0, 0, 128, 128)
  c.fillStyle = '#04122966'
  for (let i = 14; i < 122; i += 10) c.fillRect(i, 0, 2, 128)
  for (let i = 4; i < 126; i += 6) c.fillRect(7, i, 114, 1)
  for (const x of [6, 117]) {
    c.fillStyle = day ? '#d5a367' : '#cd8542'
    c.fillRect(x, 0, 5, 128)
    c.fillStyle = day ? '#ffe2a8' : '#ffdb83'
    c.fillRect(x + 1, 0, 2, 128)
  }
  const cool = day ? '#aae3ed' : '#67f4ff'
  const warm = day ? '#ffce8b' : '#ffbf65'
  const lengths = [46, 27, 57, 33, 19, 46, 22, 32, 47]
  const indent = [0, 1, 1, 2, 2, 1, 0, 1, 0]
  for (const [i, width] of lengths.entries()) {
    const x = 22 + indent[i] * 13
    const y = 15 + i * 12
    c.fillStyle = i % 3 === 0 ? warm : cool
    c.globalAlpha = day ? 0.1 : 0.2
    c.fillRect(x - 2, y - 2, width + 4, 8)
    c.globalAlpha = 1
    c.fillRect(x, y, width, 4)
    if (i % 2 === 0) {
      c.fillStyle = '#e6f4ff'
      c.fillRect(x + width + 5, y, 10, 4)
    }
  }
  plates.set(day, plate)
  return plate
}
