import * as T from 'three'
import { pitch } from './layout'
import { stream, tree, walker, type Objects } from './streetLife'
import { gardenAxes, gardenCanvas, half, ground, kinds, type Garden } from './gardenPaint'
export { gardenSite, type Garden } from './gardenPaint'

export function gardenGrounds(parks: Garden[], day: boolean, high: boolean) {
  const canvas = gardenCanvas(day, high)
  const tile = canvas.height / 2
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = high ? 4 : 1
  const pos: number[] = [],
    uv: number[] = [],
    faces: number[] = []
  for (const park of parks) {
    const { x, z, kind } = park
    const [c, s] = gardenAxes(park)
    const i = kinds.indexOf(kind)
    const base = pos.length / 3
    for (const [a, b] of [
      [-1, -1],
      [-1, 1],
      [1, 1],
      [1, -1],
    ]) {
      pos.push(x * pitch + (a * c - b * s) * half, ground, z * pitch + (a * s + b * c) * half)
      uv.push(
        ((i % 3) + 0.5 + a * (0.5 - 2 / tile)) / 3,
        1 - (Math.floor(i / 3) + 0.5 + b * (0.5 - 2 / tile)) / 2,
      )
    }
    faces.push(base, base + 1, base + 2, base, base + 2, base + 3)
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.setIndex(faces)
  const mesh = new T.Mesh(geometry, new T.MeshBasicMaterial({ map, toneMapped: false }))
  mesh.raycast = () => {}
  return mesh
}

export function landscape(layers: Objects, site: Garden, day: boolean, detail: boolean) {
  const { fixtures, leaves, spots } = layers
  const { kind } = site
  const x = site.x * pitch,
    z = site.z * pitch
  const [c, s] = gardenAxes(site)
  const u = (a: number, b: number) => x + a * c - b * s
  const v = (a: number, b: number) => z + a * s + b * c
  const random = stream('planting', site.x, site.z)
  const cedar = day ? 0xbe8952 : 0x996338
  const light = day ? 0xffe6bd : 0xffce84
  const stone = day ? 0xc4c9ce : 0x53667b
  const iron = day ? 0x45586a : 0x385470
  function box(a: number, b: number, base: number, w: number, h: number, d: number, tint: number) {
    fixtures.push([u(a, b), ground + base + h / 2, v(a, b), s ? d : w, h, s ? w : d, tint])
  }
  function spot(a: number, b: number, w: number, d: number, tint: number, base: number) {
    spots.push([u(a, b), ground + base, v(a, b), s ? d : w, 1, s ? w : d, tint])
  }
  function post(a: number, b: number) {
    box(a, b, 0, 0.047, 0.126, 0.047, iron)
    box(a, b, 0.126, 0.067, 0.058, 0.067, light)
    if (!day) spot(a, b, 0.44, 0.44, 0xfead4d, 0.18)
  }
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      const size = (kind === 'court' ? 0.29 : 0.39) + random() * 0.184
      tree(
        layers,
        stream('park' + a + ',' + b, site.x, site.z),
        u(a * 1.154, b * 1.121),
        v(a * 1.154, b * 1.121),
        size,
        day,
        detail,
        ground,
      )
      if (detail) post(a * 1.19, b * 0.68)
    }
  if (kind === 'grove') {
    for (const [a, b, size] of [
      [0.8, 0, 0.45],
      [-0.58, -0.2, 0.52],
      [-0.34, 0.84, 0.43],
      [-0.04, -0.68, 0.35],
    ])
      tree(layers, random, u(a, b), v(a, b), size, day, detail, ground)
  } else if (kind === 'lake') {
    box(-0.06, -0.14, 0, 2.31, 0.054, 0.231, cedar)
    for (const b of [-1, 1]) {
      box(-0.06, -0.14 + b * 0.112, 0.128, 2.18, 0.017, 0.02, light)
      for (const a of detail ? [-1, -0.5, 0, 0.5, 1] : [-1, 1])
        box(a, -0.14 + b * 0.112, 0.05, 0.023, 0.08, 0.023, cedar)
    }
    if (detail) walker(layers, u(-0.18, -0.117), v(-0.18, -0.117), ground + 0.054, 0xe7b277)
  } else if (kind === 'plaza') {
    box(0, 0, 0, 0.49, 0.091, 0.46, stone)
    box(0, 0, 0.091, 0.33, 0.09, 0.32, 0x996641)
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        fixtures.push([
          x + a * 0.24,
          ground + 0.8 + b * 0.31,
          z,
          0.088,
          0.817,
          0.11,
          0xffce72,
          a * b * 0.659,
        ])
      }
    leaves.push([x, ground + 0.8, z, 0.395, 0.56, 0.39, 0x83ebff])
    if (!day) spots.push([x, ground + 0.8, z, 1.52, 1, 1.52, 0x54dfff])
  } else if (kind === 'fountain') {
    for (const [a, b] of [
      [0, 0],
      [-0.32, 0],
      [0.32, 0],
      [0, 0.32],
      [0, -0.32],
    ]) {
      const h = a || b ? 0.218 : 0.485
      box(a, b, 0, 0.038, h, 0.038, 0x9ee6fc)
      leaves.push([x + a, ground + h, z + b, 0.098, 0.118, 0.098, 0xcef9ff])
    }
    if (!day) spots.push([x, ground + 0.044, z, 2.18, 1, 2.18, 0x4bdcff])
  } else if (kind === 'cafe') {
    box(0, -0.44, 0, 1.21, 0.284, 0.57, day ? 0x7ca7a6 : 0xd99b54)
    box(0, -0.44, 0.284, 1.57, 0.065, 0.85, iron)
    if (detail) {
      for (let i = -4; i <= 4; i++) box(i * 0.17, -0.44, 0.349, 0.088, 0.042, 0.86, cedar)
      for (const a of [-0.6, -0.2, 0.2, 0.6]) box(a, -0.14, 0, 0.038, 0.284, 0.055, cedar)
    }
    for (const side of [-1, 1]) {
      box(0.54 * side, 0.56, 0, 0.032, 0.24, 0.032, iron)
      leaves.push([
        u(side * 0.54, 0.56),
        ground + 0.24,
        v(side * 0.54, 0.56),
        s ? 0.53 : 0.54,
        0.115,
        s ? 0.54 : 0.53,
        side === 1 ? 0xcc6a43 : 0xf3d289,
      ])
      if (detail) box(0.54 * side, 0.56, 0.074, 0.178, 0.037, 0.172, cedar)
    }
    if (!day) spot(0, 0.13, 1.87, 1.3, 0xff952c, 0.06)
  } else {
    box(0, 0, 0, 1.33, 0.084, 0.015, 0x475462)
    box(0, 0, 0.084, 1.33, 0.014, 0.016, 0xe6f2f8)
    if (detail)
      for (const side of [-1, 1]) {
        box(side * 0.681, 0, 0, 0.036, 0.105, 0.039, iron)
        walker(
          layers,
          u(side * 0.3, side * 0.925),
          v(side * 0.3, side * 0.925),
          ground,
          side === 1 ? 0xfa963f : 0x8bd9e9,
        )
      }
  }
  if (!detail) return
  for (const side of [-1, 1]) {
    const bx = kind === 'court' ? 1.027 : 1.315
    box(side * bx, 0.45 * side, 0, 0.114, 0.054, 0.338, cedar)
    box(side * (bx + 0.055), 0.45 * side, 0.054, 0.034, 0.078, 0.334, cedar)
  }
}
