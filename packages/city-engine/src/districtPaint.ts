import { buildingDistrict } from './architectureProfile'
import { pitch, type Tower } from './layout'

// Cell 0 is transparent, preserving the ordinary city paving. Use one small
// shared sheet for all plots. Shading, contact shadows and traffic stay on
// their usual layers in both renderers.
export const networks = 7
export const districtTypes = [
  '',
  '半导体',
  '金融',
  '消费',
  '新能源',
  '医药',
  '房地产',
  '加密资产',
] as const
export const districtCell = 192
const cache = new WeakMap<Tower, number>()
export function pavingFor(t: Tower) {
  const known = cache.get(t)
  if (known !== undefined) return known
  const name = buildingDistrict(t)
  const n = districtTypes.findIndex((d) => d === name)
  const tile = n > 0 ? n : 0
  cache.set(t, tile)
  return tile
}
export function sectorAtlas(day: boolean, software = false) {
  const image = document.createElement('canvas')
  const size = districtCell
  image.width = 4 * size
  image.height = 2 * size
  const ctx = image.getContext('2d', { willReadFrequently: software })!
  const blue = day ? '#267eae' : '#70ceff'
  const mint = day ? '#377e71' : '#51dcac'
  const brass = day ? '#b67d39' : '#f6c770'
  const white = day ? '#f8f2df' : '#a4c7d7'
  const stone = day ? '#b2c6cd' : '#465f75'
  const leaf = day ? '#689c66' : '#2a685c'
  function rect(color: string, x: number, z: number, w: number, d: number) {
    ctx.fillStyle = color
    ctx.fillRect(x - w / 2, z - d / 2, w, d)
  }
  function dot(color: string, x: number, z: number, r: number) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(x, z, r, 0, 2 * Math.PI)
    ctx.fill()
  }
  for (let n = 1; n < districtTypes.length; n++) {
    ctx.save()
    ctx.translate(((n % 4) + 0.5) * size, ((n >> 2) + 0.5) * size)
    ctx.scale(size / pitch, size / pitch)
    ctx.globalAlpha = day ? 0.88 : 0.76
    // Join four approach strips at the corners. No marks can cross the
    // raised kerb or cover a roadway, zebra crossing or traffic signal.
    for (let k = 0; k < 4; k++) {
      ctx.rotate(Math.PI / 2)
      switch (districtTypes[n]) {
        case '半导体':
          // Two channels of a cooling manifold, with regular isolators.
          rect(stone, 0, 1.433, 2.906, 0.103)
          rect(blue, 0, 1.437, 2.894, 0.047)
          rect(blue, 0, 1.528, 3.096, 0.033)
          for (const x of [-1.31, -0.72, 0.72, 1.31]) {
            rect(stone, x, 1.476, 0.084, 0.195)
            rect(white, x, 1.476, 0.036, 0.174)
          }
          break
        case '金融':
          // A brass grid laid into the broad, pale stone office forecourt.
          for (let i = -6; i <= 6; i++) rect(i % 2 ? stone : white, 0.216 * i, 1.428, 0.201, 0.25)
          rect(brass, 0, 1.534, 3.092, 0.044)
          for (const x of [-0.44, 0.44]) rect(brass, x, 1.418, 0.036, 0.236)
          break
        case '消费':
          // A terracotta promenade with a checked border and door mats.
          for (let i = -10; i <= 10; i++)
            rect(i % 2 ? '#ce7457' : white, i * 0.137, 1.475, 0.127, 0.141)
          rect('#bd6451', 0, 1.411, 0.684, 0.305)
          rect(brass, 0, 1.547, 0.663, 0.022)
          break
        case '新能源':
          // Two charging bays and a small turbine rose on each approach.
          for (const x of [-0.874, 0.874]) {
            rect(mint, x, 1.426, 0.705, 0.255)
            rect(stone, x, 1.426, 0.621, 0.18)
            ctx.save()
            ctx.translate(x, 1.426)
            for (let blade = 0; blade < 3; blade++) {
              ctx.rotate((Math.PI * 2) / 3)
              rect(white, 0, 0.058, 0.036, 0.106)
            }
            ctx.restore()
          }
          rect(mint, 0, 1.524, 2.947, 0.029)
          break
        case '医药':
          for (const x of [-0.98, 0.98]) {
            rect(leaf, x, 1.388, 0.904, 0.286)
            for (let j = -2; j <= 2; j++) dot(mint, x + j * 0.165, 1.436, j % 2 ? 0.058 : 0.085)
          }
          rect(white, 0, 1.427, 0.672, 0.276)
          rect(mint, 0, 1.427, 0.22, 0.064)
          rect(mint, 0, 1.427, 0.064, 0.225)
          break
        case '房地产':
          rect(leaf, 0, 1.412, 2.962, 0.233)
          for (let j = -2; j <= 2; j++) rect(white, j * 0.128, 1.416, 0.102, 0.26)
          for (const x of [-1.17, -0.7, 0.7, 1.17]) {
            dot(stone, x, 1.415, 0.145)
            dot(mint, x, 1.415, 0.1)
          }
          break
        case '加密资产':
          rect(day ? '#6246b4' : '#ad7ffe', 0, 1.472, 2.978, 0.051)
          for (const x of [-1.362, -0.526, 0.526, 1.362]) {
            dot(day ? '#704ac0' : '#9169ff', x, 1.472, 0.108)
            dot(white, x, 1.472, 0.05)
          }
          break
      }
    }
    ctx.restore()
  }
  return image
}
