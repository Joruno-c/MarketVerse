import type { Point } from './liteProjection'

// A blade tip can span a large distance across the screen even if the
// projected edges are nearly vertical. Use the winding of the whole side.
// The ordinary building path retains its original subpixel cutoff.
export function outerWall(a: Point, b: Point, l: Point, r: Point, leanX?: number) {
  if (!leanX) return a.x - b.x >= 0.16 || l.x - r.x >= 0.16
  // Diagonals a → r and b → l. The screen's Y axis points down.
  return (r.x - a.x) * (l.y - b.y) - (r.y - a.y) * (l.x - b.x) > 0.00001
}
