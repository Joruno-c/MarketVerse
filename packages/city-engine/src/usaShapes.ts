import type { UsaStudiesPlan } from './secondSites'
import type { SiteParts } from './siteParts'

// The plots deliberately vary both in plan and elevation. Polished materials
// are decoration. Each wing or forecourt also survives in the distant model.
export function usaShape(plan: UsaStudiesPlan, model: SiteParts) {
  const {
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
    light,
  } = model
  const rim = { round: true, ring: true as const }
  const brick = { skin: s.enamel, color: { r: 0.673, g: 0.307, b: 0.182 } }
  const sand = { skin: s.enamel, color: { r: 0.796, g: 0.63, b: 0.407 } }
  const red = { skin: s.enamel, color: { r: 0.83, g: 0.065, b: 0.052 } }
  switch (plan) {
    case 'ANT': {
      const high = at(-0.159, -0.031)
      part(0, 0.938, 0.508, 0.617, { ...high, ...glass })
      part(0.938, 1, 0.463, 0.529, { ...high, ...rail, cap: s.vent })
      part(0, 0.214, 0.271, 0.553, { ...at(0.288, 0.095), ...brick, cap: s.solid })
      part(0.214, 0.275, 0.287, 0.573, {
        ...at(0.288, 0.095),
        ...sand,
        profile: taper(0.693, 0.972),
      })
      for (const y of [0.161, 0.327, 0.493, 0.659, 0.825, 0.936])
        belt(y, 0.528, 0.636, { ...high, ...ivory })
      if (!simple) {
        part(0, 0.062, 0.245, 0.103, { ...at(-0.159, 0.312, 2), skin: s.lobby, cap: s.solid })
        for (const x of [0.211, 0.29, 0.369])
          part(0.031, 0.186, 0.042, 0.02, { ...at(x, 0.377, 2), ...glass })
      }
      return
    }
    case 'JNJ': {
      const tower = at(0.083, -0.23)
      part(0, 0.92, 0.532, 0.296, { ...tower, ...glass })
      part(0.92, 1, 0.545, 0.309, { ...tower, ...ivory })
      for (let k = 0; k < 4; k++) {
        const side = at((k - 1.5) * 0.205, 0.164, 2)
        const yaw = ((k % 2 ? -1 : 1) * Math.PI) / 5
        part(0, 0.204, 0.348, 0.185, { ...side, yaw, ...clear, cap: s.solid })
        belt(0.121, 0.374, 0.213, { ...side, yaw, ...ivory })
      }
      if (!simple) {
        for (const sign of signs)
          part(0.011, 0.926, 0.054, 0.318, {
            panel: 'sideBand',
            ...tower,
            ...ivory,
            x: 0.083 + sign * 0.253,
          })
        part(0, 0.032, 0.856, 0.109, { ...at(0, 0.386, 3), ...planted })
        belt(0.886, 0.552, 0.324, { ...tower, ...rail })
      }
      return
    }
    case 'ABBV': {
      const hall = at(0, 0, 2)
      for (const sign of signs) {
        const off = at(sign * 0.311, -0.063 * sign)
        part(0, 0.926, 0.271, 0.573, { ...off, ...lattice, cap: s.solid })
        part(0.926, 1, 0.183, 0.438, { ...off, ...metal, cap: s.vent })
        for (const y of [0.221, 0.566, 0.829]) belt(y, 0.302, 0.585, { ...off, ...ivory })
      }
      part(0.018, 0.761, 0.372, 0.426, { ...hall, ...clear, cap: s.solid })
      part(0, 0.058, 0.464, 0.178, { ...at(0, 0.299, 3), ...ivory })
      return
    }
    case 'ASML': {
      part(0, 0.334, 0.712, 0.438, { ...clear, cap: s.solid })
      part(0.334, 0.655, 0.887, 0.521, { ...glass, cap: s.solid })
      part(0.655, 1, 0.843, 0.56, { ...lattice, cap: s.solar })
      for (const sign of signs) {
        const off = at(0.357 * sign)
        part(0, 0.338, 0.139, 0.559, { ...off, ...stone, profile: flare(0.785, 0.99) })
        if (!simple) part(0.345, 0.938, 0.032, 0.572, { ...off, ...ivory })
      }
      for (const i of [1, 2, 4, 5, 7, 8])
        belt(
          i / 9,
          i < 3 ? 0.731 : i < 6 ? 0.913 : 0.866,
          i < 3 ? 0.459 : i < 6 ? 0.54 : 0.578,
          rail,
        )
      return
    }
    case 'CSCO': {
      for (let i = 0; i < 3; i++) {
        const wing = at((i - 1) * 0.111, -0.072 * (i - 1))
        part(i / 3, (i + 1) / 3, 0.667, 0.476, { ...wing, ...glass, cap: s.solid })
        belt((i + 0.747) / 3, 0.679, 0.512, { ...wing, ...rail })
        if (!simple) part((i + 0.053) / 3, (i + 0.27) / 3, 0.211, 0.491, { ...wing, ...ivory })
      }
      part(0, 0.999, 0.073, 0.171, { ...at(0.089, 0.24, 2), ...light })
      part(0, 0.114, 0.459, 0.148, { ...at(0.048, 0.334, 3), skin: s.lobby })
      return
    }
    case 'COST': {
      part(0, 0.152, 0.873, 0.857, stone)
      for (const sign of signs) {
        const wing = at(0.224 * sign, -0.145)
        part(0.152, 1, 0.387, 0.541, { ...wing, ...glass, cap: s.solar })
        for (const y of [0.41, 0.693, 0.935]) belt(y, 0.414, 0.569, { ...wing, ...ivory })
      }
      part(0.152, 0.335, 0.487, 0.217, { ...at(0, 0.324), skin: s.vent, cap: s.solid })
      part(0.256, 0.329, 0.151, 0.265, { ...at(0.19, 0.161, 2), ...clear, cap: s.solid })
      if (!simple) part(0.152, 0.622, 0.055, 0.349, { ...at(0, -0.14), ...ivory })
      return
    }
    case 'PLTR': {
      const block = at(-0.076, -0.091)
      part(0, 0.896, 0.533, 0.56, { ...block, ...metal })
      part(0.896, 1, 0.442, 0.471, { ...block, ...glass, cap: s.garden })
      part(0, 0.507, 0.671, 0.192, { ...at(-0.086, 0.28, 2), ...sand, cap: s.garden })
      part(0, 0.648, 0.229, 0.694, { ...at(0.299, -0.026, 2), ...sand, cap: s.solid })
      if (!simple) {
        for (const y of [0.135, 0.273, 0.411]) {
          part(y, y + 0.065, 0.678, 0.217, { ...at(-0.086, 0.28, 2), ...glass })
          part(y, y + 0.065, 0.245, 0.71, { ...at(0.299, -0.026, 2), ...lattice })
        }
        for (const y of [0.676, 0.847]) belt(y, 0.544, 0.579, { ...block, ...ivory })
        part(0.04, 0.247, 0.113, 0.095, { ...at(0.299, 0.348, 3), skin: s.lobby })
      }
      return
    }
    case 'KO': {
      // Keep the red bottle visible through the open ice-block frame.
      part(0, 0.235, 0.826, 0.72, { ...glass, cap: s.solid })
      for (const sign of signs) {
        const pillar = at(sign * 0.309, -0.076)
        // Terminate at the soffit. A full-height pier shares three faces
        // with the white canopy and flickers as the street camera moves.
        part(0.235, 0.922, 0.098, 0.212, { ...pillar, ...clear })
        if (!simple) {
          const outside = at(0.318 * sign, 0.186)
          part(0.235, 0.922, 0.047, 0.093, { ...outside, ...glass })
          part(0.235, 0.922, 0.047, 0.093, { ...at(0.318 * sign, -0.241), ...glass })
          belt(0.736, 0.116, 0.254, { ...pillar, ...rail })
        }
      }
      part(0.922, 1, 0.716, 0.551, { ...at(0, -0.032, 2), ...ivory })
      const bottle = { ...at(0, 0.042), round: true }
      part(0.311, 0.634, 0.284, 0.284, { ...bottle, ...red, profile: taper(0.879) })
      part(0.634, simple ? 0.922 : 0.858, 0.251, 0.251, {
        ...bottle,
        ...red,
        profile: taper(0.415),
      })
      if (!simple) {
        part(0.424, 0.526, 0.289, 0.289, { ...bottle, ...ivory, profile: taper(0.98) })
        part(0.858, 0.922, 0.11, 0.11, { ...bottle, ...rail })
        belt(0.251, 0.748, 0.62, light)
      }
      return
    }
    case 'CVX': {
      const tower = at(-0.2, -0.162)
      part(0, 0.954, 0.432, 0.47, { ...tower, ...glass })
      part(0.954, 1, 0.437, 0.477, { ...tower, ...rail, profile: taper(0.87) })
      part(0, 0.372, 0.276, 0.336, { ...at(0.285, -0.151), ...lattice, cap: s.solid })
      part(0, 0.192, 0.218, 0.217, { ...at(0.328, 0.302), ...metal, cap: s.vent })
      part(0.101, 0.161, 0.593, 0.52, { ...at(0.036, 0.18, 2), ...rim, ...clear, cap: s.solid })
      if (!simple) {
        for (const sign of signs)
          part(0.018, 0.919, 0.031, 0.487, { ...tower, ...ivory, x: -0.2 + 0.163 * sign })
        for (const y of [0.199, 0.477, 0.755, 0.926]) belt(y, 0.446, 0.49, { ...tower, ...rail })
        part(0, 0.049, 0.28, 0.237, { ...at(0.034, 0.18), round: true, ...planted })
      }
      return
    }
    case 'PANW': {
      for (const sign of signs) {
        const wing = at(sign * 0.299, 0)
        part(0, 1, 0.31, 0.799, { ...wing, ...glass, cap: s.garden })
        if (!simple) {
          part(0.089, 0.963, 0.106, 0.809, { ...wing, ...lattice })
          for (const y of [0.295, 0.57, 0.852]) belt(y, 0.336, 0.815, { ...wing, ...metal })
        }
      }
      part(0, 0.146, 0.285, 0.31, { ...at(0, -0.178, 2), skin: s.lobby })
      part(0.146, 0.293, 0.297, 0.698, { ...at(0, 0.013, 2), ...clear, cap: s.solid })
      part(0, 0.037, 0.251, 0.276, { ...at(0.001, 0.216), ...planted })
      return
    }

    case 'GE': {
      part(0, 0.142, 0.89, 0.865, { ...stone, cap: s.solid })
      for (const sign of signs) {
        const off = at(sign * 0.313, 0.069)
        part(0.142, 0.917, 0.129, 0.296, { ...off, ...metal, profile: taper(0.647, 0.82) })
        if (!simple) {
          part(0.142, 0.79, 0.057, 0.307, { ...off, ...lattice })
          belt(0.301, 0.145, 0.297, { ...off, ...amber })
        }
      }
      part(0.776, 0.944, 0.696, 0.696, { ...at(0, 0.069, 2), ...rim, ...glass, cap: s.solid })
      part(0.944, 1, 0.62, 0.62, { ...at(0, 0.069, 2), ...rim, ...rail })
      part(0.142, 0.241, 0.326, 0.318, { ...at(0, 0.069), skin: s.vent, round: true })
      return
    }
    case 'MRK': {
      const blue = { skin: s.solar, color: { r: 0.103, g: 0.221, b: 0.31 } }
      for (let i = 0; i < 3; i++) {
        const deck = at((i - 1) * 0.274, 0)
        const top = 0.534 + 0.233 * i
        part(0, simple ? top : top - 0.022, 0.262, 0.756, {
          panel: 'frontBand',
          ...deck,
          ...(i === 1 ? glass : ivory),
          cap: s.solid,
        })
        if (!simple) {
          for (const sign of signs)
            part(top - 0.022, top, 0.226, 0.288, { ...deck, z: 0.171 * sign, ...blue })
          belt(top * 0.843, 0.28, 0.772, { ...deck, ...metal })
          if (i !== 1) part(0.068, top * 0.782, 0.278, 0.341, { ...deck, ...glass })
        }
      }
      part(0, 0.209, 0.573, 0.085, { ...at(0.129, 0.419, 2), ...clear, cap: s.solid })
      return
    }
    case 'UNH': {
      part(0, 0.915, 0.496, 0.314, { ...at(0, -0.233), ...glass, profile: flare(0.87, 0.896) })
      part(0.915, 1, 0.501, 0.326, { ...at(0, -0.233), ...lattice, cap: s.solid })
      for (const sign of signs) {
        const off = { ...at(0.269 * sign, 0.139), yaw: -0.453 * sign }
        part(0, 0.532, 0.257, 0.469, { ...off, ...glass, cap: s.garden })
        belt(0.232, 0.277, 0.49, { ...off, ...ivory })
        belt(0.488, 0.287, 0.481, { ...off, ...rail })
      }
      part(0, 0.061, 0.261, 0.26, { ...at(0, 0.285), round: true, ...planted })
      if (!simple) {
        for (const y of [0.253, 0.427, 0.601, 0.775])
          belt(y, 0.502, 0.328, { ...at(0, -0.233), ...ivory })
        part(0, 0.141, 0.296, 0.153, { ...at(0, -0.038, 2), ...clear, cap: s.solid })
      }
      return
    }
    case 'PM': {
      for (const k of [-1, 0, 1]) {
        const slab = at(k * 0.273, k * 0.042)
        part(0, 0.881, 0.191, 0.643, { ...slab, ...glass })
        belt(0.09, 0.207, 0.659, { ...slab, ...metal })
        if (!simple) part(0.143, 0.789, 0.043, 0.658, { ...slab, ...lattice })
      }
      part(0.881, 1, 0.853, 0.837, { ...at(0, 0, 2), ...clear, cap: s.solid })
      if (!simple) {
        for (const sign of signs)
          part(0.273, 0.413, 0.09, 0.419, { ...at(0.136 * sign), ...clear, cap: s.vent })
        for (const side of signs)
          part(0.015, 0.88, 0.082, 0.417, {
            ...at(0.376 * side, 0),
            ...ivory,
            profile: flare(0.555, 0.738),
          })
      }
      return
    }
    case 'AZN': {
      // Three strips around an open court. Keeping the serrated skylights
      // inside each strip leaves the centre open at all yaw angles.
      for (let i = 0; i < 3; i++) {
        const yaw = (2 * Math.PI * i) / 3
        const cx = Math.sin(yaw) * 0.176,
          cz = Math.cos(yaw) * 0.176
        const side = { ...at(cx, cz), yaw }
        part(0, 0.157, 0.516, 0.194, { ...side, ...stone })
        part(0.157, simple ? 1 : 0.867, 0.748, 0.248, { ...side, ...glass })
        if (!simple) {
          belt(0.521, 0.765, 0.265, { ...side, ...ivory })
          for (const shift of [-0.229, 0, 0.229]) {
            part(0.867, 1, 0.227, 0.228, {
              ...side,
              x: cx + Math.cos(yaw) * shift,
              z: cz - Math.sin(yaw) * shift,
              ...clear,
              profile: taper(0.075, 0.985),
            })
          }
        }
      }
      return
    }
    case 'RTX': {
      const office = at(0, -0.128)
      part(0, 1, 0.9, 0.57, { ...office, ...lattice, cap: s.solid })
      for (let i = 1; i < 5; i++) belt(i / 5, 0.923, 0.591, { ...office, ...ivory })
      part(0.239, 0.315, 0.663, 0.292, {
        ...at(-0.045, 0.263, 2),
        ...clear,
        profile: flare(0.859, 0.91),
      })
      for (const x of [-0.314, -0.135, 0.044, 0.223]) {
        const shaft = at(x, 0.344, 3)
        part(0, 0.239, 0.067, 0.067, {
          ...shaft,
          ...rail,
          yaw: Math.PI / 4,
          profile: flare(0.294, 0.934),
        })
        if (!simple) part(0.218, 0.302, 0.113, 0.079, { ...shaft, ...metal, profile: taper(0.518) })
      }
      return
    }
    case 'AMGN': {
      const main = at(-0.107, -0.29)
      part(0, 1, 0.68, 0.276, { ...main, ...glass, cap: s.solid })
      for (const y of [0.172, 0.361, 0.55, 0.739, 0.926])
        belt(y, 0.709, 0.297, { ...main, ...sand })
      part(0, 0.642, 0.219, 0.521, { ...at(-0.327, 0.15), ...ivory, cap: s.garden })
      part(0, 0.337, 0.419, 0.416, { ...at(0.225, 0.02), round: true, ...lattice, cap: s.solid })
      part(0, 0.091, 0.442, 0.217, { ...at(0.056, 0.315), ...metal })
      if (!simple) {
        part(0.091, 0.121, 0.342, 0.187, { ...at(0.059, 0.316, 2), ...planted })
        belt(0.492, 0.242, 0.542, { ...at(-0.327, 0.15), ...rail })
      }
      return
    }
    case 'TMO': {
      const behind = at(0.018, -0.206)
      part(0, 0.837, 0.827, 0.422, { ...behind, ...glass, cap: s.solid })
      part(0.837, 0.983, 0.672, 0.367, { ...behind, ...lattice })
      for (const sign of signs)
        part(0, 1, 0.075, 0.45, { ...at(0.016 + sign * 0.347, -0.203), ...rail })
      part(0, 0.059, 0.704, 0.393, { ...at(-0.035, 0.209, 2), ...rim, ...metal })
      part(0, 0.038, 0.404, 0.213, { ...at(-0.035, 0.209), ...planted, round: true })
      if (!simple) {
        for (const y of [0.216, 0.447, 0.673]) belt(y, 0.845, 0.447, { ...behind, ...rail })
        part(0, 0.177, 0.289, 0.155, { ...at(-0.035, 0.056, 2), ...clear, cap: s.solid })
        part(0.954, 1, 0.782, 0.459, { ...at(0.015, -0.203, 2), ...ivory })
      }
      return
    }
    default:
      plan satisfies never
  }
}
