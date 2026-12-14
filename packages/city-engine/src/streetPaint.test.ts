import { afterEach, expect, it, vi } from 'vitest'
import { pitch } from './layout'
import { parcelCanvas } from './streetPaint'
import type { District } from './streetLife'

// Record the unclipped paths at each tile corner in scene units, independent
// of the output canvas resolution or a particular browser's antialiasing.
function junctions(day: boolean, high: boolean, theme: District) {
  const boxes: { origin: number[]; path: number[][]; half: number; width: number }[] = []
  let origin: number[] = [],
    path: number[][] = []
  const gradient = () => ({ addColorStop: () => undefined })
  const ctx = new Proxy(
    {
      createLinearGradient: gradient,
      createRadialGradient: gradient,
      translate: (x: number, z: number) => {
        origin = [x, z]
      },
      beginPath: () => {
        path = []
      },
      moveTo: (x: number, z: number) => path.push([x, z]),
      lineTo: (x: number, z: number) => path.at(-1)?.push(x, z),
      lineWidth: 1,
      strokeRect(x: number, z: number, w: number, h: number) {
        expect(x).toBe(-w / 2)
        expect(z).toBe(-h / 2)
        expect(w).toBe(h)
        boxes.push({ origin, path, half: w / 2, width: this.lineWidth })
      },
    },
    { get: (o, key) => Reflect.get(o, key) ?? (() => undefined) },
  )
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) })
  parcelCanvas(day, high, theme)
  return boxes
}

afterEach(() => vi.unstubAllGlobals())

it('港股黄格在四个角以同一位置拼合，跨昼夜、画质和渲染器共用同一图案', () => {
  const boxes = junctions(false, false, 'HK')
  const edge = pitch / 2
  expect(boxes.map((b) => b.origin)).toEqual([
    [-edge, -edge],
    [-edge, edge],
    [edge, -edge],
    [edge, edge],
  ])
  for (const { path, half, width } of boxes) {
    expect(path).toEqual(boxes[0].path)
    // Outer edge of the adjacent crosswalk is 1.544 + 0.142.
    expect(edge - half - width / 2).toBeGreaterThan(1.686)
    expect(path).toContainEqual([0, -half, 0, half])
    const slopes = new Set<number>()
    for (const [x, z, u, v] of path) {
      expect(Math.max(Math.abs(x), Math.abs(z))).toBeCloseTo(half)
      expect(Math.max(Math.abs(u), Math.abs(v))).toBeCloseTo(half)
      if (x === u) continue
      expect(Math.abs(v - z)).toBeCloseTo(Math.abs(u - x))
      slopes.add(Math.sign((v - z) / (u - x)))
    }
    expect(slopes).toEqual(new Set([-1, 1]))
  }
  for (const day of [false, true])
    for (const high of [false, true]) expect(junctions(day, high, 'HK')).toEqual(boxes)
})

it('非港股街区不使用黄格', () => {
  for (const theme of ['US', 'CN', 'CRYPTO', 'empire'] as const)
    expect(junctions(true, true, theme)).toEqual([])
})
