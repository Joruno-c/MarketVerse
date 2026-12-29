import { streetArchitecture, type Tower } from '@marketverse/city-engine'
import { useMemo } from 'react'
import { usePrefs } from './state'

// Apply a local display choice after financial and spatial projections. The
// comparison gallery and shared exhibitions each keep their own fixed models.
export function useStreet<T extends Tower>(layout: T[]) {
  const prefer = usePrefs((state) => state.streetSites === true)
  return useMemo(() => streetArchitecture(layout, prefer), [layout, prefer])
}
