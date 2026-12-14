import * as T from 'three'
import { expect, it } from 'vitest'
import { modelKey, TowerMotion } from './towerMotion'
import { building, storefront, surfaces } from './architecture'
import { createTowers } from './buildings'
import { peakLines } from './silhouette'
import type { Tower } from './layout'
import { createTraffic } from './traffic'

function parcel(fields: Partial<Tower> = {}): Tower {
  return {
    id: 'US/NVDA',
    symbol: 'NVDA',
    sector: '信息技术',
    kind: 'stock',
    market: 'US',
    x: 0,
    z: 0,
    height: 4,
    width: 2.68,
    change: -1,
    activity: 1,
    busy: 0,
    luxury: 0,
    grade: 0,
    seed: 7291,
    ...fields,
  }
}
const high = Object.freeze(parcel({ height: 12, busy: 1, luxury: 1, grade: 4, change: 1 }))

it('升降与活动按各自的时间常数插值，改变帧率或中途反向均保持连续', () => {
  for (const fps of [10, 30, 60, 120]) {
    const frame = new TowerMotion()
    const low = Object.freeze(parcel())
    frame.retarget('US', [low], false, false)
    frame.retarget('US', [high], false, false)
    for (let i = 0; i < fps * 0.6; i++) frame.tick(1 / fps)
    const { height, luxury, busy, grade } = frame.rows[0]
    expect(height).toBeCloseTo(12 - 8 / Math.E, 7)
    expect(luxury).toBeCloseTo(1 - 1 / Math.E, 7)
    expect(busy).toBeCloseTo(1 - Math.exp(-0.3), 7)
    expect(grade).toBeCloseTo(4 * (1 - 1 / Math.E), 7)
    frame.retarget('US', [low], false, false)
    expect(frame.rows[0]).toMatchObject({ height, luxury, busy, grade })
    frame.tick(0.3, { structure: 0.3, crowd: 0.7 })
    expect(frame.rows[0].height).toBeCloseTo(4 + (height - 4) / Math.E, 7)
    expect(frame.tick(30)).toBe(false)
    expect(frame.rows[0]).toMatchObject(low)
    frame.retarget('US', [high], false, true)
    expect(frame.tick(0)).toBe(false)
    expect(frame.rows[0]).toMatchObject(high)
  }
})

it('按资产 ID 追踪当前画面，重排、空仓和切换城市不会串楼', () => {
  const frame = new TowerMotion()
  const first = parcel()
  const next = parcel({ id: 'US/AAPL', symbol: 'AAPL', x: -1, height: 10 })
  frame.retarget('个人', [first], true, false)
  frame.retarget('个人', [next, first], true, false)
  expect(frame.rows.map((t) => t.height)).toEqual([0.16, 4])
  frame.tick(0.1)
  const h = frame.rows[0].height
  expect(h).toBeGreaterThan(0.16)
  frame.retarget('个人', [next], true, false)
  expect(frame.rows[0].height).toBe(h)
  expect(frame.byId.has(first.id)).toBe(false)
  frame.retarget('US', [next], false, false)
  expect(frame.rows[0].height).toBe(next.height)
  frame.retarget('US', [], false, false)
  expect(frame.byId.size).toBe(0)
})

function aerial() {
  const camera = new T.OrthographicCamera(-14, 14, 14, -14, 0.01, 100)
  camera.position.set(0, 14, 22)
  camera.lookAt(0, 3, 0)
  camera.updateMatrixWorld()
  return camera
}

it('同一缓冲区完成楼体升降，门厅尺寸不变，拾取只命中当前楼层', () => {
  const camera = aerial()
  const frame = new TowerMotion()
  const low = parcel()
  expect(modelKey([low])).toEqual(modelKey([high]))
  const group = createTowers(JSON.parse(modelKey([low])), low.id, false, false, true, low, false)
  const draw = (row: Tower) => {
    frame.retarget('US', [row], false, true)
    group.userData.load(camera, frame)
    group.updateMatrixWorld()
    return group.children[0] as T.InstancedMesh
  }
  const mesh = draw(low)
  const { instanceMatrix: matrix } = mesh
  const ray = new T.Raycaster(new T.Vector3(0, 8, 6), new T.Vector3(0, 0, -1))
  expect(ray.intersectObject(mesh)).toHaveLength(0)
  const initial = matrix.array.slice()
  const lobby = building(low, true, false, false).findIndex((p) => p.attr[0] === surfaces.lobby)
  expect(lobby).toBeGreaterThan(0)
  expect(draw(high)).toBe(mesh)
  expect(mesh.instanceMatrix).toBe(matrix)
  expect(ray.intersectObject(mesh).length).toBeGreaterThan(0)
  expect(matrix.array.slice(16 * lobby, 16 * (lobby + 1))).toEqual(
    initial.slice(16 * lobby, 16 * (lobby + 1)),
  )
  const parts = building(high, true, false, false)
  expect(matrix.array.every(Number.isFinite)).toBe(true)
  expect(parts.length).toBe(mesh.count)
  const roofs = parts.flatMap((p, i) =>
    p.mount === 'body' ? [matrix.array[16 * i + 13] + matrix.array[16 * i + 5] * 0.5] : [],
  )
  expect(Math.max(...roofs)).toBeCloseTo(high.height, 5)
  expect(draw(low)).toBe(mesh)
  expect(matrix.array).toEqual(initial)
  expect(ray.intersectObject(mesh)).toHaveLength(0)
  const before = matrix.version
  const detail = mesh.geometry.getAttribute('detail') as T.InstancedBufferAttribute
  const polish = mesh.geometry.getAttribute('polish') as T.InstancedBufferAttribute
  const prior = [detail.version, polish.version]
  draw({ ...low, busy: 1 })
  expect(matrix.version).toBe(before)
  expect(detail.version).toBeGreaterThan(prior[0])
  expect(detail.getW(lobby)).toBeCloseTo(2.5)
  expect(polish.version).toBe(prior[1])
  draw({ ...low, busy: undefined })
  expect(detail.getW(lobby)).toBe(1)
})

it('装饰只占原地块，两个入口保持边界，历史轮廓保留原始高度', () => {
  for (const symbol of ['NVDA', 'MSFT', 'AAPL', 'TSLA']) {
    const row = parcel({ symbol, width: 2.76, height: 10.3 })
    const pieces = building(row, true, false, false)
    expect(pieces).toHaveLength(
      building({ ...row, luxury: 1, grade: 4 }, true, false, false).length,
    )
    const ornaments = pieces.filter((p) => p.stage)
    expect([...new Set(ornaments.map((p) => p.stage))].sort()).toEqual([1, 2, 3, 4])
    expect(ornaments.filter((p) => p.attr[0] === surfaces.portal)).toHaveLength(4)
    for (const {
      pos: [x, y, z, w, h, d],
      yaw,
      mount,
    } of ornaments) {
      const c = Math.abs(Math.cos(yaw))
      const s = Math.abs(Math.sin(yaw))
      expect(Math.abs(x) + (w * c + d * s) / 2).toBeLessThan(1.455)
      expect(Math.abs(z) + (w * s + d * c) / 2).toBeLessThan(1.455)
      if (mount === 'base') expect(y + h / 2).toBeLessThan(storefront(row).floor)
      else expect(y - h / 2).toBeGreaterThanOrEqual(row.height - 1e-7)
    }
    const outline = peakLines(row)
    expect(outline.length % 6).toBe(0)
    expect(Math.max(...outline.filter((_, i) => i % 3 === 1))).toBeCloseTo(row.height, 5)
  }
})

it('同一时刻成交放大增加街道车流、行人及门厅进出，只有价格变化时保持车道姿态', () => {
  const group = new T.Group()
  const mat = new T.MeshBasicMaterial()
  const update = createTraffic(
    group,
    8,
    'US',
    true,
    false,
    mat,
    new T.BoxGeometry(),
    new T.CylinderGeometry(),
    mat,
  )
  const frame = new TowerMotion()
  const camera = aerial()
  const frustum = new T.Frustum().setFromProjectionMatrix(
    new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
  )
  const render = (busy: number | undefined, height = 7) => {
    const rows = Array.from({ length: 4 }, (_, i) =>
      parcel({ id: 'test-' + i, x: -(i % 2), z: -Math.floor(i / 2), busy, height }),
    )
    frame.retarget('US', rows, false, true)
    update(2, camera, false, frustum, false, frame)
    return { ...group.userData.traffic }
  }
  const meshes = group.children as T.InstancedMesh[]
  const quiet = render(0)
  const dense = render(1)
  expect(dense.vehicles).toBeGreaterThan(quiet.vehicles)
  expect(dense.pedestrians).toBeGreaterThan(quiet.pedestrians)
  expect(quiet.entrances).toBe(0)
  expect(dense.entrances).toBe(64)
  const versions = meshes.map((m) => m.instanceMatrix.version)
  expect(render(1, 11)).toEqual(dense)
  expect(meshes.map((m) => m.instanceMatrix.version)).toEqual(versions)
  expect(render(0, 11)).toEqual(quiet)
  expect(render(undefined).entrances).toBe(0)
  expect(meshes).toHaveLength(4)
})

it('五百栋同时放量时按距离裁剪，在两种画质下保留路口双向车流且遵守总量上限', () => {
  const frame = new TowerMotion()
  frame.retarget(
    'US',
    Array.from({ length: 500 }, (_, i) =>
      parcel({ id: String(i), x: (i % 23) - 11, z: Math.floor(i / 23) - 11, busy: 1 }),
    ),
    false,
    true,
  )
  const view = new T.OrthographicCamera(-32, 32, 32, -32, 0.05, 120)
  view.position.set(0, 60, 0)
  view.lookAt(0, 0, 0)
  view.updateMatrixWorld()
  const frustum = new T.Frustum().setFromProjectionMatrix(
    new T.Matrix4().multiplyMatrices(view.projectionMatrix, view.matrixWorldInverse),
  )
  for (const detailed of [false, true]) {
    const group = new T.Group()
    const mat = new T.MeshBasicMaterial()
    const update = createTraffic(
      group,
      13,
      'US',
      detailed,
      false,
      mat,
      new T.BoxGeometry(),
      new T.CylinderGeometry(),
      mat,
    )
    const meshes = group.children as T.InstancedMesh[]
    for (const time of [0, 5, 10, 15, 20]) {
      update(time, view, true, frustum, false, frame)
      const { vehicles, pedestrians, entrances } = group.userData.traffic
      expect(vehicles).toBe(detailed ? 192 : 100)
      expect(pedestrians).toBe(detailed ? 288 : 156)
      expect(entrances).toBeGreaterThan(0)
      for (const mesh of meshes) expect(mesh.count).toBeLessThan(mesh.instanceMatrix.count)
      const lanes = new Set<number>()
      const pads = meshes.find((m) => m.name === 'contact')!
      for (let i = 0; i < pads.count; i++) {
        const matrix = pads.instanceMatrix.array
        if (Math.hypot(matrix[16 * i + 12], matrix[16 * i + 14]) < 8)
          lanes.add(Math.sign(matrix[16 * i]) || Math.sign(matrix[16 * i + 2]) * 2)
      }
      expect(lanes).toEqual(new Set([-2, -1, 1, 2]))
    }
  }
})
