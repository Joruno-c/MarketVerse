import type { AsiaSitePlan } from './sites'
import type { SiteParts } from './siteParts'

// Keep each distant massing legible on its own. Within the same group,
// different listings look at the site from different architectural details.
export function asiaSiteShape(plan: AsiaSitePlan, model: SiteParts) {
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
  const drum = { ...ivory, round: true }
  switch (plan) {
    case '601939.SH': {
      part(0, 0.118, 0.902, 0.859, { skin: s.podium, cap: s.garden })
      part(0.118, 0.917, 0.779, 0.627, { ...lattice, cap: s.solar })
      for (const side of signs) {
        const corner = at(side * 0.326, -0.047)
        part(0.133, 1, 0.161, 0.635, { ...corner, skin: 1, cap: s.vent })
        if (!simple) {
          for (const f of [0.115, 0.238, 0.389])
            part(0.121, 0.924, 0.018, 0.049, { ...stone, ...at(side * f, 0.314) })
          part(0.241, 0.899, 0.025, 0.61, {
            panel: 'sideBand',
            ...corner,
            ...rail,
            x: side * 0.409,
          })
        }
      }
      part(0.831, 0.981, 0.489, 0.097, { ...at(0, 0.295, 2), skin: s.screen })
      belt(0.823, 0.514, 0.107, { ...at(0, 0.297, 2), ...light })
      break
    }
    case '601328.SH':
    case '3328.HK': {
      const bund = plan === '601328.SH'
      const eave = bund ? 0.682 : 0.518
      const shoulders = bund ? 0.799 : 0.701
      const portico = bund ? 0.318 : 0.51
      part(0, 0.165, 0.963, 0.843, { skin: s.lobby, cap: s.solid })
      part(0.165, eave, 0.93, 0.724, {
        ...glass,
        cap: s.solid,
        profile: bund ? undefined : taper(0.883, 0.793),
      })
      part(eave, 0.898, portico, bund ? 0.572 : 0.461, {
        skin: 0,
        cap: s.vent,
        profile: bund ? undefined : taper(0.62, 0.835),
      })
      part(0.898, 1, bund ? 0.376 : 0.339, bund ? 0.605 : 0.415, {
        ...stone,
        profile: taper(0.058, 0.287),
      })
      for (const side of signs) {
        part(0.153, shoulders, bund ? 0.093 : 0.169, bund ? 0.635 : 0.497, {
          ...at(side * (bund ? 0.377 : 0.336), 0.018),
          ...glass,
          profile: bund ? undefined : taper(0.62, 0.821),
        })
        if (!simple) {
          for (const x of [0.05, 0.153, 0.261]) {
            const high = x < portico * 0.5 ? (bund ? 0.839 : 0.713) : shoulders - 0.042
            part(0.164, high, 0.032, 0.102, { ...rail, ...at(side * x, 0.337) })
          }
          part(0, 0.184, 0.046, 0.112, { ...stone, ...at(side * 0.114, 0.406, 2) })
        }
      }

      belt(eave, 0.959, 0.754, { ...ivory })
      if (!simple) part(0, 0.181, 0.166, 0.05, { ...at(0, 0.418, 2), skin: s.portal })
      break
    }
    case '0998.HK': {
      const diagonal = Math.PI / 4
      // In this view the faceted atrium and its bridging roof are prominent.
      part(0, 0.139, 0.861, 0.858, { skin: s.lobby, cap: s.solid, profile: taper(0.791) })
      part(0.139, 0.728, 0.681, 0.681, { ...lattice, yaw: diagonal, profile: flare(0.778) })
      part(0.728, 1, 0.681, 0.681, {
        ...glass,
        yaw: diagonal,
        profile: taper(0.776),
        cap: s.atrium,
      })
      for (const side of signs) {
        part(0.092, 0.362, 0.206, 0.133, {
          ...at(side * 0.241, 0.331),
          ...ivory,
          profile: taper(0.17),
        })
        if (!simple) {
          for (const z of signs) {
            part(0.19, 0.811, 0.028, 0.026, { ...at(side * 0.192, z * 0.189), ...amber })
          }
          part(0.144, 0.342, 0.036, 0.14, { ...at(side * 0.139, 0.311), ...rail })
        }
      }
      part(0.329, 0.425, 0.588, 0.208, { ...at(0, 0.331), ...metal, profile: taper(0.236) })
      if (!simple) {
        for (const y of [0.56, 0.71, 0.879]) {
          const d = 0.696 - 0.215 * Math.abs(y - 0.728)
          belt(y, d, d, { yaw: diagonal, ...rail })
        }
        part(0.966, 1, 0.41, 0.411, { yaw: diagonal, ...clear })
      }
      break
    }
    case '601998.SH': {
      const x = 0.207
      const angle = 0.393
      const z = -0.071
      const limit = 0.331
      for (const side of signs) {
        const p = { ...at(side * x, z), yaw: -side * angle }
        part(0, 1, 0.328, 0.735, { ...p, ...lattice, cap: s.solar })
        // The two tapering cheeks frame the public entrance with open sky between them.
        part(0, limit, 0.257, 0.19, {
          ...at(0.203 * side, 0.338),
          ...ivory,
          profile: taper(0.145, 0.517),
        })
        if (!simple) {
          part(0.019, limit - 0.024, 0.035, 0.19, { ...at(0.104 * side, 0.339, 2), ...amber })
          for (const q of [-1, 1])
            part(0.044, 0.934, 0.031, 0.039, {
              ...at(
                p.x + Math.cos(p.yaw) * side * 0.142 + Math.sin(p.yaw) * q * 0.273,
                p.z + Math.cos(p.yaw) * q * 0.273 - Math.sin(p.yaw) * side * 0.142,
              ),
              ...rail,
            })
        }
      }
      part(limit - 0.028, limit + 0.026, 0.596, 0.445, { ...at(0, 0.272, 2), ...metal })
      part(0.849, 1, 0.374, 0.374, {
        ...at(0, -0.059, 2),
        ...clear,
        yaw: Math.PI / 4,
        cap: s.atrium,
      })
      if (!simple)
        for (const f of [0.38, 0.54, 0.7])
          belt(f, 0.297, 0.297, { ...at(0, 0.052), yaw: Math.PI / 4, ...light })
      break
    }
    case '600000.SH': {
      part(0, 0.106, 0.982, 0.846, { ...stone })
      part(0.106, 0.509, 0.946, 0.663, { skin: 0, cap: s.solid })
      part(0.509, 0.574, 0.988, 0.807, { ...ivory, cap: s.vent })
      part(0.574, 0.739, 0.481, 0.481, { skin: 1, round: true })
      part(0.739, 0.933, 0.511, 0.511, { round: true, skin: s.vault, profile: taper(0.566) })
      part(0.933, 1, 0.172, 0.172, { ...drum, profile: taper(0.421) })
      if (!simple) {
        for (const side of signs) {
          for (const x of [0.058, 0.178, 0.298]) {
            const point = at(side * x, 0.375)
            part(0.108, 0.513, 0.053, 0.053, { ...point, ...drum })
          }
          part(0.128, 0.518, 0.102, 0.09, { ...at(side * 0.405, 0.34), ...rail })
        }
        belt(0.743, 0.527, 0.527, { ...drum })
        belt(0.611, 0.503, 0.503, { round: true, ...amber })
      }
      break
    }
    case '600048.SH': {
      part(0, 0.118, 0.927, 0.917, { skin: s.lobby, cap: s.courtyard })
      part(0.118, 1, 0.346, 0.866, { ...at(-0.288), skin: 1, cap: s.solid })
      part(0.118, 1, 0.566, 0.33, { ...at(0.165, -0.267), skin: 0, cap: s.solid })
      part(0.776, 1, 0.948, 0.128, { ...at(0.033, 0.04, 2), yaw: Math.PI / 4, ...lattice })
      const lantern = { ...at(0.125, 0.154, 2), yaw: Math.PI / 4 }
      part(0.286, 0.73, 0.395, 0.391, {
        ...lantern,
        ...lattice,
        cap: s.atrium,
        profile: flare(0.752),
      })
      part(0.712, 0.796, 0.223, 0.223, { ...lantern, ...amber })
      if (!simple) {
        for (const i of signs) {
          for (const j of signs)
            part(0.553, 0.876, 0.015, 0.015, {
              ...at(0.14 + 0.116 * i, 0.15 + 0.108 * j, 2),
              ...amber,
            })
        }
        for (const level of [0.332, 0.429, 0.576, 0.685]) {
          const w = 0.314 + level * 0.106
          belt(level, w, w, { ...lantern, ...amber })
        }
      }
      break
    }
    case '600009.SH': {
      part(0, 0.166, 0.919, 0.73, { skin: s.lobby })
      part(0.166, 0.429, 0.389, 0.938, { ...glass, cap: s.solar })
      for (const side of signs) {
        const base = at(0.244 * side)
        part(0.164, 0.684, 0.369, 0.686, { ...base, ...lattice, profile: flare(0.626) })
        part(0.682, 1, 0.293, 0.738, {
          ...at(side * 0.339, 0, 2),
          ...ivory,
          profile: taper(0.169, 0.922),
        })
        if (!simple) {
          for (const z of [-0.208, 0, 0.208]) {
            part(0.292, 0.694, 0.035, 0.053, { ...at(side * 0.421, z), ...rail })
          }
          for (const z of [-0.18, 0.18]) {
            part(0.127, 0.205, 0.309, 0.107, { ...at(side * 0.342, z, 2), ...clear })
          }
        }
      }
      if (!simple)
        part(0.627, 0.728, 0.641, 0.744, { ...at(0, 0, 2), ...ivory, profile: taper(0.888, 0.93) })
      break
    }
    case '601628.SH': {
      part(0, 0.088, 0.885, 0.837, { ...clear })
      part(0.088, 0.95, 0.592, 0.721, { ...glass })
      for (const side of signs) {
        const z = 0.018 * side
        part(0.08, 0.97, 0.08, 0.769, { ...at(0.36 * side, z), ...lattice, cap: s.edge })
        if (!simple) {
          for (let i = -1.5; i <= 1.5; i++)
            part(0.147, 0.94, 0.021, 0.044, {
              ...at(0.318 * side, i * 0.174 + z),
              ...rail,
              yaw: 0.28,
            })
          part(0.147, 0.932, 0.049, 0.051, { ...at(side * 0.354, 0.391), ...ivory })
        }
      }
      part(0.95, 1, 0.814, 0.805, { ...at(0, 0, 2), ...metal, cap: s.solar })
      belt(0.962, 0.837, 0.821, { ...at(0, 0, 2), ...light })
      break
    }
    case '0883.HK': {
      part(0, 0.152, 0.962, 0.901, { skin: s.basin, cap: s.garden })
      for (const side of signs) {
        const wall = { ...at(0.173 * side, -0.014), yaw: side * 0.526 }
        part(0.152, 0.911, 0.253, 0.833, {
          ...wall,
          ...glass,
          profile: flare(0.78, 0.931),
          cap: s.garden,
        })
        if (!simple) {
          for (const y of [0.313, 0.536, 0.759]) belt(y, 0.257, 0.838, { ...wall, ...rail })
          part(0.152, 0.291, 0.057, 0.046, { ...at(0.17 * side, 0.407), ...ivory })
        }
      }
      part(0.152, 0.921, 0.816, 0.251, { ...at(0, -0.274), ...lattice, profile: flare(0.91) })
      part(0.152, 0.89, 0.282, 0.465, { ...at(-0.006, -0.04), ...clear, round: true })
      part(0.89, 1, 0.493, 0.531, {
        ...at(0, -0.048, 2),
        ...clear,
        profile: taper(0.521, 0.808),
        cap: s.atrium,
      })
      if (!simple) part(0.282, 0.304, 0.46, 0.175, { ...at(0, 0.399, 2), ...ivory })
      break
    }
    case '1299.HK': {
      part(0, 0.124, 0.964, 0.852, { ...stone, cap: s.garden })
      part(0.124, 0.245, 0.838, 0.765, { x: -0.041, ...glass, cap: s.garden })
      part(0.245, 0.828, 0.81, 0.711, {
        x: -0.051,
        ...glass,
        round: true,
        profile: flare(0.902, 0.87),
      })
      part(0.828, 0.958, 0.81, 0.711, { x: -0.051, skin: 1, round: true, profile: taper(0.934) })
      part(0.958, 1, 0.756, 0.661, { x: -0.051, ...drum, cap: s.solar })
      if (!simple) {
        for (const n of [0, 1, 2, 3, 4, 5]) {
          belt(0.296 + n * 0.106, 0.77 + n * 0.01, 0.676 + n * 0.008, {
            x: -0.051,
            round: true,
            ...ivory,
          })
        }
        part(0.862, 0.925, 0.088, 0.218, {
          ...at(0.328, 0.047, 2),
          skin: s.enamel,
          color: { r: 0.88, g: 0.108, b: 0.147 },
        })
      }
      break
    }
    case '0016.HK': {
      part(0, 0.149, 0.948, 0.769, { ...at(0, -0.075), ...lattice, profile: taper(0.808, 0.923) })
      part(0.039, 0.135, 0.529, 0.355, { ...at(0, 0.307), ...clear, profile: taper(0.724, 0.875) })
      part(0.149, 0.819, 0.766, 0.708, { ...at(0, -0.075), ...glass, profile: taper(0.825) })
      part(0.819, 0.889, 0.651, 0.595, { ...at(0, -0.075), skin: 2, cap: s.edge })
      part(0.889, 1, 0.637, 0.582, {
        ...at(0, -0.075),
        ...lattice,
        profile: taper(0.923),
        cap: s.solar,
      })
      if (!simple) {
        for (const side of signs) {
          for (const z of [-1, 1]) {
            const point = at(side * 0.309, z * 0.286 - 0.075)
            part(0.151, 0.864, 0.085, 0.083, { ...point, ...metal, profile: taper(0.572) })
            part(0.861, 1, 0.061, 0.054, { ...point, ...rail, profile: taper(0.756) })
          }
          part(0.154, 0.991, 0.036, 0.044, {
            ...at(side * 0.322, -0.075),
            ...rail,
            profile: taper(0.757),
          })
        }
        belt(0.842, 0.656, 0.611, { ...at(0, -0.075), ...light })
        belt(0.886, 0.651, 0.6, { ...at(0, -0.075), ...rail })
      }
      break
    }
    case '1109.HK': {
      part(0, 0.083, 0.882, 0.882, { ...clear, round: true, profile: taper(0.905) })
      part(0.083, 0.252, 0.809, 0.809, { round: true, skin: 1, profile: flare(0.969) })
      part(0.252, 0.695, 0.809, 0.809, { round: true, ...glass, profile: taper(0.83) })
      part(0.695, 0.898, 0.672, 0.672, { ...lattice, round: true, profile: taper(0.552) })
      part(0.898, 1, 0.372, 0.372, {
        ...at(0, 0, 2),
        round: true,
        ...lattice,
        profile: taper(0.026),
      })
      if (!simple) {
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3
          part(0.095, 0.495, 0.031, 0.032, {
            ...at(0.384 * Math.cos(a), 0.384 * Math.sin(a)),
            ...ivory,
            profile: taper(0.4),
          })
          part(0.809, 0.901, 0.033, 0.035, {
            ...at(0.169 * Math.cos(a), 0.169 * Math.sin(a)),
            ...rail,
            profile: taper(0.12),
          })
        }
        belt(0.694, 0.677, 0.677, { ...rail, round: true })
      }
      break
    }
    case '0945.HK': {
      part(0, 0.122, 0.979, 0.891, { skin: s.podium, cap: s.garden })
      for (const side of signs) {
        const high = side < 0 ? 0.817 : 1
        const point = at(side * 0.242, side * 0.128)
        part(0.122, high - 0.07, 0.405, 0.613, { ...point, ...lattice })
        part(high - 0.07, high, 0.384, 0.577, { ...point, skin: 1, cap: s.solar })
        if (!simple) {
          for (const x of [-0.168, 0.168])
            part(0.118, high - 0.027, 0.026, 0.618, { ...point, ...rail, x: point.x + x })
          belt(high - 0.086, 0.421, 0.629, { ...point, ...light })
          part(0.129, 0.721, 0.151, 0.051, { ...at(side * 0.242, side * 0.128 + 0.301), ...glass })
        }
      }
      break
    }
    case '1972.HK': {
      part(0, 0.092, 0.931, 0.922, { ...planted, cap: s.garden })
      part(0.092, 1, 0.526, 0.69, { ...at(-0.163, -0.089), ...glass, cap: s.garden })
      part(0.092, 0.586, 0.261, 0.397, { ...at(0.318, 0.114), skin: 2, cap: s.solar })
      const walk = at(0.08, 0.299, 2)
      part(0.246, 0.35, 0.704, 0.127, { ...walk, ...clear })
      part(0.246, 0.35, 0.142, 0.287, { ...at(-0.284, 0.246, 2), ...clear })
      if (!simple) {
        part(0.34, 0.37, 0.746, 0.151, { ...walk, ...ivory })
        for (const x of [-0.268, 0.034, 0.349]) {
          part(0.092, 0.249, 0.025, 0.028, { ...at(x, 0.294), ...amber })
          part(0.106, 0.143, 0.137, 0.142, { ...at(x, 0.319), ...planted, round: true })
        }
        for (const y of [0.228, 0.487, 0.751, 0.93])
          belt(y, 0.551, 0.709, { ...at(-0.163, -0.089), ...rail })
      }
      break
    }
    case '0012.HK': {
      part(0, 0.179, 0.427, 0.467, { ...drum, profile: flare(0.722, 0.655) })
      part(0.179, 0.412, 0.803, 0.686, { round: true, ...glass, profile: flare(0.551, 0.686) })
      part(0.412, 0.747, 0.803, 0.686, { round: true, ...lattice, profile: taper(0.923, 0.955) })
      part(0.747, 0.912, 0.757, 0.669, { round: true, skin: 1, profile: taper(0.748, 0.841) })
      part(0.868, 1, 0.591, 0.607, {
        ...at(0, 0, 2),
        round: true,
        ...clear,
        profile: taper(0.519),
        cap: s.atrium,
      })
      if (!simple) {
        for (let i = 0; i < 4; i++) {
          const a = (i * 2 * Math.PI) / 4
          const bud = { ...at(Math.cos(a) * 0.213, Math.sin(a) * 0.168), yaw: a, round: true }
          const peak = 0.457 + i * 0.051
          part(0.254, peak, 0.446, 0.37, { ...bud, ...glass, profile: flare(0.274, 0.54) })
          part(peak, 0.904, 0.446, 0.37, { ...bud, ...glass, profile: taper(0.405, 0.493) })
          belt(peak, 0.451, 0.382, { ...bud, ...rail })
        }
      }
      break
    }
    case '0027.HK': {
      part(0, 0.21, 0.971, 0.835, { skin: s.podium, cap: s.solar })
      part(0.201, 0.414, 0.786, 0.604, { ...at(0, 0.164), ...glass, round: true, cap: s.solid })
      for (const side of signs) {
        const wing = at(side * 0.298, -0.12)
        part(0.21, 0.923, 0.324, 0.533, { ...wing, skin: 0 })
        part(0.923, 1, 0.333, 0.556, {
          ...wing,
          ...amber,
          profile: taper(0.782, 0.924),
          cap: s.vent,
        })
        if (!simple) {
          for (const dx of [-0.122, 0.122]) {
            part(0.215, 0.944, 0.034, 0.546, { ...wing, ...amber, x: wing.x + dx })
          }
          part(0.298, 0.43, 0.078, 0.286, { ...at(0.318 * side, 0.264), ...amber })
          belt(0.859, 0.345, 0.544, { ...wing, ...light })
        }
      }
      if (!simple) belt(0.398, 0.801, 0.613, { ...at(0, 0.164), ...amber, round: true })
      break
    }
    default:
      plan satisfies never
  }
}
