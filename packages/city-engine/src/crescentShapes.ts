import type { CrescentStudiesPlan } from './crescentSites'
import type { SiteParts } from './siteParts'
export function crescentShape(plan: CrescentStudiesPlan, model: SiteParts) {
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
  } = model
  const red = { skin: s.enamel, color: { r: 0.739, g: 0.153, b: 0.093 } }
  const sand = { skin: s.enamel, color: { r: 0.672, g: 0.455, b: 0.296 } }
  const blue = { skin: s.enamel, color: { r: 0.076, g: 0.217, b: 0.417 } }
  const pool = { skin: s.enamel, color: { r: 0.136, g: 0.581, b: 0.729 } }
  switch (plan) {
    case 'ETN': {
      const core = at(0, -0.214)
      part(0, 1, 0.342, 0.365, { ...core, ...glass, round: true, cap: s.garden })
      for (const n of signs) {
        for (let i = 0; i < 3; i++) {
          if (simple && i === 1) continue
          const side = at(n * [0.207, 0.344, 0.379][i], [-0.149, -0.011, 0.174][i])
          const yaw = n * [0.931, 0.368, 0.016][i]
          const top = 0.581 - i * 0.047
          part(0, top, 0.151, simple ? 0.347 : 0.221, { ...side, yaw, ...lattice, cap: s.edge })
          if (!simple && i !== 1) belt(top * 0.63, 0.165, 0.222, { ...side, yaw, ...ivory })
        }
      }
      part(0, 0.018, 0.519, 0.285, { ...at(0, 0.211), ...pool, round: true })
      return
    }
    case 'ADP': {
      const office = at(-0.172, -0.052)
      part(0, 1, 0.346, 0.649, { ...office, ...glass, cap: s.vent })
      part(0, 0.725, 0.174, 0.346, { panel: 'sideBand', ...at(0.018, -0.183), ...ivory })
      part(0, 0.081, 0.602, 0.176, { ...at(-0.102, 0.364), ...planted })
      for (const x of [0.224, 0.375]) {
        const roof = at(x, -0.084)
        if (!simple)
          for (const z of [-0.288, 0.114])
            part(0, 0.188, 0.042, 0.069, { ...at(x, z, 0), ...metal })
        part(simple ? 0 : 0.188, 0.231, 0.133, 0.63, { ...roof, ...blue, cap: s.solar })
      }
      if (!simple)
        for (const h of [0.281, 0.569, 0.857]) belt(h, 0.363, 0.664, { ...office, ...rail })
      return
    }
    case 'UBER': {
      for (const n of signs) {
        const side = at(0.254 * n, -0.035 * n)
        const top = n === 1 ? 0.549 : 1
        part(0, top, 0.293, 0.609, { ...side, ...glass, cap: s.garden })
        part(0.052, top - 0.036, 0.191, 0.091, { ...at(0.254 * n, 0.301 - 0.035 * n, 2), ...clear })
        if (!simple)
          for (const f of [0.254, 0.58, 0.87]) belt(top * f, 0.309, 0.624, { ...side, ...metal })
      }
      for (const n of signs) {
        const bottom = 0.318 + 0.101 * n
        const link = at(0, 0.104 * n, 2)
        part(bottom, bottom + 0.072, 0.247, 0.13, { ...link, ...clear })
        if (!simple) part(bottom - 0.017, bottom, 0.258, 0.14, { ...link, ...amber })
      }
      return
    }
    case 'STX': {
      for (const n of signs) {
        const body = at(0.184 * n, 0.122 * n)
        const h = n < 0 ? 0.925 : 0.598
        part(0, h, 0.362, 0.465, { ...body, ...lattice })
        part(h, h + 0.075, 0.305, 0.305, { ...body, ...ivory, round: true, ring: true })
        if (!simple) {
          part(h, h + 0.047, 0.082, 0.082, { ...body, ...blue, round: true })
          for (let i = 1; i < (n < 0 ? 3 : 2); i++)
            belt(i * 0.31, 0.377, 0.476, { ...body, ...rail })
        }
      }
      part(0, 0.438, 0.156, 0.228, { ...at(0, 0, 2), ...clear })
      return
    }
    case 'WDC': {
      const centre = { ...at(-0.043, -0.034), round: true }
      part(0, 1, 0.221, 0.221, { ...centre, ...stone, cap: s.edge })
      for (const y of [0.172, 0.489, 0.806]) {
        // Solid magnetic platters mount to the spindle. Only the trim has a bore.
        part(y, y + 0.082, 0.699, 0.699, { ...centre, ...metal })
        if (!simple) part(y + 0.082, y + 0.103, 0.586, 0.586, { ...centre, ...blue, ring: true })
      }
      const arm = { ...at(0.287, 0.277, 2), round: true }
      part(0, 0.896, 0.142, 0.142, { ...arm, ...ivory })
      part(0.896, 0.958, 0.136, 0.329, { ...at(0.208, 0.188, 3), ...amber, yaw: 0.732 })
      return
    }
    case 'MDT': {
      part(0, 1, 0.562, 0.207, { ...at(0, -0.316), ...lattice, cap: s.garden })
      part(0, 0.342, 0.202, 0.388, { ...at(-0.294, -0.067), ...sand })
      part(0, 0.451, 0.183, 0.524, { ...at(0.283, 0.006), ...ivory })
      part(0, 0.028, 0.584, 0.294, { ...at(-0.095, 0.262), round: true, ...pool })
      part(0, 0.117, 0.293, 0.268, { ...at(0.004, -0.039), ...planted })
      if (!simple) {
        part(0, 0.414, 0.162, 0.144, { ...at(-0.072, -0.155, 2), ...clear })
        part(0.034, 0.059, 0.061, 0.347, { ...at(0.101, 0.259, 2), ...amber })
        for (const y of [0.232, 0.477, 0.721]) belt(y, 0.575, 0.223, { ...at(0, -0.316), ...ivory })
      }
      return
    }
    case 'PH': {
      part(0, 0.19, 0.742, 0.584, { ...stone, cap: s.vent })
      const tube = { ...at(-0.029, 0), round: true }
      part(0.19, 0.674, 0.452, 0.452, { ...tube, ...blue })
      part(0.637, 0.699, 0.492, 0.492, { ...tube, ...amber })
      part(0.699, 0.885, 0.25, 0.25, { ...tube, ...metal })
      part(0.885, 1, 0.527, 0.259, { ...at(-0.029, 0, 2), ...ivory })
      if (!simple) {
        for (const n of signs)
          part(0.19, 0.639, 0.068, 0.068, { ...at(0.242 * n - 0.029), round: true, ...metal })
        part(0.937, 0.966, 0.588, 0.12, { ...at(-0.029, 0, 3), ...stone })
        belt(0.261, 0.468, 0.468, { ...tube, ...rail })
      }
      return
    }
    case 'SCCO': {
      for (let i = 0; i < 4; i++) {
        part(0.144 * i, 0.144 * (i + 1), 0.83 - 0.119 * i, 0.746 - 0.15 * i, {
          ...at(0.049 * i, -0.06 * i, i),
          ...(i % 2 === 0 ? sand : amber),
          profile: taper(0.91),
        })
      }
      part(0.576, 1, 0.281, 0.196, { ...at(0.131, -0.177, 4), ...lattice, cap: s.vent })
      part(0.144, 0.301, 0.198, 0.167, { ...at(-0.313, 0.271), ...stone })
      if (!simple)
        for (let i = 0; i < 4; i++) {
          part(0.269 + i * 0.098, 0.316 + i * 0.098, 0.088, 0.186, {
            ...at(-0.281 + i * 0.092, 0.22 - i * 0.09, 5),
            ...metal,
            yaw: -0.776,
          })
        }
      return
    }
    case 'CME': {
      part(0, 0.207, 0.736, 0.597, { ...stone })
      part(0.207, 0.424, 0.615, 0.474, { ...ivory })
      part(0.424, 0.761, 0.366, 0.366, { ...lattice })
      part(0.761, 0.882, 0.323, 0.322, { ...metal, profile: taper(0.406) })
      part(0.882, 1, 0.071, 0.071, { ...amber, round: true, profile: taper(0.31) })
      if (!simple) {
        for (const n of signs) {
          part(0.423, 0.573, 0.096, 0.217, { ...at(0.216 * n), ...ivory })
          part(0.19, 0.824, 0.044, 0.058, { ...at(0.126 * n, 0.185, 2), ...amber })
        }
        for (const y of [0.457, 0.733]) belt(y, 0.387, 0.398, { ...ivory })
      }
      return
    }
    case 'SYK': {
      for (const n of signs) {
        const wing = at(0.254 * n)
        part(0, n === 1 ? 0.823 : 1, n === 1 ? 0.256 : 0.308, n === 1 ? 0.62 : 0.731, {
          ...wing,
          ...(n === 1 ? ivory : glass),
          cap: n === 1 ? s.vent : s.edge,
        })
        const foot = at(0, 0.171 * n, 2)
        const h = n === 1 ? 0.411 : 0.64
        part(h, h + 0.063, 0.295, 0.117, { ...foot, ...sand })
        if (!simple) part(h + 0.063, h + 0.11, 0.292, 0.111, { ...foot, ...clear })
      }
      part(0, 0.325, 0.311, 0.559, { ...at(0, 0, 0), ...clear })
      if (!simple) part(0, 0.226, 0.222, 0.222, { ...at(-0.034, 0.29, 2), ...lattice, round: true })
      return
    }
    case 'BMY': {
      for (const n of signs)
        for (const m of signs) {
          const wing = at(0.257 * n, 0.217 * m)
          part(0, 0.713 + 0.044 * n, 0.276, 0.331, { ...wing, ...glass, cap: s.edge })
          if (!simple) belt(0.371, 0.282, 0.348, { ...wing, ...ivory })
        }
      part(0, 0.89, 0.306, 0.614, { ...at(0, 0, 2), ...clear })
      part(0.89, 1, 0.142, 0.587, { ...at(0, 0, 2), ...metal, profile: taper(0.61, 0.949) })
      return
    }
    case 'BKNG': {
      for (const n of signs) {
        const wing = at(0.244 * n)
        part(0, n < 0 ? 1 : 0.91, 0.294, 0.679, { ...wing, ...lattice, cap: s.garden })
        if (!simple)
          for (let i = 0; i < 3; i++) {
            part(0.146 + i * 0.212, 0.358 + i * 0.212, 0.095, 0.122, {
              ...at(0.318 * n - i * n * 0.09, 0.371, 2),
              ...clear,
            })
          }
      }
      part(0.857, 0.922, 0.225, 0.214, { ...at(0, -0.125, 2), ...amber })
      part(0.444, 0.502, 0.226, 0.149, { ...at(0, 0.164, 2), ...clear })
      part(0, 0.245, 0.207, 0.148, { ...at(0, -0.268), ...glass })
      if (!simple) part(0, 0.025, 0.418, 0.085, { ...at(-0.065, 0.41), ...pool })
      return
    }

    case 'NEM': {
      const pit = { ...at(-0.075, 0.053), round: true }
      for (let i = 0; i < 3; i++) {
        const span = 0.775 - 0.157 * i
        part(0, 0.407 - 0.113 * i, span, span * 0.776, {
          ...pit,
          ring: true,
          ...(i === 1 ? sand : amber),
        })
      }
      part(0, 1, 0.204, 0.195, { ...at(0.289, -0.291), ...stone, cap: s.edge })
      part(0, 0.093, 0.384, 0.278, { ...pit, ...pool })
      if (!simple) {
        part(0.408, 0.521, 0.269, 0.07, { ...at(0.168, -0.17, 2), ...metal, yaw: 0.66 })
        for (const y of [0.59, 0.704, 0.818])
          belt(y, 0.222, 0.21, { ...at(0.289, -0.291), ...amber })
      }
      return
    }
    case 'SO': {
      for (const n of signs) {
        const stack = { ...at(0.216 * n, -0.112 * n), round: true }
        const h = n === 1 ? 1 : 0.87
        part(0, 0.668 * h, 0.381, 0.381, { ...stack, ...ivory, profile: taper(0.593) })
        part(0.668 * h, h, 0.275, 0.275, { ...stack, ...ivory, profile: flare(0.822), ring: true })
        if (!simple) belt(0.964 * h, 0.276, 0.276, { ...stack, ...metal, ring: true })
      }
      part(0, 0.208, 0.691, 0.201, { ...at(0.031, -0.301, 0), ...lattice, cap: s.vent })
      part(0, 0.156, 0.169, 0.678, { ...at(0, 0.057, 0), ...stone })
      return
    }
    case 'ABNB': {
      for (const n of signs) {
        const front = at(0, 0.277 * n)
        part(0, 0.811, 0.788, 0.181, { panel: 'frontFrame', ...front, ...sand })
        const side = at(0.303 * n)
        part(0, 0.811, 0.182, 0.379, { ...side, ...lattice })
        if (!simple)
          for (const y of [0.202, 0.405, 0.607]) belt(y, 0.802, 0.199, { ...front, ...glass })
      }
      part(0, 0.636, 0.456, 0.436, { ...at(0, 0, 0), ...glass })
      part(0.794, 1, 0.479, 0.413, { ...at(0, 0, 2), ...clear, profile: taper(0.686) })
      if (!simple)
        for (const n of signs) part(0.95, 1, 0.023, 0.308, { ...at(0.071 * n, 0, 3), ...ivory })
      return
    }
    case 'REGN': {
      for (const n of signs) {
        const top = n < 0 ? 1 : 0.89
        const long = at(0.313 * n, 0.037 * n)
        part(0, top, 0.195, 0.667, { ...long, ...glass, cap: s.vent })
        part(0, top - 0.079, 0.423, 0.191, { ...at(0.011 * n, 0.274 * n), ...ivory })
        if (!simple) for (const y of [0.289, 0.569]) belt(y, 0.207, 0.672, { ...long, ...rail })
      }
      part(0.559, 0.62, 0.163, 0.455, { ...at(0.081, 0, 2), ...clear })
      part(0, 0.11, 0.362, 0.331, { ...at(0, 0, 0), ...planted })
      return
    }
    case 'BP': {
      part(0, 0.882, 0.185, 0.198, { ...stone })
      for (let i = 0; i < 3; i++) {
        const panel = at(0.218 * (i - 1), 0.071 * (i - 1), 2)
        const yaw = (i - 1) * 0.216
        const h = 0.866 + i * 0.067
        part(h - 0.094, h, 0.307, 0.556, {
          ...panel,
          ...metal,
          yaw,
          profile: flare(0.652, 0.83),
          cap: s.solar,
        })
        if (!simple) {
          for (const n of signs)
            part(0, h - 0.084, 0.044, 0.052, {
              ...at(0.22 * (i - 1), 0.181 * n + 0.061 * (i - 1)),
              ...planted,
            })
        }
      }
      part(0, 0.316, 0.251, 0.151, { ...at(0.044, 0.287), ...lattice })
      return
    }
    case 'MFG': {
      const slab = at(0.117, -0.118)
      part(0, 0.236, 0.611, 0.559, { ...slab, ...clear })
      part(0.236, 1, 0.473, 0.488, { ...slab, ...glass, cap: s.edge })
      for (const n of signs) {
        part(0, 0.114 + n * 0.025, 0.343, 0.244, {
          ...at(0.168 * n - 0.084, 0.286),
          ...planted,
          round: true,
        })
        part(0, 0.134 - n * 0.033, 0.191, 0.329, {
          ...at(-0.319, -0.146 * n - 0.079),
          ...planted,
          round: true,
        })
      }
      if (!simple) {
        belt(0.798, 0.489, 0.498, { ...slab, ...stone })
        for (const n of signs)
          part(0.233, 0.977, 0.048, 0.497, { ...at(0.187 * n + 0.117, -0.119, 2), ...glass })
      }
      return
    }
    case 'MAR': {
      const face = at(-0.028, -0.188)
      part(0, 1, 0.55, 0.314, { ...face, ...lattice, cap: s.vent })
      part(0, 0.357, 0.129, 0.311, { ...at(-0.239, 0.109), ...ivory })
      part(0, 0.185, 0.155, 0.178, { ...at(0.173, 0.047), ...clear })
      part(0.168, 0.217, 0.461, 0.235, { ...at(0.084, 0.135, 2), ...red })
      part(0, 0.016, 0.587, 0.147, { ...at(0.028, 0.349), ...sand, exposedTop: true })
      if (!simple)
        for (const y of [1 / 3, 2 / 3]) {
          belt(y, 0.568, 0.331, { ...face, ...ivory })
          part(y, y + 0.053, 0.062, 0.071, { ...at(y < 0.5 ? -0.266 : 0.209, -0.04, 2), ...red })
        }
      return
    }
    case 'ENB': {
      for (const n of signs)
        for (const m of signs) {
          const tank = { ...at(0.222 * n, 0.159 * m - 0.091), round: true }
          const top = (n === 1 ? 0.88 : 0.646) + (m === 1 ? 0 : 0.12)
          part(0, top, n < 0 ? 0.31 : 0.278, n < 0 ? 0.31 : 0.278, {
            ...tank,
            ...ivory,
            cap: s.edge,
          })
          if (!simple) belt(0.741 * top, 0.318, 0.318, { ...tank, ...metal })
        }
      part(0, 0.032, 0.843, 0.124, { ...at(0, 0.35), ...pool })
      part(0, 0.155, 0.083, 0.645, { ...at(0, 0.052), ...stone })
      if (!simple) {
        part(0.149, 0.202, 0.591, 0.059, { ...at(0.018, -0.088, 2), ...amber })
        part(0, 0.085, 0.188, 0.21, { ...at(0.008, 0.326, 2), ...metal })
      }
      return
    }
    case 'EQIX': {
      part(0, 0.05, 0.868, 0.817, { ...pool })
      part(0.05, 1, 0.658, 0.501, { ...at(0, 0), ...stone, cap: s.vent })
      const count = simple ? 4 : 9
      for (let i = 0; i < count; i++) {
        const x = -0.293 + (i * 0.586) / (count - 1)
        const yaw = i % 2 === 0 ? 0.39 : -0.39
        part(0.158, 0.988, simple ? 0.098 : 0.052, 0.597, {
          ...at(x, 0, 2),
          ...(i % 2 === 0 ? metal : lattice),
          yaw: simple ? yaw * 0.64 : yaw,
          profile: taper(0.24, 1),
        })
      }
      return
    }
    case 'SNOW': {
      const face = at(-0.027, -0.103)
      part(0, 0.367, 0.64, 0.644, { ...face, ...glass })
      part(0.367, 0.429, 0.671, 0.711, { ...face, ...ivory })
      part(0.429, 1, 0.596, 0.391, { ...at(-0.027, -0.202, 2), ...lattice, cap: s.garden })
      part(0.429, 0.506, 0.175, 0.175, {
        ...at(0.053, 0.121, 2),
        ...amber,
        round: true,
        ring: true,
      })
      part(0.429, 0.54, 0.094, 0.094, { ...at(0.053, 0.121, 2), ...red, profile: taper(0.16) })
      if (!simple) {
        for (const n of signs)
          part(0.429, 0.477, 0.072, 0.198, { ...at(0.192 * n + 0.034, 0.107, 2), ...sand })
        belt(0.785, 0.614, 0.401, { ...at(-0.027, -0.202, 2), ...ivory })
      }
      return
    }
    case 'BMO': {
      part(0, 1, 0.618, 0.46, { ...at(0, -0.142), ...ivory, cap: s.edge })
      part(0, 0.088, 0.791, 0.263, { ...at(0, 0.243), ...sand })
      const count = simple ? 2 : 6
      for (let i = 0; i < count; i++) {
        const col = { ...at(-0.3 + (i * 0.6) / (count - 1), 0.267), round: true }
        part(0.088, 0.634, 0.064, 0.072, { ...col, ...ivory })
        if (!simple) part(0.574, 0.631, 0.09, 0.09, { ...col, ...amber })
      }
      const roof = at(0, 0.219, 2)
      part(0.619, 0.691, 0.789, 0.321, { ...roof, ...ivory })
      part(0.691, 0.852, 0.77, 0.289, { ...roof, ...sand, profile: taper(0.064, 0.91) })
      return
    }
    case 'CVS': {
      const counter = at(-0.057, 0.081)
      part(0, 0.549, 0.71, 0.498, { ...counter, ...ivory })
      if (!simple) {
        part(0, 0.172, 0.723, 0.506, { ...counter, ...glass })
        for (const h of [0.182, 0.477]) belt(h, 0.724, 0.509, { ...counter, ...red })
      }
      part(0.548, 0.611, 0.695, 0.481, { ...at(-0.057, 0.081), ...metal })
      part(0.574, 1, 0.674, 0.201, { ...at(0.061, -0.198, 2), ...red, profile: flare(0.91, 0.66) })
      for (const n of signs) {
        const count = simple ? 1 : 3
        for (let i = 0; i < count; i++)
          part(0.611, 0.689, 0.131, 0.131, {
            ...at(0.198 * (i - (count - 1) * 0.5) - 0.058, 0.103 * n + 0.093, 2),
            ...ivory,
            round: true,
            profile: taper(0.618),
          })
      }
      return
    }
    case 'COF': {
      const edge = { ...at(-0.161, -0.044), round: true }
      part(0, 1, 0.498, 0.5, { ...edge, ...glass, cap: s.edge })
      part(0, 0.954, 0.332, 0.411, { ...at(0.104, -0.011), ...lattice, yaw: -0.141 })
      part(0, 0.871, 0.222, 0.218, { ...at(0.305, 0.049), ...glass, yaw: 0.42 })
      part(0.542, 0.593, 0.521, 0.051, { ...at(0.035, 0.192, 2), ...red })
      if (!simple) {
        belt(0.809, 0.512, 0.513, { ...edge, ...rail })
        part(0, 0.175, 0.481, 0.204, { ...at(-0.123, 0.272), ...clear, cap: s.garden })
      }
      return
    }
    default:
      plan satisfies never
  }
}
