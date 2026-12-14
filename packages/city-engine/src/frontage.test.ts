import { it, expect } from 'vitest'
import { frontage, frontageLights, fixtureBudget, frontageLightBudget } from './frontage'
import { buildingTypes } from './industry'
import { pitch, type Tower } from './layout'
import { pavementLine } from './routes'

it('十种临街设施随行业布置，避开车道、行人、街角和门厅前方', () => {
  const variants = new Set<string>()
  for (const industry of buildingTypes) {
    const t: Tower = {
      id: 'local',
      x: -3,
      z: 2,
      market: 'US',
      kind: 'stock',
      sector: '',
      industry,
      symbol: 'local',
      height: 3.2,
      width: 2.76,
      activity: 0,
      change: 0,
    }
    const items = frontage(t, true)
    expect(items.length).toBeLessThanOrEqual(fixtureBudget)
    const shape = items.map((a) => a.slice(0, 6))
    variants.add(JSON.stringify(shape))
    const updated = { ...t, height: 14, busy: 1, change: -2 }
    expect(frontage(updated, false).map((a) => a.slice(0, 6))).toEqual(shape)
    const day = frontageLights(items, true)
    const night = frontageLights(frontage(updated, false), false)
    expect(day).toHaveLength(2)
    expect(night).toHaveLength(frontageLightBudget)
    expect(night.filter((a) => a[4] < 1.25)).toHaveLength(1)
    for (const [i, point] of night.filter((a) => a[4] > 1.25).entries()) {
      expect(day[i][0]).toBeGreaterThanOrEqual(point[0])
      expect(day[i][2]).toBeLessThanOrEqual(point[2])
    }
    for (const [x, y, z, w, h, d] of [...day, ...night]) {
      expect(Math.min(y, w, h, d)).toBeGreaterThan(0)
      expect(x - pitch * t.x + w * 0.5).toBeLessThan(pitch * 0.5)
      expect(z - pitch * t.z + d * 0.5).toBeLessThan(pitch * 0.5)
    }
    for (const [x, y, z, w, h, d] of items) {
      expect(Math.min(w, h, d)).toBeGreaterThan(0)
      const a = x - t.x * pitch,
        b = z - t.z * pitch
      expect(Math.min(a - w / 2, b - d / 2)).toBeGreaterThan(0.57)
      expect(Math.max(a + w / 2, b + d / 2)).toBeLessThan(pavementLine - 0.045)
      expect(Math.max(a - w / 2, b - d / 2)).toBeGreaterThan(t.width / 2)
      expect(Math.min(a + w / 2, b + d / 2)).toBeLessThan(1.26)
      expect(y + h / 2).toBeLessThan(0.4)
    }
  }
  expect(variants.size).toBe(10)
})
