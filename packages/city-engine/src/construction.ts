import * as T from 'three'
import { pitch, seedOf, type Grid, type Tower } from './layout'

type Point = [number, number, number]
type Part = { transform: T.Matrix4; color: number }

// Work in the local coordinates of a lot, or along the slewing axis of the jib.
// All foundation and crane elements are collected into the same instance buffer.
function frame(parts: Part[], x: number, z: number, yaw = 0) {
  const base = new T.Matrix4().makeRotationY(yaw).setPosition(x, 0, z)
  const yAxis = new T.Vector3(0, 1, 0)
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    tilt = 0,
  ) {
    const local = new T.Matrix4().makeRotationZ(tilt)
    local.scale(new T.Vector3(w, h, d)).setPosition(x, y, z)
    parts.push({ transform: local.premultiply(base), color })
  }
  function beam(a: Point, b: Point, size: number, color: number) {
    const origin = new T.Vector3(...a)
    const direction = new T.Vector3(...b).sub(origin)
    const center = origin.addScaledVector(direction, 0.5)
    const scale = new T.Vector3(size, direction.length(), size)
    const rotation = new T.Quaternion().setFromUnitVectors(yAxis, direction.normalize())
    const local = new T.Matrix4().compose(center, rotation, scale)
    parts.push({ transform: local.premultiply(base), color })
  }
  return { box, beam }
}

const iron = 0x253344
const amber = 0xffb634
const sides = [-1, 1]

function foundation(parts: Part[], site: Grid, day: boolean) {
  const x = site.x * pitch,
    z = site.z * pitch
  const seed = seedOf('site/' + site.x + '/' + site.z)
  const form = seed % 3
  const concrete = day ? [0xafb7bc, 0xb9b6a9, 0xa1acb4][form] : [0x607086, 0x736d6b, 0x526273][form]
  const edge = day ? 0xddd8bd : 0x8c99a4
  const { box } = frame(parts, x, z)
  // Cut edge, formwork, pour and projecting steel at the column footings.
  box(0, 0.014, 0, 2.87, 0.028, 2.87, day ? 0x938273 : 0x50494a)
  box(0, 0.03, 0, 2.17, 0.022, 2.17, day ? 0x554d48 : 0x1e2836)
  box(0, 0.047, 0, 1.93, 0.028, 1.93, concrete)
  for (const s of sides) {
    box(s * 0.951, 0.076, 0, 0.047, 0.064, 1.95, edge)
    box(0, 0.076, s * 0.951, 1.85, 0.064, 0.047, edge)
    if (form === 0) {
      box(s * 0.31, 0.062, 0, 0.016, 0.006, 1.87, iron)
      box(0, 0.062, s * 0.31, 1.87, 0.006, 0.016, iron)
    } else if (form === 1) {
      // The exposed heads of two strip footings and the tie beam.
      box(s * 0.748, 0.087, 0, 0.225, 0.054, 1.399, edge)
      box(0, 0.087, s * 0.748, 1.39, 0.055, 0.221, edge)
      box(s * 0.131, 0.116, 0, 0.078, 0.11, 1.384, edge)
    } else {
      // Rebar grid and a lift pit with raised formwork.
      for (let i = 1; i <= 3; i++) {
        box(s * i * 0.231, 0.073, 0, 0.022, 0.024, 1.826, iron)
        box(0, 0.096, s * i * 0.231, 1.826, 0.024, 0.022, iron)
      }
      box(s * 0.427, 0.16, 0, 0.077, 0.198, 0.931, edge)
      box(0, 0.16, s * 0.427, 0.785, 0.198, 0.077, edge)
    }
    for (const t of sides) {
      box(s * 0.75, 0.121, t * 0.75, 0.291, 0.12, 0.291, edge)
      box(s * 0.75, 0.185, t * 0.75, 0.169, 0.022, 0.169, iron)
      for (const k of sides)
        box(s * 0.75 + k * 0.057, 0.268, t * 0.75, 0.023, 0.148, 0.033, day ? 0x985938 : 0xd37d56)
    }
  }
  if (form === 2) box(0, 0.128, 0, 0.785, 0.055, 0.785, iron)
  // Temporary storage is kept clear of the mast at the west edge.
  const side = seed % 2 === 1 ? 1 : -1
  const load = frame(parts, x + 1.234, z + side * 0.36, Math.PI / 2)
  for (const s of sides) load.box(s * 0.35, 0.059, 0, 0.09, 0.062, 0.315, iron)
  for (let i = 0; i < (seed % 3) + 2; i++)
    load.box(0, 0.117 + i * 0.058, 0, 0.99, 0.052, 0.245, i % 2 === 0 ? 0xb18d64 : 0xe3ba82)
  for (const s of sides) {
    const { box: barricade } = frame(
      parts,
      x + s * (form === 1 ? -0.61 : 0.61),
      z + s * 1.266,
      s < 0 ? Math.PI : 0,
    )
    for (const foot of sides) {
      barricade(foot * 0.483, 0.058, 0, 0.134, 0.06, 0.2, iron)
      barricade(foot * 0.483, 0.165, 0, 0.046, 0.161, 0.067, concrete)
      barricade(foot * 0.483, 0.29, 0, 0.055, 0.063, 0.055, day ? 0xe88324 : 0xffe095)
    }
    barricade(0, 0.196, 0, 1.14, 0.126, 0.053, iron)
    for (let i = -2; i <= 2; i++) barricade(i * 0.213, 0.196, 0, 0.102, 0.125, 0.064, amber, -0.45)
  }
  if (form !== 0) {
    const owner = form === 1 ? -0.613 : 0.613
    box(owner, 0.122, -1.25, 0.97, 0.18, 0.22, day ? 0x5d8094 : 0x35475f)
    box(owner, 0.222, -1.25, 1.01, 0.025, 0.241, edge)
    for (let i = -2; i <= 2; i++) box(owner + i * 0.192, 0.122, -1.25, 0.023, 0.17, 0.233, edge)
  }
}

function towerCrane(parts: Part[], site: Grid & { height: number }, day: boolean) {
  // This axis passes over the building, with the mast anchored between
  // its podium and the west pavement. The counter-jib stays clear of neighbours.
  const west = site.x * pitch - 1.592
  const south = site.z * pitch + 1.112
  const shaft = frame(parts, west, south)
  const { box, beam } = frame(parts, west, south, 0.398)
  const boom = Math.max(3.5, site.height + 2.16)
  const mast = boom - 0.255
  const lit = day ? 0xffcc42 : 0xffda65
  const gold = day ? 0xf39914 : 0xffac21
  const shade = day ? 0xc57519 : 0xe28a1a
  const cable = day ? 0x344154 : 0xabc2d8
  const red = 0xff4b31
  // Keep the mast inside the narrow pavement strip, clear of level 8's
  // widest podium (1.487 from centre) and the kerb at 1.7.
  const a = 0.066,
    b = 0.107
  shaft.box(0, 0.087, 0, 0.188, 0.174, 0.285, 0x828890)
  shaft.box(0, 0.196, 0, 0.181, 0.052, 0.27, iron)
  const n = Math.ceil((mast - 0.22) / 0.339)
  const step = (mast - 0.22) / n
  for (const s of sides) {
    for (const t of sides)
      shaft.box(s * a, 0.22 + (mast - 0.22) / 2, t * b, 0.037, mast - 0.22, 0.043, gold)
    for (let i = 0; i < n; i++) {
      const sign = i % 2 === 0 ? 1 : -1,
        y = 0.22 + i * step
      shaft.beam([sign * a, y, s * b], [-sign * a, y + step, s * b], 0.022, lit)
      shaft.beam([s * a, y, -sign * b], [s * a, y + step, sign * b], 0.022, shade)
    }
  }
  for (let i = 1; i < n; i += 2) {
    const y = 0.22 + i * step
    for (const s of sides) {
      shaft.box(0, y, s * b, 0.172, 0.028, 0.044, gold)
      shaft.box(s * a, y, 0, 0.042, 0.028, 0.263, lit)
    }
  }
  // Slewing ring, operator cab with wraparound windows, motor and ballast.
  box(0, mast, 0, 0.398, 0.095, 0.401, shade)
  box(0, mast + 0.071, 0, 0.31, 0.05, 0.32, iron)
  box(0, mast + 0.162, 0, 0.331, 0.138, 0.32, gold)
  box(0.097, boom - 0.135, 0.234, 0.335, 0.29, 0.225, lit)
  box(0.106, boom - 0.103, 0.235, 0.341, 0.177, 0.241, 0x326082)
  box(0.106, boom - 0.011, 0.235, 0.401, 0.047, 0.274, lit)
  box(0.231, boom - 0.246, 0.346, 0.084, 0.044, 0.029, 0xfff2c5)
  box(-0.618, boom + 0.039, 0, 1.094, 0.127, 0.321, shade)
  box(-0.49, boom + 0.188, 0, 0.355, 0.189, 0.26, 0x627684)
  for (let i = 0; i < 3; i++) box(-1.065 + i * 0.131, boom - 0.014, 0, 0.122, 0.47, 0.355, 0x9ca5ab)
  box(-1.11, boom + 0.259, 0, 0.089, 0.075, 0.139, red)
  // Triangular lattice boom. Both lower chords are connected to the ridge.
  const length = 3.56,
    pitchX = length / 12
  for (const s of sides) {
    box(length / 2, boom, s * 0.132, length, 0.047, 0.043, gold)
    for (let i = 0; i < 12; i++) {
      const ridge: Point = [(i + 0.5) * pitchX, boom + 0.221, 0]
      beam([i * pitchX, boom, s * 0.132], ridge, 0.026, lit)
      beam([(i + 1) * pitchX, boom, s * 0.132], ridge, 0.026, shade)
    }
    beam([-0.142, boom + 0.092, s * 0.117], [0, boom + 0.96, 0], 0.038, gold)
    beam([0.236, boom + 0.03, s * 0.123], [0, boom + 0.96, 0], 0.039, lit)
  }
  box(length / 2, boom + 0.221, 0, length, 0.046, 0.049, lit)
  box(length - 0.036, boom + 0.125, 0, 0.079, 0.288, 0.158, gold)
  box(length - 0.036, boom + 0.297, 0, 0.075, 0.067, 0.095, red)
  box(0, boom + 0.964, 0, 0.115, 0.081, 0.106, red)
  for (const t of [-1.012, 1.52, 3.34])
    beam([0, boom + 0.958, 0], [t, boom + 0.225, 0], 0.019, cable)

  // Two hoist ropes, travelling block, hook and lifting slings for the girders.
  const trolley = 2.82
  const cargo = site.height === 0 ? 0.625 : site.height + 0.878
  const hook = cargo + 0.423
  box(trolley, boom - 0.061, 0, 0.195, 0.084, 0.327, iron)
  box(trolley, boom - 0.05, 0, 0.107, 0.101, 0.337, lit)
  for (const s of sides) {
    beam([trolley + s * 0.06, boom - 0.095, 0], [trolley + s * 0.043, hook + 0.18, 0], 0.017, cable)
    beam([trolley, hook, 0], [trolley + s * 0.345, cargo + 0.086, 0], 0.019, cable)
  }
  box(trolley, hook + 0.174, 0, 0.147, 0.16, 0.128, iron)
  box(trolley, hook + 0.172, 0, 0.154, 0.053, 0.134, lit)
  beam([trolley, hook + 0.122, 0], [trolley + 0.04, hook + 0.027, 0], 0.039, gold)
  beam([trolley + 0.04, hook + 0.027, 0], [trolley - 0.022, hook - 0.012, 0], 0.036, gold)
  for (const s of sides) box(trolley, cargo + s * 0.071, 0, 0.915, 0.036, 0.179, 0xe88a41)
  box(trolley, cargo, 0, 0.91, 0.11, 0.041, 0x9c512d)
}

export function createConstruction(
  sites: Grid[],
  towers: Tower[],
  crane: (Grid & { height: number }) | undefined,
  day: boolean,
): T.Group {
  const group = new T.Group()
  const parts: Part[] = []
  const key = ({ x, z }: Grid) => x + ',' + z
  const occupied = new Set(towers.map(key))
  for (const site of sites) {
    if (occupied.has(key(site))) continue
    occupied.add(key(site))
    foundation(parts, site, day)
  }
  if (crane) towerCrane(parts, crane, day)
  if (!parts.length) return group
  const geometry = new T.BoxGeometry()
  const normals = geometry.getAttribute('normal')
  const light: number[] = []
  for (let i = 0; i < normals.count; i++) {
    const v = 0.75 + 0.23 * normals.getY(i) - 0.19 * normals.getX(i)
    light.push(v, v, v)
  }
  geometry.setAttribute('color', new T.Float32BufferAttribute(light, 3))
  const material = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false })
  const mesh = new T.InstancedMesh(geometry, material, parts.length)
  const shade = new T.Color()
  parts.forEach(({ transform, color }, i) => {
    mesh.setMatrixAt(i, transform)
    mesh.setColorAt(i, shade.setHex(color))
  })
  mesh.raycast = () => {}
  group.add(mesh)
  return group
}
