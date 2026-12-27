import { Buffer } from 'node:buffer'
import { crc32, deflateSync } from 'node:zlib'

// Five flat faces of apps/web/public/mark.svg on its native 40 × 40 grid.
// Rasterize the app tile at build time without a browser, image CLI or native add-ons.
const faces = [
  [
    [51, 134, 255],
    [
      [2, 13],
      [10, 8],
      [10, 30],
      [2, 35],
    ],
  ],
  [
    [94, 202, 255],
    [
      [14, 7],
      [22, 2],
      [22, 35],
      [14, 30],
    ],
  ],
  [
    [68, 107, 255],
    [
      [26, 13],
      [37, 6],
      [37, 28],
      [26, 35],
    ],
  ],
  [
    [36, 100, 234],
    [
      [2, 13],
      [10, 8],
      [22, 23],
      [22, 35],
      [10, 20],
    ],
  ],
  [
    [140, 229, 255],
    [
      [22, 23],
      [37, 6],
      [37, 17],
      [22, 35],
    ],
  ],
].reverse()

function pixel(x, y) {
  const dx = Math.max(Math.abs(x - 0.5) - 0.252, 0)
  const dy = Math.max(Math.abs(y - 0.5) - 0.252, 0)
  if (dx * dx + dy * dy > 0.18 * 0.18) return
  const u = 19.5 + (x - 0.5) * 55
  const v = 18.5 + (y - 0.5) * 55
  for (const [rgb, loop] of faces) {
    let hit = false
    for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
      const [a, b] = loop[i],
        [c, d] = loop[j]
      if (b > v !== d > v && u < ((c - a) * (v - b)) / (d - b) + a) hit = !hit
    }
    if (hit) return rgb
  }
  return [16 - 11 * y, 40 - 23 * y, 78 - 41 * y]
}

function integer(n) {
  const bytes = Buffer.alloc(4)
  bytes.writeUInt32BE(n)
  return bytes
}
function chunk(name, bytes) {
  const body = Buffer.concat([Buffer.from(name), bytes])
  return Buffer.concat([integer(bytes.length), body, integer(crc32(body))])
}
const cache = new Map()
export function icon(size, opaque = false) {
  const key = opaque ? 'opaque-' + size : size
  if (cache.has(key)) return cache.get(key)
  const channels = opaque ? 3 : 4
  const samples = size <= 64 ? 8 : size <= 256 ? 4 : 2
  const raw = Buffer.alloc(size * (1 + channels * size))
  for (let y = 0, offset = 0; y < size; y++) {
    offset++ // PNG scanline filter: none
    for (let x = 0; x < size; x++, offset += channels) {
      let r = 0,
        g = 0,
        b = 0,
        n = 0
      for (let i = 0; i < samples; i++)
        for (let j = 0; j < samples; j++) {
          const value = pixel((x + (i + 0.5) / samples) / size, (y + (j + 0.5) / samples) / size)
          if (!value && !opaque) continue
          const rgb = value ?? [8, 16, 30]
          r += rgb[0]
          g += rgb[1]
          b += rgb[2]
          n++
        }
      if (n) {
        raw[offset] = Math.round(r / n)
        raw[offset + 1] = Math.round(g / n)
        raw[offset + 2] = Math.round(b / n)
        if (!opaque) raw[offset + 3] = Math.round((255 * n) / (samples * samples))
      }
    }
  }
  const result = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk(
      'IHDR',
      Buffer.concat([integer(size), integer(size), Buffer.from([8, opaque ? 2 : 6, 0, 0, 0])]),
    ),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ])
  cache.set(key, result)
  return result
}

export function macIcon() {
  const body = Buffer.concat(
    Object.entries({
      icp4: 16,
      icp5: 32,
      icp6: 64,
      ic07: 128,
      ic08: 256,
      ic09: 512,
      ic10: 1024,
      ic11: 32,
      ic12: 64,
      ic13: 256,
      ic14: 512,
    }).flatMap(([name, size]) => {
      const png = icon(size)
      return [Buffer.from(name), integer(8 + png.length), png]
    }),
  )
  return Buffer.concat([Buffer.from('icns'), integer(8 + body.length), body])
}
