import * as T from 'three'

// A focused facade stays legible behind the half-transparent foreground.
// Prefer it only when the exact triangle or a visible sign was actually hit.
export function pickedTower(hits: T.Intersection[], focused?: string) {
  const id = (hit: T.Intersection) => hit.object.userData.ids[hit.instanceId!] as string | undefined
  if (focused && hits.some((hit) => id(hit) === focused)) return focused
  return hits.length ? id(hits[0]) : undefined
}

// Like InstancedMesh.raycast, but the caller chooses which instances need an
// exact triangle test. One reusable, unrendered probe shares the GPU resources.
export class InstancePicker {
  private readonly inverse = new T.Matrix4()
  private readonly local = new T.Ray()
  private readonly probe: T.Mesh
  constructor(private readonly batch: T.InstancedMesh) {
    this.probe = new T.Mesh(batch.geometry, batch.material)
  }

  localRay(raycaster: T.Raycaster) {
    return this.local
      .copy(raycaster.ray)
      .applyMatrix4(this.inverse.copy(this.batch.matrixWorld).invert())
  }

  cast(i: number, raycaster: T.Raycaster, hits: T.Intersection[]) {
    const { batch, probe } = this
    batch.getMatrixAt(i, probe.matrixWorld)
    probe.matrixWorld.premultiply(batch.matrixWorld)
    const first = hits.length
    probe.raycast(raycaster, hits)
    for (let j = first; j < hits.length; j++) {
      hits[j].instanceId = i
      hits[j].object = batch
    }
  }
}
