import type { RiverStudiesPlan } from './secondSites'
import type { SiteParts } from './siteParts'
export function riverShape(plan: RiverStudiesPlan, model: SiteParts) {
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
    case '600809.SH': {
      const pavilion = at(-0.126, -0.076)
      part(0, 0.074, 0.901, 0.858, { ...pool, cap: s.basin })
      if (simple) part(0.074, 0.362, 0.601, 0.564, { ...pavilion, ...red, profile: taper(0.58) })
      for (let i = simple ? 1 : 0; i < 3; i++) {
        const h = 0.074 + i * 0.288,
          k = 0.602 - 0.103 * i
        part(h, h + 0.21, k * 0.684, k * 0.657, { ...pavilion, ...glass })
        part(h + 0.21, i === 2 ? 1 : h + 0.288, k, k * 0.932, {
          ...pavilion,
          ...red,
          profile: taper(i === 2 ? 0.104 : 0.583),
        })
      }
      if (!simple)
        for (const z of [-0.269, -0.041, 0.211]) {
          const tree = at(0.272 + z * 0.083, z)
          part(0.073, 0.14, 0.039, 0.039, { ...tree, ...sand, round: true })
          part(0.14, 0.272, 0.148, 0.147, {
            ...tree,
            ...planted,
            round: true,
            profile: taper(0.668),
          })
        }
      return
    }
    case '688801.SH': {
      const rear = at(-0.068, -0.094)
      part(0, 1, 0.62, 0.55, { ...rear, ...lattice, cap: s.chip })
      if (!simple)
        part(0.127, 0.806, 0.085, 0.292, { panel: 'sideBand', ...at(0.267, -0.183), ...metal })
      for (let i = 0; i < 3; i++) {
        const y = 0.25 + 0.279 * i,
          x = i === 1 ? 0.087 : -0.089
        part(y, y + 0.053, 0.647, 0.294, { ...at(x, 0.181, 2), ...stone })
        if (!simple || i !== 1)
          part(y + 0.011, y + 0.048, 0.44, 0.064, { ...at(x, 0.333, 3), ...amber })
        if (!simple) {
          for (const d of signs)
            part(y - 0.018, y + 0.061, 0.092, 0.082, { ...at(x + 0.206 * d, 0.324, 3), ...red })
          if (i < 2)
            part(y + 0.01, y + 0.31, 0.047, 0.055, {
              ...at(i === 0 ? 0.121 : -0.121, 0.332, 3),
              ...amber,
            })
        }
      }
      return
    }
    case '600930.SH': {
      part(0, 0.145, 0.837, 0.778, { ...stone, cap: s.solar })
      for (const n of signs) {
        const x = 0.225 * n,
          z = -n * 0.148,
          rotor = at(x, z),
          h = n === 1 ? 0.743 : 1
        part(0.145, h - 0.067, 0.102, 0.102, {
          ...rotor,
          ...ivory,
          round: true,
          profile: taper(0.47),
        })
        part(h - 0.067, h, 0.091, 0.235, { ...rotor, ...ivory, round: true })
        if (!simple) {
          part(h - 0.1, h - 0.037, 0.107, 0.107, { ...at(x, z + 0.125, 2), ...blue, round: true })
          for (const d of signs)
            part(h - 0.093, h - 0.07, 0.202, 0.046, {
              ...at(x + 0.108 * d, z + 0.134, 2),
              ...ivory,
            })
        }
      }
      if (!simple)
        for (const i of [0, 1, 2])
          part(0.137, 0.189, 0.108, 0.681, { ...at((i - 1) * 0.122), skin: s.solar })
      return
    }
    case '688802.SH': {
      part(0, 0.18, 0.824, 0.761, { ...stone, cap: s.chip })
      const tops = [0.723, 0.901, 1, 0.816]
      for (let i = 0; i < 4; i++) {
        const shaft = at((i - 1.5) * 0.189, i % 2 ? -0.097 : 0.097)
        part(0.18, tops[i], 0.152, 0.514, { ...shaft, ...glass, profile: taper(0.763, 0.568) })
        if (!simple) {
          part(tops[i] - 0.044, tops[i], 0.136, 0.348, { ...shaft, ...pool })
          for (const y of [0.279, 0.543]) belt(y, 0.153, 0.49, { ...shaft, ...metal })
        }
      }
      part(0.253, 0.315, 0.761, 0.054, { ...at(0, 0.318, 2), ...pool })
      return
    }
    case '002352.SZ': {
      for (const n of signs) {
        const runway = at(0.335 * n)
        part(0, 0.04, 0.154, 0.922, { ...runway, ...stone })
        if (!simple)
          for (const z of [-0.339, -0.127, 0.089, 0.301])
            part(0.04, 0.046, 0.021, 0.116, { ...at(0.335 * n, z), ...ivory })
      }
      part(0, 0.222, 0.416, 0.458, { ...at(0, 0.173), ...glass, cap: s.vent })
      const tower = at(0, -0.189)
      part(0, 0.844, 0.143, 0.16, { ...tower, ...ivory, profile: taper(0.6) })
      part(0.844, 0.96, 0.301, 0.265, { ...tower, ...lattice, profile: flare(0.426) })
      part(0.96, 1, 0.309, 0.266, { ...tower, ...red })
      if (!simple)
        for (const x of [-0.126, 0, 0.126])
          part(0.183, 0.22, 0.065, 0.113, { ...at(x, 0.395, 2), ...red })
      return
    }
    case '300394.SZ': {
      const rear = at(0, -0.237)
      part(0, 1, 0.712, 0.252, { ...rear, ...glass, cap: s.solid })
      for (const n of signs) {
        const hall = at(0.197 * n, 0.164)
        part(0, 0.396, 0.328, 0.494, { ...hall, ...glass, cap: s.vent })
        part(0.394, 0.443, 0.062, 0.491, { ...at(0.197 * n, 0.086, 2), ...pool })
        if (!simple) {
          part(0.391, 0.51, 0.121, 0.117, { ...at(0.197 * n, 0.312, 3), ...blue, round: true })
          for (const z of [-0.013, 0.107, 0.227])
            part(0.362, 0.409, 0.354, 0.049, { ...at(0.197 * n, z, 2), ...metal })
        }
      }
      for (const y of [0.577, 0.763, 0.938]) belt(y, 0.729, 0.261, { ...rear, ...rail })
      return
    }
    case '601066.SH': {
      for (const n of signs) {
        const yaw = 0.531 * n,
          leaf = at(n * 0.192, 0.039)
        part(0, n > 0 ? 0.843 : 1, 0.464, 0.266, { ...leaf, ...glass, yaw, cap: s.edge })
        part(0.044, n > 0 ? 0.766 : 0.933, 0.073, 0.115, {
          ...at(0.355 * n, 0.071, 2),
          ...amber,
          yaw,
        })
        for (const y of [0.267, 0.547, 0.776]) belt(y, 0.481, 0.284, { ...leaf, ...rail, yaw })
      }
      part(0, 0.784, 0.126, 0.202, { ...at(0, 0.151, 1.5), ...metal })
      if (!simple) part(0.032, 0.417, 0.063, 0.092, { ...at(0.044, 0.275, 2), ...amber })
      return
    }
    case '600031.SH': {
      const hall = at(0, 0.134)
      part(0, 0.322, 0.778, 0.513, { ...hall, ...glass, cap: s.vent })
      part(0.073, 0.291, 0.43, 0.066, { ...at(0, 0.39, 2), ...stone })
      const base = at(-0.282, -0.218)
      part(0, 0.891, 0.194, 0.182, { ...base, ...lattice })
      part(0.841, 0.934, 0.561, 0.119, { ...at(-0.081, -0.218), ...red })
      part(0.915, 1, 0.106, 0.569, { ...at(0.179, 0.017, 2), ...red })
      part(0.697, 0.983, 0.079, 0.081, { ...at(0.179, 0.284, 3), ...red })
      if (!simple) {
        for (const x of signs)
          for (const y of [0.086, 0.149, 0.212])
            part(y, y + 0.021, 0.132, 0.024, { ...at(0.304 * x, 0.394, 2), ...metal })
        for (const z of [-0.219, 0.294])
          part(0.903, 0.986, 0.148, 0.152, { ...at(0.179, z, 3), ...amber, round: true })
      }
      return
    }
    case '002379.SZ': {
      const sheet = at(0, -0.249)
      part(0, 1, 0.707, 0.211, { ...sheet, ...glass, cap: s.vent })
      const roll = { ...at(-0.104, 0.124, 2), round: true, ring: true } as const
      part(0, 0.529, 0.61, 0.61, { ...roll, ...metal })
      part(0.529, 0.558, 0.641, 0.641, { ...roll, ...rail })
      part(0.124, 0.501, 0.065, 0.525, { ...at(0.209, 0.022, 2), ...ivory })
      for (const n of [0.144, 0.259, 0.374, 0.489, 0.604, 0.719, 0.834, 0.949])
        belt(n, 0.725, 0.239, { ...sheet, ...rail })
      if (!simple)
        for (const y of [0.046, 0.479]) part(y, y + 0.019, 0.628, 0.628, { ...roll, ...rail })
      return
    }
    case '601336.SH': {
      const body = at(0, 0.025)
      if (simple) part(0, 1, 0.545, 0.509, { ...body, ...glass })
      else part(0.886, 1, 0.545, 0.509, { ...body, ...glass, cap: s.solid })
      for (let i = 0; i < 3; i++) {
        const width = 0.87 - i * 0.088,
          d = 0.811 - i * 0.111,
          y = 0.179 + i * 0.319
        if (!simple) part(i === 0 ? 0 : y - 0.25, y, 0.545, 0.509, { ...body, ...glass })
        part(y, y + 0.069, width, d, { ...body, ...blue, profile: taper(0.711) })
        belt(y, width + 0.012, d + 0.009, { ...body, ...metal })
        if (!simple && i < 2)
          for (const x of signs)
            part(y + 0.063, y + 0.334, 0.038, 0.082, { ...at(0.263 * x, 0.227, 1.1), ...rail })
      }
      part(0, 0.181, 0.411, 0.171, { ...at(0, 0.329, 1.3), ...clear })
      return
    }
    case '601009.SH': {
      part(0, 1, 0.381, 0.47, { ...at(0.216, -0.081), ...glass, cap: s.solid })
      part(0, 0.528, 0.348, 0.442, { ...at(-0.218, -0.124), ...stone, cap: s.garden })
      part(0, 0.241, 0.638, 0.181, { ...at(0, 0.144), ...clear })
      part(0.241, 0.306, 0.841, 0.306, {
        ...at(0, 0.259, 2),
        ...ivory,
        profile: taper(0.728, 0.711),
      })
      if (!simple)
        for (let x = -3; x <= 3; x++)
          part(0, 0.258, 0.047, 0.05, { ...at(x * 0.121, 0.348, 2), ...ivory })
      for (const y of [0.443, 0.662, 0.881])
        belt(y, 0.394, 0.484, { ...at(0.216, -0.081), ...rail })
      return
    }
    case '000725.SZ': {
      const colors = [red, planted, blue]
      for (let n = 0; n < 3; n++) {
        const plate = at((1 - n) * 0.082, (n - 1) * 0.187)
        const h = 1 - n * 0.159
        part(0, h, 0.643, 0.11, { ...plate, ...glass })
        part(h - 0.051, h, 0.704, 0.139, { ...plate, ...colors[n] })
        if (!simple)
          for (const x of signs)
            part(0, h, 0.035, 0.139, {
              ...at((1 - n) * 0.082 + 0.338 * x, (n - 1) * 0.187),
              ...colors[n],
            })
      }
      return
    }

    case '300124.SZ': {
      const hub = at(0, -0.022)
      part(0, 0.653, 0.549, 0.592, { ...hub, ...stone })
      part(0.653, 0.712, 0.597, 0.644, { ...hub, ...metal })
      part(0.712, 0.827, 0.482, 0.482, { ...hub, ...lattice, round: true })
      part(0.827, 1, 0.201, 0.201, { ...hub, ...rail, round: true })
      for (const x of signs) {
        part(0.036, 0.621, 0.072, 0.508, { ...at(x * 0.302, -0.022), ...metal })
        if (!simple)
          for (let i = -2; i <= 2; i++)
            part(0.052, 0.604, 0.13, 0.042, { ...at(x * 0.341, i * 0.102 - 0.022), ...blue })
      }
      if (!simple) part(0.221, 0.481, 0.273, 0.068, { ...at(0, 0.282, 2), ...glass })
      return
    }
    case '600183.SH': {
      for (let i = 0; i < 5; i++) {
        const board = at(i % 2 ? -0.047 : 0.047, -0.05 + i * 0.024),
          y = 0.171 * i
        part(y, y + 0.171, 0.701, 0.686, { ...board, ...sand })
        if (!simple) {
          part(y + 0.125, y + 0.169, 0.745, 0.729, { ...board, ...amber })
          part(y + 0.025, y + 0.123, 0.673, 0.052, {
            ...at(board.x, 0.317 + board.z, 2),
            ...lattice,
          })
        }
      }
      const pad = at(-0.148, 0.073, 2)
      part(0.855, 1, 0.26, 0.26, { ...pad, ...amber, round: true, ring: true })
      if (!simple) part(0.858, 0.914, 0.364, 0.049, { ...at(0.132, 0.073, 2), ...amber })
      return
    }
    case '002463.SZ': {
      part(0, 0.252, 0.819, 0.753, { ...lattice, cap: s.vent })
      for (const d of signs) {
        const w = at(d * 0.197, d * 0.067)
        const h = d < 0 ? 1 : 0.867
        part(0.252, h, 0.344, 0.322, { ...w, ...planted })
        part(0.37, h - 0.092, 0.037, 0.056, { ...at(w.x, w.z + 0.151, 2), ...amber })
        if (!simple) {
          for (const y of [0.372, h - 0.092])
            part(y - 0.053, y + 0.042, 0.103, 0.092, { ...at(w.x, w.z + 0.167, 2), ...sand })
          part(h - 0.145, h, 0.088, 0.051, { ...at(w.x, w.z + 0.157, 2), ...amber })
          part(h - 0.016, h, 0.043, 0.246, { ...at(w.x, w.z + 0.052, 2), ...amber })
          part(h - 0.029, h, 0.104, 0.104, { ...at(w.x, w.z - 0.092, 2), ...amber, round: true })
        }
      }
      part(0.361, 0.391, 0.424, 0.04, { ...at(0, 0.166, 2), ...amber, yaw: -0.327 })
      return
    }
    case '600989.SH': {
      part(0, 0.179, 0.424, 0.793, { ...at(-0.195, 0.04), ...stone, cap: s.solar })
      part(0, 1, 0.338, 0.232, { ...at(0.213, -0.293), ...glass, cap: s.vent })
      for (const z of [-0.054, 0.164, 0.37]) {
        const tank = at(0.214, z)
        part(0, 0.424, 0.193, 0.193, { ...tank, ...metal, round: true })
        if (!simple) {
          part(0.424, 0.469, 0.193, 0.193, {
            ...tank,
            ...ivory,
            round: true,
            profile: taper(0.463),
          })
          belt(0.338, 0.2, 0.2, { ...tank, ...pool, round: true })
        }
      }
      part(0.472, 0.501, 0.531, simple ? 0.129 : 0.055, { ...at(0.041, -0.127, 2), ...ivory })
      if (!simple) {
        part(0.179, 0.494, 0.063, 0.055, { ...at(-0.191, -0.127), ...ivory })
        part(0.463, 0.501, 0.074, 0.532, { ...at(0.214, 0.122, 2), ...ivory })
        for (const x of [-0.341, -0.195, -0.049])
          part(0.179, 0.209, 0.123, 0.694, { ...at(x, 0.037, 2), skin: s.solar })
      }
      return
    }
    case '688795.SH': {
      part(0, 1, 0.278, 0.278, { ...lattice, cap: s.chip })
      for (let i = 0; i < 3; i++) {
        const y = 0.043 + i * 0.316,
          d = i === 1 ? -1 : 1
        const slab = at(0.042 * d, -0.047 * d),
          yaw = -0.481 + i * 0.471
        part(y, y + 0.284, 0.731, 0.396, { ...slab, ...glass, yaw })
        if (!simple)
          for (const n of signs) {
            part(y + 0.019, y + 0.267, 0.057, 0.441, {
              ...at(slab.x + n * 0.339 * Math.cos(yaw), slab.z - n * 0.339 * Math.sin(yaw)),
              ...metal,
              yaw,
            })
            belt(y + 0.158 + n * 0.068, 0.739, 0.411, { ...slab, ...pool, yaw })
          }
      }
      return
    }
    case '601100.SH': {
      const rod = at(0.147, -0.024)
      part(0, 0.277, 0.381, 0.682, { ...at(-0.223, 0.057), ...lattice, cap: s.vent })
      part(0, 0.632, 0.403, 0.403, { ...rod, ...stone, round: true })
      part(0.632, 0.694, 0.464, 0.464, { ...rod, ...blue, round: true })
      part(0.694, 0.891, 0.219, 0.219, { ...rod, ...rail, round: true })
      part(0.891, 1, 0.351, 0.351, { ...rod, ...metal, round: true, ring: true })
      for (const y of [0.081, 0.14, 0.562, 0.605])
        belt(y, 0.418, 0.418, { ...rod, ...rail, round: true })
      if (!simple)
        for (const n of signs) {
          part(0.063, 0.65, 0.039, 0.039, {
            ...at(0.147 + n * 0.147, 0.129, 2),
            ...ivory,
            round: true,
          })
          part(0.252, 0.347, 0.248, 0.183, {
            ...at(-0.225, n * 0.154 + 0.062, 2),
            ...metal,
            profile: taper(0.512),
          })
        }
      return
    }

    case '601688.SH': {
      part(0, 0.171, 0.839, 0.68, { ...clear })
      for (const n of signs) {
        const h = n === -1 ? 1 : 0.791,
          side = at(n * 0.19, n * 0.091),
          yaw = n * 0.311
        part(0.171, h, 0.341, 0.471, { ...side, ...glass, yaw, profile: taper(0.344, 0.719) })
        part(0.144, h, 0.043, 0.052, { ...at(n * 0.156, n * 0.091 + 0.175, 2), ...metal })
        if (!simple)
          for (const t of [0.22, 0.45, 0.68, 0.91])
            belt(0.171 + t * (h - 0.171), 0.352 * (1 - 0.644 * t), 0.488 * (1 - 0.27 * t), {
              ...side,
              ...rail,
              yaw,
            })
      }
      return
    }
    case '600016.SH': {
      const lobby = { ...at(0, 0.111, 2), round: true, ring: true } as const
      part(0, 1, 0.611, 0.256, { ...at(0, -0.271), ...stone, cap: s.garden })
      part(0, 0.139, 0.618, 0.618, { ...lobby, ...glass })
      part(0.139, 0.183, 0.692, 0.692, { ...lobby, ...ivory })
      part(0.183, 0.351, 0.615, 0.615, { ...lobby, ...clear })
      part(0.351, 0.398, 0.718, 0.718, { ...lobby, ...ivory })
      if (!simple) {
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4
          part(0.172, 0.36, 0.038, 0.038, {
            ...at(0.313 * Math.cos(a), 0.111 + 0.313 * Math.sin(a), 3),
            ...rail,
            round: true,
          })
        }
        for (const y of [0.545, 0.728, 0.917])
          part(y, y + 0.039, 0.509, 0.058, { ...at(0, -0.145, 2), ...glass })
      }
      return
    }
    case '002050.SZ': {
      for (let i = -2; i <= 2; i++) {
        const fin = at(i * 0.141)
        part(0, 0.883, 0.096, 0.556, { panel: 'sideFin', ...fin, ...metal })
        if (!simple) {
          part(0.034, 0.862, 0.061, 0.584, { ...fin, ...lattice })
          if (i % 2 === 0)
            part(0.052, 0.944, 0.056, 0.062, { ...at(i * 0.141, 0.302, 2), ...amber, round: true })
        }
      }
      part(0.866, 1, 0.674, 0.116, { ...at(0, 0.251, 2), ...amber })
      if (!simple)
        for (const n of signs) {
          part(0.865, 0.958, 0.079, 0.589, { ...at(0.298 * n, -0.022, 2), ...amber })
          part(0.046, 0.903, 0.067, 0.073, { ...at(0.298 * n, -0.306, 2), ...amber, round: true })
        }
      return
    }
    case '002384.SZ': {
      for (const n of signs) {
        const wall = at(0.249 * n, -0.103)
        part(0, n === -1 ? 1 : 0.824, 0.283, 0.51, { ...wall, ...lattice, cap: s.vent })
        for (const y of [0.251, 0.497, 0.732]) belt(y, 0.297, 0.518, { ...wall, ...metal })
      }
      part(0.734, 0.817, 0.559, 0.143, { ...at(0, -0.143, 2), ...amber })
      part(0.142, 0.813, 0.138, 0.141, { ...at(0, -0.143, 2), ...sand })
      part(0.13, 0.176, 0.142, 0.476, { ...at(0, 0.117, 2), ...amber })
      part(0.097, 0.197, 0.465, 0.134, { ...at(0, 0.343, 2), ...sand })
      if (!simple)
        for (const n of signs)
          for (const d of [0.11, 0.197]) {
            part(0.073, 0.217, 0.041, 0.118, { ...at(n * d, 0.371, 3), ...amber })
          }
      return
    }
    case '000776.SZ': {
      const front = at(-0.047, -0.049)
      part(0, 0.312, 0.632, 0.545, { ...front, ...lattice })
      part(0.312, 0.681, 0.57, 0.491, { ...front, ...glass })
      part(0.681, 1, 0.512, 0.443, { ...front, ...lattice, cap: s.edge })
      part(0.104, 0.16, 0.608, 0.219, { ...at(0.081, 0.258, 2), ...clear, yaw: -0.241 })
      part(0.15, 0.181, 0.613, 0.038, { ...at(0.056, 0.362, 2), ...metal, yaw: -0.241 })
      if (!simple) {
        for (let i = 0; i < 9; i++) {
          const y = 0.201 + 0.088 * i
          part(y, y + 0.022, i % 3 === 0 ? 0.206 : 0.111, 0.074, {
            ...at(0.208, y > 0.681 ? 0.174 : y > 0.312 ? 0.19 : 0.221, 2),
            ...ivory,
          })
        }
        for (const x of [-0.139, 0.275])
          part(0, 0.121, 0.039, 0.039, { ...at(x, 0.287 + x * 0.241, 2), ...rail })
      }
      return
    }
    case '600660.SH': {
      part(0, 0.215, 0.823, 0.741, { ...metal, cap: s.vent })
      for (const d of signs) {
        const sheet = at(d * 0.072, d * 0.148)
        part(0.215, d === 1 ? 0.816 : 1, 0.644, 0.095, {
          ...sheet,
          ...glass,
          profile: taper(0.716, 0.985),
        })
        if (!simple)
          for (const x of signs)
            part(0.229, d === 1 ? 0.779 : 0.96, 0.04, 0.131, {
              ...at(sheet.x + x * 0.232, sheet.z),
              ...ivory,
            })
      }
      part(0.215, 0.873, 0.625, 0.116, { ...clear })
      part(0.863, 0.921, 0.651, 0.131, { ...pool })
      if (!simple) {
        for (const z of [-0.237, 0.247])
          part(0.207, 0.257, 0.713, 0.103, { ...at(0, z), ...lattice })
        for (const x of [-0.234, 0, 0.234])
          part(0.056, 0.159, 0.152, 0.048, { ...at(x, 0.379, 2), ...glass })
      }
      return
    }
    default:
      plan satisfies never
  }
}
