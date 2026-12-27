import type { ShapeBuilder } from './industryShapes'

// All studies use the same plot scales, palette and ordering for detached wings.
export function siteParts(b: ShapeBuilder, glazing: typeof import('./companyShapes').glazing) {
  const { volume: part, simple, surfaces: s, rail, metal, taper, flare, belt } = b
  const ivory = { skin: s.enamel, color: b.pearl }
  const stone = { ...metal, color: b.dark }
  const amber = { ...metal, color: b.bronze }
  const planted = { skin: s.garden, color: b.leaf }
  const clear = { skin: s.atrium, color: b.pearl }
  const glass = { skin: glazing.ribbon }
  const lattice = { skin: glazing.lattice }
  const signs = [-1, 1]
  const at = (x: number, z = 0, tier = 1) => ({
    x,
    z,
    wing: simple ? undefined : ([tier, x, z] as const),
  })
  return {
    part,
    simple,
    s,
    rail,
    metal,
    taper,
    flare,
    belt,
    ivory,
    stone,
    amber,
    planted,
    clear,
    glass,
    lattice,
    signs,
    at,
    light: b.light,
  }
}
export type SiteParts = ReturnType<typeof siteParts>
