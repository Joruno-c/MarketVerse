import { expect, it } from 'vitest'
import { miniatureBounds, MiniatureCache } from './liteMiniature'
import { MotionBudget, orbitSample, reuseMiniature } from './liteMotion'
import type { Piece } from './architecture'

it('大街区每一轮都命中刚走过的 160 栋独立建筑，离开后收回额外存储', () => {
  const cache = new MiniatureCache<number>()
  cache.district(true)
  for (let i = 0; i < 500; i++) cache.set(String(i), i, 4500)
  for (let round = 0; round < 4; round++)
    for (let i = 0; i < 160; i++) expect(cache.get(String(i))).toBe(i)
  for (let i = 500; i < 675; i++) cache.set(String(i), i, 4500)
  expect(cache.size).toBe(512)
  expect(cache.pixels).toBe(512 * 4500)
  expect(cache.get('17')).toBe(17)
  expect(cache.get('160')).toBeUndefined()
  cache.district(false)
  expect(cache.size).toBe(96)
  expect(cache.get('17')).toBe(17)
  expect(cache.get('31')).toBeUndefined()
  cache.clear()
  expect(cache.size).toBe(0)
  expect(cache.pixels).toBe(0)
})
it('不同楼高按画布像素计费，换图不重复记账，大楼先遇到 12 MiB 像素上限', () => {
  const cache = new MiniatureCache<number>()
  cache.district(true)
  const budget = 3 * 1024 * 1024
  for (let i = 0; i < 500; i++) cache.set(String(i), i, 56 * 248)
  expect(cache.size).toBe(Math.floor(budget / (56 * 248)))
  expect(cache.pixels).toBeLessThanOrEqual(budget)
  const before = cache.pixels
  cache.set('499', 123, 800)
  expect(cache.get('499')).toBe(123)
  expect(cache.pixels).toBe(before - 56 * 248 + 800)
  for (const pixels of [NaN, 0, -1, 3.5, budget + 1, Infinity]) cache.set('no', 789, pixels)
  expect(cache.get('no')).toBeUndefined()
  cache.set('only', 42, budget)
  expect(cache.pixels).toBe(budget)
  expect(cache.size).toBe(1)
})
it('短暂停顿、单帧尖峰和普通街区不触发最低分辨率，拖动结束后保持全尺寸精绘', () => {
  const b = new MotionBudget()
  expect(b.movingWidth(true)).toBe(980)
  expect(b.movingWidth(false)).toBe(980)
  for (let i = 0; i < 16; i++) b.sample(true, 56, 30, false)
  expect(b.width).toBe(608)
  for (let i = 0; i < 4; i++) {
    b.sample(true, 72, 60, true)
    b.sample(true, 33, 8, true)
  }
  expect(b.width).toBe(608)
  b.sample(false, 900, 100, true)
  for (let i = 0; i < 3; i++) b.sample(true, 67, 42, true)
  b.sample(false, 1200, 150, true)
  b.sample(true, 67, 42, true)
  expect(b.width).toBe(608)
  for (let i = 0; i < 3; i++) b.sample(true, 67, 42, true)
  expect(b.movingWidth(true)).toBe(432)
  expect(b.movingWidth(true, true)).toBe(520)
  expect(b.movingWidth(false, true)).toBe(608)
  expect(b.movingWidth(false)).toBe(608)
  for (let i = 0; i < 70; i++) b.sample(true, 16, 5, true)
  expect(b.width).toBe(608)
  for (const gap of [67, 16, 67, 67, 33, 67]) b.sample(true, gap, 12, true)
  expect(b.width).toBe(432)
  b.sample(false, 1200, 150, false)
  expect(b.width).toBe(608)
})
it('斜放的偏心楼和收分屋顶都在保护半径内，越出名义高度的构件也保留边缘', () => {
  const part: Piece = {
    pos: [0.24, 4.75, -0.18, 1.15, 1, 1.45],
    yaw: 0.8,
    color: { r: 0, g: 0, b: 0 },
    attr: [0, 0, 0, 0],
    profile: [0.7, 1.1, 1.2, 0.6],
    round: false,
  }
  const { radius, side } = miniatureBounds([part], 5)
  const c = Math.cos(0.8),
    s = Math.sin(0.8)
  for (const u of [-0.5, 0.5])
    for (const v of [-0.5, 0.5])
      for (const [a, b] of [
        [0.7, 1.1],
        [1.2, 0.6],
      ]) {
        const x = 0.24 + u * c * 1.15 * a + v * s * 1.45 * b
        const z = -0.18 - u * s * 1.15 * a + v * c * 1.45 * b
        expect(Math.hypot(x, z)).toBeLessThanOrEqual(radius + 1e-9)
      }
  expect(side % 2).toBe(0)
  expect(side / 2).toBeGreaterThan((radius + 0.25) * 16)
})
it('大街区转向、倒转、变俯角和跨整圈时，每个保留的楼角偏移均小于一画布像素', () => {
  const view = (yaw: number, tilt: number) => ({
    sin: Math.sin(yaw),
    cos: Math.cos(yaw),
    up: Math.sin(tilt),
    run: Math.cos(tilt),
  })
  let kept = 0,
    changed = 0,
    maximum = 0
  for (const yaw of [-Math.PI, 0, 1.105, Math.PI * 2 - 0.01])
    for (const tilt of [0.31, 0.71, 1.18])
      for (const change of [-0.15, -0.031, 0.004, 0.015, 0.074])
        for (const slope of [-0.019, 0, 0.026])
          for (const aspect of [0.7, 1, 1.4])
            for (const radius of [8, 16, 23, 32]) {
              const old = view(yaw, tilt),
                now = view(yaw + change, tilt + slope)
              const next = orbitSample(old, now, radius, aspect, 0.93, true)
              expect(reuseMiniature(next, now, radius, aspect, true)).toBe(true)
              if (next !== now) changed++
              for (const source of [old, next]) {
                if (!reuseMiniature(source, now, radius, aspect, true)) continue
                kept++
                for (let i = 0; i < 72; i++) {
                  const x = radius * Math.cos((i * Math.PI) / 36),
                    z = radius * Math.sin((i * Math.PI) / 36)
                  const dx = x * (source.cos - now.cos) - z * (source.sin - now.sin)
                  const dy =
                    aspect *
                    (((source.sin * x + source.cos * z) * source.up * now.run) / source.run -
                      (now.sin * x + now.cos * z) * now.up)
                  maximum = Math.max(maximum, Math.hypot(dx, dy))
                }
              }
            }
  expect(maximum).toBeLessThan(1)
  expect(maximum).toBeGreaterThan(0.95)
  expect(kept).toBeGreaterThan(2000)
  expect(changed).toBeGreaterThan(500)
  expect(reuseMiniature(view(0, 0.6), view(0.001, 0.6), 33, 1, true)).toBe(false)
})
