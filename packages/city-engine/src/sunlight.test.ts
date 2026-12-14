import { expect, it } from 'vitest'
import { buildingTypes } from './industry'
import { pitch, type Tower } from './layout'
import { storefront } from './architecture'
import { SolarProfiles, encodeShadow, maxRise, sunRange, sunX, sunZ } from './sunlight'

const tower: Tower = {
  id: 'SIM/SHADOW',
  market: 'US',
  kind: 'stock',
  symbol: 'SIM',
  sector: '未分类',
  industry: '商业银行',
  seed: 7,
  x: 0,
  z: 0,
  height: 6,
  width: 2.28,
  change: 0,
  activity: 0,
}

it('全部行业的投影都贴合基座，四个通道容纳整个轮廓和相邻路面的软边', () => {
  const profiles = new SolarProfiles()
  const data = new Uint8Array(4)
  for (const industry of buildingTypes) {
    const t: Tower =
      industry === '域名解析塔'
        ? {
            ...tower,
            id: 'KRAKEN:crypto:ENS:USD',
            symbol: 'ENS',
            kind: 'crypto',
            market: 'CRYPTO',
            sector: '链上数据',
            industry: '域名服务',
          }
        : { ...tower, industry }
    for (const height of [0.16, 2.15, 6.5, 10.4, 11.9, 24]) {
      for (const width of [1.52, 2.76]) {
        const asset = { ...t, height, width }
        const box = profiles.read(asset)
        const { base, rise, east, north } = box
        expect(base).toBeCloseTo(storefront(asset).wall + 0.021)
        expect(rise).toBe(Math.min(maxRise, height))
        expect(east).toBeGreaterThanOrEqual(base)
        expect(north).toBeGreaterThanOrEqual(base)
        expect(east).toBeLessThanOrEqual(base + sunX * rise)
        expect(north).toBeLessThanOrEqual(base + sunZ * rise)
        expect(Math.max(east, north) + 0.6).toBeLessThan(1.5 * pitch)
        encodeShadow(data, 0, box)
        ;[base, rise, east, north].forEach((n, i) => {
          const step = sunRange[i] / 255
          expect(Math.abs(data[i] * step - n)).toBeLessThanOrEqual(step * 0.500001)
        })
      }
    }
  }
})

it('影长跟随高楼继续增长，轮廓跟随建筑替换，报价颜色、活动和位置不改变轮廓', () => {
  const cache = new SolarProfiles()
  const original = cache.read(tower)
  const replacements = {
    ...tower,
    activity: 4,
    busy: 1,
    grade: 2,
    x: 7,
    z: -4,
    change: -8,
    changeMissing: true,
  }
  expect(cache.read(replacements)).toEqual(original)
  const other = { ...tower, industry: '生物制品' }
  const silhouette = cache.read(other)
  expect(silhouette.east === original.east && silhouette.north === original.north).toBe(false)
  expect(cache.read(tower)).toEqual(original)
  const average = cache.read({ ...tower, height: 8.5 })
  const tall = cache.read({ ...tower, height: 11 })
  expect(tall.east).toBeGreaterThan(average.east)
  expect(tall.north).toBeGreaterThan(average.north)
})
