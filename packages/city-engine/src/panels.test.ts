import { expect, it } from 'vitest'
import { curveFlag, surfaces } from './architecture'
import { panelCode, panelStride, panelStyles, wallStyle, type Panel } from './panels'

it('WebGL 实例里的嵌板编号可无损还原，轻量画面选择相同的一对面', () => {
  const base = Object.values(surfaces)
  const occupied = new Set([...base, ...base.map((n) => n + curveFlag)])
  expect(Math.max(...base.map(Math.abs))).toBeLessThan(panelStride)
  for (const side of [false, true]) {
    for (const [style, value] of Object.entries(panelStyles)) {
      const panel = ((side ? 'side' : 'front') + style) as Panel
      for (const skin of [surfaces.enamel, surfaces.solid]) {
        const packed = Math.fround(skin - panelStride * panelCode(panel))
        expect(packed).toBeLessThanOrEqual(-2 * panelStride)
        expect(occupied.has(packed)).toBe(false)
        occupied.add(packed)
        const code = Math.trunc(-packed / panelStride)
        expect(packed + code * panelStride).toBe(skin)
        expect(Math.trunc(code / 2)).toBe(value)
        expect(code & 1).toBe(Number(side))
        for (let face = 0; face < 4; face++) {
          expect(wallStyle(panel, face)).toBe((code & 1) === face % 2 ? style : undefined)
        }
      }
    }
  }
})
