import type { ForgeStudiesPlan } from './forgeSites'
import type { SiteParts } from './siteParts'
export function forgeShape(plan: ForgeStudiesPlan, model: SiteParts) {
  const {
    part,
    simple,
    s,
    rail,
    metal,
    taper,
    flare,
    ivory,
    stone,
    amber,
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
    case '301377.SZ': {
      part(0, 1, 0.566, 0.342, { ...at(0.042, -0.146), ...glass, cap: s.vent })
      part(0, 0.534, 0.481, 0.425, { ...at(0, 0.151), ...metal, round: true, ring: true })
      if (!simple)
        for (let i = 0; i < 8; i++)
          part(0.324, 0.607, 0.071, 0.075, {
            ...at(0.226 * Math.sin(i * 0.785), 0.151 + 0.209 * Math.cos(i * 0.785)),
            ...stone,
            round: true,
            profile: taper(0.678),
          })
      if (!simple)
        part(0.339, 0.404, 0.501, 0.452, { ...at(0, 0.151), ...amber, round: true, ring: true })
      return
    }

    case '688585.SH': {
      part(0, 1, 0.483, 0.297, { ...at(-0.124, -0.164), ...lattice, cap: s.garden })
      for (const n of signs)
        part(0.117, 0.369, 0.567, 0.134, {
          ...at(n * 0.083, 0.119 + 0.092 * n),
          ...ivory,
          yaw: -0.322,
          profile: taper(0.267, 0.664),
        })
      if (!simple)
        for (const n of signs)
          part(0, 0.119, 0.213, 0.101, {
            ...at(n * 0.083, 0.119 + 0.092 * n),
            ...metal,
            yaw: -0.322,
          })
      if (!simple) part(0, 0.763, 0.156, 0.258, { ...at(0.243, -0.067), ...clear, round: true })
      if (!simple) part(0.729, 0.792, 0.167, 0.269, { ...at(0.243, -0.067), ...amber, round: true })
      return
    }

    case '600236.SH': {
      part(0, 1, 0.44, 0.323, { ...at(-0.14, -0.139), ...sand, yaw: 0.065, profile: taper(0.628) })
      part(0, 0.677, 0.271, 0.362, {
        ...at(0.209, -0.12),
        ...stone,
        yaw: -0.172,
        profile: taper(0.724),
      })
      part(0, 0.09, 0.744, 0.335, { ...at(0, 0.214, 0.38), ...pool })
      for (const n of signs)
        part(0.06, 0.529, 0.204, 0.284, { ...at(0.173 * n, 0.108), ...glass, round: true })
      if (!simple)
        for (const n of signs)
          part(0.491, 0.562, 0.225, 0.241, { ...at(0.173 * n, 0.108), ...metal, round: true })
      if (!simple)
        for (const n of signs)
          part(0.536, 0.609, 0.126, 0.143, { ...at(0.173 * n, 0.108), ...amber, round: true })
      if (!simple) part(0.628, 0.689, 0.657, 0.207, { ...at(0, 0.05), ...ivory })
      return
    }

    case '600039.SH': {
      for (const n of signs) part(0, 1, 0.109, 0.359, { ...at(0.258 * n, 0), ...lattice })
      part(0.325, 0.388, 0.802, 0.25, { ...at(0, 0.017), ...metal })
      for (const n of signs) part(0, 0.214, 0.201, 0.551, { ...at(0.307 * n, 0.009), ...sand })
      if (!simple)
        for (const n of signs)
          for (const k of signs) {
            part(0.331, 0.669, 0.018, 0.021, { ...at(0.134 * n, 0.154 * k), ...rail })
            part(0.645, 0.689, 0.218, 0.024, { ...at(0.181 * n, 0.154 * k), ...ivory })
          }
      if (!simple)
        for (const n of signs) {
          part(0.35, 0.384, 0.813, 0.03, { ...at(0, 0.148 * n), ...amber })
          part(0.627, 0.675, 0.298, 0.037, { ...at(0, 0.154 * n), ...ivory })
        }
      if (!simple)
        part(0, 0.013, 0.413, 0.784, { ...at(0, 0.009, 0.442), ...pool, exposedTop: true })
      return
    }

    case '001965.SZ': {
      part(0, 1, 0.471, 0.271, { ...at(-0.118, -0.182), ...lattice })
      part(0.463, 0.542, 0.754, 0.249, { ...at(0, 0.17), ...blue })
      for (const k of [-1, 0, 1]) part(0, 0.473, 0.041, 0.113, { ...at(k * 0.23, 0.164), ...ivory })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.247, 0.114, 0.133, { ...at(k * 0.23, 0.211), ...amber })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.129, 0.203, 0.117, 0.112, { ...at(k * 0.23, 0.239), ...clear })
      if (!simple)
        for (const n of signs)
          part(0, 0.011, 0.122, 0.464, { ...at(0.114 * n, 0.188, 0.43), ...rail, exposedTop: true })
      return
    }

    case '000425.SZ': {
      part(0, 0.256, 0.535, 0.314, { ...at(0.046, 0.02), ...stone })
      part(0.228, 0.418, 0.297, 0.29, { ...at(0.052, 0.006), ...metal, round: true })
      part(0.389, 0.877, 0.143, 0.143, {
        ...at(0.045, 0.01, 1.18),
        ...amber,
        profile: taper(0.658),
      })
      part(0.814, 1, 0.688, 0.115, {
        ...at(0.012, 0.041, 1.35),
        ...amber,
        yaw: 0.399,
        profile: taper(0.85, 0.694),
      })
      if (!simple)
        for (const n of signs)
          for (const k of signs)
            part(0.021, 0.107, 0.083, 0.252, {
              ...at(0.241 * n, 0.241 * k),
              ...metal,
              yaw: -0.336 * n * k,
            })
      if (!simple)
        for (const n of signs)
          for (const k of signs)
            part(0, 0.12, 0.083, 0.088, { ...at(0.279 * n, 0.342 * k), ...stone, round: true })
      if (!simple) part(0.459, 0.875, 0.027, 0.036, { ...at(-0.273, 0.161, 1.29), ...rail })
      if (!simple) part(0.395, 0.461, 0.089, 0.055, { ...at(-0.273, 0.161), ...stone })
      return
    }

    case '002179.SZ': {
      for (const n of signs)
        part(0, 0.927 + 0.073 * n, 0.284, 0.221, {
          ...at(0.156 * n, -0.192),
          ...glass,
          cap: s.chip,
        })
      part(0, 0.326, 0.601, 0.343, { ...at(0, 0.143), ...metal })
      part(0.32, 0.383, 0.48, 0.25, { ...at(0, 0.143), ...stone })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0.379, 0.541, 0.055, 0.058, {
              ...at(0.155 * k, 0.147 + 0.076 * n),
              ...amber,
              round: true,
            })
      if (!simple)
        for (const n of signs)
          part(0.316, 0.578, 0.074, 0.33, { ...at(0.284 * n, 0.143), ...ivory })
      return
    }

    case '688146.SH': {
      part(0, 1, 0.279, 0.341, { ...at(-0.198, -0.127), ...glass })
      part(0.771, 0.862, 0.497, 0.513, { ...at(0.12, 0.023), ...metal })
      for (const k of [-1, 0, 1])
        part(0, 0.573 - 0.082 * k, 0.121, 0.162, {
          ...at(0.092 + 0.143 * k, 0.126),
          ...ivory,
          round: true,
        })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.559 - 0.082 * k, 0.661 - 0.082 * k, 0.128, 0.167, {
            ...at(0.092 + 0.143 * k, 0.126),
            ...(k < 0 ? blue : k ? red : amber),
            profile: taper(0.417),
          })
      if (!simple)
        for (const n of signs)
          for (const k of signs)
            part(0, 0.811, 0.034, 0.032, { ...at(0.123 + 0.229 * k, 0.035 + 0.222 * n), ...metal })
      return
    }

    case '600023.SH': {
      part(0, 0.807, 0.477, 0.287, { ...at(0, -0.151), ...lattice })
      for (const n of signs) part(0, 0.921, 0.079, 0.248, { ...at(0.264 * n, 0.118), ...metal })
      part(0.887, 1, 0.782, 0.157, { ...at(0, 0.127), ...metal })
      part(0.469, 0.557, 0.718, 0.059, { ...at(0, 0.191), ...ivory })
      if (!simple)
        for (const n of signs)
          for (const h of [0.181, 0.35, 0.574, 0.801])
            part(h, h + 0.04, 0.11, 0.257, { ...at(0.264 * n, 0.114), ...stone })
      if (!simple) part(0, 0.016, 0.249, 0.459, { ...at(0, 0.159), ...rail, exposedTop: true })
      return
    }

    case '600160.SH': {
      part(0, 1, 0.406, 0.351, { ...at(-0.082, -0.093), ...lattice, cap: s.vent })
      for (const n of signs) part(0, 0.236, 0.249, 0.181, { ...at(0.187 * n, 0.183), ...ivory })
      if (!simple)
        for (const k of [0, 1, 2, 3])
          part(0.271 + k * 0.165, 0.325 + k * 0.165, 0.461, 0.073, {
            ...at(-0.039, 0.107),
            ...pool,
          })
      if (!simple)
        for (const k of [0, 1, 2])
          part(0.293 + k * 0.165, 0.486 + k * 0.165, 0.057, 0.069, {
            ...at(-0.039 + (k % 2 ? 0.204 : -0.204), 0.107),
            ...pool,
            round: true,
          })
      part(0.792, 0.885, 0.464, 0.198, { ...at(-0.042, 0.024), ...glass, round: true })
      return
    }

    case '688172.SH': {
      part(0, 1, 0.521, 0.084, { ...at(0.013, -0.215), ...ivory })
      for (const n of signs)
        part(0, 0.712 + n * 0.091, 0.052, 0.293, { ...at(0.262 * n, -0.03), ...metal })
      for (const k of simple ? [0, 3] : [0, 1, 2, 3]) {
        part(0.084 + k * 0.183, 0.16 + k * 0.183, 0.513, 0.514, {
          ...at(0, 0.047),
          ...glass,
          round: true,
        })
        if (!simple)
          part(0.145 + k * 0.183, 0.181 + k * 0.183, 0.525, 0.527, {
            ...at(0, 0.047),
            ...stone,
            round: true,
          })
      }
      return
    }

    case '688036.SH': {
      part(0, 1, 0.243, 0.366, { ...at(0, -0.017), ...clear })
      for (const i of [0, 1, 2, 3]) {
        const x = i % 2 ? -0.133 : 0.133,
          y = i * 0.227
        part(y, y + 0.193, 0.427, 0.384, { ...at(x, -0.028), ...glass })
        if (!simple) part(y + 0.181, y + 0.209, 0.463, 0.415, { ...at(x, -0.028), ...ivory })
        if (!simple) part(y + 0.04, y + 0.11, 0.451, 0.074, { ...at(x, 0.117), ...pool })
      }
      return
    }

    case '000975.SZ': {
      part(0, 0.736, 0.364, 0.428, { ...at(-0.172, 0.006), ...stone, profile: taper(0.573, 0.719) })
      part(0, 0.521, 0.063, 0.216, {
        ...at(-0.121, 0.115),
        ...amber,
        yaw: 0.412,
        profile: flare(0.422),
      })
      part(0, 0.914, 0.218, 0.196, { ...at(0.178, -0.042), ...lattice, profile: taper(0.398) })
      part(0.902, 1, 0.244, 0.238, { ...at(0.178, -0.042), ...metal, round: true, ring: true })
      part(0, 0.26, 0.283, 0.174, { ...at(0.137, 0.213), ...sand })
      if (!simple)
        for (const n of signs)
          part(0, 0.71, 0.04, 0.058, { ...at(0.157 + 0.119 * n, -0.013), ...metal })
      if (!simple) part(0.218, 0.93, 0.031, 0.041, { ...at(0.199, 0.083), ...rail })
      return
    }

    case '002460.SZ': {
      for (const n of signs)
        part(0.175, 0.897 + 0.103 * n, 0.32, 0.335, {
          ...at(0.216 * n, -0.126),
          ...ivory,
          round: true,
          profile: flare(0.361),
        })
      for (const n of signs)
        part(0, 0.382, 0.187, 0.176, { ...at(0.216 * n, -0.126), ...lattice, round: true })
      part(0, 0.241, 0.464, 0.176, { ...at(0, 0.189), ...glass })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.041, 0.171 - 0.036 * k, 0.129, 0.115, {
            ...at(0.097 * k, 0.326),
            ...ivory,
            yaw: 0.217 * k,
            profile: taper(0.41),
          })
      if (!simple)
        for (const n of signs)
          part(0.679, 0.739, 0.322, 0.331, {
            ...at(0.205 * n, -0.124),
            ...metal,
            round: true,
            ring: true,
          })
      if (!simple) part(0.212, 0.313, 0.531, 0.125, { ...at(0, 0.081), ...clear })
      return
    }

    case '300866.SZ': {
      part(0, 0.864, 0.562, 0.316, { ...at(0, 0), ...ivory })
      part(0.828, 1, 0.503, 0.29, { ...at(0, 0), ...metal, profile: taper(0.859) })
      for (const n of signs)
        part(0.971, 1, 0.151, 0.109, { ...at(0.129 * n, 0), ...stone, exposedTop: true })
      if (!simple)
        for (const k of [0, 1, 2, 3])
          part(0.229 + k * 0.136, 0.324 + k * 0.136, 0.159, 0.038, { ...at(0.049, 0.163), ...pool })
      if (!simple) part(0.061, 0.794, 0.028, 0.051, { ...at(-0.211, 0.166), ...stone })
      return
    }

    case '600377.SH': {
      for (const n of signs)
        part(0, 0.748 + n * 0.056, 0.253, 0.614, { ...at(0.229 * n, -0.031), ...ivory })
      for (const n of signs)
        part(0.742 + n * 0.056, 0.932 + n * 0.068, 0.275, 0.666, {
          ...at(0.229 * n, -0.031),
          ...stone,
          profile: taper(0.086, 0.962),
        })
      part(0, 0.014, 0.189, 0.756, { ...at(0, 0.021, 0.471), ...pool, exposedTop: true })
      part(0.193, 0.251, 0.318, 0.108, { ...at(0, 0.18, 1.36), ...ivory })
      if (!simple)
        for (const n of signs)
          for (const z of [-0.192, 0, 0.192])
            part(0.143, 0.647, 0.257, 0.094, { ...at(0.229 * n, z), ...lattice })
      if (!simple)
        for (const n of signs)
          part(0.584, 0.621, 0.284, 0.612, { ...at(0.229 * n, -0.029), ...stone })
      return
    }

    case '600875.SH': {
      part(0, 1, 0.204, 0.21, { ...at(-0.048, -0.014), ...lattice, round: true })
      part(0, 0.436, 0.618, 0.62, { ...at(-0.048, -0.014), ...stone, round: true })
      for (const i of simple ? [0, 2, 4] : [0, 1, 2, 3, 4, 5]) {
        const a = (Math.PI * i) / 3
        part(0.427, 0.859, 0.082, 0.253, {
          ...at(-0.048 + 0.205 * Math.sin(a), -0.014 + 0.205 * Math.cos(a)),
          ...metal,
          yaw: a + 0.418,
          profile: taper(0.703, 0.854),
        })
      }
      if (!simple) part(0, 0.35, 0.571, 0.091, { ...at(-0.048, 0.309), ...clear })
      return
    }

    case '601018.SH': {
      for (const n of signs) part(0, 0.924, 0.088, 0.224, { ...at(n * 0.254, -0.012), ...blue })
      part(0.889, 1, 0.742, 0.161, { ...at(0, -0.027), ...blue })
      part(0, 0.135, 0.741, 0.456, { ...at(0, 0.11), ...metal })
      if (!simple)
        for (const n of signs)
          for (const k of [0, 1, 2])
            part(0.121 + k * 0.123, 0.261 + k * 0.123, 0.177, 0.148, {
              ...at(0.176 * n, 0.151 + 0.021 * k),
              ...(k % 2 ? ivory : n < 0 ? red : amber),
            })
      if (!simple) part(0.132, 0.227, 0.389, 0.157, { ...at(0, 0.298), ...rail })
      if (!simple) part(0.471, 0.949, 0.037, 0.034, { ...at(0.059, 0.038), ...stone })
      return
    }

    case '600066.SH': {
      part(0, 1, 0.684, 0.419, { ...at(0.013, -0.13), ...glass, cap: s.vent })
      for (const n of signs) part(0, 0.301, 0.206, 0.351, { ...at(0.167 * n, 0.166), ...ivory })
      if (!simple)
        for (const n of signs)
          part(0.112, 0.261, 0.211, 0.347, { ...at(0.167 * n, 0.192), ...lattice })
      if (!simple)
        for (const k of [-2, -1, 0, 1, 2])
          part(0.534, 0.861, 0.086, 0.089, { ...at(0.125 * k, 0.084), ...clear })
      if (!simple)
        for (const n of signs) part(0, 0.082, 0.238, 0.108, { ...at(0.167 * n, 0.232), ...stone })
      return
    }

    case '000938.SZ': {
      part(0, 1, 0.452, 0.354, { ...at(0, -0.118), ...lattice })
      for (const n of signs) part(0.421, 0.502, 0.118, 0.416, { ...at(0.286 * n, 0.092), ...pool })
      part(0.427, 0.514, 0.591, 0.12, { ...at(0, 0.235), ...pool })
      for (const n of signs)
        part(0, 0.647, 0.131, 0.32, { panel: 'sideFin', ...at(0.286 * n, -0.142), ...metal })
      if (!simple)
        for (const n of signs) part(0, 0.462, 0.063, 0.061, { ...at(0.261 * n, 0.231), ...ivory })
      if (!simple)
        for (const k of [-2, -1, 0, 1, 2])
          part(0.481, 0.576, 0.073, 0.084, { ...at(k * 0.125, 0.233), ...ivory })
      return
    }

    case '002422.SZ': {
      part(0, 1, 0.582, 0.302, { ...at(0, -0.103), ...lattice, cap: s.clinic })
      part(0.802, 0.867, 0.584, 0.217, { ...at(0.014, 0.146), ...ivory })
      for (const n of signs) part(0, 0.887, 0.05, 0.139, { ...at(0.207 * n, 0.157), ...ivory })
      if (!simple)
        for (const n of signs)
          part(0.299, 0.782, 0.145, 0.103, {
            ...at(0.111 * n, 0.151),
            ...clear,
            profile: flare(0.477),
          })
      if (!simple)
        for (const n of signs)
          part(0.377, 0.509, 0.127, 0.122, { ...at(0.111 * n, 0.164), ...pool })
      if (!simple)
        for (const n of signs)
          part(0.241, 0.311, 0.031, 0.051, { ...at(0.111 * n, 0.148), ...ivory, round: true })
      if (!simple) part(0.101, 0.178, 0.584, 0.137, { ...at(0.014, 0.146), ...ivory })
      return
    }

    case '000807.SZ': {
      part(0, 0.337, 0.236, 0.332, { ...at(0.205, -0.061), ...stone })
      part(0.293, 1, 0.094, 0.096, { ...at(0.205, -0.061), ...metal, round: true })
      for (const k of simple ? [0, 2, 4] : [0, 1, 2, 3, 4, 5]) {
        part(0.124 * k, 0.124 * (k + (simple ? 2 : 1)), 0.391, 0.322, {
          ...at(-0.139, 0.043),
          ...metal,
          yaw: k % 2 ? 1.57 : 0,
          profile: taper(0.839, 0.84),
        })
      }
      if (!simple) part(0.821, 0.912, 0.117, 0.12, { ...at(0.205, -0.061), ...glass, round: true })
      return
    }

    case '000988.SZ': {
      part(0, 1, 0.267, 0.371, { ...at(-0.236, -0.109), ...glass })
      part(0, 0.293, 0.261, 0.381, { ...at(0.235, 0.11), ...stone })
      part(0.541, 0.577, 0.576, 0.034, { ...at(-0.024, 0.023, 1.38), ...red, yaw: -0.365 })
      for (const n of signs)
        part(0.089, 0.693, 0.067, 0.197, { ...at(0.098 * n, 0.019 + 0.036 * n), ...clear })
      if (!simple)
        for (const n of signs)
          part(0.617, 0.729, 0.094, 0.209, { ...at(0.098 * n, 0.019 + 0.036 * n), ...metal })
      if (!simple) part(0.289, 0.326, 0.039, 0.245, { ...at(0.218, 0.117), ...red })
      return
    }

    case '001979.SZ': {
      part(0, 0.31, 0.439, 0.621, { ...at(0.003, 0.096), ...stone, profile: flare(0.693, 0.891) })
      part(0.297, 0.572, 0.376, 0.484, { ...at(0.003, 0.009), ...ivory })
      part(0.528, 0.731, 0.316, 0.335, { ...at(0.003, -0.038), ...glass })
      part(0.682, 1, 0.071, 0.137, { ...at(0.044, -0.083), ...red })
      part(0.562, 0.96, 0.024, 0.034, { ...at(-0.103, 0.097), ...metal })
      if (!simple)
        for (const y of [0.341, 0.429, 0.514])
          part(y, y + 0.04, 0.392, 0.512, { ...at(0.003, 0.009), ...lattice })
      if (!simple) part(0, 0.086, 0.684, 0.733, { ...at(0, 0.031, 0.35), ...sand })
      return
    }

    case '000977.SZ': {
      for (const n of signs) part(0, 1, 0.213, 0.396, { ...at(0.168 * n, -0.076), ...stone })
      for (const k of simple ? [0, 2] : [0, 1, 2, 3]) {
        for (const n of signs) {
          part(0.067 + k * 0.219, 0.219 + k * 0.219, 0.169, 0.228, {
            ...at(0.168 * n, 0.104 + 0.043 * k),
            ...lattice,
          })
          if (!simple)
            part(0.105 + k * 0.219, 0.132 + k * 0.219, 0.077, 0.018, {
              ...at(0.168 * n, 0.227 + 0.043 * k),
              ...amber,
            })
        }
      }
      return
    }

    case '601298.SH': {
      part(0, 0.139, 0.688, 0.576, { ...at(0.037, 0.046), ...pool })
      for (const n of signs) part(0.038, 0.892, 0.106, 0.148, { ...at(0.214 * n, -0.021), ...blue })
      part(0.841, 1, 0.613, 0.141, { ...at(0, -0.038), ...blue })
      part(0.112, 0.188, 0.712, 0.139, { ...at(0.038, 0.154), ...metal })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0.118, 0.241, 0.114, 0.103, { ...at(0.252 * n, -0.131 + k * 0.137), ...ivory })
      if (!simple)
        for (const n of signs)
          part(0.185, 0.291, 0.113, 0.087, { ...at(0.074 * n, 0.159), ...amber })
      return
    }
    default:
      plan satisfies never
  }
}
