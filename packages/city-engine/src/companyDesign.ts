import { companyStructure, rankedCompany, type Listing } from './companyStructure'
import { secondSite } from './secondSites'
import { studyLocation } from './sites'
import { stockSection } from './stockThemes'
export { companyPlans, modelTitle, streetArchitecture, type CompanyPlan } from './companyStructure'

export type CompanyDesign = Readonly<{
  title: string
  inspiration: string
  bespoke: boolean
  site?: string
  section?: string
}>

// Keep reference text out of both renderers. Full copy is used by the
// architecture tab, the catalogue and Dottie's building guide.
export function companyPlan(t: Listing) {
  const structure = companyStructure(t)
  if (!structure || 'inspiration' in structure) return structure
  return { ...structure, inspiration: secondSite[structure.plan.alternate][2] }
}

export function companyDesign(t: Listing): CompanyDesign | undefined {
  const design = companyPlan(t)
  if (design) {
    const { title, inspiration, bespoke } = design
    if (typeof design.plan === 'object')
      return { title, inspiration, bespoke, site: secondSite[design.plan.alternate][1] }
    const site = bespoke && rankedCompany(t) ? studyLocation(t.symbol) : undefined
    if (site) return { title, inspiration, bespoke, site }
    if (design.theme)
      return { title, inspiration, bespoke, section: stockSection(design.theme.name).label }
    return { title, inspiration, bespoke }
  }
}
