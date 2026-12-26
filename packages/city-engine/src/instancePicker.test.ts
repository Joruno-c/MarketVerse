import * as T from 'three'
import { afterEach, expect, it, vi } from 'vitest'
import { createTowers } from './buildings'
import { pickedTower } from './instancePicker'
import { pitch, type Tower } from './layout'
import { buildSigns } from './signs'
import { modelKey, TowerMotion } from './towerMotion'

vi.mock('./marks', () => ({ drawMark: vi.fn() }))
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const towers: Tower[] = [0, 1, 2].map((x) => ({
  id: 'lot-' + x,
  symbol: 'NVDA',
  market: 'US',
  sector: '信息技术',
  kind: 'stock',
  x,
  z: 0,
  width: 2.4,
  height: 4,
  change: 1,
  activity: 1,
}))
function view() {
  const camera = new T.OrthographicCamera(-20, 20, 20, -20, 0.1, 100)
  camera.position.set(12, 23, 33)
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld()
  return camera
}

it('同批建筑只精测射线穿过的地块，街道留空，父级变换和增高后仍选中原楼', () => {
  const camera = view()
  const frame = new TowerMotion()
  const group = createTowers(JSON.parse(modelKey(towers)), '', false, false, true, towers[0], false)
  const target = towers[1]
  const draw = (height: number) => {
    frame.retarget(
      'US',
      towers.map((t) => (t === target ? { ...t, height } : t)),
      false,
      true,
    )
    group.userData.load(camera, frame)
    group.updateMatrixWorld()
  }
  draw(4)
  const overlap = new T.Raycaster(new T.Vector3(-10, 1, 0), new T.Vector3(1, 0, 0)).intersectObject(
    group,
    true,
  )
  expect(pickedTower(overlap)).toBe('lot-0')
  expect(pickedTower(overlap, 'lot-2')).toBe('lot-2')
  expect(pickedTower(overlap, 'absent')).toBe('lot-0')
  expect(pickedTower([], 'lot-2')).toBeUndefined()
  const meshes = group.children as T.InstancedMesh[]
  const samples = meshes.map((mesh) => vi.spyOn(mesh, 'getMatrixAt'))
  const pick = (x: number, y: number) => {
    const origin = group.localToWorld(new T.Vector3(x * pitch, y, 3))
    const direction = new T.Vector3(0, 0, -1).transformDirection(group.matrixWorld)
    return new T.Raycaster(origin, direction).intersectObject(group, true)
  }
  expect(pick(0.5, 2)).toHaveLength(0)
  for (const sample of samples) expect(sample).not.toHaveBeenCalled()
  expect(pick(1, 9)).toHaveLength(0)
  group.position.set(13, 2, 5)
  group.rotation.y = 0.4
  group.scale.set(1.1, 0.9, 0.8)
  draw(12)
  const hits = pick(1, 9)
  expect(hits.length).toBeGreaterThan(0)
  for (const hit of hits) expect(hit.object.userData.ids[hit.instanceId!]).toBe(target.id)
  for (const [index, sample] of samples.entries()) {
    for (const [i] of sample.mock.calls) expect(meshes[index].userData.ids[i]).toBe(target.id)
  }
  draw(4)
  expect(pick(1, 9)).toHaveLength(0)
})

it('标识平移时复用矩阵，转向、选中或升高时刷新，角落和远近裁剪与 Three 一致', () => {
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ({}) }) })
  const camera = view()
  const signs = buildSigns(towers.map((t) => [t.symbol, t.id, t.kind, t.id, t.market]))
  const { mesh } = signs
  mesh.position.set(-3, 1, 5)
  mesh.rotation.y = 0.7
  mesh.updateMatrixWorld()
  signs.place(camera, towers, '', 1)
  const matrix = mesh.instanceMatrix
  const original = matrix.version
  camera.position.x += 5
  camera.updateMatrixWorld()
  signs.place(camera, towers, '', 1)
  expect(matrix.version).toBe(original)
  camera.lookAt(2, 2, 1)
  camera.updateMatrixWorld()
  signs.place(camera, towers, '', 1)
  expect(matrix.version).toBe(original + 1)
  const target = towers[1]
  signs.place(camera, towers, target.id, 1)
  expect(matrix.version).toBe(original + 2)
  signs.place(
    camera,
    towers.map((t) => ({ ...t, height: 10 })),
    target.id,
    2,
  )
  expect(matrix.version).toBe(original + 3)

  const world = new T.Matrix4()
  mesh.getMatrixAt(1, world)
  world.premultiply(mesh.matrixWorld)
  const origin = new T.Vector3(0.49, 0.49, 3).applyMatrix4(world)
  const direction = new T.Vector3(0, 0, -1).transformDirection(world)
  const ray = new T.Raycaster(origin, direction)
  const reads = vi.spyOn(mesh, 'getMatrixAt')
  const actual = ray.intersectObject(mesh)
  expect(actual[0]?.instanceId).toBe(1)
  expect(actual[0].object).toBe(mesh)
  expect(reads.mock.calls.map(([i]) => i)).toEqual([1])
  const expected: T.Intersection[] = []
  T.InstancedMesh.prototype.raycast.call(mesh, ray, expected)
  expect(actual).toEqual(expected)
  ray.far = actual[0].distance - 0.1
  expect(ray.intersectObject(mesh)).toHaveLength(0)
  signs.dispose()
})

it('实体楼牌隐藏时移除原射线命中，恢复与聚焦切换时只允许可见楼牌被选中', () => {
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ({}) }) })
  const camera = view()
  const signs = buildSigns(towers.map((t) => [t.symbol, t.id, t.kind, t.id, t.market]))
  const { mesh } = signs
  signs.place(camera, towers, '', 1)
  mesh.updateMatrixWorld()
  const plane = new T.Matrix4()
  mesh.getMatrixAt(1, plane)
  const origin = new T.Vector3(0, 0, 3).applyMatrix4(plane)
  const direction = new T.Vector3(0, 0, -1).transformDirection(plane)
  const pick = () => new T.Raycaster(origin, direction).intersectObject(mesh)[0]?.instanceId
  expect(pick()).toBe(1)
  mesh.visible = false
  expect(pick()).toBeUndefined()
  mesh.visible = true
  expect(pick()).toBe(1)
  signs.place(camera, towers, towers[0].id, 1, true)
  expect(pick()).toBeUndefined()
  signs.place(camera, towers, '', 1, false)
  expect(pick()).toBe(1)
  signs.dispose()
})
