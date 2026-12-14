import * as THREE from 'three'
import { pitch } from './layout'
import { roadY, type Objects } from './streetLife'

export type Prop = [
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  depth: number,
  color: number,
  rotationZ?: number,
]

// Broken reflections give the channel depth without another camera pass.
function channelTexture(day: boolean) {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 1024
  const ctx = canvas.getContext('2d')!
  const water = ctx.createLinearGradient(0, 0, 256, 0)
  const edge = day ? '#156390' : '#032143'
  water.addColorStop(0, edge)
  water.addColorStop(0.5, day ? '#359fc0' : '#075782')
  water.addColorStop(1, edge)
  ctx.fillStyle = water
  ctx.fillRect(0, 0, 256, 1024)
  let seed = 318
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  for (let i = 0; i < 4300; i++) {
    ctx.fillStyle = random() < 0.5 ? '#adfbff32' : '#00183555'
    ctx.fillRect(random() * 256, random() * 1024, random() * 17, 1 + random() * 2)
  }
  const colors = day ? ['#ebfcff', '#a8f1ff'] : ['#5efbff', '#ffbe72', '#9a9aff', '#75bfef']
  for (let j = 0; j < 32; j++) {
    ctx.fillStyle = colors[Math.floor(random() * colors.length)]
    const offset = j * 32 + random() * 12
    for (let i = 0; i < 32; i++) {
      const distance = random() ** 2
      const t = 125 * distance
      ctx.globalAlpha = (1 - distance) * (0.15 + random() * 0.72)
      ctx.fillRect(
        j % 2 ? 253 - t : t,
        offset + random() * (12 + distance * 42),
        2 + random() * 8,
        1.5 + random() * 3,
      )
    }
  }
  const map = new THREE.CanvasTexture(canvas)
  map.wrapT = THREE.RepeatWrapping
  map.colorSpace = THREE.SRGBColorSpace
  return map
}

const bridgeHalf = 0.59
function crossing(x: number, z: number, boxes: Prop[], day: boolean, high: boolean) {
  const pearl = 0xcde7f5
  const gold = 0xffdb87
  boxes.push([x, roadY - 0.05, z, pitch, 0.1, 2 * bridgeHalf, day ? 0x6f7884 : 0x344b67])
  for (const side of [-1, 1]) {
    const edge = z + 0.557 * side
    boxes.push([x, roadY + 0.002, z + 0.047 * side, pitch, 0.004, 0.021, gold])
    if (high)
      for (let i = -4; i <= 4; i++)
        boxes.push([x + i * 0.447, roadY + 0.002, z + 0.283 * side, 0.18, 0.004, 0.02, pearl])
    boxes.push(
      [x, 0.006, edge, pitch, 0.12, 0.065, pearl],
      [x, 0.08, edge, pitch, 0.035, 0.045, gold],
    )
    for (const s of [-1, 1]) {
      const anchor = x + s * 0.97
      boxes.push(
        [anchor, 0.69, edge, 0.105, 1.85, 0.115, pearl],
        [anchor, 1.65, edge, 0.114, 0.091, 0.124, gold],
      )
      for (const dir of [-1, 1]) {
        for (const d of high ? [0.3, 0.56, 0.85] : [0.4, 0.85]) {
          const h = 1.45
          boxes.push([
            anchor + (dir * d) / 2,
            0.805,
            edge,
            0.023,
            Math.hypot(h, d),
            0.023,
            0x8fcff9,
            Math.atan2(dir * d, h),
          ])
        }
      }
    }
  }
  for (const s of [-1, 1]) boxes.push([x + s * 0.97, 1.34, z, 0.085, 0.082, 1.1, pearl])
}

// One reserved column of parcels, with all built elements folded into the
// same instance buffers as the surrounding street lamps and cars.
export function harbour(radius: number, day: boolean, high: boolean, layers: Objects) {
  const { fixtures: boxes, spots } = layers
  const length = (radius * 2 + 1) * pitch
  const map = channelTexture(day)
  map.repeat.y = (2 * radius + 1) / 4
  const plane = new THREE.Mesh(
    new THREE.PlaneGeometry(pitch, length).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map, toneMapped: false }),
  )
  plane.raycast = () => {}
  plane.position.set(pitch, -0.225, 0)
  // Build each quay up to the bridge openings. No seawall across the deck.
  const gaps: number[] = []
  for (let i = -radius; i < radius; i++) {
    if (i % 4 !== 0) continue
    const z = (i + 0.5) * pitch
    gaps.push(z)
    crossing(pitch, z, boxes, day, high)
  }
  for (const side of [-1, 1]) {
    const x = pitch + side * (pitch / 2 - 0.24)
    let start = -length / 2
    for (const opening of [...gaps, length / 2 + bridgeHalf]) {
      const span = opening - bridgeHalf - start
      const at = start + span / 2
      boxes.push(
        [x, -0.149, at, 0.48, 0.23, span, day ? 0x96acbe : 0x48637e],
        [x - side * 0.212, 0.003, at, 0.05, 0.08, span, day ? 0xd6e4ef : 0x75ceff],
      )
      start = opening + bridgeHalf
    }
    for (let i = -radius; i <= radius; i++) {
      const z = i * pitch
      for (const dz of [-1.5, 0, 1.5]) {
        boxes.push([x, 0.08, z + dz, 0.08, 0.23, 0.08, 0xffda8e])
        if (!day) spots.push([x, 0.196, z + dz, 0.76, 1, 0.76, 0xffbc68])
      }
      if ((i % 2 === 0) !== (side === 1)) continue
      const boat = x - side * 0.71
      const trim = i % 3 === 0 ? 0xf36750 : 0x18bfad
      boxes.push(
        [x - side * 0.36, -0.094, z, 0.32, 0.12, 1.62, 0x9c7c6b],
        [boat, -0.15, z, 0.4, 0.18, 1.16, trim],
        [boat, -0.05, z, 0.43, 0.05, 1.17, 0xf5f6f1],
        [boat, 0.03, z, 0.38, 0.14, 0.91, 0x213a5a],
        [boat, 0.109, z, 0.4, 0.039, 0.96, 0xffffff],
        [boat, 0.156, z + 0.1, 0.27, 0.075, 0.52, trim],
        [boat, 0.28, z - 0.05, 0.023, 0.2, 0.023, 0xffffff],
      )
      for (const dz of [-0.3, -0.1, 0.1, 0.3])
        boxes.push([boat, 0.04, z + dz, 0.39, 0.075, 0.135, 0xffe1ab])
      if (high && Math.abs(i) < 6) {
        // Tender or two-deck ferry, with bow, nav lights and a mooring pontoon.
        boxes.push(
          [boat, -0.152, z - 0.619, 0.31, 0.141, 0.11, trim],
          [boat, -0.092, z - 0.623, 0.33, 0.034, 0.12, 0xf5f6f1],
          [boat, 0.242, z - 0.049, 0.106, 0.033, 0.038, 0xfecea5],
        )
        for (const end of [-1, 1]) {
          boxes.push([x - side * 0.416, -0.007, z + end * 0.69, 0.075, 0.107, 0.068, 0x544235])
          if (i % 3 === 0)
            boxes.push([boat + end * 0.132, 0.226, z + 0.088, 0.036, 0.269, 0.492, 0xf5f6f1])
        }
        if (i % 3 === 0) boxes.push([boat, 0.373, z + 0.066, 0.325, 0.041, 0.59, trim])
      }
      if (!day) spots.push([boat, -0.19, z, 1.42, 1, 2.18, 0x38b9ef])
    }
  }
  return plane
}
