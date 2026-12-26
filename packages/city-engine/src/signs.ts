import * as T from 'three'
import { drawMark } from './marks'
import { InstancePicker } from './instancePicker'
import { pitch, type Tower } from './layout'

type Badge = [symbol: string, name: string, kind?: string, id?: string, market?: string]
export function buildSigns(assets: Badge[]) {
  // The instance slot, never the ticker, is the texture identity. Several
  // issuers may share a code. Large districts bound the atlas to 2048 px.
  const side = Math.ceil(Math.sqrt(Math.max(assets.length, 1)))
  const tile = Math.min(128, Math.floor(2048 / side))
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = tile * side
  const ctx = canvas.getContext('2d')!
  assets.forEach(([symbol, name, kind, id, market], i) => {
    drawMark(
      ctx,
      symbol,
      name,
      (i % side) * tile + 3,
      Math.floor(i / side) * tile + 3,
      tile - 6,
      kind,
      id,
      market,
    )
  })
  const atlas = new T.CanvasTexture(canvas)
  atlas.colorSpace = T.SRGBColorSpace
  const geometry = new T.PlaneGeometry()
  const count = assets.length
  const offsets = new Float32Array(count * 2)
  assets.forEach((_, i) => offsets.set([i % side, side - 1 - Math.floor(i / side)], i * 2))
  geometry.setAttribute('cell', new T.InstancedBufferAttribute(offsets, 2))
  const material = new T.ShaderMaterial({
    fog: true,
    uniforms: {
      ...T.UniformsUtils.clone(T.UniformsLib.fog),
      atlas: { value: atlas },
      side: { value: side },
    },
    vertexShader: `
      #include <fog_pars_vertex>
      attribute vec2 cell;
      uniform float side;
      varying vec2 st;
      void main(){
        st=(cell+uv)/side;
        vec4 mvPosition=modelViewMatrix*instanceMatrix*vec4(position,1.);
        mvPosition.z+=0.35;
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <fog_pars_fragment>
      varying vec2 st;
      uniform sampler2D atlas;
      void main(){
        vec4 badge=texture2D(atlas,st);
        if(badge.a<0.35)discard;
        gl_FragColor=badge;
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
    transparent: true,
    toneMapped: false,
  })
  const mesh = new T.InstancedMesh(geometry, material, count)
  mesh.count = count
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.frustumCulled = false
  // Each square fits inside a sphere of radius equal to its side, including
  // rotation and float rounding. Read the actual center from the GPU buffer.
  const picker = new InstancePicker(mesh)
  const center = new T.Vector3()
  let maxSide = 1
  mesh.raycast = (raycaster, hits) => {
    if (!mesh.visible) return
    const ray = picker.localRay(raycaster)
    for (let i = 0; i < mesh.count; i++) {
      if (!mesh.userData.ids?.[i]) continue
      center.fromArray(mesh.instanceMatrix.array, i * 16 + 12)
      if (ray.distanceSqToPoint(center) <= maxSide * maxSide) picker.cast(i, raycaster, hits)
    }
  }
  const mat = new T.Matrix4(),
    dir = new T.Vector3(),
    pos = new T.Vector3(),
    scale = new T.Vector3()
  let previousVersion: number | undefined,
    previousSelection = ''
  let previousCamera: T.Camera | undefined
  const previousView = new T.Matrix4()
  const orientation = new T.Matrix4()
  function place(
    cam: T.Camera,
    towers: Tower[],
    selected: string,
    version?: number,
    focusOnly = false,
    compact = false,
  ) {
    const placement = JSON.stringify([selected, focusOnly, compact])
    // Translating an orthographic camera does not turn the signs.
    orientation.copy(cam.matrixWorld).setPosition(0, 0, 0)
    if (
      version !== undefined &&
      version === previousVersion &&
      previousSelection === placement &&
      previousCamera === cam &&
      previousView.equals(orientation)
    )
      return
    previousSelection = placement
    previousVersion = version
    previousCamera = cam
    previousView.copy(orientation)
    cam.getWorldDirection(dir)
    dir.y = 0
    dir.normalize().negate()
    const ids: string[] = (mesh.userData.ids ??= [])
    ids.length = mesh.count
    maxSide = 0
    towers.forEach((t, i) => {
      const height = t.height
      const size =
        focusOnly && t.id !== selected
          ? 0
          : Math.min(t.width * (t.id === selected ? 0.49 : compact ? 0.29 : 0.38), height * 0.45)
      maxSide = Math.max(maxSide, size)
      const x = t.x * pitch,
        z = t.z * pitch
      ids[i] = size ? t.id : ''
      pos
        .set(x, Math.max(height * 0.66, height * 0.78 - size * 0.17), z)
        .addScaledVector(dir, t.width * 0.58)
      mesh.setMatrixAt(i, mat.compose(pos, cam.quaternion, scale.setScalar(size)))
    })
    mesh.instanceMatrix.clearUpdateRanges()
    if (mesh.count) mesh.instanceMatrix.addUpdateRange(0, mesh.count * 16)
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }
  function dispose() {
    mesh.dispose()
    geometry.dispose()
    material.dispose()
    atlas.dispose()
  }
  return { mesh, place, dispose }
}
