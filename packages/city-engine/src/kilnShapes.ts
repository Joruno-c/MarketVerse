import type { KilnStudiesPlan } from './kilnSites'
import type { SiteParts } from './siteParts'
export function kilnShape(plan: KilnStudiesPlan, model: SiteParts) {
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
    case '002600.SZ': {
      part(0, 1, 0.278, 0.359, { ...at(0.017, -0.095), ...blue, cap: s.chip })
      for (const n of signs) {
        const p = at(0.017 + n * 0.247, -0.047)
        part(0, 0.467, 0.148, 0.521, { ...p, ...metal })
        part(0.457, 0.831, 0.202, 0.26, { ...p, ...lattice, profile: flare(0.697) })
        if (!simple) {
          part(0.721, 0.857, 0.28, 0.181, { ...p, ...metal })
          part(0.407, 0.454, 0.191, 0.583, { ...p, ...stone })
          for (const h of [0.142, 0.221, 0.304]) belt(h, 0.177, 0.553, { ...p, ...rail })
        }
      }
      part(0, 0.125, 0.726, 0.084, { ...at(0.011, 0.314), ...glass })
      return
    }
    case '600674.SH': {
      part(0, 0.048, 0.717, 0.252, { ...at(0.008, 0.248), ...pool })
      for (let i = -2; i <= 2; i++) {
        const p = at(0.156 * i, -0.145 + 0.033 * i * i)
        const yaw = -i * 0.328
        part(0, 1, 0.219, 0.294, { ...p, ...metal, yaw, profile: taper(0.988, 0.405) })
        if (!simple) {
          part(0.941, 1, 0.226, 0.166, { ...p, ...ivory, yaw })
          part(0, 0.353, 0.052, 0.159, { ...at(0.15 * i, -0.017 + 0.037 * i * i), ...stone, yaw })
        }
      }
      return
    }
    case '600029.SH': {
      const tail = at(0.032, -0.166)
      part(0, 1, 0.385, 0.364, { ...tail, ...glass, cap: s.vent })
      part(0, 0.237, 0.303, 0.286, { ...at(0.008, 0.151), ...clear })
      part(0.216, 0.288, 0.797, 0.226, { ...at(0, 0.199), ...ivory, profile: taper(0.954, 0.394) })
      for (const n of signs) {
        const p = at(n * 0.357, 0.201)
        part(0.244, 0.461, 0.079, 0.188, { ...p, ...blue, profile: taper(0.526, 0.332) })
        if (!simple) part(0.443, 0.48, 0.052, 0.099, { ...p, ...red })
      }
      if (!simple) {
        for (const h of [0.324, 0.516, 0.724, 0.913]) belt(h, 0.407, 0.38, { ...tail, ...ivory })
        part(0.613, 0.994, 0.072, 0.459, { ...tail, ...blue, profile: taper(0.87, 0.272) })
      }
      return
    }
    case '600089.SH': {
      for (const n of [-1, 0, 1]) {
        const a = at(n * 0.239, 0.046)
        part(0, 0.684, 0.214, 0.214, { ...a, ...amber, round: true })
        if (!simple) {
          for (const h of [0.249, 0.512]) belt(h, 0.234, 0.234, { ...a, ...stone, round: true })
          part(0.664, 0.918, 0.086, 0.086, { ...a, ...rail, round: true })
        }
      }
      for (const n of signs) part(0, 0.937, 0.105, 0.389, { ...at(0.373 * n, -0.082), ...lattice })
      part(0.903, 1, 0.856, 0.271, { ...at(0, -0.028, 1.34), ...metal })
      return
    }
    case '002736.SZ': {
      const south = at(0.051, -0.032)
      part(0, 0.418, 0.517, 0.559, { ...south, ...glass })
      for (const n of signs)
        part(0.417, 0.61, 0.089, 0.526, { ...at(0.051 + 0.212 * n, -0.032), ...lattice })
      part(0.609, 1, 0.518, 0.557, { ...south, ...glass, cap: s.garden })
      part(0.375, 0.435, 0.634, 0.672, { ...at(0.04, 0.02), ...metal })
      if (!simple) {
        part(0.435, 0.45, 0.48, 0.529, { ...at(0.043, 0.024), ...planted, exposedTop: true })
        for (const n of signs) {
          part(0.006, 0.401, 0.105, 0.296, { ...at(0.046 + n * 0.241, -0.059), ...clear })
          part(0.613, 0.951, 0.073, 0.307, { ...at(0.056 + n * 0.235, -0.048), ...clear })
        }
        part(0.949, 0.993, 0.202, 0.202, { ...at(0.179, -0.107, 1.46), ...rail, round: true })
      }
      return
    }
    case '301308.SZ': {
      for (let i = 0; i < 3; i++) {
        const p = at(-0.24 + 0.241 * i, -0.099 + 0.102 * i)
        const h = 0.671 + i * 0.1645
        part(0, h, 0.176, 0.459, { ...p, ...(i === 1 ? blue : stone), cap: s.chip })
        if (!simple) {
          for (const n of [-1, 0, 1])
            part(0.073, 0.286, 0.039, 0.049, {
              ...at(-0.24 + 0.241 * i + 0.053 * n, 0.124 + 0.102 * i),
              ...amber,
            })
          part(0.479, 0.524, 0.197, 0.476, { ...p, ...metal })
        }
      }
      return
    }
    case '300014.SZ': {
      for (const n of signs) {
        const p = at(n * 0.164, -0.041)
        part(0, 0.874, 0.251, 0.63, { panel: 'frontFin', ...p, ...metal })
        part(0.874, 1, 0.091, 0.61, { ...p, ...stone })
        if (!simple) {
          for (let i = 0; i < 3; i++) {
            const z = -0.247 + i * 0.205
            part(0.863, 0.954, 0.193, 0.146, { ...at(n * 0.164, z), ...(i % 2 ? blue : red) })
            part(0, 0.838, 0.268, 0.158, { ...at(n * 0.164, z), ...clear })
          }
        }
      }
      return
    }
    case '600905.SH': {
      for (const n of signs)
        for (const m of signs) {
          const p = at(0.271 * n, 0.215 * m)
          part(0, 0.431, 0.092, 0.092, { ...p, ...amber, round: true })
          if (!simple) part(0, 0.147, 0.119, 0.119, { ...p, ...stone, round: true })
        }
      part(0.394, 0.748, 0.722, 0.627, { ...at(0, 0, 1.39), ...ivory })
      part(0.746, 1, 0.463, 0.356, { ...at(-0.072, -0.069, 1.66), ...lattice, cap: s.vent })
      if (!simple) {
        part(0, 0.039, 0.848, 0.795, { ...pool })
        part(0.378, 0.431, 0.825, 0.684, { ...at(0, 0, 1.29), ...amber })
        part(0.016, 0.635, 0.057, 0.071, { ...at(0.306, 0.319, 1.5), ...blue, round: true })
        part(0.592, 0.641, 0.488, 0.023, { ...at(0.082, 0.314, 1.6), ...blue })
        part(0.711, 0.788, 0.263, 0.179, { ...at(0.228, 0.181, 1.81), ...metal })
      }
      return
    }
    case '000958.SZ': {
      part(0, 1, 0.316, 0.331, { ...at(0.129, -0.217), ...lattice, cap: s.vent })
      const dome = at(-0.06, 0.074)
      part(0, 0.51, 0.443, 0.443, { ...dome, ...ivory, round: true })
      part(0.501, 0.683, 0.443, 0.443, { ...dome, ...metal, round: true, profile: taper(0.307) })
      for (const n of signs) {
        const h = 0.282 + 0.091 * n
        part(h, h + 0.047, 0.69, 0.696, {
          ...dome,
          ...(n > 0 ? red : blue),
          ring: true,
          round: true,
        })
        if (!simple) {
          part(0, h, 0.065, 0.073, { ...at(-0.06 + n * 0.262, 0.211), ...metal })
          if (n > 0) part(0.08, 0.421, 0.218, 0.097, { ...at(-0.199, -0.229), ...clear })
        }
      }
      return
    }

    case '605499.SH': {
      const p = at(0.016, -0.105)
      part(0, 0.627, 0.535, 0.478, { ...p, ...amber, round: true })
      part(0.626, 0.86, 0.535, 0.478, { ...p, ...amber, round: true, profile: taper(0.428) })
      part(0.858, 1, 0.229, 0.21, { ...p, ...red, round: true })
      for (const n of [-1, 0, 1]) {
        const q = at(n * 0.211, 0.231)
        part(simple ? 0 : 0.098, 0.275, 0.144, 0.144, { ...q, ...amber, round: true })
        if (!simple) {
          part(0.273, 0.326, 0.144, 0.144, { ...q, ...metal, profile: taper(0.485), round: true })
          part(0.317, 0.363, 0.069, 0.069, { ...q, ...red, round: true })
        }
      }
      if (!simple) {
        part(0, 0.122, 0.882, 0.746, { ...at(0, -0.02, 0.46), ...stone, round: true, ring: true })
        part(0.36, 0.494, 0.55, 0.488, { ...p, ...red, round: true })
        belt(0.497, 0.552, 0.493, { ...p, ...ivory, round: true })
        belt(0.873, 0.245, 0.228, { ...p, ...ivory, round: true })
      }
      return
    }
    case '601838.SH': {
      const p = at(-0.021, -0.04)
      part(0, 0.964, 0.64, 0.382, { ...p, ...glass, cap: s.garden })
      part(0, 0.153, 0.722, 0.516, { ...at(-0.021, 0.012), ...clear })
      for (const n of signs)
        part(0.135, 1, 0.142, 0.177, { ...at(n * 0.114 - 0.021, 0.153), ...planted })
      if (!simple) {
        for (let i = -4; i <= 4; i++)
          part(0.065 + 0.048 * (Math.abs(i) % 2), 0.953 - 0.046 * (Math.abs(i) % 2), 0.027, 0.13, {
            ...at(-0.021 + 0.058 * i, 0.228),
            ...(i % 2 ? planted : metal),
          })
        part(0.136, 0.157, 0.626, 0.144, { ...at(-0.021, 0.257), ...metal })
      }
      return
    }
    case '002281.SZ': {
      for (const n of signs) {
        const x = 0.194 * n,
          p = at(x, -0.058)
        part(0, 1, 0.247, 0.625, { ...p, ...ivory, cap: s.vent })
        if (!simple) {
          part(0.42, 0.504, 0.259, 0.677, { ...p, ...clear })
          part(0.186, 0.582, 0.099, 0.086, { ...at(x, 0.291), ...blue, round: true })
          part(0.52, 0.562, 0.126, 0.127, { ...at(x, 0.291), ...metal, round: true })
          part(0.594, 0.92, 0.234, 0.034, { ...at(x, 0.258), ...glass })
        }
      }
      part(0, 0.673, 0.126, 0.702, { ...at(0, -0.046), ...blue })
      part(0.538, 0.597, 0.557, 0.121, { ...at(0, 0.303, 1.5), ...metal })
      part(0.182, 0.718, 0.119, 0.119, { ...at(0, 0.306), ...pool, round: true })
      return
    }
    case '688702.SH': {
      const core = at(0, -0.021)
      part(0, 0.822, 0.651, 0.431, { ...core, ...stone })
      part(0.816, 1, 0.366, 0.333, { ...core, ...metal, cap: s.chip })
      for (const n of signs) part(0.01, 0.79, 0.047, 0.112, { ...at(n * 0.033, 0.194), ...blue })
      if (!simple) {
        for (const n of signs)
          for (const i of [1, 2])
            for (const h of [0.206, 0.55])
              part(h, h + 0.151, 0.108, 0.13, {
                ...at(0.127 * n * i, 0.206),
                ...(n > 0 ? amber : pool),
              })
        for (const h of [0.14, 0.443, 0.764]) part(h, h + 0.029, 0.692, 0.525, { ...core, ...rail })
      }
      return
    }
    case '600893.SH': {
      const axis = at(0.033, 0.021)
      part(0, 0.813, 0.698, 0.698, { ...axis, ...metal, round: true })
      part(0.802, 0.968, 0.572, 0.572, { ...axis, ...stone, round: true })
      part(0.775, 1, 0.192, 0.192, { ...axis, ...lattice, round: true })
      part(0.252, 0.493, 0.74, 0.74, { ...axis, ...clear, round: true })
      if (!simple) {
        for (let i = 0; i < 11; i++) {
          const a = (i * Math.PI * 2) / 11
          part(0.854, 0.996, 0.069, 0.255, {
            ...at(0.033 + Math.sin(a) * 0.22, 0.021 + Math.cos(a) * 0.22, 1.36),
            ...metal,
            yaw: a + 0.326,
          })
        }
        part(0.1, 0.126, 0.752, 0.752, { ...axis, ...amber, round: true })
      }
      return
    }
    case '600988.SH': {
      const m = at(0.164, -0.101)
      part(0, 0.403, 0.462, 0.577, { ...m, ...sand })
      part(0.393, 0.615, 0.376, 0.376, { ...m, ...sand })
      for (const n of signs)
        part(0, 0.948, 0.066, 0.327, { ...at(-0.239 + n * 0.11, 0.004), ...lattice })
      part(0.843, 1, 0.292, 0.287, { ...at(-0.239, 0.004, 1.53), ...amber, round: true })
      part(0, 0.148, 0.235, 0.219, { ...at(-0.053, 0.288), ...amber })
      if (!simple) {
        part(0.585, 0.683, 0.247, 0.242, { ...m, ...stone })
        for (const h of [0.174, 0.382, 0.652, 0.787])
          part(h, h + 0.023, 0.298, 0.33, { ...at(-0.239, 0.004, 1.48), ...metal })
        for (const n of signs)
          part(0, 0.062, 0.081, 0.326, { ...at(-0.053 + n * 0.078, 0.3), ...stone })
        part(0.353, 0.371, 0.483, 0.592, { ...m, ...rail })
      }
      return
    }
    case '002648.SZ': {
      part(0, 0.514, 0.702, 0.218, { ...at(0, -0.227), ...lattice, cap: s.vent })
      for (let i = 0; i < 4; i++) {
        const p = at(-0.288 + i * 0.19, 0.067)
        const h = 1 - 0.117 * i
        part(0, h, 0.123, 0.136, { ...p, ...metal, round: true })
        if (!simple) {
          belt(h * 0.67, 0.162, 0.162, { ...p, ...amber, round: true })
          part(0.05, 0.371, 0.051, 0.199, { ...at(-0.288 + i * 0.19, 0.21), ...blue })
        }
      }
      part(0.33, 0.382, 0.746, 0.084, { ...at(0, simple ? 0.161 : 0.263, 1.36), ...amber })
      if (!simple) part(0.583, 0.613, 0.636, 0.244, { ...at(0, 0.006, 1.37), ...red })
      return
    }
    case '600026.SH': {
      part(0, 0.346, 0.43, 0.844, { ...stone, profile: flare(0.679) })
      part(0.311, 0.378, 0.448, 0.86, { ...red })
      const bridge = at(0, -0.215)
      part(0.359, 0.812, 0.209, 0.32, { ...bridge, ...ivory })
      part(0.8, 1, 0.361, 0.25, { ...bridge, ...glass, cap: s.vent })
      for (const n of signs) {
        const x = n * 0.103
        part(0.378, 0.461, 0.068, 0.394, { ...at(x, 0.169), ...(n > 0 ? amber : blue) })
        if (!simple) {
          part(0.37, 0.552, 0.091, 0.091, { ...at(x, -0.018), ...metal, round: true })
          for (const z of [0.097, 0.303])
            part(0.456, 0.484, 0.111, 0.039, { ...at(x, z), ...metal })
        }
      }
      if (!simple) {
        part(0.931, 0.948, 0.381, 0.268, { ...bridge, ...ivory })
        part(0.678, 0.702, 0.285, 0.338, { ...bridge, ...rail })
      }
      return
    }

    case '002230.SZ': {
      const heights = [0.32, 0.571, 0.83, 0.464, 1, 0.625]
      for (const [i, h] of heights.entries()) {
        const p = at(-0.317 + 0.127 * i, -0.058 + 0.091 * Math.cos(i))
        part(0, h, 0.093, 0.386, { ...p, ...glass })
        if (!simple) part(h - 0.042, h, 0.103, 0.397, { ...p, ...pool })
      }
      if (!simple) {
        for (let i = -2; i <= 2; i++)
          part(0, 0.122, 0.161, 0.142, {
            ...at(0.146 * i, 0.215 + 0.023 * i * i),
            ...ivory,
            yaw: -0.29 * i,
          })
      }
      return
    }
    case '601698.SH': {
      for (let i = -1; i <= 1; i++) {
        const h = 1 - 0.232 * Math.abs(i),
          p = at(i * 0.278, 0.116 - i * i * 0.225)
        part(0, h, 0.071, 0.071, { ...p, ...metal })
        part(h - 0.259, h - 0.063, 0.31, 0.31, {
          ...p,
          ...ivory,
          round: true,
          profile: flare(0.259),
        })
        if (!simple) {
          part(h - 0.082, h - 0.041, 0.294, 0.294, { ...p, ...stone, ring: true, round: true })
          part(0, 0.178, 0.201, 0.198, { ...p, ...blue })
          part(h - 0.072, h, 0.044, 0.044, { ...p, ...amber, round: true })
        }
      }
      if (!simple) part(0, 0.315, 0.447, 0.139, { ...at(-0.018, -0.28), ...glass, cap: s.solar })
      return
    }
    case '301660.SZ': {
      const p = at(-0.033, -0.116)
      part(0, 0.841, 0.523, 0.539, { ...p, ...metal, cap: s.vent })
      part(0.831, simple ? 1 : 0.989, 0.581, 0.581, { ...p, ...pool, round: true })
      for (const i of [-1, 0, 1]) {
        const q = at(0.256 * i, 0.314 - 0.074 * i * i)
        const yaw = 0.447 * i
        part(0, 0.411 + i * 0.076, 0.157, 0.19, { ...q, ...blue, yaw })
        if (!simple)
          part(0.41 + i * 0.076, 0.429 + i * 0.076, 0.174, 0.198, { ...q, ...metal, yaw })
      }
      if (!simple) {
        for (const i of [-1, 0, 1]) {
          part(0.986, 0.997, 0.019, 0.428, { ...at(-0.033 + i * 0.152, -0.116, 1.45), ...metal })
          part(0.988, 1, 0.428, 0.019, { ...at(-0.033, -0.116 + i * 0.152, 1.44), ...metal })
        }
      }
      return
    }
    case '300759.SZ': {
      const middle = at(0, 0.033)
      part(0, 1, 0.526, 0.568, { ...middle, ...glass, round: true })
      for (const n of signs) {
        const side = at(0.267 * n, -0.082)
        part(0, 0.84, 0.282, 0.394, { ...side, ...ivory, cap: s.garden })
        part(0.444, 0.568, 0.308, 0.42, { ...side, ...glass })
        if (!simple) {
          part(0.035, 0.328, 0.264, 0.297, { ...at(0.255 * n, 0.018), ...clear })
          for (const h of [0.328, 0.669, 0.799]) belt(h, 0.291, 0.417, { ...side, ...metal })
        }
      }
      if (!simple) {
        part(0, 0.069, 0.611, 0.189, { ...at(0, 0.319), ...planted })
        for (const h of [0.093, 0.503, 0.796])
          belt(h, 0.548, 0.59, { ...middle, ...ivory, round: true })
      }
      return
    }
    case '600010.SH': {
      const furnace = at(-0.107, -0.026)
      part(0, 0.746, 0.497, 0.52, { ...furnace, ...stone, round: true, profile: taper(0.519) })
      part(0.702, 1, 0.258, 0.265, { ...furnace, ...red, round: true })
      part(0, 0.633, 0.171, 0.296, { ...at(0.252, 0.013), ...lattice })
      part(0.588, 0.645, 0.383, 0.118, { ...at(0.127, 0.046, 1.53), ...metal })
      part(0.356, 0.391, 0.634, 0.68, { ...furnace, ...amber, ring: true })
      if (!simple) {
        for (const h of [0.147, 0.274, 0.536, 0.706, 0.891]) {
          const r = 0.714 - 0.385 * h
          part(h, h + 0.025, r, r, { ...furnace, ...rail, ring: true })
        }
        for (const n of signs)
          part(0, 0.73, 0.06, 0.09, { ...at(-0.107 + n * 0.196, 0.209), ...lattice })
      }
      return
    }
    case '600436.SH': {
      const hall = at(0, -0.086)
      part(0, 1, 0.486, 0.396, { ...hall, ...sand })
      for (let i = 0; i < 5; i++) {
        const h = 0.2 * (i + 1)
        const w = 0.803 - 0.052 * i
        part(h - 0.098, h, w, w * 0.851, { ...hall, ...stone, profile: taper(0.65, 0.54) })
        if (!simple) belt(h - 0.092, w + 0.016, w * 0.863, { ...hall, ...amber })
      }
      if (!simple) {
        for (const n of signs) {
          part(0, 0.063, 0.207, 0.198, { ...at(0.273 * n, 0.304), ...planted })
          part(0, 0.18, 0.065, 0.117, { ...at(n * 0.166, 0.146), ...red })
        }
        part(0, 0.08, 0.22, 0.276, { ...at(0, 0.218), ...ivory })
      }
      return
    }
    case '688126.SH': {
      const shell = at(-0.023, -0.193)
      part(0, 1, 0.607, 0.317, { ...shell, ...blue, cap: s.chip })
      for (let i = 0; i < 5; i++) {
        const p = at(-0.023, 0.078 + i * 0.014, 1.43)
        const h = 0.12 + i * 0.182
        part(h, h + 0.05, 0.559, 0.559, { ...p, ...metal, round: true })
        if (!simple) {
          part(h + 0.008, h + 0.026, 0.576, 0.576, { ...p, ...clear, round: true })
          part(h + 0.045, h + 0.056, 0.492, 0.492, { ...p, ...pool, round: true })
        }
      }
      return
    }
    case '301165.SZ': {
      for (let i = 0; i < 4; i++) {
        const x = i % 2 ? 0.05 : -0.139
        const p = at(x, -0.016)
        const h = i * 0.25
        part(h, h + 0.25, 0.417, 0.672, { ...p, ...ivory, ...(i === 3 ? { cap: s.solar } : {}) })
        if (!simple) {
          part(h + 0.141, h + 0.226, 0.427, 0.69, { ...p, ...glass })
          part(h + 0.043, h + 0.073, 0.262, 0.113, { ...at(x, 0.318), ...stone })
        }
      }
      part(0, 0.975, 0.113, 0.196, { ...at(0.314, 0.158), ...amber })
      if (!simple) {
        for (const h of [0.253, 0.733])
          part(h, h + 0.05, 0.298, 0.217, { ...at(0.201, 0.158, 1.4), ...metal })
      }
      return
    }
    default:
      plan satisfies never
  }
}
