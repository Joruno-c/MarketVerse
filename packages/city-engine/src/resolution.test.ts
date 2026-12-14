import { expect, it } from 'vitest'
import { MotionResolution, motionDensity } from './resolution'
it('高帧率、静止和单次长帧保持原分辨率', () => {
  const m = new MotionResolution()
  for (let i = 0; i < 15; i++)
    expect(m.update(i * 30, i === 2 ? 0.36 : 0.03, String(i), true)).toBe(0)
  for (let i = 15; i < 30; i++) expect(m.update(i * 100, 0.1, '14', true)).toBe(0)
})
it('连续慢帧分两级降档，停稳或进入摄影时恢复', () => {
  const m = new MotionResolution()
  for (let i = 0; i <= 8; i++)
    expect(m.update(i * 100, 0.1, String(i), true)).toBe(Math.floor(i / 4))
  expect(m.update(1070, 0.27, '8', true)).toBe(2)
  expect(m.update(1181, 0.111, '8', true)).toBe(0)
  for (let i = 0; i <= 5; i++) m.update(1300 + i * 60, 0.06, String(i), true)
  expect(m.update(1680, 0.08, '6', true)).toBe(1)
  expect(m.update(1710, 0.03, '7', false)).toBe(0)
})
it('显示密度不超出选定上限，窄屏留出足够像素', () => {
  expect(motionDensity(0, true, 3, 900)).toBe(1.65)
  expect(motionDensity(2, true, 1, 720)).toBe(0.56)
  expect(motionDensity(2, true, 2, 390) * 390).toBeCloseTo(360)
  expect(motionDensity(1, false, 2, 390)).toBe(0.72)
})
