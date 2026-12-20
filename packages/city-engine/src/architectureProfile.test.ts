import { Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { annulus } from './annulus'
import { building, curveFlag, surfaces } from './architecture'
import { architectureProfile, growthProgress } from './architectureProfile'
import { companyPlan } from './companyDesign'
import { districtTypes, pavingFor } from './districtPaint'
import { fixtureBudget, frontage } from './frontage'
import type { Tower } from './layout'
import { topCompanies } from './topCompanies'
import { modelKey, TowerMotion } from './towerMotion'

const studios = [
  'AAPL',
  'NVDA',
  'MSFT',
  'GOOGL',
  'GOOG',
  'TSLA',
  'AMZN',
  'ASML',
  'TSM',
  '0700.HK',
  '9988.HK',
  'BABA',
  '600519.SH',
  '1211.HK',
  '002594.SZ',
]
function studio(symbol: string): Tower {
  const [, exchange, , , , , name, , kind] = topCompanies.find(([s]) => s === symbol)!
  const market =
    exchange === 'HKEX' ? 'HK' : symbol.endsWith('.SH') || symbol.endsWith('.SZ') ? 'CN' : 'US'
  const currency = { HK: 'HKD', CN: 'CNY', US: 'USD' }[market]
  return {
    id: [exchange, kind, symbol, currency].join(':'),
    kind: 'stock',
    market,
    symbol,
    name,
    sector: '',
    x: 0,
    z: 0,
    width: 2.76,
    height: 8.2,
    activity: 1,
    change: 0,
    grade: 4,
    luxury: 1,
  }
}

it('十二家企业的十五条挂牌均有完整档案，专业楼顶和连廊在最高成长阶段仍清晰', () => {
  const signatures = new Set()
  for (const symbol of studios) {
    const t = studio(symbol)
    const p = architectureProfile(t)
    expect(p.stage).toBe('帝国期')
    expect(p.level).toBe(6)
    expect(p.materials.length).toBeGreaterThan(5)
    expect(p.inspiration).toBe(companyPlan(t)?.inspiration)
    const pieces = building(t, false, false, false)
    const extra = pieces.filter((piece) => piece.stage)
    expect(new Set(extra.map((piece) => piece.stage)), symbol).toEqual(new Set([1, 2, 3, 4, 5]))
    expect(
      extra.some((piece) => piece.mount === 'roof'),
      symbol,
    ).toBe(false)
    signatures.add(JSON.stringify(extra.map((piece) => piece.pos)))
    const shape = (t: Tower) =>
      building(t, false, false, false).map(({ pos, ring, profile, stage }) => [
        pos,
        ring,
        profile,
        stage,
      ])
    const volatile = { ...t, change: -69, activity: 5, busy: 1 }
    expect(architectureProfile(volatile)).toEqual(p)
    expect(shape(volatile)).toEqual(shape(t))
  }
  expect(signatures.size).toBeGreaterThanOrEqual(11)
})

it('远景保留苹果和台积电的贯通圆环、英伟达的成对鳍片和酒坊窗格', () => {
  for (const simple of [true, false]) {
    const parts = (symbol: string) =>
      building(studio(symbol), false, false, simple).filter((p) => !p.stage)
    for (const symbol of ['AAPL', 'TSM']) {
      const rings = parts(symbol).filter((p) => p.ring)
      expect(rings.length).toBeGreaterThanOrEqual(5)
      expect(rings.every((p) => p.round && p.attr[0] > 7.5)).toBe(true)
    }
    const die = parts('NVDA')
    const blades = die.filter((p) => Math.abs(p.pos[0]) > 0.56 && p.pos[3] < 0.25 && p.pos[5] > 1.5)
    expect(blades).toHaveLength(simple ? 4 : 8)
    const foot = blades[0].pos[1] - blades[0].pos[4] / 2
    expect(die.some((p) => p.pos[3] > 2.4 && Math.abs(p.pos[1] + p.pos[4] / 2 - foot) < 1e-6)).toBe(
      true,
    )
    expect(parts('600519.SH').filter((p) => p.attr[0] === surfaces.courtyard)).toHaveLength(2)
    expect(
      parts('ASML').filter((p) => p.round && p.attr[0] >= curveFlag - 22).length,
    ).toBeGreaterThanOrEqual(5)
  }
})

it('圆环几何保留中庭，屋檐内外两侧均可从正确的朝向选中', () => {
  const mesh = new Mesh(annulus(), new MeshBasicMaterial())
  const hit = (origin: Vector3, direction: Vector3) =>
    new Raycaster(origin, direction).intersectObject(mesh)[0]?.distance
  expect(hit(new Vector3(0, 2, 0), new Vector3(0, -1, 0))).toBeUndefined()
  expect(hit(new Vector3(0.41, 2, 0), new Vector3(0, -1, 0))).toBeCloseTo(1.5)
  expect(hit(new Vector3(0.41, -2, 0), new Vector3(0, 1, 0))).toBeCloseTo(1.5)
  expect(hit(new Vector3(0, 0, 2), new Vector3(0, 0, -1))).toBeCloseTo(1.5)
  expect(hit(new Vector3(), new Vector3(0, 0, 1))).toBeCloseTo(0.312)
  mesh.geometry.dispose()
  mesh.material.dispose()
})

it('同股不同挂牌不串档案，只读台积电保留原品种与交易所边界', () => {
  const t = studio('TSM')
  expect(t.id).toBe('NYSE:security:TSM:USD')
  expect(architectureProfile(t).type).toBe('晶圆制造中心')
  for (const id of ['NYSE:stock:TSM:USD', 'anonymous', 'NASDAQ:security:TSM:USD']) {
    expect(architectureProfile({ ...t, id }).type).not.toBe('晶圆制造中心')
  }
  for (const [a, b] of [
    ['BABA', '9988.HK'],
    ['1211.HK', '002594.SZ'],
  ]) {
    expect(architectureProfile(studio(a)).type).toBe(architectureProfile(studio(b)).type)
    expect(architectureProfile(studio(a)).title).not.toBe(architectureProfile(studio(b)).title)
  }
})

it('回放只有持仓等级时仍可平滑搭建与拆除，不改写八档原值，不要求新增楼层或行情', () => {
  const base = { ...studio('AAPL'), grade: undefined, luxury: undefined }
  const levels = [1, 2, 3, 4, 5, 6, 7, 8].map((level) => Object.freeze({ ...base, level }))
  expect(levels.map((x) => architectureProfile(x).level)).toEqual([1, 2, 3, 4, 4, 5, 5, 6])
  expect(architectureProfile({ ...base, kind: 'cash', level: 8 }).level).toBe(1)
  const frame = new TowerMotion()
  const layout = modelKey([levels[0]])
  expect(layout).toBe(modelKey([levels[7]]))
  expect(building(JSON.parse(layout)[0], false, false, false).some((p) => p.stage === 5)).toBe(true)
  const at = (level: number, reduced = false) =>
    frame.retarget('回放', [levels[level - 1]], true, reduced)
  const value = () => growthProgress(frame.rows[0])
  at(1)
  at(8)
  expect(value()).toBe(0)
  frame.tick(0.6)
  const interrupted = value()
  expect(interrupted).toBeCloseTo(5 - 5 / Math.E)
  expect(frame.rows[0].level).toBe(8)
  at(1)
  expect(value()).toBe(interrupted)
  frame.tick(0.6)
  expect(value()).toBeCloseTo(interrupted / Math.E)
  at(8, true)
  expect(value()).toBe(5)
  expect(frame.tick(1)).toBe(false)
  expect(levels[0].level).toBe(1)
})

it('七类街区使用独立铺装，街具均留在预算内，匿名地块不会继承已知公司的专属街具', () => {
  const lot = studio('ASML')
  const plain = { ...lot, id: 'hidden', symbol: '' }
  const samples = [
    lot,
    { ...plain, industry: '商业银行' },
    studio('600519.SH'),
    studio('TSLA'),
    { ...plain, industry: '医药研发' },
    { ...plain, industry: '地产开发' },
    { ...plain, kind: 'crypto' as const, market: 'CRYPTO' as const, sector: '智能合约' },
  ]
  expect(pavingFor(plain)).toBe(0)
  expect(samples.map(pavingFor)).toEqual([1, 2, 3, 4, 5, 6, 7])
  for (const t of samples) {
    expect(architectureProfile(t).district).toBe(districtTypes[pavingFor(t)] + '街区')
    const day = frontage(t, true)
    const night = frontage({ ...t, change: 9.5, activity: 2.3 }, false)
    expect(day.length).toBeLessThanOrEqual(fixtureBudget)
    expect(day.map((p) => p.slice(0, 6))).toEqual(night.map((p) => p.slice(0, 6)))
  }
})
