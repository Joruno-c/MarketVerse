import * as T from 'three'
import { it, expect, vi } from 'vitest'
import { lightField, lightStreets } from './streetLighting'
import { crownGeometry } from './streets'
import { createWeather } from './weather'
import { building } from './architecture'
import { createTraffic } from './traffic'
import { TowerMotion } from './towerMotion'
import type { Tower } from './layout'
import { SolarProfiles, encodeShadow } from './sunlight'

const asset: Tower = {
  id: 'NVDA',
  symbol: 'NVDA',
  kind: 'stock',
  sector: '信息技术',
  market: 'US',
  width: 2.6,
  height: 4,
  x: 0,
  z: 0,
  luxury: 0.92,
  grade: 4,
  busy: 0.6,
  change: 2,
  activity: 1,
}
it('地块光照图按当前显示值更新，未动时复用数据，空地和海港不投影', () => {
  const { map, refresh } = lightField(2, [{ x: -1, z: 0 }], 'HK')
  const { data, width, height } = map.image
  expect([width, height]).toEqual([5, 5])
  const slot = (x: number, z: number) => {
    const from = 4 * (x + 2 + (z + 2) * width)
    return Array.from(data!.slice(from, from + 4))
  }
  const background = slot(0, 0)
  const empty = [0, 0, 0, 0]
  expect(slot(-1, 0)).toEqual(empty)
  expect(slot(1, 1)).toEqual(empty)
  expect(background).not.toEqual(empty)
  const frame = new TowerMotion()
  frame.retarget('US', [asset], false, false)
  refresh(frame)
  const original = slot(0, 0)
  expect(original).toEqual([166, 128, 255, 153])
  const version = map.version
  refresh(frame)
  expect(map.version).toBe(version)
  frame.retarget('US', [{ ...asset, height: 7, busy: 1 }], false, false)
  frame.tick(0.24)
  refresh(frame)
  expect(map.image.data).toBe(data)
  const current = slot(0, 0)
  expect(current[1]).toBeGreaterThan(128)
  expect(current[1]).toBeLessThan(223)
  expect(current[3]).toBeGreaterThan(153)
  expect(current[3]).toBeLessThan(255)
  frame.retarget('US', [], false, false)
  refresh(frame)
  expect(slot(0, 0)).toEqual(background)
  map.dispose()
})

it('白天用同一张光照图读出当前轮廓，行人变化不重复上传投影', () => {
  const { map, refresh } = lightField(2, [{ x: 0, z: 1 }], 'HK', true)
  const pixels = map.image.data!
  const frame = new TowerMotion()
  const profiles = new SolarProfiles()
  const bytes = new Uint8Array(4)
  const check = () => {
    refresh(frame)
    encodeShadow(bytes, 0, profiles.read(frame.rows[0]))
    expect(Array.from(pixels.slice(48, 52))).toEqual(Array.from(bytes))
    expect(Array.from(pixels.slice(52, 56))).toEqual([0, 0, 0, 0])
    expect(Array.from(pixels.slice(68, 72))).toEqual([0, 0, 0, 0])
  }
  frame.retarget('US', [asset], false, false)
  check()
  frame.retarget('US', [{ ...asset, height: 11 }], false, false)
  frame.tick(0.32)
  check()
  frame.retarget('US', [{ ...asset, busy: 0.95 }], false, true)
  check()
  frame.retarget('US', [{ ...asset, busy: 0 }], false, false)
  check()
  const version = map.version
  frame.tick(0.3)
  check()
  expect(map.image.data).toBe(pixels)
  expect(map.version).toBe(version)
  map.dispose()
})

it('夜间现金楼只有正面一处雨棚，普通大楼两处，光照与活动值独立编码', () => {
  const frame = new TowerMotion()
  const { map, refresh } = lightField(1, [], 'empire')
  frame.retarget('US', [asset, { ...asset, id: 'cash', kind: 'cash', x: 1 }], true, true)
  refresh(frame)
  expect(Array.from(map.image.data!.slice(16, 24))).toEqual([
    166, 128, 255, 153, 166, 128, 128, 153,
  ])
  map.dispose()
})

it('雨雪与投影复用同一张光照图，撤销天气后由路面材质释放', () => {
  const streets = new T.Group()
  const material = new T.MeshBasicMaterial()
  const mesh = new T.Mesh(new T.BufferGeometry(), material)
  mesh.name = 'asphalt'
  streets.add(mesh)
  lightStreets(material, 4, [], 'US', true)
  const compile = (m: T.Material) => {
    const hooks = { ...T.ShaderLib.basic, uniforms: {} } as Parameters<
      T.Material['onBeforeCompile']
    >[0]
    m.onBeforeCompile(hooks, {} as T.WebGLRenderer)
    return hooks.uniforms.profiles.value as T.Texture
  }
  const texture = compile(material)
  const release = vi.fn()
  texture.addEventListener('dispose', release)
  for (const mode of ['rain', 'snow', 'clear'] as const) {
    const weather = createWeather(mode, true, true)
    const teardown = weather.shade(streets)
    weather.update(new T.OrthographicCamera(), 12.25)
    expect(compile(mesh.material)).toBe(texture)
    expect(streets.userData.raining).toBe(mode === 'rain')
    teardown?.()
    weather.dispose()
    expect(mesh.material).toBe(material)
    expect(release).not.toHaveBeenCalled()
  }
  material.dispose()
  expect(release).toHaveBeenCalledTimes(1)
  mesh.geometry.dispose()
})

it('近景树冠有更多层次，顶点保持原碰撞外包范围', () => {
  const high = crownGeometry(true),
    low = crownGeometry(false)
  expect(high.getAttribute('position').count).toBeGreaterThan(low.getAttribute('position').count)
  for (const g of [high, low]) {
    const p = g.getAttribute('position')
    const shade = g.getAttribute('color')
    expect(shade.count).toEqual(p.count)
    for (let i = 0; i < p.count; i++) {
      expect(Math.hypot(p.getX(i), p.getY(i), p.getZ(i))).toBeLessThanOrEqual(0.50001)
    }
    expect(shade.array.every((n) => n >= 0 && Number.isFinite(n))).toBe(true)
    g.dispose()
  }
})

it('不同轮廓的屋顶装饰都留在最大地块边界内，远处省去细节', () => {
  for (const sector of [
    '信息技术',
    '金融',
    '互联网',
    '能源',
    '原材料',
    '智能合约',
    '医疗健康',
    '保险',
    '汽车',
    '扩容网络',
    '游戏世界',
  ]) {
    for (const seed of [1, 7, 14, 21]) {
      const t = { ...asset, seed, width: 2.76, sector, symbol: sector }
      const near = building(t, false, false, false).filter((p) => p.stage)
      expect(near.length).toBeLessThanOrEqual(15)
      expect(building(t, false, false, true).some((p) => p.stage)).toBe(false)
      for (const {
        pos: [x, y, z, w, h, d],
        yaw,
      } of near) {
        const c = Math.abs(Math.cos(yaw)),
          s = Math.abs(Math.sin(yaw))
        expect(y + h * 0.5).toBeLessThanOrEqual(t.height + 0.55)
        expect(Math.abs(x) + (w * c + d * s) / 2).toBeLessThan(1.455)
        expect(Math.abs(z) + (w * s + d * c) / 2).toBeLessThan(1.455)
      }
    }
  }
})

it('暂停时可以撑伞与收伞，车速、人流密度和时钟保持稳定', () => {
  const roads = new T.Group()
  const solid = new T.MeshBasicMaterial()
  const update = createTraffic(
    roads,
    8,
    'US',
    true,
    false,
    solid,
    new T.BoxGeometry(),
    new T.CylinderGeometry(),
    solid,
  )
  const frame = new TowerMotion()
  frame.retarget('US', [{ ...asset, busy: 1 }], false, true)
  const view = new T.OrthographicCamera(-14, 14, 8, -8, 0.1, 180)
  view.position.set(28, 37, 40)
  view.lookAt(0, 0, 0)
  view.updateMatrixWorld()
  const frustum = new T.Frustum().setFromProjectionMatrix(
    new T.Matrix4().multiplyMatrices(view.projectionMatrix, view.matrixWorldInverse),
  )
  const coats = roads.getObjectByName('bodywork') as T.InstancedMesh
  update(0, view, false, frustum, true, frame)
  const count = coats.count
  const contact = roads.getObjectByName('contact') as T.InstancedMesh
  const dry = contact.count
  const { entrances, vehicles } = roads.userData.traffic
  roads.userData.raining = true
  update(12, view, false, frustum, false, frame)
  expect(coats.count).toBeGreaterThan(count)
  expect(contact.count).toBe(dry)
  expect(contact.instanceMatrix.array.every(Number.isFinite)).toBe(true)
  expect(roads.userData.traffic).toMatchObject({ seconds: 0, vehicles, entrances })
  roads.userData.raining = false
  update(24, view, false, frustum, false, frame)
  expect(coats.count).toEqual(count)
  expect(contact.count).toBe(dry)
  expect(roads.children).toHaveLength(4)
})
