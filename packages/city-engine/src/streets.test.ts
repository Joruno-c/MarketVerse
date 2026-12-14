import { Box3, InstancedMesh, Matrix4, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { createConstruction } from './construction'
import { gardenSite, landscape } from './gardens'
import { gardenAxes } from './gardenPaint'
import type { Prop } from './landmark'
import { pitch, type Grid, type Tower } from './layout'
import { cornerLamp, lampOffset, streetCorner, vehicle, type Objects } from './streetLife'
import { sunX, sunZ } from './sunlight'

const downtown = Array.from({ length: 25 }, (_, i) =>
  gardenSite((i % 5) - 2, Math.floor(i / 5) - 2, 'empire'),
)
it('两个街角的树影沿世界光轴落地，夜间光晕对准不同灯型的发光点', () => {
  for (const district of ['HK', 'CN', 'US', 'CRYPTO', 'empire'] as const) {
    const day: Objects = { fixtures: [], spots: [], leaves: [] }
    const night: Objects = { fixtures: [], spots: [], leaves: [] }
    streetCorner(day, -1, 2, 8, district, true, false)
    streetCorner(night, -1, 2, 8, district, false, false)
    const lamp = cornerLamp(district)
    for (const [index, sign] of [-1, 1].entries()) {
      const [x, h, z] = day.leaves[index]
      expect(day.spots[index][0]).toBeCloseTo(x + h * sunX)
      expect(day.spots[index][2]).toBeCloseTo(z - h * sunZ)
      const [u, y, v] = night.spots[index]
      expect(u).toBeCloseTo(-pitch + sign * lampOffset)
      expect(v).toBeCloseTo(2 * pitch + sign * lamp.head)
      expect(
        night.fixtures.some(
          ([x, cy, z, , height]) => x === u && z === v && Math.abs(cy - y) < height * 0.5,
        ),
      ).toBe(true)
    }
  }
})
it('个人城市中心保留六种不同花园及一处纪念广场，临街相邻地块互不重复', () => {
  expect(new Set(downtown.map((g) => g.kind)).size).toBe(6)
  expect(downtown.filter((g) => g.kind === 'plaza')).toHaveLength(1)
  for (const { x, z, kind } of downtown) {
    if (x < 2) expect(gardenSite(x + 1, z, 'empire').kind).not.toBe(kind)
    if (z < 2) expect(gardenSite(x, z + 1, 'empire').kind).not.toBe(kind)
  }
})

it('园内设施与步道同向旋转，栈桥和游客落在对应地块，不改变地块地址', () => {
  for (const kind of ['lake', 'grove', 'court', 'cafe'] as const) {
    const bearings = downtown.filter((t) => t.kind === kind).map((t) => gardenAxes(t).join(','))
    expect(new Set(bearings).size).toBeGreaterThanOrEqual(2)
  }
  for (const site of downtown) {
    if (site.kind === 'plaza' || site.kind === 'fountain') expect(gardenAxes(site)).toEqual([1, 0])
    const park = { ...site, kind: 'lake' as const }
    const [c, s] = gardenAxes(park)
    const layers: Objects = { fixtures: [], leaves: [], spots: [] }
    landscape(layers, park, false, true)
    const local = ([x, , z]: Prop) => {
      const dx = x - park.x * pitch,
        dz = z - park.z * pitch
      return [c * dx + s * dz, c * dz - s * dx]
    }
    const deck = layers.fixtures.find((p) => Math.max(p[3], p[5]) === 2.31)!
    expect(deck[s ? 5 : 3]).toBe(2.31)
    expect(local(deck)[0]).toBeCloseTo(-0.06)
    expect(local(deck)[1]).toBeCloseTo(-0.14)
    const walker = layers.fixtures.find((p) => p[6] === 0xe7b277)!
    expect(local(walker)[0]).toBeCloseTo(-0.18)
    expect(local(walker)[1]).toBeCloseTo(-0.117)
    expect(layers.fixtures.every((p) => local(p).every((a) => Math.abs(a) < 1.469))).toBe(true)
  }
})

it('车辆遵循街区行驶方向，停车线和人行横道不被车身遮挡', () => {
  const styles = new Set<string>()
  for (let i = -6; i <= 6; i++)
    for (let j = -6; j <= 6; j++)
      for (const alongX of [true, false]) {
        const us = vehicle(i, j, alongX, 'US')
        const hk = vehicle(i, j, alongX, 'HK')
        if (!us || !hk) {
          expect(hk).toEqual(us)
          continue
        }
        styles.add(us.kind)
        const bus = us.kind === 'bus'
        const lane = Math.abs(us.offset),
          half = (bus ? 0.186 : 0.155) / 2 + 0.005
        expect(Math.sign(us.offset)).toBe(us.direction * (alongX ? 1 : -1))
        expect(hk).toEqual({ ...us, offset: -us.offset })
        expect(lane - half).toBeGreaterThan(0.04)
        expect(lane + half).toBeLessThan(0.515)
        expect(Math.abs(us.center) + (bus ? 0.365 : 0.17) + 0.013).toBeLessThan(1.231)
      }
  expect(styles).toEqual(new Set(['bus', 'car', 'taxi']))
})

it('昼夜切换与地块顺序变化保持树木、街道设施和车流的位置，远景简化构件', () => {
  function scenery(day: boolean, detail: boolean, reverse: boolean) {
    const result = new Map<string, number[][]>()
    for (const park of reverse ? [...downtown].reverse() : downtown) {
      const props: Objects = { fixtures: [], spots: [], leaves: [] }
      streetCorner(props, park.x, park.z, 8, 'empire', day, detail)
      landscape(props, park, day, detail)
      const objects = [...props.fixtures, ...props.leaves]
      expect(
        objects.every(
          ([x, y, z, w, h, d]) =>
            [x, y, z, w, h, d].every(Number.isFinite) && Math.min(w, h, d) > 0,
        ),
      ).toBe(true)
      result.set(
        park.x + ',' + park.z,
        objects.map(([x, y, z, w, h, d]) => [x, y, z, w, h, d]),
      )
    }
    return result
  }
  const near = scenery(true, true, false)
  expect(scenery(false, true, true)).toEqual(near)
  const far = scenery(false, false, false)
  for (const [key, items] of near) expect(far.get(key)!.length).toBeLessThan(items.length)
})

const tower: Tower = {
  id: 'company',
  symbol: 'AAPL',
  sector: '信息技术',
  kind: 'stock',
  market: 'US',
  x: -1,
  z: 2,
  width: 2.76,
  height: 12.71,
  activity: 1,
  change: 0,
  level: 8,
}
function instanceBoxes(mesh: InstancedMesh) {
  const box = new Box3(new Vector3(-0.5, -0.5, -0.5), new Vector3(0.5, 0.5, 0.5))
  const matrix = new Matrix4()
  return Array.from({ length: mesh.count }, (_, i) => {
    mesh.getMatrixAt(i, matrix)
    return box.clone().applyMatrix4(matrix)
  })
}

it('施工地块只绘制一次，已建成地块没有地基，与塔吊共用一个实例批次', () => {
  const vacant: Grid = { x: 0, z: 0 }
  expect(createConstruction([tower], [tower], undefined, true).children).toHaveLength(0)
  const repeated = createConstruction([vacant, tower, vacant], [tower], undefined, true)
  const unique = createConstruction([vacant], [], undefined, false)
  expect(repeated.children).toHaveLength(1)
  const mesh = repeated.children[0] as InstancedMesh
  expect(mesh).toBeInstanceOf(InstancedMesh)
  expect(mesh.instanceMatrix.array).toEqual(
    (unique.children[0] as InstancedMesh).instanceMatrix.array,
  )
  const boxes = instanceBoxes(mesh)
  expect(
    boxes.every(
      (b) =>
        b.min.y >= -1e-6 && b.max.y < 0.5 && Math.max(-b.min.x, -b.min.z, b.max.x, b.max.z) < 1.5,
    ),
  ).toBe(true)
  const site = createConstruction(downtown, [tower], { ...vacant, height: 0 }, true)
  expect(site.children).toHaveLength(1)
  const frame = site.children[0] as InstancedMesh
  expect(frame.count).toBeLessThan(2500)
  expect(Math.max(...instanceBoxes(frame).map((b) => b.max.y))).toBeGreaterThan(4)
})

it('塔吊随楼高抬升，底座与桁架避开最高等级楼体，吊臂不会伸入相邻地块建筑', () => {
  for (const height of [1.35, 6.5, 12.71]) {
    const group = createConstruction([tower], [tower], { ...tower, height }, false)
    const mesh = group.children[0] as InstancedMesh
    const center = new Vector3(tower.x * pitch, 0, tower.z * pitch).negate()
    const boxes = instanceBoxes(mesh).map((b) => b.translate(center))
    const mast = boxes.filter((b) => b.min.y <= height)
    expect(mast.length).toBeGreaterThan(0)
    expect(mast.every((b) => b.min.x > -1.7 && b.max.x < (-tower.width * 1.077) / 2)).toBe(true)
    expect(boxes.every((b) => Math.max(-b.min.x, -b.min.z, b.max.x, b.max.z) < pitch - 1.7)).toBe(
      true,
    )
    expect(Math.max(...boxes.map((b) => b.max.y))).toBeGreaterThan(height + 3)
  }
})
