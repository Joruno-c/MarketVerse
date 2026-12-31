import type { Diagnostics } from './growth/latency'

// The timestamps below belong to the loopback gateway and the page. Source
// timestamps can be ahead of this machine, and do not measure local activity.
export const fastReadMs = 600
export const normalReadMs = 1200
const backgroundMs = 10_000

// Only a validated update for a displayed live price can enable fast reads.
// Never extend the window simply because the same snapshot was read again.
export function activeUntil(diagnostics: Diagnostics | undefined, now: number, duration: number) {
  if (!diagnostics || !Number.isFinite(duration) || duration < 0 || duration > 250) return 0
  let latest = 0
  for (const { receivedAtMs: at } of diagnostics.updates)
    if (at >= diagnostics.startedAtMs && at <= now && at > latest) latest = at
  return latest && latest + normalReadMs * 3 > now ? latest + normalReadMs * 3 : 0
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
