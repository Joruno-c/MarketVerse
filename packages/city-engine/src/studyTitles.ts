import { secondSite, type SecondSitePlan } from './secondSites'

// One source for tests, offline demos and Vite builds. Production bundles
// capture only these labels for the folded guide and street renderer.
export const studyTitles = Object.fromEntries(
  Object.entries(secondSite).map(([symbol, [title]]) => [symbol, title]),
) as Record<SecondSitePlan, string>
