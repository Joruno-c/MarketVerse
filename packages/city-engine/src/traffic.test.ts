import * as T from 'three'
import { expect, it } from 'vitest'
import { pitch } from './layout'
import {
  activityCell,
  admits,
  cycle,
  pavementLine,
  poseAt,
  routes,
  signal,
  spanFor,
  type Pose,
  type Route,
} from './routes'
import { createTraffic } from './traffic'
import { lampOffset, roadY } from './streetLife'

const radius = 4
const span = spanFor(radius)
const sample = (actor: Route, t: number) =>
  poseAt(actor, t, span, { x: 0, z: 0, step: 0, stride: 0, ground: 0, braking: false })
const local = (v: number) => Math.abs(v - pitch * Math.round(v / pitch))
const halfLength = (actor: Route) =>
  actor.kind === 'bus' ? 0.376 : actor.kind === 'pedestrian' ? 0.047 : 0.18

it('两种绘制路径共用车道归属，跨过路口才从低活动地块过渡到高活动地块', () => {
  const base = routes(1, 'US', true).find((a) => a.reserve && a.kind === 'car')!
  const cells = new Map([
    [activityCell(0, 0), 0],
    [activityCell(1, 0), 1],
  ])
  const actor = { ...base, alongX: true, track: pitch / 2 - 0.157 }
  const pose = sample(actor, 0)
  expect(admits(actor, { ...pose, x: 0.3 * pitch }, cells)).toBe(false)
  expect(admits(actor, { ...pose, x: 0.7 * pitch }, cells)).toBe(true)
  const opposite = { ...actor, track: pitch / 2 + 0.157 }
  expect(admits(opposite, { ...pose, x: pitch }, cells)).toBe(false)
  expect(admits({ ...opposite, reserve: false }, { ...pose, x: pitch }, cells)).toBe(true)
})

it('路口按绿、黄、全红顺序换向，红灯期间所有车辆和行人均已离开冲突区域', () => {
  const actors = routes(radius, 'empire', true)
  const states = new Set<string>()
  const failures: Route[] = []
  for (let step = 0; step <= cycle * 10; step++) {
    const t = step / 10
    states.add(signal(t, true) + '/' + signal(t, false))
    for (const a of actors) {
      if (signal(t, a.alongX) !== 'red') continue
      const p = sample(a, t)
      const distance = local(a.alongX ? p.x : p.z)
      if (
        a.kind === 'pedestrian' ? distance + halfLength(a) > 1.7 : distance + halfLength(a) > 1.23
      )
        failures.push(a)
    }
  }
  expect(states).toEqual(new Set(['green/red', 'amber/red', 'red/red', 'red/green', 'red/amber']))
  expect(failures.slice(0, 3)).toEqual([])
})

it('整周期内车身、后视镜与步行者保持距离，过街时鞋底随路沿升降', () => {
  const actors = routes(radius, 'empire', true)
  const fails: { t: number; a: Route; b?: Route }[] = []
  const heights = new Set<number>()
  for (let step = 0; step <= cycle * 10; step++) {
    const t = step / 10
    const visible: { p: Pose; a: Route; rx: number; rz: number }[] = []
    for (const a of actors) {
      const p = sample(a, t)
      if (Math.max(Math.abs(p.x), Math.abs(p.z)) > (radius - 0.5) * pitch) continue
      const long = halfLength(a)
      const wide = a.kind === 'pedestrian' ? 0.039 : a.kind === 'bus' ? 0.108 : 0.094
      const rx = a.alongX ? long : wide,
        rz = a.alongX ? wide : long
      if (a.kind === 'pedestrian') {
        heights.add(p.ground)
        if (
          Math.abs(local(a.track) - pavementLine) > 1e-6 ||
          Math.abs(local(a.track) - lampOffset) < 0.09 ||
          p.ground > 0 ||
          p.ground < roadY
        )
          fails.push({ t, a })
      }
      for (const b of visible) {
        if (Math.abs(p.x - b.p.x) < rx + b.rx && Math.abs(p.z - b.p.z) < rz + b.rz)
          fails.push({ t, a, b: b.a })
      }
      visible.push({ p, a, rx, rz })
    }
  }
  expect(fails.slice(0, 3)).toEqual([])
  expect(heights.has(0) && heights.has(roadY)).toBe(true)
  expect(heights.size).toBeGreaterThan(10)
})

it('港股行人留在岸上，渡港车辆只通过桥面并保持左行', () => {
  const actors = routes(radius, 'HK', true)
  let bridges = 0
  const fails: Route[] = []
  for (const a of actors) {
    if (a.kind !== 'pedestrian') {
      const offset = a.track - (Math.floor(a.track / pitch) + 0.5) * pitch
      expect(Math.sign(offset)).toBe(a.direction * (a.alongX ? -1 : 1))
    }
    for (let t = 0; t < cycle; t += 0.5) {
      const p = sample(a, t)
      if (p.x <= pitch * 0.5 || p.x >= 1.5 * pitch) continue
      const z = (Math.round((p.z / pitch - 0.5) / 4) * 4 + 0.5) * pitch
      if (a.kind === 'pedestrian' || !a.alongX || Math.abs(z - p.z) > 0.4) fails.push(a)
      else bridges++
    }
  }
  expect(fails.slice(0, 3)).toEqual([])
  expect(bridges).toBeGreaterThan(0)
})

it('从同一城市时间重算姿态，跨信号周期时位置连续，城界扩展不重排原有路线', () => {
  const actors = routes(radius, 'empire')
  const expanded = routes(radius + 3, 'empire').filter((a) => Math.abs(a.track) < radius * pitch)
  expect(expanded).toEqual(actors)
  for (const a of actors.filter((_, index) => index % 5 === 0)) {
    const t = a.alongX ? 15.84 : 5.84
    const p = sample(a, t)
    const before = sample(a, t - 0.001)
    expect(before.x).toBeCloseTo(p.x, 8)
    expect(before.z).toBeCloseTo(p.z, 8)
    const q = sample(a, t + cycle * span)
    expect(p.x).toBeCloseTo(q.x, 8)
    expect(p.z).toBeCloseTo(q.z, 8)
  }
})

it('冻结保留车流与姿势，旋转城市仍可裁剪，恢复和跳回同一时间不出现位置漂移', () => {
  const scene = new T.Group()
  const mat = new T.MeshBasicMaterial()
  const update = createTraffic(
    scene,
    8,
    'empire',
    true,
    true,
    mat,
    new T.BoxGeometry(),
    new T.CylinderGeometry(),
    mat,
  )
  const camera = new T.OrthographicCamera(-14, 14, 8, -8, 0.1, 180)
  camera.position.set(28, 37, 40)
  camera.lookAt(0, 0, 0)
  const draw = (t: number, active: boolean, moved: boolean) => {
    camera.updateMatrixWorld()
    const matrix = new T.Matrix4().multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse,
    )
    update(t, camera, active, new T.Frustum().setFromProjectionMatrix(matrix), moved)
  }
  const meshes = scene.children as T.InstancedMesh[]
  const transforms = () => meshes.map((m) => m.instanceMatrix.array.slice(0, m.count * 16))
  draw(0, true, true)
  expect(meshes).toHaveLength(4)
  expect(meshes.every((m) => m.count > 0 && m.count < m.instanceMatrix.count)).toBe(true)
  expect(scene.userData.traffic.pedestrians).toBeGreaterThan(0)
  expect(scene.userData.traffic.vehicles).toBeGreaterThan(0)
  expect(scene.userData.traffic.signals).toBeGreaterThan(0)
  const initial = transforms()
  const versions = meshes.map((m) => m.instanceMatrix.version)
  expect(initial.every((m) => m.every(Number.isFinite))).toBe(true)
  draw(11, false, false)
  expect(meshes.map((m) => m.instanceMatrix.version)).toEqual(versions)
  expect(transforms()).toEqual(initial)
  camera.position.set(-12, 37, 40)
  camera.lookAt(0, 0, 0)
  draw(12, false, true)
  expect(transforms()).not.toEqual(initial)
  expect(scene.userData.traffic.seconds).toBe(0)
  camera.position.set(28, 37, 40)
  camera.lookAt(0, 0, 0)
  draw(2, true, true)
  expect(transforms()).not.toEqual(initial)
  draw(0, true, false)
  expect(transforms()).toEqual(initial)
})
