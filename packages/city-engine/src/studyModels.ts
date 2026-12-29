import type { SecondSitePlan } from './secondSites'
import type { SiteParts } from './siteParts'

// A ticker lookup, a Dottie answer or a label only needs the site directory.
// Keep the alternate geometry out of the initial market and lite renderers.
let draw: typeof import('./secondShapes').secondShape | undefined
let pending: Promise<void> | undefined
export function hasStudyModels() {
  return draw !== undefined
}

export function prepareStudyModels() {
  pending ??= import('./secondShapes').then(
    (module) => {
      draw = module.secondShape
    },
    (error) => {
      pending = undefined
      throw error
    },
  )
  return pending
}

// The render loop is synchronous. It must never enqueue work, store a
// placeholder under a real model's cache key or change a company's identity.
export function drawStudyModel(plan: SecondSitePlan, model: SiteParts) {
  if (!draw) throw Error('实景模型尚未载入')
  draw(plan, model)
}
