import * as T from 'three'
import { beforeAll, expect, it } from 'vitest'
import { building, type Piece } from './architecture'
import { createTowers } from './buildings'
import type { CityProps } from './City'
import { pickedTower } from './instancePicker'
import type { Tower } from './layout'
import { facadeHit } from './liteFacades'
import { home, projection, visible } from './liteProjection'
import { outerWall } from './projectedWall'
import { prepareStudyModels } from './studyModels'
import { modelKey, TowerMotion } from './towerMotion'

beforeAll(prepareStudyModels)

const farms = [
  'HKEX:stock:0916.HK:HKD',
  'HKEX:stock:0956.HK:HKD',
  'SSE:stock:600930.SH:CNY',
  'SZSE:stock:001248.SZ:CNY',
  'SZSE:stock:001289.SZ:CNY',
]

function site(id: string): Tower {
  return {
    id,
    symbol: id.split(':')[2],
    market: id.startsWith('H') ? 'HK' : 'CN',
    siteStudy: true,
    kind: 'stock',
    sector: '',
    height: 4.6,
    width: 2.76,
    x: 0,
    z: 0,
    change: 0,
    activity: 0,
  }
}

it.each(farms)('%s 的两组三叶风机保留中心、价格楼高和可点选的叶尖', (id) => {
  const t = site(id)
  const group = createTowers(JSON.parse(modelKey([t])), id, true, false, true, t, false)
  const frame = new TowerMotion()
  const camera = new T.OrthographicCamera(-20, 20, 20, -20, 0.1, 100)
  camera.position.set(7, 18, 31)
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld()
  const rest = new Map<number, number[]>()
  for (const height of [4.6, 11, 1.35, 4.6]) {
    const tower = { ...t, height }
    frame.retarget(t.market, [tower], false, true)
    group.userData.load(camera, frame)
    group.updateMatrixWorld()
    const blades = building(tower, true, false, false).filter((p) => p.leanX)
    expect(blades).toHaveLength(6)
    const hubs: T.Vector3[] = []
    let tipHeight = 0
    for (const mesh of group.children as (T.InstancedMesh & { parts: Piece[] })[]) {
      for (let i = 0; i < mesh.count; i++) {
        const part = mesh.parts[i]
        if (!part.leanX) continue
        const blade = blades[hubs.length]
        const m = new T.Matrix4()
        mesh.getMatrixAt(i, m)
        const e = m.elements
        expect(m.determinant()).toBeGreaterThan(0)
        expect(e[4]).toBeCloseTo(blade.leanX! * Math.cos(blade.yaw), 5)
        expect(e[6]).toBeCloseTo(-blade.leanX! * Math.sin(blade.yaw), 5)
        expect(e[5]).toBeCloseTo(blade.pos[4], 5)
        expect(e[13]).toBeCloseTo(blade.pos[1], 5)
        const flat = [e[4], e[6], e[12], e[14]]
        if (!rest.has(i)) rest.set(i, flat)
        expect(flat).toEqual(rest.get(i))
        const sign = blade.profile![2] < blade.profile![0] ? 1 : -1
        const point = (y: number) => new T.Vector3(0, sign * y, 0).applyMatrix4(m)
        hubs.push(point(-0.5))
        tipHeight = Math.max(tipHeight, point(0.5).y)
        const normal = new T.Vector3(0, 0, 1).transformDirection(m)
        const ray = new T.Raycaster(point(0.39).addScaledVector(normal, 4), normal.negate())
        const matches = ray
          .intersectObject(group, true)
          .filter((h) => h.object === mesh && h.instanceId === i)
        expect(pickedTower(matches)).toBe(id)
      }
    }
    expect(hubs).toHaveLength(6)
    for (const [i, hub] of hubs.entries())
      expect(hub.distanceTo(hubs[i - (i % 3)])).toBeLessThan(0.00001)
    expect(hubs[0].distanceTo(hubs[3])).toBeGreaterThan(0.3)
    expect(tipHeight).toBeCloseTo(height, 5)
  }
})

it.each(farms)('%s 的轻量命中随斜叶轮转向，窄边贴近侧视时仍可选', (id) => {
  const t = site(id)
  const blades = building(t, true, false, false).filter((p) => p.leanX)
  expect(blades).toHaveLength(6)
  for (const part of blades) {
    const [cx, cy, cz, , h] = part.pos
    const u = part.profile![2] < part.profile![0] ? 0.39 : -0.39
    const x = cx + u * part.leanX! * Math.cos(part.yaw)
    const z = cz - u * part.leanX! * Math.sin(part.yaw)
    for (let i = 0; i < 16; i++) {
      const p = { towers: [t], selected: id, hideMarks: true } as CityProps
      const f = projection(960, 960, p, { ...home(), yaw: part.yaw + (Math.PI * i) / 8, zoom: 4 })
      const at = f.project(x, cy + u * h, z)
      const row = { ...visible(f)[0], parts: [part] }
      expect(facadeHit(row, at.x, at.y)).toBe(true)
      expect(facadeHit(row, at.x + 2 * f.scale, at.y)).toBe(false)
    }
  }
})

it('斜壁用投影面积判断朝向，垂直侧边、背面与零面积分别处理', () => {
  const p = (x: number, y: number) => ({ x, y, depth: 1 })
  const a = p(10, 12),
    b = p(10, 18),
    l = p(4, 3),
    r = p(4, 9)
  expect(outerWall(a, b, l, r)).toBe(false)
  expect(outerWall(a, b, l, r, -6)).toBe(true)
  expect(outerWall(b, a, r, l, -6)).toBe(false)
  expect(outerWall(a, b, p(10, 3), p(10, 9), 1)).toBe(false)
})
