import { InstancedMesh, OrthographicCamera, Raycaster, Vector3 } from 'three'
import { expect, it } from 'vitest'
// Fixture only. Use the demo's actual listing IDs so additions or exchange
// changes cannot leave the sample city referring to a stale building plan.
import { quotes } from '../../market-engine/src/demo'
import { building, storefront, surfaces, type Piece } from './architecture'
import { createTowers } from './buildings'
import { companyDesign, modelTitle } from './companyDesign'
import { secondSite } from './secondSites'
import { studyTitles } from './studyTitles'
import { glazing } from './companyShapes'
import { marketLayout, pitch, type Tower } from './layout'
import { miniatureModel } from './liteFacades'
import { modelKey, TowerMotion } from './towerMotion'

it('首屏索引仅投影标题，折叠时的楼名和图鉴一致', () => {
  expect(Object.keys(studyTitles).sort()).toEqual(Object.keys(secondSite).sort())
  for (const [symbol, [title]] of Object.entries(secondSite)) {
    expect(studyTitles[symbol as keyof typeof secondSite]).toBe(title)
  }
})
const stocks = marketLayout(quotes.filter((q) => q.kind === 'stock')).map((t) => ({
  ...t,
  x: 0,
  z: 0,
  height: 4.6,
  width: 2.76,
}))
const sample = (symbol: string) => stocks.find((t) => t.symbol === symbol)!
const shape = (parts: Piece[]) =>
  JSON.stringify(parts.map(({ pos, round, yaw, profile }) => [pos, round, yaw, profile]))

it('三地内置股票在统一尺度下各有独立名称和近远景几何，行业描述与涨跌不影响选型', () => {
  const titles = new Set<string>()
  const structures = [new Set<string>(), new Set<string>()]
  expect(stocks).toHaveLength(132)
  for (const t of stocks) {
    const design = companyDesign(t)
    expect(design?.bespoke, t.id).toBe(true)
    expect(design?.inspiration, t.id).toBeTruthy()
    expect(modelTitle(t)).toBe(design?.title)
    titles.add(modelTitle(t))
    for (const simple of [true, false]) {
      const signature = shape(building(t, false, false, simple))
      const changed = { ...t, seed: 0, sector: '未分类', industry: '其他', change: -8, activity: 0 }
      expect(shape(building(changed, true, true, simple)), t.id).toEqual(signature)
      structures[Number(simple)].add(signature)
    }
  }
  for (const set of [titles, ...structures]) expect(set.size).toBe(stocks.length)
})

it('全部股票在施工、常规及最高成长下满足地块、拾取、标高和两档实例预算', () => {
  for (const t of stocks)
    for (const simple of [true, false]) {
      for (const height of [0.16, 2.15, 18.72]) {
        const tower = { ...t, height, grade: 4, luxury: 1 }
        const pieces = building(tower, true, false, simple)
        const base = pieces.filter((p) => !p.stage)
        expect(base.length, t.id).toBeLessThanOrEqual(simple ? 6 : 24)
        expect(pieces.length, t.id).toBeLessThanOrEqual(simple ? 6 : 39)
        const walls = base.filter((p) => p.mount === 'body')
        expect(Math.max(...walls.map((p) => p.pos[1] + p.pos[4] / 2)), t.id).toBeCloseTo(height)
        const inside = pieces.every(({ id, yaw, round, profile, pos: [x, y, z, w, h, d] }) => {
          const c = Math.abs(Math.cos(yaw)),
            s = Math.abs(Math.sin(yaw))
          const span = (a: number, b: number) =>
            (round ? Math.hypot(a * c, b * s) : a * c + b * s) / 2
          return (
            id === t.id &&
            Math.min(w, h, d) > 0 &&
            y >= h / 2 - 1e-8 &&
            y + h / 2 <= height + 0.551 &&
            Math.abs(x) + span(w, d) < 1.455 &&
            Math.abs(z) + span(d, w) < 1.455 &&
            (!profile || profile.every((v) => v > 0 && v <= 1))
          )
        })
        expect(inside, t.id).toBe(true)
      }
    }
})

it('公司造型核对完整挂牌身份，基金、代币、匿名访客与只读品种不会取得公司造型', () => {
  for (const q of quotes.filter((q) => q.kind !== 'stock')) expect(companyDesign(q)).toBeUndefined()
  const nvda = sample('NVDA')
  for (const t of [
    { ...nvda, id: 'NVDA' },
    { ...nvda, id: 'silhouette-1', symbol: '' },
    { ...nvda, id: 'NASDAQ:security:NVDA:USD' },
    { ...nvda, market: 'CN' as const },
    { ...nvda, symbol: 'AAPL' },
    { ...nvda, id: 'NASDAQ:stock:NVDA:HKD' },
  ])
    expect(companyDesign(t)).toBeUndefined()
  expect(companyDesign({ ...nvda, id: 'NYSE:stock:NVDA:USD' })?.bespoke).toBe(false)
  expect(building(nvda, false, false, false).some((p) => p.attr[0] === glazing.circuit)).toBe(true)
  expect(building(nvda, false, false, false).some((p) => p.attr[0] === surfaces.chip)).toBe(true)
})

it('同一行业的新股票按编号分段，切换模拟种子或更新行情不换楼，移动缩略图仍能共用', () => {
  const unique = new Set<string>(),
    pooled = new Set<string>()
  for (let i = 0; i < 128; i++) {
    const symbol = 'STOCK' + i
    const t: Tower = {
      ...stocks[0],
      symbol,
      id: 'NASDAQ:stock:' + symbol + ':USD',
      industry: '商业银行',
    }
    const design = companyDesign(t)!
    expect(design.bespoke).toBe(false)
    expect(design.title).toBe('商业银行')
    const signature = shape(building(t, false, false, true))
    expect(
      shape(building({ ...t, change: 0, changeMissing: true, seed: 13 }, true, true, true)),
    ).toBe(signature)
    unique.add(signature)
    pooled.add(shape(building(miniatureModel(t, design.title, 4), false, false, true, true)))
  }
  expect(unique.size).toBe(128)
  expect(pooled.size).toBe(1)
})

it('价格升降时腾讯三道连廊与空隙均可辨认，苹果内院低于环顶，同街区仍只有两批实例', () => {
  const bridge = sample('0700.HK'),
    ring = { ...sample('AAPL'), x: 1 }
  const camera = new OrthographicCamera(-10, 10, 20, -2, 0.1, 90)
  camera.position.z = 20
  camera.updateMatrixWorld()
  for (const far of [true, false]) {
    const group = createTowers(
      JSON.parse(modelKey([bridge, ring])),
      '',
      true,
      false,
      true,
      bridge,
      far,
    )
    const motion = new TowerMotion()
    const buffers = new Set<InstancedMesh['instanceMatrix']>()
    for (const height of [1.35, 12, 4.6]) {
      const row = { ...bridge, height }
      motion.retarget('个人', [row, { ...ring, height }], false, true)
      group.userData.load(camera, motion)
      expect(group.children).toHaveLength(2)
      for (const mesh of group.children as InstancedMesh[]) buffers.add(mesh.instanceMatrix)
      const floor = far ? 0 : storefront(row).floor
      const hit = (f: number) =>
        new Raycaster(
          new Vector3(0, floor + f * (height - floor), 10),
          new Vector3(0, 0, -1),
        ).intersectObject(group, true)[0]
      for (const f of [0.17, 0.45, 0.74]) {
        const p = hit(f)
        expect(p.object.userData.ids[p.instanceId!]).toBe(bridge.id)
      }
      for (const f of [0.28, 0.59]) expect(hit(f)).toBeUndefined()
      const garden = new Raycaster(
        new Vector3(pitch, 20, 0),
        new Vector3(0, -1, 0),
      ).intersectObject(group, true)[0]
      expect(garden.object.userData.ids[garden.instanceId!]).toBe(ring.id)
      expect(garden.point.y).toBeLessThan(height)
    }
    expect(buffers.size).toBe(2)
  }
})

it('四座地标三档楼高远景与近景保留各自的轮廓，换为同名基金或错误柜台不借用造型', () => {
  for (const symbol of ['NVDA', 'AAPL', '0700.HK', '600519.SH']) {
    const listing = sample(symbol)
    expect(companyDesign(listing)?.bespoke).toBe(true)
    expect(companyDesign({ ...listing, kind: 'etf' })).toBeUndefined()
    expect(
      companyDesign({ ...listing, id: listing.id.replace(/:[A-Z]+$/, ':EUR') }),
    ).toBeUndefined()
    for (const height of [1.35, 4.6, 12])
      for (const far of [true, false]) {
        const t = { ...listing, height }
        const pieces = building(t, !far, false, far)
        const floor = far ? 0 : storefront(t).floor
        const top = (p: Piece) => (p.pos[1] + p.pos[4] / 2 - floor) / (height - floor)
        const walls = pieces.filter((p) => p.mount === 'body')
        expect(shape(pieces)).toEqual(shape(building(t, !far, true, far)))
        if (symbol === 'NVDA') {
          // Each comb steps down from the die on both sides.
          for (const direction of [-1, 1]) {
            const fins = walls
              .filter((p) => p.pos[0] * direction > 0 && p.profile && p.pos[5] > t.width * 0.7)
              .sort((a, b) => Math.abs(a.pos[0]) - Math.abs(b.pos[0]))
            expect(fins).toHaveLength(far ? 2 : 4)
            expect(top(fins[0])).toBeLessThan(1)
            expect(fins.every((p, i) => !i || top(p) < top(fins[i - 1]))).toBe(true)
          }
          const chip = walls.filter((p) => !p.pos[0] && p.pos[3] < t.width * 0.52)
          expect(Math.max(...chip.map(top))).toBeCloseTo(1)
        } else if (symbol === '600519.SH') {
          const eaves = walls.filter((p) => p.profile && p.pos[3] > t.width * 0.8)
          expect(eaves).toHaveLength(2)
          for (const roof of eaves) {
            const before = walls
              .filter((p) => top(p) < top(roof) && p.pos[4] > 0.13 * (height - floor))
              .at(-1)!
            expect(roof.pos[3]).toBeGreaterThan(before.pos[3])
            expect(roof.pos[5]).toBeGreaterThan(before.pos[5])
            expect(roof.profile![3]).toBeLessThan(0.31)
          }
        } else if (symbol === 'AAPL') {
          const rim = walls.filter((p) => p.ring)
          expect(Math.max(...rim.map(top))).toBeCloseTo(1)
          expect(Math.max(...walls.filter((p) => !p.ring).map(top))).toBeLessThan(0.92)
        } else {
          const spans = walls.filter(
            (p) => !p.pos[0] && p.pos[3] < t.width * 0.31 && p.pos[4] > 0.07 * (height - floor),
          )
          expect(spans).toHaveLength(3)
        }
      }
  }
})
