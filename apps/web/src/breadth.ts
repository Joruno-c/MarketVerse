import type { Quote } from '@marketverse/shared'
// The caller supplies only current quotes, never the old rows kept for drawing.
export function directions(rows: readonly Quote[]) {
  let up = 0,
    flat = 0,
    down = 0
  for (const { change } of rows) {
    if (!Number.isFinite(change)) continue
    if (change > 0) up++
    else if (change < 0) down++
    else flat++
  }
  return { up, flat, down, known: up + flat + down }
}

// Only tint the horizon. A stale or unavailable price has no direction.
export function breadthLight(rows?: readonly Quote[]) {
  if (!rows?.length) return 0
  const { up, down, known } = directions(rows)
  if (known < 2) return 0
  return (up - down) / known
}
