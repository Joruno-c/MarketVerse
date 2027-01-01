import { test, expect } from 'vitest'
import { capDimensions, type Tower } from './layout'
import { portraitLot, studyDimensions } from './studyScale'
import { topCompanies } from './topCompanies'
import { streetOffset } from './landmarkView'

test('等高看造型只替换尺寸和位置，留住每个挂牌、市场、原型和市值等级', () => {
  const heights = new Set<number>()
  for (const [symbol, exchange, sector, , , , name, rank, kind, cap] of topCompanies) {
    const market =
      exchange === 'HKEX' ? 'HK' : ['SSE', 'SZSE', 'BSE'].includes(exchange) ? 'CN' : 'US'
    const dimensions = capDimensions(market, cap)
    const item: Tower = Object.freeze({
      id: exchange + ':' + kind + ':' + symbol,
      kind: 'stock' as const,
      symbol,
      market,
      rank,
      name,
      sector,
      x: 2,
      z: 3,
      change: 0,
      activity: 0,
      siteStudy: true,
      ...dimensions,
    })
    heights.add(item.height)
    const model = portraitLot(item)
    expect(model).toEqual({ ...item, x: 0, z: 0, width: 2.7, height: 4.6 })
    expect(item.height).toBe(dimensions.height)
    expect(model).not.toBe(item)
  }
  expect(heights.size).toBeGreaterThan(500)
  expect(Object.isFrozen(studyDimensions)).toBe(true)
})

test('矮视窗抬起楼底，旋转或高像素密度不改变大视窗构图', () => {
  expect(streetOffset(0)).toBe(0)
  expect(streetOffset(220)).toBe(0)
  expect(streetOffset(285)).toBeCloseTo(0.0325)
  expect(streetOffset(350)).toBe(0.065)
  expect(streetOffset(900)).toBe(0.065)
})
