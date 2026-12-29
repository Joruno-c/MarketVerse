import type { Tower } from './layout'
import type { CityProps } from './City'
import { growthProgress } from './architectureProfile'

// Only the render copy carries fractional stages. Portfolio levels stay
// integral, including when a replay is interrupted or runs backwards.
export type Drawn = Tower & { version: number; constructionStep: number }
export type Motion = { structure: number; crowd: number }
const defaultMotion: Motion = { structure: 0.6, crowd: 2 }
type Pair = { goal: Tower; now: Drawn; targetStep: number }
const remainingHeight = (progress: number) => Math.max(0.001, 1 - progress ** 2)

export function departureTrack({
  departureTrack,
  construction,
}: Pick<CityProps, 'departureTrack' | 'construction'>) {
  return departureTrack ?? (construction ? 'replay' : undefined)
}

// Prices and activity never change topology. All reusable building shells
// use a common rest height so stepping backwards is exactly reversible.
export function modelKey(towers: Tower[]) {
  return JSON.stringify(
    towers.map(
      ({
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
        luxury,
        level,
        siteStudy,
      }) => ({
        id,
        x,
        z,
        symbol,
        sector,
        industry,
        siteStudy: siteStudy || undefined,
        kind,
        market,
        width,
        seed,
        // Replays may supply only the holding level. Use the same rest
        // shell for all stages, even for the original eight-tier ladder.
        luxury: luxury === undefined && level === undefined ? undefined : 0.5,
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
  private lastTweenMs?: number
  private scene?: string
  private track?: string
  leaving: Tower[] = []
  collapse = 1
  private revision = 0
  get appearanceVersion() {
    return this.revision
  }
  version = 0
  busyVersion = 0
  // The batch checks the scene revision before inspecting individual towers.
  private updateAppearance(now: Drawn, height = now.height) {
    if (height !== now.height) {
      this.version++
      if (height < 2 || now.height < 2) this.busyVersion++
      now.height = height
    }
    now.version = ++this.revision
  }
  retarget(scene: string, targets: Tower[], animateNew: boolean, reduced: boolean, track?: string) {
    const same = scene === this.scene
    if (!same || reduced || track !== this.track) this.resetClock()
    this.scene = scene
    const old = same ? new Map(this.byId) : new Map<string, Drawn>()
    this.byId.clear()
    this.pending = []
    let changed = old.size !== targets.length
    this.rows = targets.map((goal) => {
      const previous = old.get(goal.id)
      const start = reduced ? undefined : previous
      const targetStep = growthProgress(goal)
      const now: Drawn = {
        ...goal,
        height: start?.height ?? (same && animateNew && !reduced ? 0.16 : goal.height),
        luxury: goal.luxury === undefined ? undefined : (start?.luxury ?? goal.luxury),
        grade: goal.grade === undefined ? undefined : (start?.grade ?? goal.grade),
        busy: goal.busy === undefined ? undefined : (start?.busy ?? goal.busy),
        version: 0,
        constructionStep: start?.constructionStep ?? targetStep,
      }
      const samePlot =
        previous &&
        now.x === previous.x &&
        now.z === previous.z &&
        now.width === previous.width &&
        now.siteStudy === previous.siteStudy &&
        now.seed === previous.seed
      const sameAppearance =
        samePlot &&
        !unfinished(now, previous) &&
        now.constructionStep === previous.constructionStep &&
        Object.is(now.change, previous.change) &&
        now.changeMissing === previous.changeMissing
      if (sameAppearance) now.version = previous.version
      else this.updateAppearance(now)
      if (
        !samePlot ||
        now.busy !== previous.busy ||
        Math.min(now.height, 2) !== Math.min(previous.height, 2)
      )
        changed = true
      this.byId.set(now.id, now)
      if (unfinished(now, goal) || now.constructionStep !== targetStep)
        this.pending.push({ now, goal, targetStep })
      return now
    })
    const next = reduced ? undefined : track
    if (same && next && next === this.track) this.removeVacant(old)
    else if (this.leaving.length) {
      this.leaving = []
      this.collapse = 1
    }
    this.track = next
    if (!this.pending.length) this.resetClock()
    this.version++
    if (changed) this.busyVersion++
  }
  private removeVacant(old: Map<string, Drawn>) {
    const gone = [...old.values()].filter((t) => !this.byId.has(t.id))
    if (!gone.length && !this.leaving.length) return
    const occupied = new Set(this.rows.map((t) => t.x + ',' + t.z))
    const vacant = (t: Tower) => !this.byId.has(t.id) && !occupied.has(t.x + ',' + t.z)
    const removed = gone.filter(vacant)
    if (removed.length) {
      // Rapid replay can remove another lot while the first is still shrinking.
      const ratio = remainingHeight(this.collapse)
      const prior = this.leaving.filter(vacant).map((t) => ({ ...t, height: t.height * ratio }))
      this.leaving = [...prior, ...removed]
      this.collapse = 0
    } else if (!this.leaving.every(vacant)) {
      // A quote refresh preserves the current animation. Reopening a position cancels its exit.
      this.leaving = this.leaving.filter(vacant)
      if (!this.leaving.length) this.collapse = 1
    }
  }
  advanceDeparture(dt: number) {
    if (this.collapse === 1) return
    this.collapse = Math.min(1, this.collapse + dt * 2.6)
    if (this.collapse === 1) this.leaving = []
  }
  retract(leaving: readonly Tower[], progress: number) {
    // Use the height visible at departure, not the previous animation step.
    const remaining = remainingHeight(progress)
    for (const start of leaving) {
      const now = this.byId.get(start.id)
      const height = start.height * remaining
      if (now && height !== now.height) this.updateAppearance(now, height)
    }
  }
  resetClock() {
    this.lastTweenMs = undefined
  }
  // Price and finish use exponential interpolation. While a tween is visible,
  // one long frame must cover the same distance as several shorter ones.
  // Never charge an idle interval to the first frame of a new target.
  tickForeground(nowMs: number, firstDelta: number, motion?: Motion) {
    const dt =
      this.lastTweenMs === undefined ? firstDelta : Math.max(0, nowMs - this.lastTweenMs) / 1000
    const moving = this.tick(dt, motion)
    this.lastTweenMs = moving ? nowMs : undefined
    return moving
  }
  tick(dt: number, motion: Motion = defaultMotion) {
    if (!this.pending.length) return false
    const k = ease(dt, motion.structure),
      people = ease(dt, motion.crowd)
    let pending = 0
    for (const pair of this.pending) {
      const { now, goal, targetStep } = pair
      if (now.constructionStep !== targetStep)
        now.constructionStep = approach(now.constructionStep, targetStep, k, 0.001)
      const h = approach(now.height, goal.height, k, 0.001)
      if (now.luxury !== undefined && goal.luxury !== undefined)
        now.luxury = approach(now.luxury, goal.luxury, k, 0.001)
      if (now.grade !== undefined && goal.grade !== undefined)
        now.grade = approach(now.grade, goal.grade, k, 0.001)
      if (now.busy !== undefined && goal.busy !== undefined && now.busy !== goal.busy) {
        now.busy = approach(now.busy, goal.busy, people, 0.009)
        this.busyVersion++
      }
      this.updateAppearance(now, h)
      if (unfinished(now, goal) || now.constructionStep !== targetStep)
        this.pending[pending++] = pair
    }
    this.pending.length = pending
    return pending > 0
  }
}
