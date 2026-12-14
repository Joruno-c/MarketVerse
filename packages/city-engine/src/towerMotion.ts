import type { Tower } from './layout'

export type Drawn = Tower & { version: number }
export type Motion = { structure: number; crowd: number }
const defaultMotion: Motion = { structure: 0.6, crowd: 2 }
type Pair = { goal: Tower; now: Drawn }

// Prices and activity never change topology. All reusable building shells
// use a common rest height so stepping backwards is exactly reversible.
export function modelKey(towers: Tower[]) {
  return JSON.stringify(
    towers.map(
      ({ id, x, z, symbol, sector, industry, kind, market, width, seed, luxury, level }) => ({
        id,
        x,
        z,
        symbol,
        sector,
        industry,
        kind,
        market,
        width,
        seed,
        // Preserve the original premium trim on legacy portfolio lots.
        level: luxury === undefined && (level ?? 0) >= 5 ? 5 : undefined,
        luxury: luxury === undefined ? undefined : 0.5,
        height: 6,
        change: 0,
        activity: 1,
      }),
    ),
  )
}

const ease = (dt: number, tau: number) => (tau > 0 ? -Math.expm1(-dt / tau) : 1)
function approach(a: number, b: number, step: number, tolerance: number) {
  const next = a + (b - a) * step
  return Math.abs(next - b) <= tolerance ? b : next
}

function unfinished(a: Drawn, b: Tower) {
  return a.height !== b.height || a.luxury !== b.luxury || a.grade !== b.grade || a.busy !== b.busy
}

// This store is local to a camera scene. It owns the mutable render copies,
// never the financial inputs, so an interrupted tween uses the last visible
// height as its starting point without affecting the next financial target.
export class TowerMotion {
  readonly byId = new Map<string, Drawn>()
  rows: Drawn[] = []
  private pending: Pair[] = []
  private scene?: string
  private revision = 0
  get appearanceVersion() {
    return this.revision
  }
  version = 0
  busyVersion = 0
  retarget(scene: string, targets: Tower[], animateNew: boolean, reduced: boolean) {
    const same = scene === this.scene
    this.scene = scene
    const old = same ? new Map(this.byId) : new Map<string, Drawn>()
    this.byId.clear()
    this.pending = []
    let changed = old.size !== targets.length
    this.rows = targets.map((goal) => {
      const previous = old.get(goal.id)
      const start = reduced ? undefined : previous
      const now: Drawn = {
        ...goal,
        height: start?.height ?? (same && animateNew && !reduced ? 0.16 : goal.height),
        luxury: goal.luxury === undefined ? undefined : (start?.luxury ?? goal.luxury),
        grade: goal.grade === undefined ? undefined : (start?.grade ?? goal.grade),
        busy: goal.busy === undefined ? undefined : (start?.busy ?? goal.busy),
        version: 0,
      }
      const samePlot =
        previous &&
        now.x === previous.x &&
        now.z === previous.z &&
        now.width === previous.width &&
        now.seed === previous.seed
      const sameAppearance =
        samePlot &&
        !unfinished(now, previous) &&
        Object.is(now.change, previous.change) &&
        now.changeMissing === previous.changeMissing
      now.version = sameAppearance ? previous.version : ++this.revision
      if (
        !samePlot ||
        now.busy !== previous.busy ||
        Math.min(now.height, 2) !== Math.min(previous.height, 2)
      )
        changed = true
      this.byId.set(now.id, now)
      if (unfinished(now, goal)) this.pending.push({ now, goal })
      return now
    })
    this.version++
    if (changed) this.busyVersion++
  }
  tick(dt: number, motion: Motion = defaultMotion) {
    if (!this.pending.length) return false
    const k = ease(dt, motion.structure),
      people = ease(dt, motion.crowd)
    let pending = 0
    for (const pair of this.pending) {
      const { now, goal } = pair
      const h = approach(now.height, goal.height, k, 0.001)
      if (h !== now.height) {
        this.version++
        if (h < 2 || now.height < 2) this.busyVersion++
      }
      now.height = h
      if (now.luxury !== undefined && goal.luxury !== undefined)
        now.luxury = approach(now.luxury, goal.luxury, k, 0.001)
      if (now.grade !== undefined && goal.grade !== undefined)
        now.grade = approach(now.grade, goal.grade, k, 0.001)
      if (now.busy !== undefined && goal.busy !== undefined && now.busy !== goal.busy) {
        now.busy = approach(now.busy, goal.busy, people, 0.009)
        this.busyVersion++
      }
      now.version = ++this.revision
      if (unfinished(now, goal)) this.pending[pending++] = pair
    }
    this.pending.length = pending
    return pending > 0
  }
}
