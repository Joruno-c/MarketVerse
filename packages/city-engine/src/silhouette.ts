import type { Tower } from './layout'
import { building } from './architecture'

// Only one selected building receives an outline. Reconstruct the untextured
// levels including taper and rotation, then draw them in a single line batch.
export function peakLines(tower: Tower) {
  const values: number[] = []
  for (const {
    pos: [x, y, z, w, h, d],
    round,
    leanX,
    profile,
    yaw,
  } of building(tower, false, false, true)) {
    const count = round ? 12 : 4
    const cos = Math.cos(yaw),
      sin = Math.sin(yaw)
    function corner(i: number, top: boolean) {
      const u = round ? Math.cos((i * Math.PI * 2) / count) : [1, 1, -1, -1][i % 4]
      const v = round ? Math.sin((i * Math.PI * 2) / count) : [-1, 1, 1, -1][i % 4]
      const dx = 0.5 * u * w * (profile?.[top ? 2 : 0] ?? 1) + (leanX ?? 0) * (top ? 0.5 : -0.5)
      const dz = 0.5 * v * d * (profile?.[top ? 3 : 1] ?? 1)
      return [x + cos * dx + sin * dz, y + (top ? 0.5 : -0.5) * h, z + cos * dz - sin * dx]
    }
    for (let i = 0; i < count; i++) {
      for (const top of [false, true]) values.push(...corner(i, top), ...corner(i + 1, top))
      if (!round || i % 3 === 0) values.push(...corner(i, true), ...corner(i, false))
    }
  }
  return new Float32Array(values)
}
