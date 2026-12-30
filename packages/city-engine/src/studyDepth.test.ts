import { describe, expect, it } from 'vitest'
import { createStudyDepth, footprint, type Prism } from './studyDepth'

const box = (
  l: number,
  t: number,
  r: number,
  b: number,
  depth: (x: number, y: number) => number,
): Prism => {
  const top = [
    [l, t],
    [r, t],
    [r, b],
    [l, b],
  ].map(([x, y]) => ({ x, y, depth: depth(x, y) }))
  return { top, bottom: top }
}
const flat = (x: number) => () => x

describe('建筑图鉴的遮挡关系', () => {
  it('只为可见楼体保留像素，超出画布的墙角不会放大缓存', () => {
    const edge = box(1890.2, 991.8, 2900, 1221, flat(2)),
      lower = box(1810, 1053, 2500, 1342, flat(1))
    expect(footprint(1920, 1080, [{ ...edge, bottom: lower.top }])).toEqual({
      originX: 1810,
      originY: 991,
      w: 128,
      h: 96,
    })
    expect(footprint(1280, 768, [edge])).toBeUndefined()
    expect(footprint(1280, 768, [])).toBeUndefined()
  })

  it('同一根横梁的一端在前、一端在后，不依赖零件的提交顺序', () => {
    const camera = createStudyDepth(12, 8)
    const panes = [box(0, 0, 12, 8, (x) => x - 6), box(0, 0, 12, 8, flat(0))]
    for (const [a, b] of [
      [1, 2],
      [2, 1],
    ]) {
      const result = camera.scan(2, (i) => panes[i])
      for (let y = 0; y < 8; y++) {
        expect(Array.from(result.slice(y * 12, y * 12 + 12))).toEqual([
          ...Array(6).fill(b),
          ...Array(6).fill(a),
        ])
      }
      panes.reverse()
    }
  })
  it('保留中庭和下方水池，内墙只覆盖开口后侧', () => {
    const camera = createStudyDepth(12, 10)
    const rim = box(3, 2, 9, 8, flat(2)).top
    const courtyard = {
      ...box(1, 1, 11, 9, flat(2)),
      rim,
      foot: rim.map((p) => ({ ...p, y: p.y + 2, depth: 1 })),
    }
    const parts = [courtyard, box(0, 0, 12, 10, flat(-1))]
    const pixels = camera.scan(2, (i) => parts[i])
    expect(Array.from(pixels.slice(6 * 12, 7 * 12))).toEqual([2, 1, 1, 2, 2, 2, 2, 2, 2, 1, 1, 2])
    for (let y = 0; y < 10; y++) {
      expect(pixels[y * 12 + 5]).toBe(y === 0 || y === 9 || (y >= 4 && y < 8) ? 2 : 1)
    }
  })
  it('近处的斜面不会被后画的楼盖住，顶部装饰在共面时优先', () => {
    const camera = createStudyDepth(8, 8)
    const front = { top: box(2, 0, 6, 2, flat(3)).top, bottom: box(0, 6, 8, 8, flat(1)).top }
    const layers = [front, box(0, 0, 8, 8, flat(2)), box(3, 1, 5, 2, flat(3))]
    const out = camera.scan(3, (i) => layers[i])
    expect(Array.from(out.slice(8, 16))).toEqual([2, 2, 1, 3, 3, 1, 2, 2])
    expect(out[3 * 8 + 4]).toBe(1)
    expect(out[3 * 8]).toBe(2)
    expect(out[7 * 8 + 4]).toBe(2)
  })
  it('裁掉画布外的部分，保留共边像素，旋转到新角度后没有旧遮罩', () => {
    const camera = createStudyDepth(7, 5)
    const layer = [
      box(-6, -20, 2, 12, flat(-7)),
      box(4, 0.5, 40, 3.5, flat(-7)),
      box(6, 0, 6, 4, flat(10)),
    ]
    const out = camera.scan(3, (i) => layer[i])
    const spans = new Uint8Array(out.length)
    camera.spans((id, x, y, len) => {
      expect(len).toBeGreaterThan(0)
      expect(x + len).toBeLessThanOrEqual(7)
      for (let i = 0; i < len; i++) spans[y * 7 + x + i] += id + 1
    })
    expect(Array.from(out.slice(0, 7))).toEqual([1, 1, 0, 0, 2, 2, 2])
    expect(Array.from(out.slice(-7))).toEqual([1, 1, 0, 0, 0, 0, 0])
    expect(spans).toEqual(out)
    expect(camera.scan(1, () => box(-30, 0, -10, 5, flat(8))).some(Boolean)).toBe(false)
    camera.spans(() => {
      throw Error('残帧')
    })
  })
  it('像素深度与逐点解析结果一致，大小不同的斜板穿插时也不丢线', () => {
    const camera = createStudyDepth(111, 87)
    const surfaces = Array.from({ length: 14 }, (_, i) => {
      const l = 2 * i - 7,
        r = 107 - i,
        t = i - 2,
        b = 84 + i
      const z = (x: number, y: number) =>
        Math.sin(i) * x * 0.065 + Math.cos(i) * y * 0.11 + i * 0.01
      return { l, t, r, b, z, prism: box(l, t, r, b, z) }
    })
    const out = camera.scan(surfaces.length, (i) => surfaces[i].prism)
    const expected = new Uint8Array(out.length)
    for (let at = 0; at < out.length; at++) {
      const x = (at % 111) + 0.5,
        y = Math.floor(at / 111) + 0.5
      let front = -Infinity
      surfaces.forEach(({ l, t, r, b, z }, i) => {
        if (x < l || x >= r || y < t || y >= b || z(x, y) < front) return
        front = z(x, y)
        expected[at] = i + 1
      })
    }
    expect(out.every((owner, i) => owner === expected[i])).toBe(true)
  })
})
