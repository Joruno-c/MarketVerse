import type { FeedDiagnosticsPayload, FeedUpdate, Quote } from '@marketverse/shared'

export type Diagnostics = Pick<FeedDiagnosticsPayload, 'session' | 'updates' | 'startedAtMs'>
export function readDiagnostics(input: unknown, rows: Quote[]): Diagnostics | undefined {
  const d = input as Diagnostics
  if (
    !d ||
    typeof d.session !== 'string' ||
    !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(d.session) ||
    !Number.isSafeInteger(d.startedAtMs) ||
    d.startedAtMs <= 0 ||
    !Array.isArray(d.updates) ||
    d.updates.length > rows.length
  )
    return
  const seen = new Set<string>()
  const updates: FeedUpdate[] = []
  for (const u of d.updates) {
    const q = rows.find((q) => q.id === u?.id)
    if (
      !q ||
      q.mode !== 'live' ||
      seen.has(q.id) ||
      q.source !== u.source ||
      q.timestamp !== u.timestamp ||
      q.price !== u.price ||
      !Number.isSafeInteger(u.seq) ||
      u.seq < 1 ||
      !Number.isSafeInteger(u.generation) ||
      u.generation < 1 ||
      !Number.isSafeInteger(u.receivedAtMs) ||
      u.receivedAtMs <= 0
    )
      return
    seen.add(q.id)
    const { id, source, price, timestamp, seq, generation, receivedAtMs } = u
    updates.push({ id, source, price, timestamp, seq, generation, receivedAtMs })
  }
  return { session: d.session, startedAtMs: d.startedAtMs, updates }
}

export function p95(values: readonly number[]) {
  return [...values].sort((a, b) => a - b)[Math.ceil(values.length * 0.95) - 1]
}
type Reason = 'expired' | 'mode' | 'hidden' | 'clock'
type Seen = { u: FeedUpdate; height: number; basis: string; skip?: Reason }
export class LatencyWindow {
  private last = new Map<string, Seen>()
  private samples: { ms: number; provider: number }[] = []
  private skipped = {
    duplicate: 0,
    basis: 0,
    mode: 0,
    hidden: 0,
    expired: 0,
    clock: 0,
    merged: 0,
    unchanged: 0,
    negativeProvider: 0,
  }
  apply(u: FeedUpdate, height: number, basis: string, at: number, skip?: Reason) {
    const prior = this.last.get(u.id)
    const same = prior && prior.u.source === u.source && prior.u.generation === u.generation
    if (same && prior.u.seq >= u.seq) {
      this.skipped.duplicate++
      if (prior.u.seq === u.seq && prior.basis !== basis)
        this.last.set(u.id, { u, height, basis, skip })
      return false
    }
    if (same) this.skipped.merged += u.seq - prior.u.seq - 1
    if (this.last.size >= 256 && !prior) this.last.delete(this.last.keys().next().value!)
    const ms = at - u.receivedAtMs
    const provider = u.receivedAtMs - Date.parse(u.timestamp)
    if (provider < 0) this.skipped.negativeProvider++
    if (!Number.isFinite(ms) || ms < 0) skip = 'clock'
    this.last.set(u.id, { u, height, basis, skip })
    if (skip) this.skipped[skip]++
    else if (!same || prior.skip) return false
    else if (prior.basis !== basis) this.skipped.basis++
    else if (prior.u.price === u.price || prior.height === height) this.skipped.unchanged++
    else {
      this.samples.push({ ms, provider })
      if (this.samples.length > 2048) this.samples.shift()
      return true
    }
    return false
  }
  report() {
    // The two clocks can disagree. Keep the local receipt-to-target sample
    // even then. Zero is a valid reading. Never round a negative delta to zero.
    const providers = this.samples
      .map((s) => s.provider)
      .filter((n) => Number.isFinite(n) && n >= 0)
    return {
      ...this.skipped,
      count: this.samples.length,
      p95: p95(this.samples.map((s) => s.ms)),
      provider: p95(providers),
      providerCount: providers.length,
    }
  }
}
