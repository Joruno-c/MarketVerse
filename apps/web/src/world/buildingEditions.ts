import { companyDesign, type Tower } from '@marketverse/city-engine'

// Keep the tour and the full study on exactly the same listing. A model
// already based on the site is never offered a duplicate "second" edition.
export function buildingEditions(tower: Tower) {
  const street = tower.siteStudy === true
  const original = street ? { ...tower, siteStudy: undefined } : tower
  const base = companyDesign(original)
  const alternate =
    tower.kind === 'stock' && !base?.site ? companyDesign({ ...tower, siteStudy: true }) : undefined
  const choice = !!alternate?.site
  return { street, original, base, alternate, choice }
}
