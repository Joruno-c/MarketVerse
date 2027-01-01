// CPU and scheduling measurements belong only in the opt-in experiment.
// Both arms retain identical prompt and runtime parameters.
import { monitorEventLoopDelay } from 'node:perf_hooks'
import assert from 'node:assert/strict'

export function instrumentReaders(policy) {
  return {
    baseline: (file, signal) => policy.digest(file, signal, 'stream'),
    candidate: (file, signal) => policy.digest(file, signal),
  }
}

export async function measuredCheck(measure, hash, file, signal, record) {
  const histogram = monitorEventLoopDelay({ resolution: 10 })
  histogram.enable()
  try {
    const value = await measure(hash, file, signal)
    assert(/^[0-9a-f]{64}$/.test(value))
    return value
  } finally {
    histogram.disable()
    record({
      samples: histogram.count,
      p95Us: Math.round(histogram.percentile(95) / 1000),
      maxUs: Math.round(histogram.max / 1000),
    })
  }
}
