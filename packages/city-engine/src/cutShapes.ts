import type { CutStudiesPlan } from './cutSites'
import type { SiteParts } from './siteParts'
export function cutShape(plan: CutStudiesPlan, model: SiteParts) {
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
    case '600958.SH': {
      const p = at(0, -0.152)
      part(0, 1, 0.467, 0.387, { ...p, ...glass, cap: s.edge })
      for (const n of signs) part(0, 0.621, 0.062, 0.194, { ...at(n * 0.303, 0.049), ...metal })
      for (const k of simple ? [0, 3] : [0, 1, 2, 3])
        part(0, 0.296 - k * 0.066, 0.537 + k * 0.049, 0.121, {
          ...at(0, 0.073 + k * 0.096, 0.72 + k * 0.06),
          ...ivory,
        })
      if (!simple) {
        part(0.516, 0.59, 0.622, 0.144, { ...at(0, 0.044), ...metal })
        for (const k of [-1, 0, 1])
          part(0.07, 0.893, 0.023, 0.411, { ...at(0.159 * k, -0.152), ...clear })
      }
      return
    }
    case '688729.SH': {
      const p = at(0.032, -0.22)
      part(0, 1, 0.542, 0.251, { ...p, ...ivory, cap: s.vent })
      part(0, 0.36, 0.316, 0.316, { ...at(0, 0.096), ...metal, round: true })
      for (const k of [-1, 0, 1]) {
        const q = at(0.275 * k, 0.318 - 0.254 * Math.abs(k))
        part(0, k < 0 ? 0.547 : 0.481, 0.193, 0.188, { ...q, ...lattice, round: true })
        if (!simple) {
          part(0.372, 0.413, 0.223, 0.216, { ...q, ...clear, round: true })
          part(0.163, 0.313, 0.105 + k * k * 0.1, 0.176, {
            ...at(0.133 * k, 0.197 - 0.12 * k * k),
            ...ivory,
          })
        }
      }
      if (!simple) for (const y of [0.717, 0.815, 0.913]) belt(y, 0.553, 0.269, { ...p, ...blue })
      return
    }
    case '000657.SZ': {
      part(0, 0.471, 0.711, 0.64, { ...at(0, 0, 0.35), ...stone })
      for (const n of signs) {
        part(0.427, 0.841, 0.166, 0.322, { ...at(n * 0.166, -0.031), ...lattice })
        if (!simple)
          for (const y of [0.079, 0.238, 0.371])
            part(y, y + 0.026, 0.279, 0.088, { ...at(0.178 * n, 0.314), ...metal })
      }
      const yaw = 0.583
      if (simple) part(0.819, 1, 0.613, 0.61, { ...at(0, -0.009), ...amber, yaw })
      else
        for (const n of signs) {
          const x = n * 0.226 * Math.cos(yaw),
            z = n * 0.226 * Math.sin(yaw)
          part(0.819, 1, 0.16, 0.612, { ...at(x, -0.009 - z, 1.55), ...amber, yaw })
          part(0.819, 1, 0.292, 0.16, { ...at(z, -0.009 + x, 1.55), ...amber, yaw })
        }
      return
    }
    case '002128.SZ': {
      const p = at(0, -0.243)
      part(0, 0.816, 0.462, 0.23, { ...p, ...glass })
      part(0.808, 1, 0.27, 0.15, { ...p, ...metal, profile: taper(0.786) })
      for (const n of signs) {
        for (const k of simple ? [0, 2] : [0, 1, 2]) {
          const q = at(n * (0.184 + 0.061 * k), -0.026 + 0.149 * k, 0.91)
          part(0, 0.578 - 0.203 * k, 0.286 - 0.058 * k, 0.177, { ...q, ...stone })
          if (!simple)
            part(0.557 - 0.203 * k, 0.59 - 0.203 * k, 0.302 - 0.058 * k, 0.18, { ...q, ...sand })
        }
      }
      if (!simple)
        part(0, 0.012, 0.111, 0.511, { ...at(0, 0.128, 0.45), ...rail, exposedTop: true })
      return
    }
    case '300015.SZ': {
      const p = at(0, -0.044)
      part(0, 1, 0.247, 0.304, { ...p, ...glass, round: true, cap: s.clinic })
      part(0.801, 0.86, 0.472, 0.461, { ...p, ...pool, round: true, ring: true })
      for (const n of signs) {
        const q = at(n * 0.236, 0.017)
        part(0, 0.705, 0.212, 0.594, { ...q, ...ivory, round: true, yaw: -n * 0.21 })
        if (!simple) {
          part(0, 0.612, 0.183, 0.607, { ...q, ...clear, round: true, yaw: -n * 0.21 })
          for (const h of [0.23, 0.347, 0.53])
            belt(h, 0.23, 0.615, { ...q, ...pool, round: true, yaw: -n * 0.21 })
          part(0.682, 0.811, 0.081, 0.109, { ...at(0.172 * n, -0.044), ...glass })
        }
      }
      return
    }
    case '601916.SH': {
      const p = at(0.012, -0.022)
      for (const [low, top] of [
        [0, 0.28],
        [0.396, 0.549],
        [0.663, 0.817],
        [0.939, 1],
      ]) {
        if (!simple || low === 0) part(low, simple ? 1 : top, 0.477, 0.4, { ...p, ...ivory })
        if (!simple) part(low, top, 0.034, 0.43, { ...p, ...red })
      }
      for (const h of [0.261, 0.527, 0.79]) {
        part(h, h + 0.151, 0.661, 0.572, { ...p, ...glass, profile: flare(0.706, 0.704) })
        if (!simple) part(h + 0.136, h + 0.159, 0.682, 0.586, { ...p, ...metal })
      }
      if (!simple) part(0, 0.142, 0.702, 0.554, { ...p, ...lattice })
      return
    }
    case '601186.SH': {
      part(0, 1, 0.486, 0.226, { ...at(-0.036, -0.205), ...lattice, cap: s.vent })
      const p = at(0.014, 0.151)
      part(0, 0.321, 0.5, 0.499, { ...p, ...metal, ring: true, round: true })
      part(0, 0.397, 0.125, 0.124, { ...p, ...red, round: true })
      if (!simple)
        for (let k = 0; k < 10; k++) {
          const yaw = (k * Math.PI) / 5
          part(0.301, 0.373, 0.074, 0.068, {
            ...at(0.014 + Math.sin(yaw) * 0.214, 0.151 + Math.cos(yaw) * 0.215, 1.43),
            ...amber,
            yaw,
          })
        }
      return
    }
    case '002311.SZ': {
      const p = at(-0.191, -0.14)
      part(0, 1, 0.311, 0.315, { ...p, ...lattice, cap: s.garden })
      part(0.418, 0.526, 0.52, 0.131, { ...at(0, -0.128), ...clear })
      part(0, 0.658, 0.129, 0.155, { ...at(0.256, -0.117), ...ivory, profile: flare(0.531) })
      for (const n of signs) {
        const q = at(0.165 * n, 0.199 + 0.061 * n)
        part(0, 0.164, 0.291, 0.264, { ...q, ...pool, round: true })
        if (!simple) {
          part(0.127, 0.193, 0.309, 0.278, { ...q, ...ivory, round: true, ring: true })
          part(0, 0.183, 0.307, 0.279, { ...q, ...planted, round: true, ring: true })
        }
      }
      if (!simple) part(0.538, 0.617, 0.172, 0.181, { ...at(0.256, -0.117), ...glass })
      return
    }
    case '601012.SH': {
      const p = at(0.004, -0.057)
      part(0, 1, 0.571, 0.367, { ...p, ...glass, cap: s.solar })
      for (const k of [-1, 0, 1]) {
        const q = at(k * 0.213, 0.143, 1.23)
        part(0.08, 0.947, 0.199, 0.077, { ...q, ...stone, yaw: -0.298 })
        if (!simple) {
          for (const y of [0.269, 0.45, 0.62])
            belt(y, 0.199, 0.081, { ...q, ...metal, yaw: -0.298 })
          part(0.935, 0.99, 0.044, 0.483, { ...at(k * 0.214, -0.024, 1.47), ...ivory })
        }
      }
      return
    }

    case '002027.SZ': {
      part(0, 1, 0.561, 0.398, { ...at(0, -0.088), ...lattice })
      for (const n of signs) {
        const h = n > 0 ? 0.641 : 0.194
        part(0.025, 0.973, 0.117, 0.149, { ...at(n * 0.182, 0.152), ...metal })
        part(h, h + 0.195, 0.139, 0.172, { ...at(n * 0.181, 0.193, 1.27), ...clear })
        if (!simple) {
          part(h + 0.033, h + 0.22, 0.075, 0.061, { ...at(n * 0.094, 0.138), ...pool })
          for (const k of signs)
            part(0.018, 0.972, 0.022, 0.037, { ...at(n * 0.183 + 0.062 * k, 0.219), ...stone })
        }
      }
      return
    }
    case '605117.SH': {
      part(0, 1, 0.437, 0.411, { ...at(-0.122, -0.044), ...glass, cap: s.vent })
      part(0, 0.49, 0.263, 0.362, { ...at(0.209, -0.024), ...ivory })
      for (const n of signs)
        part(0.452, 0.563, 0.077, 0.088, { ...at(0.205 + 0.056 * n, 0.039), ...stone, round: true })
      for (const k of simple ? [0, 4] : [0, 1, 2, 3, 4]) {
        part(0.091, 0.887, 0.046, 0.209, {
          ...at(-0.31 + 0.093 * k, 0.208),
          ...metal,
          profile: taper(0.935, 0.616),
        })
        if (!simple) part(0.082, 0.861, 0.012, 0.182, { ...at(-0.309 + 0.093 * k, 0.241), ...blue })
      }
      return
    }
    case '601991.SH': {
      for (const n of signs) {
        const p = at(0.167 * n, -0.115),
          h = n < 0 ? 1 : 0.698
        part(0, h, 0.311, 0.393, { ...p, ...lattice, cap: s.vent })
        part(0, 0.607, 0.049, 0.074, { ...at(n * 0.271, 0.242), ...stone })
        if (!simple) {
          part(0.021, h - 0.053, 0.046, 0.408, { ...p, ...amber })
          for (const y of [0.312, 0.421, 0.542])
            part(y, y + 0.021, 0.065, 0.256, { ...at(n * 0.271, 0.181), ...rail })
        }
      }
      for (const h of simple ? [0.542] : [0.312, 0.421, 0.542])
        part(h, h + 0.027, 0.613, 0.059, { ...at(0, 0.248), ...metal })
      return
    }
    case '002241.SZ': {
      const p = at(-0.067, -0.062)
      part(0, 0.958, 0.434, 0.444, { ...p, ...stone, round: true })
      part(0.936, 1, 0.374, 0.384, { ...p, ...pool, round: true, profile: taper(0.773) })
      for (const k of simple ? [0, 2, 4] : [0, 1, 2, 3, 4]) {
        const w = 0.636 - k * 0.035
        part(0.121 + k * 0.166, 0.225 + k * 0.166, w, w, { ...p, ...glass, round: true })
        if (!simple) belt(0.113 + k * 0.166, w + 0.02, w + 0.02, { ...p, ...metal, round: true })
      }
      part(0, 0.462, 0.157, 0.181, { ...at(0.255, 0.159), ...ivory, cap: s.chip })
      return
    }
    case '002602.SZ': {
      for (const k of [-1, 0, 1]) {
        const p = at(0.267 * k, -0.034)
        part(0, 1 - Math.abs(k) * 0.132, 0.171, 0.494, { ...p, ...stone, cap: s.vent })
        if (!simple) {
          belt(0.389, 0.18, 0.511, { ...p, ...blue })
          part(0, 0.799, 0.117, 0.044, { ...at(0.267 * k, 0.217), ...lattice })
        }
      }
      for (const y of simple ? [0.376, 0.627] : [0.212, 0.376, 0.528, 0.627])
        part(y, y + 0.044, 0.531, 0.084, { ...at(0, 0.107, 1.12), ...clear })
      return
    }
    case '600115.SH': {
      const p = at(0, -0.01)
      part(0, 0.884, 0.214, 0.718, { ...p, ...ivory, round: true })
      part(0.766, 1, 0.19, 0.133, { ...at(0, -0.251), ...red, profile: taper(0.285, 0.627) })
      for (const n of signs) {
        const q = at(n * 0.211, -0.069)
        part(0.44, 0.592, 0.413, 0.168, {
          ...q,
          ...ivory,
          yaw: n * 0.43,
          profile: taper(0.84, 0.724),
        })
        if (!simple) {
          part(0.429, 0.621, 0.051, 0.142, { ...at(n * 0.392, -0.152), ...red, yaw: n * 0.43 })
          part(0.216, 0.45, 0.092, 0.183, { ...at(n * 0.241, -0.019), ...glass, round: true })
          part(0, 0.299, 0.069, 0.106, { ...at(n * 0.194, -0.082), ...metal })
        }
      }
      part(0.531, 0.734, 0.174, 0.164, { ...at(0, 0.297), ...glass, round: true })
      return
    }
    case '002028.SZ': {
      for (const n of [-1, 0, 1]) {
        const p = at(n * 0.233, n * 0.084)
        part(0, 0.976, 0.072, 0.079, { ...p, ...metal, round: true })
        if (!simple)
          for (const y of [0.212, 0.376, 0.54, 0.709])
            part(y, y + 0.085, 0.196, 0.184, { ...p, ...ivory, round: true, profile: taper(0.463) })
      }
      part(0.922, 1, 0.633, 0.124, { ...at(0, 0, 1.41), ...blue, yaw: -0.342 })
      part(0, 0.177, 0.685, 0.33, { ...at(0, 0, 0.42), ...glass, yaw: -0.342 })
      return
    }
    case '601077.SH': {
      for (const k of [-1, 0, 1]) {
        const p = at(k * 0.226, -k * 0.189)
        part(0, 0.717 + k * 0.283, 0.227, 0.353, { ...p, ...stone })
        if (!simple) {
          part(0.196, 0.653 + k * 0.283, 0.237, 0.369, { ...p, ...lattice })
          for (const n of signs)
            part(0, 0.665 + k * 0.283, 0.034, 0.379, {
              ...at(k * 0.226 + 0.081 * n, -k * 0.189),
              ...metal,
            })
        }
      }
      const q = at(-0.231, 0.364, 1.18)
      part(0.099, 0.312, 0.18, 0.056, { ...q, ...ivory })
      part(0.148, 0.275, 0.101, 0.066, { ...q, ...amber, round: true })
      return
    }
    case '601669.SH': {
      part(0, 0.058, 0.757, 0.571, { ...at(0, 0.075, 0.315), ...pool })
      for (const k of [-1, 0, 1]) {
        const p = at(k * 0.241, -0.181 + 0.084 * k * k)
        part(0, 1 - Math.abs(k) * 0.083, 0.287, 0.242, {
          ...p,
          ...ivory,
          yaw: -0.417 * k,
          profile: taper(0.964, 0.247),
        })
        if (!simple) {
          for (const y of [0.271, 0.541, 0.84])
            belt(y, 0.271, 0.217 - y * 0.105, { ...p, ...metal, yaw: -0.417 * k })
        }
      }
      part(0.042, 0.422, 0.201, 0.179, { ...at(0.244, 0.196), ...lattice, cap: s.vent })
      return
    }

    case '600522.SH': {
      const p = at(-0.126, -0.088),
        q = at(0.18, 0.159)
      part(0, 1, 0.333, 0.329, { ...p, ...lattice, round: true, cap: s.vent })
      part(0, 0.577, 0.258, 0.25, { ...q, ...stone, round: true })
      for (const y of [0.066, 0.527])
        part(y, y + 0.06, 0.409, 0.401, { ...q, ...ivory, round: true })
      if (!simple) {
        for (const k of [0, 1, 2, 3])
          part(0.128 + k * 0.097, 0.211 + k * 0.097, 0.304, 0.299, { ...q, ...amber, round: true })
        part(0, 0.044, 0.244, 0.693, { ...at(-0.206, 0.043, 0.47), ...metal })
        part(0.087, 0.113, 0.444, 0.048, { ...at(-0.053, 0.267, 1.32), ...amber, yaw: -0.135 })
        for (const y of [0.616, 0.681, 0.761, 0.817])
          belt(y, 0.345, 0.341, { ...p, ...amber, round: true })
      }
      return
    }
    case '002001.SZ': {
      const p = at(-0.046, -0.053)
      part(0, 0.947, 0.415, 0.402, { ...p, ...ivory })
      part(0.921, 1, 0.334, 0.323, { ...p, ...clear, profile: taper(0.771) })
      for (const k of simple ? [0, 2, 4] : [0, 1, 2, 3, 4, 5, 6, 7]) {
        const a = k * 0.63,
          y = 0.029 + 0.105 * k
        part(y, y + 0.19, 0.171 - k * 0.009, 0.172 - k * 0.007, {
          ...at(-0.046 + Math.sin(a) * 0.268, -0.053 + Math.cos(a) * 0.276),
          ...amber,
          yaw: a,
          profile: taper(0.374),
        })
      }
      if (!simple) for (const y of [0.278, 0.62, 0.884]) belt(y, 0.469, 0.446, { ...p, ...glass })
      return
    }
    case '300442.SZ': {
      const p = at(0, -0.066)
      part(0, 0.913, 0.618, 0.402, { ...p, ...lattice })
      part(0.871, 1, 0.315, 0.279, { ...p, ...stone, cap: s.vent })
      for (const n of signs) {
        part(0.074, 0.966, 0.074, 0.069, { ...at(n * 0.232, 0.158), ...pool, round: true })
        part(0.918, 0.964, 0.084, 0.311, { ...at(n * 0.232, 0.024), ...pool })
        if (!simple) {
          part(0.929, 0.969, 0.106, 0.067, { ...at(n * 0.172, -0.121), ...pool })
          for (const h of [0.163, 0.416, 0.682])
            belt(h, 0.084, 0.081, { ...at(n * 0.232, 0.158), ...rail, round: true })
        }
      }
      return
    }
    case '000617.SZ': {
      const p = at(-0.029, -0.018)
      part(0, 0.322, 0.756, 0.46, { ...p, ...glass })
      for (const n of signs) {
        part(0.297, 0.904, 0.17, 0.34, {
          ...at(-0.029 + n * 0.135, -0.018),
          ...metal,
          profile: taper(0.318, 0.32),
        })
        if (!simple) {
          part(0, 0.236, 0.272, 0.247, { ...at(n * 0.194, 0.244), ...lattice })
          if (n === 1)
            for (const y of [0.411, 0.552, 0.693]) belt(y, 0.397, 0.286, { ...p, ...stone })
        }
      }
      part(0.891, 1, 0.394, 0.274, { ...p, ...amber })
      if (!simple) part(0.928, 0.976, 0.403, 0.28, { ...p, ...clear })
      return
    }
    case '603195.SH': {
      const p = at(0.011, -0.05)
      part(0, 1, 0.518, 0.394, { ...p, ...ivory, profile: taper(0.91, 0.72) })
      part(0.78, 0.938, 0.192, 0.087, { ...at(0.004, 0.109), ...red })
      part(0.552, 0.701, 0.067, 0.091, { ...at(0.011, 0.122), ...stone })
      for (const n of signs) {
        part(0.238, 0.405, 0.084, 0.082, {
          ...at(0.119 * n + 0.011, 0.129),
          ...stone,
          yaw: n * 0.563,
        })
        if (!simple) part(0.167, 0.845, 0.034, 0.328, { ...at(0.011 + 0.25 * n, -0.05), ...glass })
      }
      return
    }
    case '601127.SH': {
      for (const n of signs) {
        part(0, 0.927, 0.086, 0.536, { ...at(0.254 * n, -0.026), ...lattice })
        if (!simple) {
          for (const k of signs)
            part(0, 0.9, 0.119, 0.124, {
              ...at(0.254 * n, 0.241 * k - 0.026),
              ...metal,
              round: true,
            })
        }
      }
      part(0.897, 1, 0.683, 0.675, { ...at(0, -0.026, 1.47), ...red, cap: s.vent })
      part(0.102, 0.391, 0.427, 0.312, { ...at(0, -0.026), ...stone, profile: taper(0.728, 0.766) })
      part(0.523, 0.899, 0.416, 0.334, { ...at(0, -0.026), ...metal, profile: flare(0.718) })
      if (!simple) part(0, 0.133, 0.649, 0.549, { ...at(0, -0.026, 0.289), ...stone })
      return
    }
    case '002353.SZ': {
      part(0, 0.71, 0.596, 0.359, { ...at(0, -0.12), ...lattice, cap: s.vent })
      for (const n of signs) {
        const p = at(n * 0.321, 0.037)
        part(0, 1, 0.061, 0.135, { ...p, ...amber })
        if (!simple) for (const y of [0.392, 0.825]) belt(y, 0.083, 0.152, { ...p, ...metal })
      }
      part(0.89, 1, 0.754, 0.136, { ...at(0, 0.039), ...amber })
      for (const k of simple ? [0] : [-1, 0, 1]) {
        const p = at(0.176 * k, 0.148)
        part(0, 0.467, 0.141, 0.268, { ...p, ...metal, round: true })
        if (!simple) {
          part(0.417, 0.481, 0.154, 0.284, { ...p, ...red, round: true })
          part(0.466, 0.559, 0.067, 0.127, { ...p, ...stone, round: true })
        }
      }
      return
    }
    default:
      plan satisfies never
  }
}
