import type { ViaductStudiesPlan } from './secondSites'
import type { SiteParts } from './siteParts'
export function viaductShape(plan: ViaductStudiesPlan, model: SiteParts) {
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
  const red = { skin: s.enamel, color: { r: 0.739, g: 0.153, b: 0.093 } }
  const sand = { skin: s.enamel, color: { r: 0.672, g: 0.455, b: 0.296 } }
  const blue = { skin: s.enamel, color: { r: 0.076, g: 0.217, b: 0.417 } }
  const pool = { skin: s.enamel, color: { r: 0.136, g: 0.581, b: 0.729 } }
  switch (plan) {
    case 'ACN': {
      const east = at(0.248, -0.052),
        west = at(-0.25, -0.134)
      part(0, 1, 0.29, 0.512, { ...east, ...lattice, cap: s.garden })
      part(0, 0.819, 0.302, 0.453, { ...west, ...glass, cap: s.vent })
      part(0, 0.055, 0.781, 0.159, { ...at(0.01, 0.304), ...pool })
      for (const n of signs) {
        const y = n === 1 ? 0.598 : 0.331,
          z = 0.123 * n - 0.051
        part(y, y + 0.105, 0.245, 0.123, { ...at(0, z, 2), ...clear })
        if (!simple) {
          belt(y, 0.271, 0.145, { ...at(0, z, 2), ...blue })
          for (const x of [-0.075, 0, 0.075])
            part(y + 0.005, y + 0.029, 0.027, 0.034, { ...at(x, z + 0.068, 3), ...light })
        }
      }
      return
    }
    case 'MRVL': {
      const core = at(-0.095, -0.168)
      part(0, 1, 0.456, 0.341, { ...core, ...glass, cap: s.solar })
      part(0.361, 0.453, 0.86, 0.451, { ...at(0, 0.102, 2), ...ivory, cap: s.solar })
      part(0, 0.361, 0.783, 0.315, { ...at(0, 0.126), ...lattice })
      for (const x of [-0.373, -0.187, 0, 0.187, 0.373]) {
        if (simple && Math.abs(x) < 0.3) continue
        part(0, 0.417, 0.049, 0.108, { ...at(x, 0.301, 3), ...blue })
        if (!simple) part(0, 0.061, 0.051, 0.148, { ...at(x, 0.371, 3), ...metal })
      }
      if (!simple) belt(0.733, 0.474, 0.364, { ...core, ...blue })
      return
    }
    case 'CB': {
      const pass = at(-0.084, -0.104)
      part(0, 1, 0.578, 0.578, { ...pass, ...glass, cap: s.edge })
      part(0, 0.933, 0.18, 0.386, { ...at(0.276, -0.193), ...lattice })
      part(0, 0.934, 0.387, 0.17, { ...at(-0.181, 0.264), ...lattice })
      part(0.131, 0.16, 0.558, 0.22, { ...at(0.152, 0.285, 2), ...amber, profile: taper(0.92) })
      if (!simple)
        for (const y of [0.35, 0.671, 0.958]) {
          belt(y, 0.601, 0.606, { ...pass, ...ivory })
          for (const n of signs)
            if (y < 0.95)
              belt(y, n === 1 ? 0.209 : 0.406, n === 1 ? 0.414 : 0.201, {
                ...(n === 1 ? at(0.276, -0.193) : at(-0.181, 0.264)),
                ...ivory,
              })
        }
      return
    }

    case 'IBN': {
      part(0, 0.161, 0.852, 0.701, { ...metal, cap: s.garden })
      for (const dir of signs) {
        const drum = { ...at(dir * 0.217, dir * 0.086), ring: true, round: true } as const
        const top = dir === 1 ? 1 : 0.804
        part(0.161, top, 0.374, 0.438, { ...drum, ...glass, cap: s.edge })
        const y = top * 0.601
        part(y, y + 0.048, 0.419, 0.485, { ...drum, ...planted })
        if (!simple)
          for (const q of [y - 0.016, y + 0.428 * top - 0.06])
            part(q - 0.012, q, 0.396, 0.471, { ...drum, ...ivory })
      }
      if (!simple) part(0.456, 0.523, 0.149, 0.111, { ...at(0, 0, 2), ...clear })
      return
    }
    case 'VRTX': {
      const lab = at(-0.186, -0.139)
      part(0, 0.154, 0.781, 0.732, { ...clear, cap: s.edge })
      part(0.154, 1, 0.358, 0.426, { ...lab, ...lattice, cap: s.clinic })
      for (const n of signs) {
        const y = n === 1 ? 0.618 : 0.301
        const wing = at(0.031, n * 0.126, 2)
        part(y, y + 0.177, 0.781, 0.212, { ...wing, ...glass })
        if (!simple) {
          belt(y, 0.806, 0.236, { ...wing, ...ivory })
          belt(y + 0.173, 0.806, 0.236, { ...wing, ...ivory })
          part(y + 0.023, y + 0.152, 0.387, 0.031, { ...at(0.184, n * 0.126 + 0.108, 3), ...pool })
        }
      }
      part(0.154, 0.795, 0.318, 0.601, { ...at(-0.106, 0.033), ...metal })
      if (!simple)
        part(0.154, 0.281, 0.186, 0.151, { ...at(0.19, -0.158, 2), ...blue, cap: s.vent })
      return
    }
    case 'SMFG': {
      const rear = at(0.021, -0.061)
      part(0, 1, 0.668, 0.517, { ...rear, ...lattice, cap: s.vent })
      part(0, 0.14, 0.815, 0.696, { ...at(0.017, 0.013), ...stone })
      for (let i = 0; i < 5; i++) {
        const y = 0.141 + 0.169 * i
        if (simple && i === 1) continue
        part(y, y + 0.027, 0.695, 0.187, { ...at(0.021, 0.212, 2), ...ivory })
        if (!simple)
          for (const n of signs)
            part(y + 0.026, y + 0.17, 0.037, 0.113, {
              ...at(0.021 + n * 0.329, 0.245, 3),
              ...ivory,
            })
      }
      return
    }
    case 'SPGI': {
      const block = at(0.017, -0.054)
      part(0, 1, 0.498, 0.524, { ...block, ...glass, cap: s.vent })
      part(0, 0.38, 0.739, 0.361, {
        panel: 'frontBand',
        ...at(0.014, -0.168),
        ...metal,
        cap: s.garden,
      })
      part(0, 1, 0.043, 0.088, { ...at(0.227, 0.236, 2), ...ivory })
      for (let i = 0; i < 9; i++) {
        if (simple && i % 4 !== 0) continue
        const long = i % 2 === 0,
          y = 0.11 + 0.099 * i
        part(y, y + 0.017, long ? 0.231 : 0.109, 0.063, {
          ...at(long ? 0.133 : 0.194, 0.274, 3),
          ...(long ? red : ivory),
        })
      }
      return
    }
    case 'PGR': {
      const core = at(0.136, -0.169)
      part(0, 1, 0.451, 0.368, { ...core, ...glass, cap: s.garden })
      part(0, 0.284, 0.813, 0.523, { ...at(0.003, -0.052), ...lattice })
      part(0.284, 0.331, 0.844, 0.616, { ...at(-0.011, -0.036), ...blue, cap: s.solar })
      for (const n of signs) {
        const x = n * 0.113,
          z = 0.331 + n * 0.056,
          h = n === 1 ? 0.536 : 0.429
        const frame = n === 1 ? red : amber
        if (simple) {
          part(0, h, 0.189, 0.04, { ...at(x, z), ...frame })
          continue
        }
        for (const corner of signs)
          part(0, h, 0.04, 0.052, { ...at(x + corner * 0.148, z, 2), ...frame })
        for (const y of [h * 0.29, h - 0.041])
          part(y, y + 0.041, 0.334, 0.055, { ...at(x, z, 2), ...frame })
      }
      return
    }
    case 'SNY': {
      for (const n of signs) {
        const side = at(0.216 * n, -0.066 * n)
        part(0, 0.934, 0.377, 0.501, { ...side, ...glass, cap: s.garden })
        part(0.934, 1, 0.376, 0.054, { ...at(0.216 * n, -0.066 * n - 0.211, 2), ...ivory })
        if (!simple) {
          part(0.934, 0.99, 0.04, 0.455, { ...at(0.378 * n, -0.066 * n + 0.009, 2), ...ivory })
          for (const y of [0.233, 0.466, 0.699]) belt(y, 0.397, 0.526, { ...side, ...ivory })
        }
      }
      part(0.072, 0.921, 0.142, 0.306, { ...clear, cap: s.edge })
      return
    }

    case 'FTNT': {
      part(0, 0.864, 0.723, 0.578, { ...lattice })
      part(0.864, 0.906, 0.788, 0.646, { ...stone })
      for (const x of [-0.242, 0, 0.242]) {
        part(0.906, 1, 0.133, 0.497, { ...at(x), ...clear, profile: taper(0.63, 0.893) })
        if (!simple)
          for (const n of signs)
            part(0.906, 0.997, 0.034, 0.531, { ...at(x + 0.068 * n), ...metal })
      }
      if (!simple) for (const y of [0.24, 0.542, 0.78]) belt(y, 0.746, 0.603, rail)
      return
    }
    case 'SPOT': {
      part(0, 0.94, 0.648, 0.589, { ...glass, cap: s.garden })
      const booth = { ...at(0.028, 0.238, 2), round: true }
      part(0, 0.806, 0.458, 0.416, { ...booth, ...stone })
      part(0.94, 1, 0.662, 0.055, { ...at(0, -0.267), ...rail })
      for (const d of signs) part(0.94, 1, 0.065, 0.527, { ...at(d * 0.299, 0.022), ...rail })
      if (!simple) {
        for (let i = 0; i < 5; i++) {
          const w = 0.478 + 0.029 * (2 - Math.abs(2 - i))
          belt(0.314 + 0.072 * i, w, w - 0.029, { ...booth, ...planted })
        }
        for (const d of signs) part(0.94, 1, 0.167, 0.055, { ...at(0.239 * d, 0.267), ...rail })
        part(0, 0.123, 0.454, 0.379, { ...booth, ...clear })
      }
      return
    }
    case 'UBS': {
      const side = at(0, -0.211)
      part(0, 1, 0.789, 0.161, { ...side, ...sand })
      part(0, 0.811, 0.788, 0.437, { ...at(0, 0.049), ...ivory })
      for (const n of signs) {
        const well = at(0.191 * n, 0.061, 2)
        part(0.811, 0.921, 0.335, 0.363, {
          ...well,
          ...(n === 1 ? planted : clear),
          profile: n === 1 ? undefined : taper(0.63, 0.78),
        })
        if (!simple) {
          for (const k of signs) {
            part(0.811, 0.956, 0.044, 0.411, { ...at(0.191 * n + k * 0.173, 0.062, 2), ...sand })
            part(0.811, 0.956, 0.346, 0.046, { ...at(0.191 * n, 0.061 + 0.178 * k, 2), ...sand })
          }
        }
      }
      part(0, 0.815, 0.776, 0.073, { ...at(0, 0.297, 3), ...lattice })
      if (!simple) belt(0.64, 0.788, 0.12, { ...at(0, 0.297, 3), ...ivory })
      return
    }
    case 'PDD': {
      const pile = at(0.054, -0.072)
      part(0, 0.355, 0.711, 0.636, { ...at(-0.061, 0.017), ...sand, cap: s.vent })
      part(0.355, 0.679, 0.645, 0.518, { ...pile, ...ivory })
      part(0.679, 1, 0.512, 0.513, { ...at(-0.063, -0.129), ...sand })
      part(0.074, 0.125, 0.475, 0.207, { ...at(0.012, 0.334, 2), ...red })
      if (!simple) {
        for (const [y, h, x, z, w, d] of [
          [0, 0.355, -0.061, 0.017, 0.711, 0.636],
          [0.355, 0.679, 0.054, -0.072, 0.645, 0.518],
          [0.679, 1, -0.063, -0.129, 0.512, 0.513],
        ] as const) {
          part(y, h, 0.052, 0.024, { ...at(x, z + d * 0.5 + 0.006, 2), ...red })
          part(y, h, 0.018, 0.056, { ...at(x + w * 0.5 + 0.004, z, 2), ...red })
          belt(y + (h - y) * 0.49, w + 0.034, d + 0.029, { ...at(x, z, 1), ...red })
        }
        part(0.991, 1, 0.517, 0.072, { ...at(-0.063, -0.129, 3), ...red })
      }
      return
    }
    case 'NET': {
      const anchor = at(0.009, -0.131)
      part(0, 0.634, 0.527, 0.502, { ...anchor, ...glass, cap: s.chip })
      const orange = { skin: s.enamel, color: { r: 0.957, g: 0.389, b: 0.074 } }
      for (const i of [-1, 0, 1]) {
        const x = 0.227 * i,
          z = -0.034 - i * 0.033,
          y = i === 0 ? 1 : i === 1 ? 0.856 : 0.812,
          w = i === 0 ? 0.398 : 0.32
        const pos = { ...at(x, z, 2), round: true }
        part(0.52, y - 0.065, w, 0.337, { ...pos, ...orange })
        if (!simple || !i) part(y - 0.065, y, w, 0.337, { ...pos, ...orange, profile: taper(0.56) })
      }
      if (!simple)
        for (const i of [-1, 0, 1]) {
          const yaw = -i * 0.691,
            x = 0.116 * i,
            z = 0.246 - 0.046 * Math.abs(i)
          part(0.054, 0.081, 0.034, 0.369, { ...at(x, z, 2), ...pool, yaw })
          part(0, 0.118, 0.078, 0.078, { ...at(x * 2, z * 2 - 0.067, 3), ...amber, round: true })
        }
      return
    }
    case 'BTI': {
      const axis = { round: true }
      part(0, 0.479, 0.561, 0.561, { ...axis, ...lattice })
      part(0.479, 0.553, 0.47, 0.47, { ...axis, ...stone, profile: flare(0.57) })
      part(0.553, 0.731, 0.687, 0.687, { ...axis, ...metal, profile: flare(0.683) })
      part(0.731, 0.777, 0.69, 0.69, { ...axis, ...glass })
      part(0.777, 0.941, 0.69, 0.69, { ...axis, ...metal, profile: taper(0.681) })
      part(0.941, 1, 0.47, 0.47, { ...axis, ...ivory, profile: taper(0.233) })
      if (!simple) {
        for (const y of [0.12, 0.421, 0.73, 0.776])
          belt(y, y < 0.43 ? 0.58 : 0.709, y < 0.43 ? 0.58 : 0.709, { ...axis, ...amber })
        for (const n of signs)
          part(0, 0.132, 0.171, 0.392, { ...at(n * 0.29), ...rail, cap: s.garden })
      }
      return
    }

    case 'MO': {
      const research = at(-0.194, -0.093),
        parking = at(0.215, 0.093)
      part(0, 1, 0.392, 0.474, { ...research, ...glass, cap: s.clinic })
      part(0, 0.436, 0.311, 0.528, { ...parking, ...stone, cap: s.vent })
      part(0.128, 0.206, 0.157, 0.249, { ...at(0.049, 0.012, 2), ...clear })
      if (!simple) {
        for (let i = 1; i <= 5; i++) belt(i * 0.078, 0.364, 0.591, { ...parking, ...metal })
        for (const d of signs)
          part(0, 0.877, 0.036, 0.088, { ...at(-0.194 + d * 0.148, 0.155, 2), ...ivory })
        part(0, 0.25, 0.351, 0.194, { ...at(-0.186, 0.228, 2), ...clear, cap: s.garden })
      }
      return
    }
    case 'RIO': {
      const mine = { ...at(0, 0.073), round: true, ring: true } as const
      part(0, 0.092, 0.821, 0.683, { ...at(0, 0.073), ...pool, round: true })
      for (let i = 0; i < 3; i++) {
        const span = 0.834 - i * 0.174
        part(0.091, 0.416 - i * 0.11, span, span * 0.846, { ...mine, ...(i === 1 ? amber : sand) })
      }
      const deck = at(-0.216, -0.241, 2)
      part(0, 0.885, 0.122, 0.133, { ...deck, ...ivory, profile: taper(0.62) })
      part(0.885, 1, 0.298, 0.254, { ...deck, ...glass, profile: flare(0.711), cap: s.edge })
      if (!simple) {
        belt(0.882, 0.241, 0.202, { ...deck, ...stone })
        for (const d of signs)
          part(0.302, 0.423, 0.082, 0.077, { ...at(0.302 * d, 0.077, 3), ...stone })
      }
      return
    }
    case 'LOW': {
      const box = at(0.014, -0.061)
      part(0, 1, 0.555, 0.514, { ...box, ...lattice, cap: s.vent })
      for (const n of signs)
        part(0, 1, 0.064, 0.233, { ...at(n * 0.253 + 0.014, 0.19, 2), ...blue })
      for (let i = 0; i < 3; i++) {
        const y = 0.18 + 0.271 * i,
          x = (i === 1 ? 0.077 : -0.077) + 0.014
        part(y, y + 0.163, 0.277, 0.165, { ...at(x, 0.251, 2), ...glass })
        if (!simple) {
          belt(y, 0.329, 0.21, { ...at(x, 0.251, 3), ...metal })
          part(y + 0.138, y + 0.163, 0.31, 0.199, { ...at(x, 0.251, 3), ...blue })
        }
      }
      if (!simple)
        for (const y of [0.054, 0.957])
          part(y, y + 0.043, 0.566, 0.156, { ...at(0.014, 0.23, 3), ...blue })
      return
    }
    case 'PLD': {
      const store = at(0.031, 0.083)
      part(0, 0.93, 0.729, 0.453, { ...store, ...ivory })
      part(0.93, 1, 0.269, 0.197, { ...at(0.116, 0.091, 2), ...clear, profile: taper(0.715, 0.9) })
      part(0, 0.155, 0.773, 0.136, { ...at(-0.015, 0.335, 2), ...glass })
      for (const n of signs)
        part(n === 1 ? 0.441 : 0.057, n === 1 ? 0.587 : 0.2, 0.781, 0.181, {
          ...at(0.013, -0.208),
          ...stone,
          profile: flare(0.961),
        })
      if (!simple) {
        for (let i = -2; i <= 2; i++)
          part(0, 0.19, 0.041, 0.079, { ...at(0.144 * i, 0.384, 3), ...metal })
        for (const y of [0.336, 0.674]) belt(y, 0.772, 0.499, { ...store, ...rail })
        part(0, 0.591, 0.134, 0.301, { ...at(0.335, -0.232), ...lattice })
      }
      return
    }
    case 'MCK': {
      const wing = at(-0.248, -0.133),
        lab = at(0.195, 0.136)
      part(0, 1, 0.247, 0.487, { ...wing, ...lattice, cap: s.clinic })
      part(0, 0.451, 0.412, 0.421, { ...lab, ...glass, cap: s.garden })
      part(0.252, 0.367, 0.284, 0.12, { ...at(-0.034, -0.016, 2), ...clear })
      if (!simple) {
        for (const y of [0.251, 0.373])
          belt(y, 0.304, 0.143, { ...at(-0.034, -0.016, 3), ...metal })
        part(0.451, 0.533, 0.213, 0.187, { ...at(0.231, 0.124, 2), ...clear, profile: taper(0.72) })
        for (const y of [0.151, 0.431]) belt(y, 0.45, 0.463, { ...lab, ...ivory })
        for (const x of [-0.34, -0.147])
          part(0, 0.931, 0.037, 0.095, { ...at(x, 0.118, 2), ...ivory })
      }
      return
    }
    case 'BBVA': {
      const sail = at(0.005, -0.217)
      part(0, 0.329, 0.684, 0.193, { ...sail, ...ivory, profile: flare(0.369, 0.82) })
      part(0.329, 0.726, 0.684, 0.193, { ...sail, ...glass })
      part(0.726, 1, 0.684, 0.193, { ...sail, ...ivory, profile: taper(0.336, 0.76) })
      if (simple) {
        for (const n of signs) part(0, 0.123, 0.144, 0.359, { ...at(n * 0.33, 0.109), ...sand })
        part(0, 0.081, 0.514, 0.138, { ...at(0, 0.337), ...sand })
        return
      }
      for (const n of signs) {
        for (const z of [0.005, 0.209])
          part(0, 0.157, 0.123, 0.161, { ...at(0.347 * n, z, 2), ...glass, cap: s.garden })
      }
      for (const x of [-0.192, 0, 0.192])
        part(0, 0.114, 0.165, 0.12, { ...at(x, 0.335, 2), ...lattice })
      for (const y of [0.334, 0.451, 0.585, 0.721]) belt(y, 0.697, 0.205, { ...sail, ...ivory })
      return
    }
    default:
      plan satisfies never
  }
}
