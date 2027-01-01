import * as T from 'three'
import { beforeAll, expect, it } from 'vitest'
import { building, type Piece } from './architecture'
import { createTowers } from './buildings'
import { type Tower } from './layout'
import { faceMask, lotLayer, sheetCell, volumeCode } from './lotLayer'
import { aligned } from './lotFinish'
import { unfolded } from './streetSheet'
import { prepareStudyModels } from './studyModels'
import { modelKey, TowerMotion } from './towerMotion'

beforeAll(prepareStudyModels)

const sample: Tower = {
  id: 'HKEX:stock:0916.HK:HKD',
  market: 'HK',
  kind: 'stock',
  symbol: '0916.HK',
  siteStudy: true,
  sector: '',
  activity: 0,
  change: 0,
  x: 0,
  z: 0,
  width: 2.1,
  height: 6,
}
const apple: Tower = {
  ...sample,
  id: 'XNAS:stock:AAPL:USD',
  market: 'US',
  symbol: 'AAPL',
  siteStudy: undefined,
}
const neighbor: Tower = { ...sample, id: 'HKEX:stock:0956.HK:HKD', symbol: '0956.HK', x: 1 }

it('24 个楼体的三面纹理互不占格，留出过滤边缘，异常序号不读下一栋', () => {
  const { pieces, pad, columns, rows, cell } = lotLayer
  const grid = new Set<string>()
  const p = building(sample, true, false, false)[0]
  expect(pieces).toBeLessThan(faceMask.stride)
  for (let i = 0; i < pieces; i++) {
    for (const side of [0, 1, 2] as const) {
      const { left, top, area } = sheetCell(i, side)!
      expect(left % cell).toBe(pad)
      expect(top % cell).toBe(pad)
      expect(left + area).toBeLessThanOrEqual(columns * cell - pad)
      expect(top + area).toBeLessThanOrEqual(rows * cell - pad)
      expect(area).toBe(cell - 2 * pad)
      grid.add(left + ',' + top)
    }
    expect(volumeCode({ ...p, paint: 'glass' }, i)).toBe(i + 1 + faceMask.glass)
  }
  expect(grid.size).toBe(3 * pieces)
  for (const n of [-1, 0.5, NaN, pieces]) {
    expect(sheetCell(n, 0)).toBeUndefined()
    expect(volumeCode(p, n)).toBe(0)
  }
})

it('只匹配同一形状的墙面，保留环形中庭和两种侧面方向', () => {
  const source = building(sample, true, false, false)
  expect(
    aligned(source, building({ ...sample, width: 2.7, height: 4.6 }, true, false, false)),
  ).toBe(true)
  expect(aligned(source, source.slice(1))).toBe(false)
  const changed = [...source]
  changed[0] = { ...source[0], yaw: source[0].yaw + 0.2 }
  expect(aligned(source, changed)).toBe(false)
  const box = { ...source[0], round: false, ring: undefined }
  expect(unfolded(box, 0, 10).top.map((x) => x.x)).toEqual([10, 0, 0, 10])
  expect(unfolded(box, 1, 10).top.map((x) => x.x)).toEqual([10, 10, 0, 0])
  const ring = unfolded({ ...box, ring: true }, 2, 10)
  expect(ring.rim).toHaveLength(36)
  expect(ring.rim![0].x).toBeLessThan(ring.top[0].x)
})

it.each([sample, apple])(
  '$symbol 的矩形、圆柱和圆环拆批后仍对应原稿，报价不重分配，邻楼保持半透明',
  (t) => {
    const lots = [t, neighbor]
    const rest: Tower[] = JSON.parse(modelKey(lots))
    const group = createTowers(rest, t.id, true, false, true, t, false, true, true)
    const camera = new T.OrthographicCamera(-30, 30, 30, -30, 0.1, 160)
    camera.position.set(8, 20, 34)
    camera.lookAt(0, 0, 0)
    camera.updateMatrixWorld()
    const frame = new TowerMotion()
    const indexed = building(rest[0], true, false, false)
    const surface = new T.Texture()
    group.userData.paint(surface)
    const attributes = new Map<T.Object3D, T.BufferAttribute | T.InterleavedBufferAttribute>()
    for (const height of [6, 2, 9]) {
      const latest = [{ ...t, height, change: height - 6 }, neighbor]
      expect(modelKey(latest)).toBe(modelKey(lots))
      frame.retarget(t.market, latest, false, true)
      group.userData.load(camera, frame)
      const seen = new Set<number>()
      let others = 0,
        blades = 0
      for (const mesh of group.children as (T.InstancedMesh & { parts: Piece[] })[]) {
        const codes = mesh.geometry.getAttribute('volume')
        if (Array.isArray(mesh.material)) {
          expect(codes).toBeUndefined()
          expect((mesh.material[1] as T.ShaderMaterial).uniforms.opacity.value).toBe(0.5)
          others++
          continue
        }
        const m = mesh.material as T.ShaderMaterial
        expect(m.defines.ADDRESS).toBe(1)
        expect(m.uniforms.addressPage.value).toBe(surface)
        if (attributes.has(mesh)) expect(codes).toBe(attributes.get(mesh))
        else attributes.set(mesh, codes)
        for (const [i, p] of mesh.parts.entries()) {
          const code = codes.getX(i)
          const index = (code % faceMask.stride) - 1
          expect(p.id).toBe(t.id)
          expect(index).toBeGreaterThanOrEqual(0)
          expect(code).toBe(volumeCode(indexed[index], index))
          expect(p.pos).toEqual(indexed[index].pos)
          if (p.leanX) {
            blades++
            expect(code - index - 1).toBe(
              p.profile![2] < p.profile![0] ? faceMask.up : faceMask.down,
            )
          }
          seen.add(index)
        }
      }
      expect(seen.size).toBe(indexed.length)
      expect(others).toBeGreaterThan(0)
      expect(blades).toBe(t === sample ? 6 : 0)
    }
    group.userData.paint(null)
    for (const mesh of attributes.keys()) {
      const m = (mesh as T.Mesh).material as T.ShaderMaterial
      expect(m.uniforms.hasAddress.value).toBe(false)
      expect(m.uniforms.addressPage.value).toBeNull()
    }
    surface.dispose()
  },
)

it('未选楼、低画质和普通街景不启用贴图，关闭淡化时同批邻居也不借用立面', () => {
  for (const [id, high, mode] of [
    ['', true, true],
    [sample.id, false, true],
    [sample.id, true, false],
  ] as const) {
    expect(
      createTowers([sample], id, false, false, high, sample, false, false, mode).userData.paint,
    ).toBeUndefined()
  }
  const group = createTowers(
    [sample, neighbor],
    sample.id,
    true,
    false,
    true,
    sample,
    false,
    false,
    true,
  )
  const camera = new T.OrthographicCamera(-20, 20, 20, -20, 0.1, 100)
  camera.position.set(0, 10, 30)
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld()
  group.userData.load(camera)
  let neighbors = 0
  for (const mesh of group.children as (T.InstancedMesh & { parts: Piece[] })[]) {
    for (const [i, p] of mesh.parts.entries()) {
      if (p.id !== neighbor.id) continue
      neighbors++
      expect(mesh.geometry.getAttribute('volume').getX(i)).toBe(0)
    }
  }
  expect(neighbors).toBeGreaterThan(0)
})
