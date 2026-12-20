import {
  CanvasTexture,
  InstancedBufferAttribute,
  SRGBColorSpace,
  type InstancedMesh,
  type BufferGeometry,
  type MeshBasicMaterial,
} from 'three'
import { networks, pavingFor, sectorAtlas } from './districtPaint'
import { pitch } from './layout'
import type { TowerMotion } from './towerMotion'

// Reuse the asphalt draw and its instance transforms. A one-byte tile
// index follows each visible lot when neighbourhoods are culled/repacked.
export function districtSurface(
  mesh: InstancedMesh<BufferGeometry, MeshBasicMaterial>,
  radius: number,
  day: boolean,
) {
  const material = mesh.material
  const map = new CanvasTexture(sectorAtlas(day))
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 2
  material.addEventListener('dispose', () => map.dispose())
  const zone = new InstancedBufferAttribute(new Uint8Array(mesh.instanceMatrix.count), 1)
  mesh.geometry.setAttribute('districtTile', zone)
  const clock = { value: 0 }
  const lighting = material.onBeforeCompile
  const key = material.customProgramCacheKey()
  material.customProgramCacheKey = () => key + '-inlays'
  material.onBeforeCompile = (program, renderer) => {
    lighting.call(material, program, renderer)
    program.uniforms.uPaving = { value: map }
    program.uniforms.uPulse = clock
    program.vertexShader =
      'attribute float districtTile;varying float vDistrict;\n' +
      program.vertexShader.replace(
        '#include <uv_vertex>',
        '#include <uv_vertex>\nvDistrict=districtTile;',
      )
    program.fragmentShader =
      'uniform sampler2D uPaving;uniform float uPulse;varying float vDistrict;\n' +
      program.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        if (vDistrict>0.5) {
          vec2 cell=vec2(mod(vDistrict,4.0),1.0-floor(vDistrict/4.0));
          vec4 mark=texture2D(uPaving,(cell+vMapUv)*vec2(.25,.5));
          if(vDistrict>${networks - 0.5}){
            float arc=dot(vMapUv,vec2(14.0,19.0));
            mark.rgb*=1.1+.27*sin(arc-1.8*uPulse);
          }
          diffuseColor.rgb=mix(diffuseColor.rgb,mark.rgb,mark.a);
        }
      `,
      )
  }
  const length = 2 * radius + 1
  const tiles = new Uint8Array(length * length)
  const offset = (x: number, z: number) => x + radius + (z + radius) * length
  let source: TowerMotion['rows'] | undefined
  let version = -1
  return (frame: TowerMotion, seconds: number) => {
    clock.value = seconds
    const grid = mesh.instanceMatrix
    if (source === frame.rows && version === grid.version) return
    if (source !== frame.rows) {
      source = frame.rows
      tiles.fill(0)
      for (const t of source)
        if (Math.abs(t.x) <= radius && Math.abs(t.z) <= radius)
          tiles[offset(t.x, t.z)] = pavingFor(t)
    }
    version = grid.version
    let dirty = false
    for (let i = 0; i < mesh.count; i++) {
      const j = 16 * i
      const idx = offset(
        Math.round(grid.array[j + 12] / pitch),
        Math.round(grid.array[j + 14] / pitch),
      )
      if (zone.getX(i) !== tiles[idx]) {
        zone.setX(i, tiles[idx])
        dirty = true
      }
    }
    if (dirty) zone.needsUpdate = true
  }
}
