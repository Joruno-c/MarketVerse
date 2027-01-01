import type { Tower } from './layout'

// Dimensions are in city units. The model viewer and an isolated street
// must show the same proportions, independent of price and market cap.
export const studyDimensions = Object.freeze({ width: 2.7, height: 4.6 })

export function portraitLot(tower: Tower): Tower {
  return { ...tower, x: 0, z: 0, ...studyDimensions }
}
