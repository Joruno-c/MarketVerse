import type { ShapeBuilder } from './industryShapes'
import type { CompanyPlan } from './companyDesign'
import { glazing } from './companyShapes'
import { studyLocation } from './sites'

// Leave the signature roof open. New work follows existing architecture
// (eaves on the brewery, a cooling manifold on the chip factory). The six
// standard entrance pieces leave a budget of nine custom pieces per site.
export function companyGrowth(plan: CompanyPlan | 'MSFT' | undefined, b: ShapeBuilder) {
  const { volume, surfaces: s, pearl, bronze, dark, leaf, taper } = b
  const silver = { skin: s.enamel, color: pearl }
  const brass = { skin: s.enamel, color: bronze }
  const garden = { skin: s.garden, color: leaf }
  const slate = { skin: s.solid, color: dark }
  const porcelain = { skin: s.enamel, color: { r: 0.924, g: 0.923, b: 0.856 } }
  const red = { skin: s.enamel, color: { r: 0.781, g: 0.15, b: 0.081 } }
  const sides = [-1, 1]
  switch (plan) {
    case 'AAPL': {
      const rim = { ...silver, round: true, ring: true as const }
      volume(0.18, 0.199, 0.741, 0.741, { ...rim, stage: 2 })
      volume(0.719, 0.743, 0.975, 0.975, { ...rim, stage: 4 })
      volume(0.889, 0.901, 1.036, 1.036, { ...rim, wing: [2, 0, 0], stage: 4 })
      for (const i of sides) {
        volume(0.871, 0.917, 0.077, 0.055, { x: i * 0.133, z: 0.128, ...garden, stage: 3 })
        for (const k of sides)
          volume(0, 0.226, 0.095, 0.071, { x: i * 0.254, z: k * 0.242, ...silver, stage: 5 })
      }
      return true
    }
    case 'NVDA':
      volume(0.311, 0.344, 0.913, 0.339, { ...silver, stage: 2 })
      volume(0.762, 0.791, 0.575, 0.474, { ...silver, stage: 3 })
      volume(0.895, 0.928, 0.601, 0.616, { ...brass, stage: 4 })
      for (const i of sides) {
        volume(0.154, 0.704, 0.027, 0.047, { x: i * 0.204, z: 0.374, ...brass, stage: 3 })
        volume(0.154, 0.579, 0.196, 0.13, {
          x: i * 0.283,
          z: -0.395,
          skin: glazing.circuit,
          stage: 5,
        })
      }
      return true
    case '0700.HK':
      for (const i of sides) {
        const x = i * 0.293,
          z = -i * 0.046
        const end = i < 0 ? 1 : 0.846
        volume(0, 0.219, 0.265, 0.117, { x, z: z + 0.368, skin: 1, stage: 2 })
        volume(end - 0.101, end - 0.054, 0.369, 0.775, { x, z, ...brass, stage: 4 })
        volume(0, end - 0.157, 0.101, 0.196, {
          x: i * 0.425,
          z: z - 0.329,
          skin: glazing.ribbon,
          stage: 5,
        })
      }
      volume(0.214, 0.237, 0.239, 0.409, { z: 0.082, ...garden, stage: 3 })
      volume(0.492, 0.514, 0.218, 0.354, { z: -0.098, ...garden, stage: 3 })
      return true
    case '600519.SH':
      volume(0.317, 0.354, 0.984, 0.946, { ...red, stage: 2 })
      volume(0.737, 0.768, 0.783, 0.669, { ...red, stage: 3 })
      volume(0.751, 0.765, 0.793, 0.687, { ...brass, stage: 4 })
      for (const i of sides) {
        // Lifted, outward eave tips on both gables.
        volume(0.348, 0.394, 0.057, 0.935, {
          x: i * 0.465,
          ...slate,
          stage: 4,
          profile: taper(0.364, 0.952),
        })
        volume(0, 0.209, 0.166, 0.422, { x: i * 0.396, ...porcelain, stage: 5 })
        volume(0, 0.234, 0.041, 0.057, { x: i * 0.456, z: 0.186, ...red, stage: 5 })
      }
      return true
    case 'MSFT':
      volume(0.218, 0.247, 1.032, 1.032, { ...silver, stage: 2 })
      for (const i of sides) {
        volume(0.416, 0.469, 0.178, 0.31, { z: i * 0.241, ...garden, stage: 3 })
        volume(0.577, 0.648, 0.201, 0.129, { z: -0.241 + 0.093 * i, ...silver, stage: 4 })
        volume(0.253, 0.511, 0.202, 0.148, { x: i * 0.236, z: 0.424, skin: 1, stage: 5 })
      }
      return true
    case 'TSM':
    case 'ASML':
      for (const i of sides) {
        const wafer = plan === 'TSM'
        const x = i * (wafer ? 0.429 : 0.413)
        volume(wafer ? 0.137 : 0.202, 0.341, 0.159, 0.126, { x, ...silver, stage: 2 })
        volume(wafer ? 0.341 : 0.269, 0.465, 0.125, 0.173, { x, ...slate, stage: 3 })
        volume(wafer ? 0.813 : 0.695, wafer ? 0.918 : 0.824, 0.092, 0.089, {
          x: i * (wafer ? 0.387 : 0.331),
          ...brass,
          stage: 4,
        })
        volume(wafer ? 0.137 : 0.202, wafer ? 0.719 : 0.644, 0.095, 0.203, {
          x,
          z: wafer ? 0.19 : -0.286,
          skin: glazing.circuit,
          stage: 5,
        })
      }
      return true
    case '9988.HK':
    case 'BABA':
      for (const i of sides) {
        const x = i * (plan === 'BABA' ? 0.307 : 0.334)
        volume(0, 0.217, 0.211, 0.136, { x, z: 0.421, ...brass, stage: 2 })
        volume(0.824, 0.878, 0.228, 0.136, { x, z: 0.326, ...garden, stage: 3 })
        volume(0.667, 0.691, 0.33, 0.917, { x, ...silver, stage: 4 })
        volume(0, 0.453, 0.118, 0.232, { x: i * 0.437, z: -0.353, skin: 1, stage: 5 })
      }
      return true
    case 'GOOGL':
    case 'GOOG':
    case 'AMZN':
    case 'TSLA':
    case '1211.HK':
    case '002594.SZ': {
      const solar = plan === 'TSLA'
      const spheres = plan === 'AMZN'
      const campus = plan === 'GOOGL' || plan === 'GOOG'
      const base = solar ? 0.411 : spheres ? 0.17 : campus ? 0.32 : 0.244
      volume(base - 0.052, base - 0.018, 1.022, 0.994, { ...silver, stage: 2 })
      for (const i of sides) {
        volume(base, base + 0.043, 0.149, 0.104, { x: i * 0.371, z: 0.413, ...garden, stage: 3 })
        volume(base, base + 0.237, 0.056, 0.148, { x: i * 0.447, z: -0.29, ...silver, stage: 4 })
        volume(base, base + 0.363, 0.191, 0.115, {
          x: i * 0.341,
          z: -0.409,
          skin: glazing.ribbon,
          stage: 5,
        })
      }
      return true
    }
    default:
      if (!plan || (typeof plan === 'string' && !studyLocation(plan))) return false
      // A generic annex can turn an airport, an open courtyard or a five-tower
      // campus into a different site. Add only low forecourt features. Keep
      // the upper floors, skylights and central passage clear at every grade.
      for (const side of sides) {
        const x = side * 0.385,
          z = 0.443
        const bed = { x, z, wing: [1, x, z] as const }
        const post = { ...bed, x: side * 0.459, round: true }
        volume(0, 0.016, 0.196, 0.112, { ...bed, ...slate, stage: 2 })
        volume(0.016, 0.038, 0.127, 0.094, {
          ...bed,
          x: 0.358 * side,
          ...garden,
          profile: taper(0.78, 0.7),
          stage: 3,
        })
        volume(0.016, 0.075, 0.023, 0.023, { ...post, ...brass, stage: 4 })
        volume(0.075, 0.091, 0.06, 0.06, { ...post, skin: s.edge, color: bronze, stage: 5 })
      }
      return true
  }
}
