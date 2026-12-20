import * as THREE from 'three'
import { gardenSite, gardenGrounds, landscape, type Garden } from './gardens'
import {
  fixtureRadius,
  roadY,
  stream,
  streetCorner,
  type District,
  type Objects,
} from './streetLife'
import { pitch, type Grid } from './layout'
import { harbour, type Prop } from './landmark'
import { createTraffic } from './traffic'
import type { TowerMotion } from './towerMotion'
import { lightStreets } from './streetLighting'
import { frontage, frontageLights, fixtureBudget, frontageLightBudget } from './frontage'

import { parcelCanvas } from './streetPaint'
import { districtSurface } from './districtSurface'

function paintParcel(day: boolean, high: boolean, theme: District) {
  const canvas = parcelCanvas(day, high, theme)
  const texture = new THREE.CanvasTexture(canvas)
  texture.anisotropy = high ? 4 : 1
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

// A separate UV edge prevents crosswalk markings from stretching over the curb.
function parcelGeometry() {
  const p = new THREE.PlaneGeometry(pitch, pitch).rotateX(-Math.PI / 2)
  p.translate(0, roadY, 0)
  const positions = Array.from(p.getAttribute('position').array)
  const indices = Array.from(p.getIndex()!.array)
  p.dispose()
  const center = positions.length / 3
  positions.push(0, 0, 0)
  for (let corner = 0; corner < 4; corner++) {
    const cx = corner === 0 || corner === 3 ? 1.5 : -1.5
    const cz = corner < 2 ? 1.5 : -1.5
    for (let i = 0; i <= 3; i++) {
      const a = ((corner + i / 3) * Math.PI) / 2
      const x = cx + 0.2 * Math.cos(a)
      const z = cz + 0.2 * Math.sin(a)
      const k = positions.length / 3
      const n = corner === 3 && i === 3 ? center + 1 : k + 3
      positions.push(x, 0, z, x, 0, z, 1.027 * x, roadY, 1.027 * z)
      indices.push(center, n, k, k + 1, n + 1, k + 2, k + 2, n + 1, n + 2)
    }
  }
  const uv: number[] = []
  for (let i = 0; i < positions.length; i += 3) {
    const edge = i / 3 - center - 1
    if (edge >= 0 && edge % 3 !== 0) uv.push(0.5, 0.5 - 1.734 / pitch)
    else uv.push(0.5 + positions[i] / pitch, 0.5 - positions[i + 2] / pitch)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(indices)
  return g
}

// Bake directional highlights on the small props rather than lighting each
// individual tree, car and street lamp with real-time lights and shadows.
function shaded(geometry: THREE.BufferGeometry) {
  const normals = geometry.getAttribute('normal')
  const colors: number[] = []
  for (let i = 0; i < normals.count; i++) {
    const light = 0.6 + 0.38 * normals.getY(i) - 0.23 * normals.getX(i)
    colors.push(light, light, light)
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  return geometry
}

export function crownGeometry(detailed: boolean) {
  const crown = new THREE.IcosahedronGeometry(0.5, detailed ? 1 : 0)
  const vertices = crown.getAttribute('position')
  // Perturb every copy of the same vertex identically to avoid open
  // seams on the flat-shaded crown. Keep the original canopy envelope.
  if (detailed) {
    for (let i = 0; i < vertices.count; i++) {
      const x = vertices.getX(i),
        y = vertices.getY(i),
        z = vertices.getZ(i)
      const f = 0.906 + 0.093 * Math.sin(15 * x + 4 * y) * Math.cos(18 * z - 6 * y)
      vertices.setXYZ(i, x * f, y * f, z * f)
    }
    crown.computeVertexNormals()
  }
  const n = crown.getAttribute('normal')
  const colors: number[] = []
  for (let i = 0; i < vertices.count; i++) {
    const up = vertices.getY(i) + 0.5
    const sun = Math.max(0, -0.45 * n.getX(i) + 0.64 * n.getY(i) + 0.61 * n.getZ(i))
    const light = 0.16 + 0.53 * up + 0.55 * sun
    colors.push(light * (0.82 + 0.34 * sun), light * (1 + 0.11 * up), light * (1.32 - 0.51 * up))
  }
  crown.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  return crown
}

// The same falloff produces additive halos at night and soft contact
// shadows beneath cars and trees during the day.
function spotMaterial(day: boolean) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const c = canvas.getContext('2d')!
  const glow = c.createRadialGradient(32, 32, 0, 32, 32, 32)
  glow.addColorStop(0, '#ffffffdf')
  glow.addColorStop(day ? 0.34 : 0.2, day ? '#ffffff91' : '#ffffff65')
  glow.addColorStop(day ? 0.62 : 0.5, day ? '#ffffff35' : '#ffffff1d')
  glow.addColorStop(1, '#ffffff00')
  c.fillStyle = glow
  c.fillRect(0, 0, 64, 64)
  const spot = new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(canvas),
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    blending: day ? THREE.NormalBlending : THREE.AdditiveBlending,
  })
  // Fade the additive contribution into fog. Adding the fog colour itself
  // leaves white squares on the horizon, even where texture alpha is tiny.
  if (!day) {
    // Add light and darken contact patches in the same instanced draw.
    // The premultiplied output contributes RGB without covering the
    // destination for a glow, or with coverage for a contact shadow.
    spot.blending = THREE.CustomBlending
    spot.blendSrc = THREE.OneFactor
    spot.blendDst = THREE.OneMinusSrcAlphaFactor
    spot.onBeforeCompile = (shader) => {
      // Elevated light sources face the viewer. Pavement pools remain
      // horizontal. A half-height transform marks the small car bulbs.
      shader.vertexShader =
        'varying float contactShade;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          `#include <project_vertex>
        contactShade=step(1.25,instanceMatrix[1].y);
        if(contactShade<.5 && (instanceMatrix[3].y>.16 || instanceMatrix[1].y<.75)){
          vec2 size=vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[2].xyz));
          float gain=instanceMatrix[3].y>.16?.72:1.;
          mvPosition=modelViewMatrix*instanceMatrix[3];
          mvPosition.xy+=vec2(position.x,-position.z)*size*gain;
          mvPosition.z+=.014;
          gl_Position=projectionMatrix*mvPosition;
        }`,
        )
      shader.fragmentShader =
        'varying float contactShade;\n' +
        shader.fragmentShader.replace(
          '#include <fog_fragment>',
          `#ifdef USE_FOG
        #ifdef FOG_EXP2
          gl_FragColor.a *= exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
        #else
          gl_FragColor.a *= 1.0 - smoothstep(fogNear, fogFar, vFogDepth);
        #endif
      #endif
      gl_FragColor.rgb*=gl_FragColor.a;
      gl_FragColor.a*=contactShade*.94;`,
        )
    }
  }
  return spot
}

type Cull = (frustum: THREE.Frustum) => void

// Append the occupied lots' service strips after static lamps and furniture
// in the same instance buffer. The prefix changes only on cluster culling.
function serviceStrip(capacity: number) {
  const matrix = new THREE.Matrix4(),
    color = new THREE.Color()
  let prefix = 0,
    dirty = true
  let items: Prop[] = []
  return {
    capacity,
    clipped(count: number) {
      dirty = true
      prefix = count
    },
    replace(next: Prop[]) {
      items = next
      dirty = true
    },
    update(mesh: THREE.InstancedMesh) {
      if (!dirty) return
      dirty = false
      let cursor = prefix
      for (const [x, y, z, w, h, d, shade] of items) {
        if (cursor >= mesh.instanceMatrix.count) break
        mesh.setMatrixAt(cursor, matrix.makeScale(w, h, d).setPosition(x, y, z))
        mesh.setColorAt(cursor++, color.setHex(shade))
      }
      mesh.count = cursor
      if (cursor > prefix)
        for (const attr of [mesh.instanceMatrix, mesh.instanceColor!]) {
          attr.addUpdateRange(prefix * attr.itemSize, (cursor - prefix) * attr.itemSize)
          attr.needsUpdate = true
        }
    },
  }
}

// Compact visible 3×3 neighborhoods into a contiguous instance prefix. Unlike
// one draw call per chunk, this keeps draw count fixed as the city expands.
function batch(
  group: THREE.Group,
  cull: Cull[],
  geometry: THREE.BufferGeometry,
  material: THREE.MeshBasicMaterial,
  props: Prop[],
  strip?: ReturnType<typeof serviceStrip>,
) {
  const mesh = new THREE.InstancedMesh(geometry, material, props.length + (strip?.capacity ?? 0))
  mesh.count = props.length
  strip?.clipped(props.length)
  const matrix = new THREE.Matrix4()
  const shade = new THREE.Color()
  const rotation = new THREE.Matrix4()
  const local = new THREE.Box3()
  const cells = new Map<string, Prop[]>()
  const clusters: { start: number; end: number; box: THREE.Box3; visible: boolean }[] = []
  for (const p of props) {
    const key = Math.round(p[0] / (pitch * 3)) + ',' + Math.round(p[2] / (pitch * 3))
    const cell = cells.get(key)
    if (cell) cell.push(p)
    else cells.set(key, [p])
  }
  geometry.computeBoundingBox()
  let instance = 0
  for (const cell of cells.values()) {
    const box = new THREE.Box3()
    const start = instance
    for (const [x, y, z, w, h, d, color, tilt] of cell) {
      matrix.makeScale(w, h, d)
      if (tilt) matrix.premultiply(rotation.makeRotationZ(tilt))
      matrix.setPosition(x, y, z)
      box.union(local.copy(geometry.boundingBox!).applyMatrix4(matrix))
      mesh.setMatrixAt(instance, matrix)
      mesh.setColorAt(instance++, shade.setHex(color))
    }
    clusters.push({ start, end: instance, box, visible: true })
  }
  if (instance) {
    const allTransforms = mesh.instanceMatrix.array.slice()
    const allColors = mesh.instanceColor!.array.slice()
    cull.push((frustum) => {
      let changed = false
      for (const cluster of clusters) {
        const visible = frustum.intersectsBox(cluster.box)
        if (cluster.visible !== visible) {
          cluster.visible = visible
          changed = true
        }
      }
      if (!changed) return
      let count = 0
      for (const { start, end, visible } of clusters) {
        if (!visible) continue
        mesh.instanceMatrix.array.set(allTransforms.subarray(16 * start, 16 * end), 16 * count)
        mesh.instanceColor!.array.set(allColors.subarray(3 * start, 3 * end), 3 * count)
        count += end - start
      }
      mesh.count = count
      strip?.clipped(count)
      for (const attr of [mesh.instanceMatrix, mesh.instanceColor!]) {
        attr.clearUpdateRanges()
        if (count) attr.addUpdateRange(0, count * attr.itemSize)
        attr.needsUpdate = true
      }
    })
  }
  mesh.raycast = () => {}
  mesh.frustumCulled = false
  mesh.renderOrder = 5
  group.add(mesh)
  return mesh
}

export function createStreets(
  radius: number,
  parks: Grid[],
  day: boolean,
  high: boolean,
  theme: District = 'US',
): THREE.Group {
  const group = new THREE.Group()
  const lots: Prop[] = []
  const objects: Objects = { fixtures: [], leaves: [], spots: [] }
  const { fixtures, leaves, spots } = objects
  if (theme === 'HK') group.add(harbour(radius, day, high, objects))
  const gardens: Garden[] = []
  const parkLots = new Set(parks.map(({ x, z }) => x + ',' + z))
  for (let i = -radius; i <= radius; i++)
    for (let j = -radius; j <= radius; j++) {
      if (theme === 'HK' && i === 1) continue
      const distance = Math.max(Math.abs(i), Math.abs(j))
      const detail = high && distance <= (theme === 'empire' ? 4 : 3)
      const tint = stream('paving', i, j)()
      lots.push([
        i * pitch,
        0,
        j * pitch,
        1,
        1,
        1,
        tint < 0.3 ? 0xf3f5fa : tint < 0.55 ? 0xfff8f2 : 0xffffff,
      ])
      if (parkLots.has(i + ',' + j)) {
        const garden = gardenSite(i, j, theme)
        gardens.push(garden)
        if (distance <= (high ? 7 : 4)) landscape(objects, garden, day, detail)
      }
      if (distance <= fixtureRadius(high)) streetCorner(objects, i, j, radius, theme, day, detail)
    }
  if (gardens.length) group.add(gardenGrounds(gardens, day, high))
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })
  const cull: Cull[] = []
  const asphalt = batch(
    group,
    cull,
    parcelGeometry(),
    new THREE.MeshBasicMaterial({ map: paintParcel(day, high, theme), toneMapped: false }),
    lots,
  )
  asphalt.name = asphalt.material.name = 'asphalt'
  asphalt.renderOrder = 10
  const illuminate = high ? lightStreets(asphalt.material, radius, parks, theme, day) : undefined
  const inlays = districtSurface(asphalt, radius, day)
  const box = shaded(new THREE.BoxGeometry())
  const spot = spotMaterial(day)
  const reach = high ? 3 : 1
  const parcels = (2 * reach + 1) ** 2
  const strip = serviceStrip(parcels * fixtureBudget)
  const spill = serviceStrip(parcels * frontageLightBudget)
  const furniture = batch(group, cull, box, material, fixtures, strip)
  batch(group, cull, crownGeometry(high), material, leaves)
  const pools = batch(
    group,
    cull,
    new THREE.PlaneGeometry().rotateX(-Math.PI / 2),
    spot,
    spots,
    spill,
  )
  let prior: TowerMotion['rows'] | undefined
  let identity = ''
  const traffic = createTraffic(
    group,
    radius,
    theme,
    high,
    day,
    material,
    box,
    shaded(new THREE.CylinderGeometry(0.5, 0.5, 1, high ? 14 : 10).rotateX(Math.PI / 2)),
    spot,
  )
  const frustum = new THREE.Frustum()
  const last = new THREE.Matrix4()
  const matrix = new THREE.Matrix4()
  let initialized = false
  group.userData.update = (
    seconds: number,
    camera: THREE.Camera,
    active: boolean,
    frame?: TowerMotion,
  ) => {
    matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    const moved = !initialized || !matrix.equals(last)
    if (moved) {
      initialized = true
      last.copy(matrix)
      frustum.setFromProjectionMatrix(matrix)
      for (const draw of cull) draw(frustum)
    }
    if (frame) {
      illuminate?.(frame)
      inlays(frame, seconds)
      if (frame.rows !== prior) {
        prior = frame.rows
        const visible = prior.filter((t) => Math.max(Math.abs(t.x), Math.abs(t.z)) <= reach)
        const key = visible
          .map((t) => [t.id, t.x, t.z, t.kind, t.symbol, t.sector, t.industry].join('/'))
          .join('|')
        if (key !== identity) {
          identity = key
          const details: Prop[] = [],
            lights: Prop[] = []
          for (const tower of visible) {
            const pieces = frontage(tower, day)
            details.push(...pieces)
            lights.push(...frontageLights(pieces, day))
          }
          strip.replace(details)
          spill.replace(lights)
        }
      }
      strip.update(furniture)
      spill.update(pools)
    }
    traffic(seconds, camera, active, frustum, moved, frame)
  }
  return group
}
