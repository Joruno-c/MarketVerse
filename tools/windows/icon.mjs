import { Buffer } from 'node:buffer'

// The five polygons of apps/web/public/mark.svg. ICO uses bottom-up BGRA
// and a padded transparency bitmask. No system icon or remote font needed.
const mark = [
  [
    0x3386ff,
    [
      [2, 13],
      [10, 8],
      [10, 30],
      [2, 35],
    ],
  ],
  [
    0x5ecaff,
    [
      [14, 7],
      [22, 2],
      [22, 35],
      [14, 30],
    ],
  ],
  [
    0x446bff,
    [
      [26, 13],
      [37, 6],
      [37, 28],
      [26, 35],
    ],
  ],
  [
    0x2464ea,
    [
      [2, 13],
      [10, 8],
      [22, 23],
      [22, 35],
      [10, 20],
    ],
  ],
  [
    0x8ce5ff,
    [
      [22, 23],
      [37, 6],
      [37, 17],
      [22, 35],
    ],
  ],
]
function pixel(x, y) {
  let rgb = 0
  for (const [color, path] of mark) {
    let inside = false
    for (let k = 0; k < path.length; k++) {
      const [a, b] = path[k],
        [c, d] = path[(k + 1) % path.length]
      if (b > y !== d > y && x < a + ((c - a) * (y - b)) / (d - b)) inside = !inside
    }
    if (inside) rgb = color
  }
  return rgb
}
function bitmap(size) {
  const stride = Math.ceil(size / 32) * 4,
    end = 40 + size * size * 4
  const out = Buffer.alloc(end + stride * size)
  out.writeUInt32LE(40)
  out.writeUInt32LE(size, 4)
  out.writeUInt32LE(size * 2, 8)
  out.writeUInt16LE(1, 12)
  out.writeUInt16LE(32, 14)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const offset = 40 + ((size - y - 1) * size + x) * 4
      const sum = [0, 0, 0]
      let n = 0
      for (let v = 0; v < 4; v++)
        for (let u = 0; u < 4; u++) {
          const rgb = pixel((40 * (x + (u + 0.5) / 4)) / size, (40 * (y + (v + 0.5) / 4)) / size)
          if (rgb) {
            n++
            for (let k = 0; k < 3; k++) sum[k] += (rgb >> (8 * k)) & 255
          }
        }
      if (!n) out[end + (size - y - 1) * stride + (x >> 3)] |= 128 >> (x % 8)
      else for (let k = 0; k < 3; k++) out[offset + k] = Math.round(sum[k] / n)
      out[offset + 3] = Math.round((n * 255) / 16)
    }
  return out
}

export function appIcon() {
  const sizes = [16, 24, 32, 48, 64]
  const header = Buffer.alloc(6 + 16 * sizes.length)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(sizes.length, 4)
  let offset = header.length
  const images = sizes.map((size, i) => {
    const bytes = bitmap(size),
      start = 6 + i * 16
    header[start] = header[start + 1] = size
    header.writeUInt16LE(1, start + 4)
    header.writeUInt16LE(32, start + 6)
    header.writeUInt32LE(bytes.length, start + 8)
    header.writeUInt32LE(offset, start + 12)
    offset += bytes.length
    return bytes
  })
  return Buffer.concat([header, ...images])
}
