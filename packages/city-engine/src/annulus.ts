import { BufferGeometry, Float32BufferAttribute } from 'three'
import { courtyardRatio } from './architecture'

// Four connected strips with separate cap UVs. Keep the interior walls and
// ceiling open for both the visual pass and the CPU raycaster.
export function annulus() {
  const geometry = new BufferGeometry()
  const position: number[] = [],
    normal: number[] = [],
    uv: number[] = [],
    indices: number[] = []
  const n = 36
  const inner = courtyardRatio / 2
  for (const strip of ['outside', 'inside', 'deck', 'soffit']) {
    const side = strip === 'outside' || strip === 'inside'
    const first = position.length / 3
    for (let i = 0; i <= n; i++) {
      const theta = (2 * Math.PI * i) / n
      const x = Math.sin(theta),
        z = Math.cos(theta)
      for (let j = 0; j < 2; j++) {
        const up = side ? j : strip === 'deck' ? 1 : 0
        const outer = side ? strip === 'outside' : j === 1 - up
        const r = outer ? 0.5 : inner
        position.push(x * r, up - 0.5, z * r)
        if (side) {
          const s = outer ? 1 : -1
          normal.push(x * s, 0, z * s)
          uv.push(i / n, up)
        } else {
          normal.push(0, up * 2 - 1, 0)
          uv.push(0.5 + x * r, 0.5 + z * r)
        }
      }
      if (i === n) continue
      const k = first + 2 * i
      if (strip === 'inside') indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2)
      else indices.push(k, k + 2, k + 1, k + 1, k + 2, k + 3)
    }
  }
  geometry.setIndex(indices)
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3))
  geometry.setAttribute('normal', new Float32BufferAttribute(normal, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  return geometry
}
