import { annulus } from './annulus'
import { growthProgress } from './streetProfile'
import * as T from 'three'
import { facadeMaterial } from './facade'
import { panelCode, panelStride } from './panels'
import { lotLayer, volumeCode } from './lotLayer'
import { InstancePicker } from './instancePicker'
import { pitch, type Grid, type Tower } from './layout'
import { scenery } from './background'
import { building, tintChange, tintFor, storefront, type Piece } from './architecture'
import type { TowerMotion } from './towerMotion'
export { colorFor } from './architecture'

type Applied = {
  version: number
  height: number
  grade: number
  quality: number
  change: number
  busy: number
}
type Lot = { id: string; start: number; end: number; box: T.Box3; last?: Applied }
class BuildingBatch extends T.InstancedMesh {
  source?: TowerMotion
  applied = -1
  parts: Piece[] = []
  lots: Lot[] = []
  private picker?: InstancePicker

  // Rectangular and round parts are each emitted in tower order. Compute the
  // lot and chunk bounds together, once, from the uploaded float matrices.
  indexLots() {
    this.geometry.computeBoundingBox()
    const chunk = (this.boundingBox = new T.Box3())
    const matrix = new T.Matrix4()
    const piece = new T.Box3()
    for (let i = 0; i < this.count;) {
      const start = i
      const id = this.parts[i].id!
      const box = new T.Box3()
      while (i < this.count && this.parts[i].id === id) {
        this.getMatrixAt(i++, matrix)
        box.union(piece.copy(this.geometry.boundingBox!).applyMatrix4(matrix))
      }
      // The roof can descend all the way to the ground during a replay.
      box.min.y = Math.min(0, box.min.y)
      chunk.union(box)
      this.lots.push({ id, start, end: i, box })
    }
  }

  override raycast(raycaster: T.Raycaster, hits: T.Intersection[]) {
    if (!this.visible) return
    const picker = (this.picker ??= new InstancePicker(this))
    const pickingRay = picker.localRay(raycaster)
    if (!pickingRay.intersectsBox(this.boundingBox!)) return
    const start = hits.length
    for (const lot of this.lots) {
      if (!pickingRay.intersectsBox(lot.box)) continue
      for (let i = lot.start; i < lot.end; i++) picker.cast(i, raycaster, hits)
    }
    if (hits.length === start) return
    // GPU profiles taper inside the base prism. Retest only tapered candidates
    // against the same triangles as the shader, at their current height.
    const indices = this.geometry.index!
    const vertex = this.geometry.getAttribute('position')
    const section = this.geometry.getAttribute('section')
    const matrix = new T.Matrix4(),
      a = new T.Vector3(),
      b = new T.Vector3(),
      c = new T.Vector3(),
      point = new T.Vector3()
    const read = (vertexIndex: number, v: T.Vector3, id: number) => {
      v.fromBufferAttribute(vertex, indices.getX(vertexIndex))
      v.x *= v.y > 0 ? section.getZ(id) : section.getX(id)
      v.z *= v.y > 0 ? section.getW(id) : section.getY(id)
      return v.applyMatrix4(matrix)
    }
    for (let index = hits.length - 1; index >= start; index--) {
      const hit = hits[index],
        id = hit.instanceId!
      if (
        section.getX(id) === 1 &&
        section.getY(id) === 1 &&
        section.getZ(id) === 1 &&
        section.getW(id) === 1
      )
        continue
      this.getMatrixAt(id, matrix)
      matrix.premultiply(this.matrixWorld)
      let valid = false
      for (let j = 0; j < indices.count; j += 3) {
        if (
          !raycaster.ray.intersectTriangle(
            read(j, a, id),
            read(j + 1, b, id),
            read(j + 2, c, id),
            true,
            point,
          )
        )
          continue
        hit.point.copy(point)
        hit.distance = point.distanceTo(raycaster.ray.origin)
        valid = hit.distance >= raycaster.near && hit.distance <= raycaster.far
        break
      }
      if (!valid) hits.splice(index, 1)
    }
  }
}

function batch(parts: Piece[], material: T.Material, capacity = parts.length) {
  const geometry = parts[0].ring
    ? annulus()
    : parts[0].round
      ? new T.CylinderGeometry(0.5, 0.5, 1, 12)
      : new T.BoxGeometry()
  const mesh = new BuildingBatch(geometry, material, capacity)
  geometry.setAttribute(
    'section',
    new T.InstancedBufferAttribute(new Float32Array(capacity * 4).fill(1), 4),
  )
  geometry.setAttribute('detail', new T.InstancedBufferAttribute(new Float32Array(capacity * 4), 4))
  geometry.setAttribute('polish', new T.InstancedBufferAttribute(new Float32Array(capacity * 2), 2))
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  fillBatch(mesh, parts)
  return mesh
}
function fillBatch(mesh: BuildingBatch, parts: Piece[]) {
  mesh.source = undefined
  mesh.parts = parts
  mesh.lots.length = 0
  const section = mesh.geometry.getAttribute('section') as T.InstancedBufferAttribute
  const attr = mesh.geometry.getAttribute('detail') as T.InstancedBufferAttribute
  mesh.count = parts.length
  const paint = new T.Color()
  const mat = new T.Matrix4(),
    scale = new T.Vector3()
  parts.forEach(
    ({ pos: [x, y, z, w, h, d], color, attr: values, yaw, profile, panel, leanX }, i) => {
      mat
        .makeRotationY(yaw)
        .scale(scale.set(w, h, d))
        .setPosition(x, y, z)
      // Unit Y spans [-.5,.5]. A shear in this column survives a height
      // update, is shared by the depth pass, and is inverted by the ray picker.
      if (leanX) {
        mat.elements[4] = leanX * Math.cos(yaw)
        mat.elements[6] = -leanX * Math.sin(yaw)
      }
      mesh.setMatrixAt(i, mat)
      mesh.setColorAt(i, paint.setRGB(color.r, color.g, color.b))
      attr.array.set(values, i * 4)
      if (panel) attr.setX(i, values[0] - panelStride * panelCode(panel))
      if (profile) section.array.set(profile, i * 4)
    },
  )
  mesh.userData.ids = parts.map((p) => p.id)
  delete mesh.userData.base
  mesh.instanceMatrix.needsUpdate = true
  mesh.instanceColor!.needsUpdate = true
  attr.needsUpdate = true
}

// Each shell has immutable rest coordinates. Update all pieces of a changed
// asset together. A floor cap and a street entrance do not share a pivot.
function morph(mesh: BuildingBatch, frame: TowerMotion, selected: string, reverse: boolean) {
  // Camera and weather refreshes do not touch the immutable shell arrays.
  if (mesh.source === frame && mesh.applied === frame.appearanceVersion) return
  mesh.source = frame
  mesh.applied = frame.appearanceVersion
  const mat = mesh.instanceMatrix
  const attr = mesh.geometry.getAttribute('detail') as T.InstancedBufferAttribute
  const finish = mesh.geometry.getAttribute('polish') as T.InstancedBufferAttribute
  let matrixDirty = false,
    tintDirty = false,
    surfaceDirty = false,
    lightingDirty = false
  for (const lot of mesh.lots) {
    const { id, start, end, last } = lot
    const row = frame.byId.get(id)
    if (!row || last?.version === row.version) continue
    const change = tintChange(row)
    const color = tintFor(change, reverse)
    const intensity = selected === id ? 1 : Math.min(1, 0.19 + Math.abs(change) * 0.23)
    const quality = row.luxury ?? 0.5
    const grade = growthProgress(row)
    // Neutral illumination when the activity field isn't supplied.
    const busy = row.busy === undefined ? 1 : 2.5 * row.busy
    const tint = last?.change !== change
    const lighting = tint || last?.busy !== busy
    const surface = last?.quality !== quality || last.grade !== grade
    const shape =
      last?.height !== row.height ||
      (surface && (row.luxury !== undefined || row.level !== undefined))
    matrixDirty ||= shape
    lightingDirty ||= lighting
    surfaceDirty ||= surface
    tintDirty ||= tint
    if (last) {
      last.version = row.version
      last.height = row.height
      last.grade = grade
      last.quality = quality
      last.change = change
      last.busy = busy
    } else {
      lot.last = {
        version: row.version,
        height: row.height,
        grade,
        quality,
        change,
        busy,
      }
    }
    const lobby = shape ? storefront(row).floor : 0
    for (let i = start; i < end; i++) {
      const p = mesh.parts[i]
      if (tint && p.paint) {
        const brightness = p.paint === 'strip' ? 0.42 + intensity * 0.61 : 1
        mesh.instanceColor!.setXYZ(
          i,
          color.r * brightness,
          color.g * brightness,
          color.b * brightness,
        )
      }
      if (lighting) {
        attr.setZ(i, intensity)
        attr.setW(i, busy)
      }
      if (surface) finish.setXY(i, quality, grade)
      if (!shape) continue
      const [floor, roof] = p.rest!
      const [, y, , w, h, d] = p.pos
      let center = y,
        span = h
      if (p.mount === 'base') {
        center *= lobby / floor
        span *= lobby / floor
      } else if (p.mount === 'roof') {
        const k = Math.min(1, row.height / 1.4)
        center = row.height + (y - roof) * k
        span *= k
      } else {
        const ground = floor === 0 ? 0 : lobby
        const k = (row.height - ground) / (roof - floor)
        center = ground + (y - floor) * k
        span *= k
      }
      if (p.stage) {
        // Keep positive determinants for picking even at the dormant stage.
        const f = Math.max(0.00001, Math.min(1, grade - (p.stage - 1)))
        const ratio = f * (0.8 + 0.2 * quality)
        const cos = Math.cos(p.yaw),
          sin = Math.sin(p.yaw)
        mat.setX(i, w * cos * ratio)
        mat.array[16 * i + 2] = -w * sin * ratio
        mat.array[16 * i + 8] = d * sin * ratio
        mat.array[16 * i + 10] = d * cos * ratio
        center -= (span * 0.5 + (p.lift ?? 0) * Math.min(1, row.height / 1.4)) * (1 - f)
        span *= f
      }
      mat.array[16 * i + 5] = span
      mat.array[16 * i + 13] = center
      lot.box.max.y = Math.max(lot.box.max.y, center + 0.5 * span + 0.001)
    }
    if (shape) mesh.boundingBox!.max.y = Math.max(mesh.boundingBox!.max.y, lot.box.max.y)
  }
  if (matrixDirty) {
    mat.needsUpdate = true
    // Three uses the sphere for sorting. Culling and picking use the boxes.
    mesh.boundingSphere = null
  }
  if (tintDirty) mesh.instanceColor!.needsUpdate = true
  if (lightingDirty) attr.needsUpdate = true
  if (surfaceDirty) finish.needsUpdate = true
}

export function createTowers(
  towers: Tower[],
  selected: string,
  day: boolean,
  reverse: boolean,
  high: boolean,
  focus: Grid,
  far: boolean,
  focusSelected = false,
  selectedFinish = false,
) {
  const group = new T.Group()
  const pages = selectedFinish && high && selected ? new WeakMap<Piece, number>() : undefined
  const mat = facadeMaterial(day, high, !!pages)
  if (pages)
    group.userData.paint = (sheet: T.Texture | null) => {
      mat.uniforms.addressPage.value = sheet
      mat.uniforms.hasAddress.value = !!sheet
    }
  // A shared depth prepass keeps nested panes, trim and overlapping lots
  // at a single 50% contribution. One pass per batch, never per pane.
  const faded =
    focusSelected && selected && towers.some((t) => t.id === selected)
      ? facadeMaterial(day, high)
      : undefined
  let depth: T.ShaderMaterial | undefined
  if (faded) {
    faded.uniforms.opacity.value = 0.5
    faded.transparent = true
    faded.depthWrite = false
    faded.depthFunc = T.EqualDepth
    depth = new T.ShaderMaterial({
      vertexShader: faded.vertexShader,
      uniforms: faded.uniforms,
      fog: faded.fog,
      fragmentShader: 'void main(){gl_FragColor=vec4(0.);}',
      colorWrite: false,
    })
  }
  const chunks = new Map<string, Tower[]>()
  for (const t of towers) {
    const key =
      faded && t.id === selected ? 'focused' : Math.floor(t.x / 4) + ',' + Math.floor(t.z / 4)
    if (!chunks.has(key)) chunks.set(key, [])
    chunks.get(key)!.push(t)
  }
  // Load chunks intersecting the camera frustum. Reuse them as the camera orbits.
  const pending = [...chunks.values()].map((rows) => {
    const bounds = new T.Box3()
    for (const t of rows) {
      bounds.expandByPoint(new T.Vector3(t.x * pitch, 0, t.z * pitch))
      bounds.expandByPoint(new T.Vector3(t.x * pitch, t.height + 1.3, t.z * pitch))
    }
    return { rows, bounds: bounds.expandByScalar(1.75) }
  })
  const frustum = new T.Frustum(),
    matrix = new T.Matrix4()
  const loaded: { mesh: BuildingBatch; center: T.Vector3 }[] = []
  const detailed = (t: Tower) =>
    (!far && Math.hypot(t.x - focus.x, t.z - focus.z) < (high ? 7 : 4)) || selected === t.id
  function attach(parts: Piece[]) {
    if (!parts.length) return
    const mesh = batch(parts, mat)
    if (pages && (!faded || parts[0].id === selected)) {
      const page = Uint8Array.from(parts, (p) => pages.get(p) ?? 0)
      mesh.geometry.setAttribute('volume', new T.InstancedBufferAttribute(page, 1))
    }
    if (faded && depth && parts[0].id !== selected) {
      const geo = mesh.geometry
      geo.clearGroups()
      geo.addGroup(0, geo.index!.count, 0)
      geo.addGroup(0, geo.index!.count, 1)
      mesh.material = [depth, faded]
    }
    mesh.indexLots()
    mesh.frustumCulled = false
    loaded.push({
      mesh,
      center: mesh.boundingBox!.getCenter(new T.Vector3()),
    })
    group.add(mesh)
  }
  // Poll only on demand, outside motion sampling. Each lot can span several meshes.
  if (process.env.NODE_ENV !== 'production')
    group.userData.inView = () => {
      const ids = new Set<string>()
      for (const { mesh } of loaded) {
        if (!mesh.visible) continue
        for (const lot of mesh.lots) if (frustum.intersectsBox(lot.box)) ids.add(lot.id)
      }
      return ids.size
    }
  group.userData.load = (cam: T.Camera, frame?: TowerMotion) => {
    frustum.setFromProjectionMatrix(
      matrix.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse),
    )
    for (let i = pending.length - 1; i >= 0; i--) {
      const { rows, bounds } = pending[i]
      if (frame)
        for (const t of rows)
          bounds.max.y = Math.max(bounds.max.y, (frame.byId.get(t.id)?.height ?? 0) + 1.3)
      if (!frustum.intersectsBox(bounds)) continue
      const rect: Piece[] = [],
        round: Piece[] = [],
        rings: Piece[] = []
      for (const t of rows) {
        let number = 0
        for (const piece of building(t, selected === t.id, reverse, !detailed(t))) {
          // Track the unsplit order before batching boxes, rings and cylinders.
          if (pages && t.id === selected && number < lotLayer.pieces)
            pages.set(piece, volumeCode(piece, number++))
          ;(piece.ring ? rings : piece.round ? round : rect).push(piece)
        }
      }
      attach(rect)
      attach(round)
      attach(rings)
      pending.splice(i, 1)
    }
    // Spheres cover a lot of empty space on tall batches. Cull against the
    // occupied box instead and draw nearer blocks first.
    const view = cam.matrixWorldInverse.elements
    for (const state of loaded) {
      const { mesh, center } = state
      if (frame) morph(mesh, frame, selected, reverse)
      mesh.visible = frustum.intersectsBox(mesh.boundingBox!)
      if (mesh.visible)
        mesh.renderOrder = Array.isArray(mesh.material)
          ? 2
          : -1 /
            (1 +
              Math.max(
                0,
                -view[2] * center.x - view[6] * center.y - view[10] * center.z - view[14],
              ))
    }
  }
  return group
}
export function cityBackground(
  plots: Grid[],
  radius: number,
  day: boolean,
  personal: boolean,
  high: boolean,
  harbor = false,
) {
  const { parks, parts } = scenery(plots, radius, personal, high, harbor)
  const group = new T.Group()
  if (parts.length) {
    const mesh = batch(parts, facadeMaterial(day, false))
    mesh.instanceMatrix.setUsage(T.StaticDrawUsage)
    mesh.raycast = () => {}
    group.add(mesh)
  }
  return { group, parks }
}
