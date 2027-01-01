import { CanvasTexture, ClampToEdgeWrapping, LinearFilter, LinearMipmapLinearFilter } from 'three'
import { building, courtyardRatio, type Piece } from './architecture'
import { finishStudy, studyMaterial } from './studyFinish'
import type { Prism } from './studyDepth'
import type { Tower } from './layout'
import { lotLayer, sheetCell } from './lotLayer'
import { surfacePlan } from './lotFinish'

// Unfold a single side so that the same brushwork used in the architectural
// study lands on the matching WebGL wall. The other edges collapse or run
// away from the viewer. Box, tapered prism, cylinder and ring have separate UVs.
export function unfolded(piece: Piece, side: 0 | 1 | 2, span: number): Prism {
  const point = (x: number, y: number) => ({ x: x * span, y: y * span, depth: 0 })
  const round = piece.round || piece.ring
  if (side === 2) {
    if (round) {
      const ring = (r: number) =>
        Array.from({ length: 36 }, (_, i) => {
          const u = (i * Math.PI) / 18
          return point(0.5 + r * Math.cos(u), 0.5 + r * Math.sin(u))
        })
      const top = ring(0.5)
      return { top, bottom: top, rim: piece.ring ? ring(courtyardRatio / 2) : undefined }
    }
    const top = [point(0, 0), point(1, 0), point(1, 1), point(0, 1)]
    return { top, bottom: top }
  }
  const path = round
    ? Array.from({ length: 15 }, (_, i) => 1 - i / 14)
    : side === 0
      ? [1, 0, 0, 1]
      : [1, 1, 0, 0]
  const top = path.map((x) => point(x, 0)),
    bottom = path.map((x) => point(x, 1))
  return { top, bottom, leanX: piece.leanX }
}

function sheetSides(t: Tower, p: Piece): (0 | 1 | 2)[] {
  if (p.stage || p.mount !== 'body' || p.paint === 'strip' || p.panel) return []
  if (p.leanX) return []
  const material = studyMaterial(t, p)
  if (!material) return []
  if (material === 'canopy' || material === 'oculus') return [2]
  if (p.ring) return [0, 2]
  if (p.round) return [0]
  return [0, 1, 2]
}

export function paintSurface(
  ctx: CanvasRenderingContext2D,
  t: Tower,
  day: boolean,
  reverse: boolean,
) {
  let count = 0
  const { front, parts } = surfacePlan(t, reverse, building(t, true, reverse, false))
  for (const [index, p] of parts.entries()) {
    if (index >= lotLayer.pieces) break
    for (const side of sheetSides(front, p)) {
      const slot = sheetCell(index, side)!
      ctx.save()
      try {
        ctx.translate(slot.left, slot.top)
        ctx.beginPath()
        ctx.rect(0, 0, slot.area, slot.area)
        ctx.clip()
        const shape = unfolded(p, side, slot.area)
        finishStudy(ctx, front, p, shape, day)
        count++
      } finally {
        ctx.restore()
        ctx.beginPath()
      }
    }
  }
  return count
}

export function streetSheet(key: string, day: boolean, reverse: boolean) {
  const [rest] = JSON.parse(key) as Tower[]
  if (!rest || rest.kind !== 'stock') return
  const tower = { ...rest, x: 0, z: 0 }
  const canvas = document.createElement('canvas')
  canvas.width = lotLayer.columns * lotLayer.cell
  canvas.height = lotLayer.rows * lotLayer.cell
  const ctx = canvas.getContext('2d')
  if (!ctx || !paintSurface(ctx, tower, day, reverse)) return
  const texture = new CanvasTexture(canvas)
  texture.wrapS = texture.wrapT = ClampToEdgeWrapping
  texture.anisotropy = 4
  texture.premultiplyAlpha = true
  texture.magFilter = LinearFilter
  texture.minFilter = LinearMipmapLinearFilter
  return texture
}
