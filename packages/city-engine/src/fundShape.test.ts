import { expect, it } from 'vitest'
import { building, curveFlag, surfaces } from './architecture'
import { fundFamily, fundFamilies } from './fundShape'
import { buildingDesign } from './industry'
import { poolMiniature } from './liteFacades'
import type { Tower } from './layout'
import { modelKey } from './towerMotion'

function fund(name?: string): Tower {
  return {
    id: 'SIM/基金',
    symbol: 'SIM',
    name: '模拟芯片基金',
    market: 'CN',
    kind: 'etf',
    sector: '指数基金',
    industry: name ? '名称主题 · ' + name : undefined,
    x: 0,
    z: 0,
    width: 2.18,
    height: 5.6,
    seed: 13,
    change: 1.7,
    activity: 1,
  }
}
const examples = Object.values(fundFamilies).map(([name]) => fund(name))
const geometry = (t: Tower, simple: boolean, reverse = false) =>
  building(t, false, reverse, simple).map(({ pos, round, profile }) => [pos, round, profile])

it('基金只按沪深产品的完整名称主题绘制，其他双塔不猜成分或发行人行业', () => {
  const blank = fund(),
    a = fund('半导体与芯片')
  const names = Object.values(fundFamilies).flat()
  expect(new Set(names).size).toBe(54)
  expect(names).toHaveLength(54)
  for (const [family, themes] of Object.entries(fundFamilies))
    for (const name of themes) {
      expect(fundFamily(fund(name))).toBe(family)
      expect(buildingDesign(fund(name))).toBe('指数基金')
    }
  expect(fundFamily({ ...a, kind: 'stock' })).toBeUndefined()
  for (const t of [
    blank,
    { ...a, industry: '半导体与芯片' },
    fund('芯片'),
    fund('半导体与芯片 · 黄金'),
    fund('半导体与芯片指数'),
    { ...a, market: 'US' as const },
  ]) {
    expect(fundFamily(t)).toBeUndefined()
    expect(geometry(t, false)).toEqual(geometry(blank, false))
  }
})

it('相同价格和种子下各系列近远有别，涨跌和装饰评分都不能替换主体', () => {
  const list = [...examples, fund()]
  expect(list.length).toBe(14)
  for (const simple of [true, false]) {
    const silhouettes = new Set<string>()
    for (const t of list) {
      const parts = geometry(t, simple)
      expect(geometry({ ...t, change: -1.4, grade: 4 }, simple, true)).toEqual(parts)
      silhouettes.add(JSON.stringify(parts))
    }
    expect(silhouettes.size).toBe(list.length)
  }
  const t = fund('银行')
  expect(modelKey([t])).not.toBe(modelKey([fund('黄金')]))
  expect(modelKey([t])).toBe(modelKey([{ ...t, height: 2, change: 0, activity: 2 }]))
})

it('两翼落在原地块内，保留主塔价格高度、原始 ID 和远景预算', () => {
  for (const t of examples)
    for (const seed of [0, 13])
      for (const simple of [true, false])
        for (const [width, height] of [
          [1.31, 0.16],
          [2.18, 1.35],
          [2.76, 12],
        ]) {
          const pieces = building(
            { ...t, width, height, seed, luxury: 1, grade: 4 },
            true,
            false,
            simple,
          )
          expect(
            pieces.every(
              ({ pos: [x, y, z, w, h, d], id, profile, yaw }) =>
                id === t.id &&
                Math.min(w, h, d) > 0 &&
                y >= h * 0.5 - 1e-7 &&
                Math.abs(x) + (Math.abs(Math.cos(yaw)) * w + Math.abs(Math.sin(yaw)) * d) * 0.5 <
                  1.5 &&
                Math.abs(z) + (Math.abs(Math.cos(yaw)) * d + Math.abs(Math.sin(yaw)) * w) * 0.5 <
                  1.5 &&
                (!profile || profile.every((k) => k > 0 && k <= 1)),
            ),
            t.industry,
          ).toBe(true)
          const structure = pieces.filter((p) => p.stage === undefined)
          const top = Math.max(...structure.map(({ pos }) => pos[1] + pos[4] * 0.5))
          expect(top, t.industry).toBeCloseTo(height)
          expect(structure.length, t.industry).toBeLessThanOrEqual(simple ? 4 : 19)
          for (const sign of [-1, 1])
            expect(
              structure.some(
                ({ pos: [x, y, , w, h] }) =>
                  x * sign > 0.12 * width && w > 0.19 * width && y + h * 0.5 > height * 0.45,
              ),
              t.industry,
            ).toBe(true)
        }
})

it('共用原创屋顶纹理，近处能看到晶圆、胶囊、光伏电池和金库印章', () => {
  for (const [label, material] of [
    ['半导体与芯片', surfaces.chip],
    ['医疗与制药', surfaces.clinic],
    ['光伏与新能源', surfaces.solar],
    ['银行', surfaces.vault],
  ] as const) {
    const parts = building(fund(label), false, false, false)
    const symbols = parts.filter((p) => p.attr[0] - (p.round ? curveFlag : 0) === material)
    expect(symbols, label).toHaveLength(2)
    expect(symbols[0].pos[0] * symbols[1].pos[0]).toBeLessThan(0)
  }
})

it('轻量版只在密集远景移动时复用基金缩略图，其他证券沿用原有降档条件', () => {
  const t = fund('医疗与制药')
  expect(poolMiniature(t, 64, 12, true, true)).toBe(false)
  expect(poolMiniature(t, 65, 12, false, true)).toBe(true)
  expect(poolMiniature(t, 65, 18, false, true)).toBe(false)
  expect(poolMiniature(t, 65, 18, true, true)).toBe(true)
  expect(poolMiniature(t, 65, 12, false, false)).toBe(false)
  expect(poolMiniature({ ...t, market: 'US' }, 65, 12, false, true)).toBe(false)
  expect(poolMiniature({ ...t, kind: 'stock' }, 12, 12, true, true)).toBe(true)
})
