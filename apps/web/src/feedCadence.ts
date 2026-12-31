import type { Quote } from '@marketverse/shared'

export const fastReadMs = 600
export const normalReadMs = 1200
const backgroundMs = 10_000
const burstMs = 3 * normalReadMs

type Seen = { source: string; time: number; until: number }

// One polling loop per market. A quicker next read requires a second,
// newer live quote for the same listing from the same source. Keep no
// history, diagnostic session or server metadata in the ordinary path.
export class StreamActivity {
  private last = new Map<string, Seen>()
  clear() {
    this.last.clear()
  }
  read(rows: readonly Quote[], now: number, duration: number) {
    if (
      !Number.isFinite(duration) ||
      duration < 0 ||
      duration > 250 ||
      !Number.isSafeInteger(now)
    ) {
      this.clear()
      return 0
    }
    const next = new Map<string, Seen>()
    let active = 0
    for (const row of rows) {
      if (row.mode !== 'live' || (row.marketStatus && row.marketStatus !== 'Open')) continue
      const time = Date.parse(row.timestamp)
      // A recently advancing source may lead the local clock slightly.
      // A replay or a future-dated message cannot extend the local window.
      if (!Number.isFinite(time) || time < now - 15000 || time > now + 5000) continue
      const prior = this.last.get(row.id)
      let until = 0
      if (prior && prior.source === row.source) {
        if (time < prior.time) continue
        if (time > prior.time) until = now + burstMs
        else if (prior.until > now && prior.until <= now + burstMs) until = prior.until
      }
      next.set(row.id, { source: row.source, time, until })
      active = Math.max(active, until)
    }
    this.last = next
    return active
  }
}

// Always plan from the last finished request, even through a visibility or
// tab change. A vendor backoff must survive any local change of cadence.
export function nextLocalRead(
  completed: number,
  blockedUntil: number,
  activeThrough: number,
  now: number,
  selected: boolean,
  hidden: boolean,
) {
  const fast = selected && activeThrough > now && activeThrough >= completed + fastReadMs
  const cadence = hidden ? backgroundMs : fast ? fastReadMs : normalReadMs
  return Math.max(blockedUntil, completed + cadence)
}
