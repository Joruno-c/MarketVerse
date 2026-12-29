import { useEffect, useState } from 'react'
import { hasStudyModels, prepareStudyModels } from './studyModels'

// Shared across 2D and WebGL. A late resolution cannot turn the user's
// preference back on or draw a stale company over a more recent selection.
export function useStudyModels(needed: boolean) {
  const [state, set] = useState<'pending' | 'failed' | 'ready'>('pending')
  const ready = !needed || hasStudyModels()
  useEffect(() => {
    if (ready) return
    let current = true
    set('pending')
    void prepareStudyModels().then(
      () => {
        if (current) set('ready')
      },
      () => {
        if (current) set('failed')
      },
    )
    return () => {
      current = false
    }
  }, [ready])
  return ready ? 'ready' : state
}
