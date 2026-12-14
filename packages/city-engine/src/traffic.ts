import * as T from 'three'
import { pitch, seedOf, type Tower } from './layout'
import { storefront } from './architecture'
import type { TowerMotion } from './towerMotion'
import { fixtureRadius, lampOffset, type District } from './streetLife'
import {
  activityCell,
  admits,
  poseAt,
  routes,
  signal,
  spanFor,
  type Pose,
  type Route,
} from './routes'

const shade = new T.Color()
const colors = new Map<number, T.Color>()
function linear(hex: number) {
  let rgb = colors.get(hex)
  if (!rgb) {
    rgb = shade.setHex(hex).clone()
    colors.set(hex, rgb)
  }
  return rgb
}

function commit(mesh: T.InstancedMesh) {
  if (!mesh.count) return
  const rgb = mesh.instanceColor!
  for (const a of [mesh.instanceMatrix, rgb]) {
    a.clearUpdateRanges()
    a.addUpdateRange(0, mesh.count * a.itemSize)
    a.needsUpdate = true
  }
}
function batch(
  group: T.Group,
  name: string,
  shape: T.BufferGeometry,
  material: T.Material,
  capacity: number,
) {
  const mesh = new T.InstancedMesh(shape, material, capacity)
  mesh.name = name
  mesh.frustumCulled = false
  mesh.raycast = () => {}
  mesh.count = 0
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(3 * capacity), 3).setUsage(
    T.DynamicDrawUsage,
  )
  group.add(mesh)
  return mesh
}

// Faceted silhouette for taxi roof lights and umbrella canopies.
function shell() {
  const ring = [
    [0.5, -0.38],
    [0.5, 0.38],
    [0.424, 0.5],
    [-0.424, 0.5],
    [-0.5, 0.38],
    [-0.5, -0.38],
    [-0.424, -0.5],
    [0.424, -0.5],
  ]
  const points: number[] = []
  const lower = ring.map(([x, z]) => [x, -0.5, z])
  const upper = ring.map(([x, z]) => [x * 0.76, 0.5, z * 0.868])
  for (let i = 0; i < ring.length; i++) {
    const j = (i + 1) % ring.length
    points.push(...lower[i], ...upper[i], ...lower[j], ...upper[i], ...upper[j], ...lower[j])
    if (i > 0 && j !== 0)
      points.push(...lower[0], ...lower[i], ...lower[j], ...upper[0], ...upper[j], ...upper[i])
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geometry.computeVertexNormals()
  const normals = geometry.getAttribute('normal')
  const rgb: number[] = []
  for (let i = 0; i < normals.count; i++) {
    const light = 0.75 + 0.24 * normals.getY(i) - 0.08 * normals.getX(i) - 0.13 * normals.getZ(i)
    rgb.push(light, light, light)
  }
  geometry.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  return geometry
}

const windshield = (day: boolean) => (day ? 0x315166 : 0x19374d)

// The local +X axis points forward along each vehicle or pedestrian route.
class Painter {
  x = 0
  y = 0
  z = 0
  dx = 1
  dz = 0
  height = 1
  matrix = new T.Matrix4()
  constructor(
    readonly bodies: T.InstancedMesh,
    readonly shells: T.InstancedMesh,
    readonly wheels: T.InstancedMesh,
    readonly pads: T.InstancedMesh,
  ) {}
  orient(x: number, y: number, z: number, alongX: boolean, dir: number) {
    this.height = 1
    this.x = x
    this.y = y
    this.z = z
    this.dx = alongX ? dir : 0
    this.dz = alongX ? 0 : dir
  }
  part(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    hex: number,
    tilt = 0,
    mesh = this.bodies,
  ) {
    if (mesh.count >= mesh.instanceMatrix.count) return
    const { dx, dz } = this
    const c = tilt ? Math.cos(tilt) : 1,
      s = tilt ? Math.sin(tilt) : 0
    this.matrix.set(
      dx * c * w,
      -dx * s * h,
      -dz * d,
      this.x + dx * x - dz * z,
      s * w * this.height,
      c * h * this.height,
      0,
      this.y + y * this.height,
      dz * c * w,
      -dz * s * h,
      dx * d,
      this.z + dz * x + dx * z,
      0,
      0,
      0,
      1,
    )
    mesh.setMatrixAt(mesh.count, this.matrix)
    mesh.setColorAt(mesh.count++, linear(hex))
  }
}

const sides = [-1, 1]
function body(
  p: Painter,
  actor: Route,
  pose: Pose,
  district: District,
  day: boolean,
  detail: boolean,
) {
  const bus = actor.kind === 'bus'
  const taxi = actor.kind === 'taxi'
  const suv = actor.kind === 'car' && actor.variation > 0.71
  const cab = taxi && district === 'HK'
  const double = bus && district === 'HK'
  const length = bus ? 0.73 : 0.34
  const w = bus ? 0.186 : 0.165
  const deck = bus ? (double ? 0.246 : 0.173) : suv ? 0.138 : 0.117
  const frame = actor.tint
  const roof = cab ? 0xd3dfec : bus ? 0xe5e8e1 : frame
  const glass = windshield(day)
  const head = day ? 0xe7f3fb : district === 'CRYPTO' ? 0xc1f7ff : 0xfffae3
  const brake = pose.braking ? 0xff3523 : 0xc8191f
  const top = bus ? 0.089 : 0.077
  const cabLength = bus ? length - 0.01 : suv ? 0.255 : 0.209
  const offset = bus ? 0 : suv ? -0.022 : -0.013
  p.part(0, (top + 0.016) / 2, 0, length, top - 0.016, w, frame)
  p.part(
    offset,
    (deck + top) / 2 - 0.001,
    0,
    cabLength,
    deck - top + 0.003,
    w - 0.009,
    glass,
    0,
    p.bodies,
  )
  p.part(
    offset,
    deck + 0.006,
    0,
    bus ? length : cabLength * 0.784,
    0.012,
    w - 0.019,
    roof,
    0,
    p.bodies,
  )
  if (detail) {
    if (taxi) p.part(0, deck + 0.023, 0, 0.046, 0.021, 0.082, 0xffed9d, 0, p.shells)
    if (suv) p.part(-0.024, deck + 0.013, 0, 0.114, 0.004, 0.104, glass)
    if (bus) {
      p.part(-0.127, deck + 0.026, 0, 0.238, 0.031, 0.119, 0xb7bfd1)
      p.part(0.12, deck + 0.021, 0, 0.118, 0.022, 0.113, 0x9eb2be)
      if (double) p.part(0, 0.164, 0, length, 0.018, w, frame)
    }
    const pillars = bus ? 7 : 2
    for (let i = 0; i < pillars; i++) {
      const x = offset + (i / (pillars - 1) - 0.5) * cabLength * (bus ? 0.87 : 0.52)
      p.part(x, (deck + top) / 2, 0, 0.011, deck - top, w - 0.004, frame)
    }
    for (const end of sides) {
      const axle = end * length * (bus ? 0.338 : 0.315)
      const diameter = bus ? 0.072 : 0.056
      p.part(axle, diameter * 0.5, 0, diameter, diameter, w + 0.008, 0x111923, 0, p.wheels)
      for (const side of sides) {
        p.part(
          end * length * 0.5,
          top - 0.014,
          side * w * 0.326,
          0.018,
          0.028,
          w * 0.235,
          end === 1 ? head : brake,
          0,
          p.bodies,
        )
      }
    }
  } else
    for (const end of sides)
      p.part((end * length) / 2, 0.054, 0, 0.013, 0.026, w - 0.014, end === 1 ? head : brake)
  if (day) p.part(0, 0.003, 0, length * 1.91, 1, 0.407, 0x08142c, 0, p.pads)
  else {
    p.part(0, 0.004, 0, length * 1.65, 1.5, 0.327, 0x020712, 0, p.pads)
    p.part(
      length / 2 + 0.173,
      0.005,
      0,
      0.824,
      1,
      0.36,
      district === 'CN' ? 0xffe6b4 : 0xb3dfff,
      0,
      p.pads,
    )
    p.part(
      -length / 2 - 0.046,
      0.005,
      0,
      pose.braking ? 0.56 : 0.31,
      1,
      0.27,
      pose.braking ? 0xff492e : 0xbc2c1e,
      0,
      p.pads,
    )
    if (detail)
      for (const side of sides) {
        p.part(
          length / 2 + 0.009,
          top - 0.012,
          side * w * 0.326,
          0.128,
          0.5,
          0.094,
          0xd0edff,
          0,
          p.pads,
        )
      }
  }
}

const skins = [0xc58459, 0xf0bb8c, 0x9a5e44, 0xf4cca7, 0xe4a077]
const hair = [0x2e2b2d, 0x784533, 0x1b2436, 0xb27645, 0x26202c, 0x50352e]
const umbrellas = [0x3c68a7, 0xffba4f, 0x277671, 0xff7752, 0x753f7d, 0xeab385]
function person(
  p: Painter,
  actor: Pick<Route, 'variation' | 'tint'>,
  pose: Pose,
  day: boolean,
  detail: boolean,
  rain = 0,
) {
  const skin = skins[Math.floor(actor.variation * skins.length)]
  const trousers = actor.variation > 0.5 ? 0x27334b : 0x354456
  const gait = pose.step - Math.floor(pose.step)
  const bob = 0.002 * pose.stride * Math.abs(Math.sin(gait * Math.PI * 2))
  const hood = hair[Math.floor(actor.variation * hair.length)]
  p.height = 0.92 + 0.14 * actor.variation
  p.part(0, 0.109 + bob, 0, 0.036, 0.063, 0.052, actor.tint)
  p.part(0.004, 0.155 + bob, 0, 0.032, 0.033, 0.034, skin)
  if (!detail) {
    p.part(0, 0.043, 0, 0.033, 0.082, 0.037, trousers)
    return
  }
  p.part(0.001, 0.171 + bob, 0, 0.036, 0.016, 0.037, hood)
  p.part(-0.009, 0.004, 0, 0.16, day ? 1 : 1.5, 0.115, day ? 0x0c1e3a : 0x040b1e, 0, p.pads)
  const covered =
    rain > 0 && actor.variation < 0.86 && p.shells.instanceMatrix.count - p.shells.count >= 8
  if (covered) {
    const canopy = umbrellas[Math.floor(actor.variation * umbrellas.length)]
    const radius = 0.128 * rain
    p.part(0.024, 0.164 + bob, 0.023, 0.003, 0.117, 0.003, 0x8c9cb2)
    p.part(0.024, 0.203 + bob, 0.023, radius, 0.013, radius, canopy, 0, p.shells)
    p.part(0.024, 0.213 + bob, 0.023, 0.755 * radius, 0.009, 0.755 * radius, canopy, 0, p.shells)
  }
  for (const s of sides) {
    // Lift the trailing foot as the supporting foot stays planted.
    const step = (gait + (s === 1 ? 0.5 : 0)) % 1
    const u = Math.max(0, 2 * step - 1)
    const lift = pose.stride * Math.sin(u * Math.PI)
    const swing = pose.stride * (step <= 0.5 ? 1 - 4 * step : 2 * u * u * (3 - 2 * u) - 1)
    const ankle = (0.039 + actor.variation * 0.003) * swing
    const sole = lift * 0.013
    const z = s * 0.012
    p.part(ankle * 0.5, 0.044 + sole * 0.5, z, 0.019, 0.082 - sole, 0.017, trousers, swing * 0.43)
    if (s === 1 && covered) {
      p.part(0.002, 0.117 + bob, 0.03, 0.015, 0.034, 0.015, actor.tint, 0.12)
      p.part(0.014, 0.111 + bob, 0.027, 0.014, 0.03, 0.014, actor.tint, 0.83)
      p.part(0.024, 0.122 + bob, 0.024, 0.012, 0.013, 0.012, skin)
      continue
    }
    const arm = -swing * 0.49
    const elbowX = 0.031 * Math.sin(arm)
    const wristX = elbowX + 0.027 * Math.sin(arm + 0.44)
    p.part(wristX / 2, 0.103 + bob, s * 0.03, 0.016, 0.056, 0.014, actor.tint, arm + 0.22)
  }
}

function trafficLight(p: Painter, seconds: number, alongX: boolean) {
  const lamp = signal(seconds, alongX)
  const red = lamp === 'red',
    amber = lamp === 'amber'
  const housing = 0x172333
  p.part(0, 0.309, 0, 0.073, 0.158, 0.069, housing)
  p.part(
    0,
    red ? 0.358 : amber ? 0.31 : 0.262,
    0,
    0.078,
    0.038,
    0.042,
    red ? 0xff412d : amber ? 0xffbf3d : 0x28ff9a,
  )
}

// Each building has four entrances, each with an in/out route in separate
// lanes. Extra groups are staggered in phase. The walking pace is invariant.
const uniforms = [0xede5d2, 0x4c8eca, 0xf08c42, 0x2ca6a2, 0xcca055, 0x863e56, 0xc7646a, 0x6774ab]
const visitor = { variation: 0, tint: 0 }
function lobbyVisitors(
  pen: Painter,
  tower: Tower,
  time: number,
  frustum: T.Frustum,
  sphere: T.Sphere,
  day: boolean,
  capacity: number,
  pose: Pose,
) {
  const busy = tower.busy ?? 0
  if (busy < 0.08 || capacity <= 0 || tower.height < 1.1) return 0
  const seed = tower.seed ?? seedOf(tower.id)
  const { wall } = storefront(tower)
  const near = wall - 0.05
  const landing = 1.481
  const run = landing - near
  const stepLength = 0.5
  const stride = run + stepLength
  const x0 = tower.x * pitch,
    z0 = tower.z * pitch
  let total = 0
  for (let face = 0; face < 4; face++) {
    const dx = face % 2 === 1 ? (face === 1 ? 1 : -1) : 0
    const dz = face % 2 === 0 ? (face === 0 ? 1 : -1) : 0
    sphere.center.set(x0 + dx * 1.2, 0.12, z0 + dz * 1.2)
    sphere.radius = 0.93
    if (!frustum.intersectsSphere(sphere)) continue
    for (let k = 0; k < 4; k++) {
      const lane = k % 2 === 0 ? 1 : -1
      const slot = (face * 7 + k * 4 + (seed % 16)) % 16
      if (busy < 0.08 + slot * 0.054) continue
      // Follow the pavement and turn towards the entrance.
      const travel = ((time * 0.236) / stride + (seed % 79) / 79 + face * 0.222 + k * 0.257) % 1
      const s = stride * (lane === 1 ? travel : 1 - travel)
      const radial = Math.min(landing, near + s)
      const tangent = lane * (0.061 + Math.max(0, s - run))
      const x = x0 + dx * radial + dz * tangent
      const z = z0 + dz * radial - dx * tangent
      const turn = Math.max(0, Math.min(1, (s - run + 0.044) / 0.088)) * Math.PI * 0.5
      pen.orient(x, 0, z, true, 1)
      pen.dx = lane * dx * Math.cos(turn) + dz * Math.sin(turn)
      pen.dz = lane * dz * Math.cos(turn) - dx * Math.sin(turn)
      visitor.tint = uniforms[slot % uniforms.length]
      visitor.variation = (((seed % 100) + slot * 7) % 100) / 100
      pose.step = (travel * stride) / 0.156
      pose.stride = 0.81
      person(pen, visitor, pose, day, false)
      if (++total === capacity) return total
    }
  }
  return total
}

export function createTraffic(
  group: T.Group,
  radius: number,
  district: District,
  high: boolean,
  day: boolean,
  solid: T.Material,
  box: T.BufferGeometry,
  wheel: T.BufferGeometry,
  spot: T.Material,
) {
  const bodies = batch(group, 'road users', box, solid, high ? 5400 : 3200)
  const wheels = batch(group, 'wheels', wheel, solid, 800)
  const shadows = batch(
    group,
    'contact',
    new T.PlaneGeometry().rotateX(-Math.PI / 2),
    spot,
    high ? 2016 : 856,
  )
  const shells = batch(group, 'bodywork', shell(), solid, high ? 860 : 360)
  const pen = new Painter(bodies, shells, wheels, shadows)
  const roster = routes(radius, district, true)
  const activity = new Map<number, number>()
  let lastVersion = -1
  const out: Pose = { x: 0, z: 0, ground: 0, braking: false, stride: 0, step: 0 }
  const sphere = new T.Sphere()
  const span = spanFor(radius)
  const stats = (group.userData.traffic = {
    seconds: 0,
    vehicles: 0,
    pedestrians: 0,
    signals: 0,
    entrances: 0,
  })
  const boundary = (radius + 0.5) * pitch
  let sampled = false
  let raining = false
  const origin = new T.Vector3()
  const focus = new T.Vector3()
  // Fill the finite actor budget from the camera outwards. Otherwise a
  // busy city could spend it entirely on the east-west roads generated first.
  type Candidate = { actor: Route; pose: Pose; dist: number }
  const pool: Candidate[] = []
  const bands = Array.from({ length: 14 }, () => [] as Candidate[])
  const lobbies: Tower[] = []
  const distanceToLot = (t: Tower) => (t.x * pitch - focus.x) ** 2 + (t.z * pitch - focus.z) ** 2
  const byProximity = (a: Tower, b: Tower) => distanceToLot(a) - distanceToLot(b)

  return (
    seconds: number,
    camera: T.Camera,
    active: boolean,
    frustum: T.Frustum,
    moved: boolean,
    frame?: TowerMotion,
  ) => {
    if (!active && sampled) seconds = stats.seconds
    const changed = frame && lastVersion !== frame.busyVersion
    const showers = high && !!group.userData.raining
    if (sampled && seconds === stats.seconds && !moved && !changed && raining === showers) return
    raining = showers
    if (changed) {
      lastVersion = frame.busyVersion
      activity.clear()
      for (const t of frame.rows)
        if (t.busy !== undefined) activity.set(activityCell(t.x, t.z), t.busy)
    }
    sampled = true
    camera.getWorldPosition(origin)
    camera.getWorldDirection(focus)
    focus.multiplyScalar(-origin.y / Math.min(-0.01, focus.y)).add(origin)
    bodies.count = shells.count = shadows.count = wheels.count = 0
    stats.seconds = seconds
    stats.vehicles = stats.pedestrians = stats.signals = stats.entrances = 0
    const vehicleLimit = high ? 192 : 100
    const walkerLimit = high ? 288 : 156
    const limit = high ? 24 : 17
    const middle = high ? 12 : 6
    let count = 0
    for (const band of bands) band.length = 0
    for (const actor of roster) {
      const pedestrian = actor.kind === 'pedestrian'
      if (actor.reserve && !activity.size) continue
      if (Math.abs(actor.track - (actor.alongX ? focus.z : focus.x)) > limit) continue
      poseAt(actor, seconds, span, out)
      const { x, z, ground } = out
      if (
        Math.max(Math.abs(x), Math.abs(z)) >
        boundary - (actor.kind === 'bus' ? 0.375 : pedestrian ? 0.05 : 0.18)
      )
        continue
      const dist = (x - focus.x) ** 2 + (z - focus.z) ** 2
      if (dist > (pedestrian ? limit * 0.72 : limit) ** 2) continue
      sphere.center.set(x, ground + 0.1, z)
      sphere.radius = pedestrian ? (raining ? 0.176 : 0.116) : actor.kind === 'bus' ? 0.426 : 0.238
      if (!frustum.intersectsSphere(sphere)) continue
      if (!admits(actor, out, activity)) continue
      const candidate = (pool[count++] ??= { actor, pose: { ...out }, dist })
      candidate.actor = actor
      candidate.dist = dist
      Object.assign(candidate.pose, out)
      bands[Math.floor(Math.sqrt(dist) / 2)].push(candidate)
    }
    for (const band of bands)
      for (const { actor, pose, dist } of band) {
        const pedestrian = actor.kind === 'pedestrian'
        if (pedestrian ? stats.pedestrians >= walkerLimit : stats.vehicles >= vehicleLimit) continue
        const detail = dist < middle * middle
        pen.orient(pose.x, pose.ground, pose.z, actor.alongX, actor.direction)
        if (pedestrian) {
          person(pen, actor, pose, day, detail, raining ? 1 : 0)
          stats.pedestrians++
        } else {
          body(pen, actor, pose, district, day, detail)
          stats.vehicles++
        }
      }
    if (frame && activity.size) {
      lobbies.length = 0
      for (const t of frame.rows) {
        if (t.busy && distanceToLot(t) <= (high ? 15 : 10) ** 2) lobbies.push(t)
      }
      lobbies.sort(byProximity)
      for (const t of lobbies) {
        const capacity = Math.min(
          walkerLimit - stats.pedestrians,
          Math.floor((bodies.instanceMatrix.count - bodies.count - 480) / 3),
        )
        if (capacity <= 0) break
        const visitors = lobbyVisitors(pen, t, seconds, frustum, sphere, day, capacity, out)
        stats.pedestrians += visitors
        stats.entrances += visitors
      }
    }
    // Rotate the signal housing by 90 degrees on alternate corners. Local
    // forward points along its controlled lanes. Existing pillars support it.
    const reach = middle + lampOffset
    const i1 = Math.max(-radius, Math.ceil((focus.x - reach) / pitch))
    const i2 = Math.min(radius, Math.floor((focus.x + reach) / pitch))
    const j1 = Math.max(-radius, Math.ceil((focus.z - reach) / pitch))
    const j2 = Math.min(radius, Math.floor((focus.z + reach) / pitch))
    for (let i = i1; i <= i2; i++) {
      if (district === 'HK' && i === 1) continue
      for (let j = j1; j <= j2; j++) {
        const standalone = Math.max(Math.abs(i), Math.abs(j)) > fixtureRadius(high)
        for (const side of sides) {
          const x = i * pitch + side * lampOffset,
            z = j * pitch + side * lampOffset
          const dist = (x - focus.x) ** 2 + (z - focus.z) ** 2
          if (dist > middle * middle) continue
          sphere.center.set(x, standalone ? 0.2 : 0.31, z)
          sphere.radius = standalone ? 0.21 : 0.124
          if (!frustum.intersectsSphere(sphere)) continue
          const alongX = side === 1
          pen.orient(x, 0, z, alongX, 1)
          if (standalone) pen.part(0, 0.12, 0, 0.022, 0.24, 0.022, 0x526880)
          trafficLight(pen, seconds, alongX)
          stats.signals++
        }
      }
    }
    commit(bodies)
    commit(shells)
    commit(wheels)
    commit(shadows)
  }
}
