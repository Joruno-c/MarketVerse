import {
  paintStudy,
  studyDimensions,
  prepareStudyModels,
  seedOf,
  streetArchitecture,
  type Tower,
} from '@marketverse/city-engine'
import type { Quote } from '@marketverse/shared'

export type PracticeIdentity = Pick<
  Quote,
  'id' | 'kind' | 'market' | 'symbol' | 'name' | 'sector' | 'industry'
>

// The same fixed scale as the building study. Price, P&L and volume should
// neither enter this module nor trigger a repaint. The caller staggers the
// four draws to keep the buttons usable as their portraits are loaded.
export async function preparePractice(identity: PracticeIdentity, preferSites: boolean) {
  const [tower] = streetArchitecture<Tower>(
    [
      {
        ...identity,
        seed: seedOf(identity.id),
        x: 0,
        z: 0,
        ...studyDimensions,
        change: 0,
        changeMissing: true,
        activity: 0,
        grade: 0,
        luxury: 0,
        busy: 0,
      },
    ],
    preferSites,
  )
  if (tower.siteStudy) await prepareStudyModels()
  return (canvas: HTMLCanvasElement) => paintStudy(canvas, tower, 0, false, false, false, 'tile')
}
