import { afterEach, expect, it, vi } from 'vitest'
import { pitch } from './layout'
import { visiblePaving, paintPaving } from './litePaving'
import { home, projection } from './liteProjection'
import type { CityProps } from './City'

const front = {
  w: 280,
  h: 430,
  radius: 8 * pitch,
  unproject: (x: number, y: number) => ({ x: x / 120 - 1, z: y / 120 - 2 }),
}
it('小屏街面在旋转和移出城界后仍覆盖所有可见路口，保留地块相位和纹理尺寸', () => {
  let painted = 0,
    pattern = 0
  for (const yaw of [0, 0.607, 1.193, Math.PI / 2, 2.31, 3.81, 5.71])
    for (const tilt of [0.26, 0.65, 1.35])
      for (const zoom of [0.42, 1, 2.5])
        for (const [x, z] of [
          [0, 0],
          [-7 * pitch, pitch],
          [7 * pitch, 6 * pitch],
        ] as const) {
          const p = { towers: [] } as unknown as CityProps
          const view = projection(275, 436, p, { ...home(), x, z, yaw, tilt, zoom })
          const size = zoom > 2 ? 192 : zoom > 1 ? 96 : 48
          const r = visiblePaving(view, size)
          if (!r) {
            pattern++
            continue
          }
          painted++
          expect(r.cols * r.rows).toBeLessThanOrEqual(512)
          expect(r.cols * (r.rows + 1) * size * size).toBeLessThanOrEqual(1024 ** 2)
          for (const a of [r.left, r.top]) {
            expect(a / pitch + 0.5).toBeCloseTo(Math.round(a / pitch + 0.5), 9)
            expect(a).toBeGreaterThanOrEqual(-8.5 * pitch - 1e-7)
          }
          const right = r.left + pitch * r.cols,
            bottom = r.top + pitch * r.rows
          expect(Math.max(right, bottom)).toBeLessThanOrEqual(8.5 * pitch + 1e-7)
          for (let i = 0; i < 8; i++)
            for (let j = 0; j < 8; j++) {
              const hit = view.unproject((i * view.w) / 7, (j * view.h) / 7)
              if (Math.max(Math.abs(hit.x), Math.abs(hit.z)) > 8.5) continue
              const u = hit.x * pitch,
                v = hit.z * pitch
              if (u < r.left - 1e-7 || u > right + 1e-7 || v < r.top - 1e-7 || v > bottom + 1e-7)
                throw Error('可见街面越过已铺范围')
            }
        }
  expect(painted).toBeGreaterThan(100)
  expect(pattern).toBeGreaterThan(0)
})
it('投影不存在、放大超限、整片离屏及非整数地块不会申请贴图', () => {
  for (const f of [
    { ...front, unproject: undefined },
    { ...front, radius: pitch * 1.2 },
    { ...front, w: 0 },
    { ...front, unproject: () => ({ x: 0, z: Infinity }) },
    { ...front, unproject: () => ({ x: 9, z: 10 }) },
  ]) {
    expect(visiblePaving(f, 48)).toBeUndefined()
  }
  for (const n of [0, 1.9, NaN, 1024]) expect(visiblePaving(front, n)).toBeUndefined()
})
afterEach(() => vi.unstubAllGlobals())
it('只合成完整原尺寸地块，横移复用，换肤重画，临时画布不可用时回退', () => {
  const cells: { width: number; height: number; draw: ReturnType<typeof vi.fn> }[] = []
  let failed = false
  vi.stubGlobal('document', {
    createElement: () => {
      const c = {
        width: 0,
        height: 0,
        draw: vi.fn(),
        getContext: () => (failed ? null : { drawImage: c.draw }),
      }
      cells.push(c)
      return c
    },
  })
  const tile = { width: 48, height: 48 } as HTMLCanvasElement
  const drawImage = vi.fn(),
    ctx = { drawImage } as unknown as CanvasRenderingContext2D
  const r = visiblePaving(front, 48)!
  expect(paintPaving(ctx, front, tile)).toBe(true)
  expect(cells[0].draw).toHaveBeenCalledTimes(r.cols)
  expect(cells[1].draw).toHaveBeenCalledTimes(r.rows)
  expect(cells[0].width).toBe(0)
  expect(cells[1].height).toBe(r.rows * 48)
  expect(drawImage).toHaveBeenCalledWith(cells[1], r.left, r.top, r.cols * pitch, r.rows * pitch)
  const shifted = {
    ...front,
    unproject: (x: number, y: number) => ({ x: x / 120 - 3, z: y / 120 - 2 }),
  }
  expect(paintPaving(ctx, shifted, tile)).toBe(true)
  expect(cells.length).toBe(2)
  expect(drawImage.mock.calls[1][5]).toBeCloseTo(r.left - 2 * pitch)
  expect(paintPaving(ctx, front, { ...tile })).toBe(true)
  expect(cells[1].height).toBe(0)
  expect(cells.length).toBe(4)
  failed = true
  expect(paintPaving(ctx, front, tile)).toBe(false)
  expect(cells.every((s) => s.width === 0)).toBe(true)
  expect(drawImage).toHaveBeenCalledTimes(3)
})
