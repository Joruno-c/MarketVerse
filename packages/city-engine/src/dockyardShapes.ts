import type { DockyardStudiesPlan } from './dockyardSites'
import type { SiteParts } from './siteParts'
export function dockyardShape(plan: DockyardStudiesPlan, model: SiteParts) {
  const {
    part,
    simple,
    s,
    metal,
    taper,
    flare,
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
    case '3996.HK': {
      part(0, 1, 0.313, 0.472, {
        ...at(-0.207, -0.071),
        ...stone,
        yaw: -0.079,
        profile: taper(0.637),
      })
      part(0, 0.723, 0.162, 0.376, {
        ...at(-0.007, 0.022),
        ...sand,
        yaw: 0.142,
        profile: taper(0.62),
      })
      part(0, 0.391, 0.253, 0.341, { ...at(0.247, 0.126), ...glass, cap: s.vent })
      part(0.105, 0.178, 0.428, 0.105, { ...at(0.092, 0.192, 1.35), ...pool, yaw: -0.224 })
      if (!simple) part(0.106, 0.81, 0.074, 0.189, { ...at(-0.072, 0.167, 1.24), ...pool })
      if (!simple) part(0.741, 0.83, 0.083, 0.461, { ...at(-0.072, 0.017, 1.21), ...pool })
      if (!simple)
        part(0.266, 0.395, 0.098, 0.097, { ...at(0.293, 0.057), ...metal, round: true, ring: true })
      return
    }

    case '3668.HK': {
      part(0, 1, 0.184, 0.198, { ...at(0.218, -0.129), ...lattice, profile: taper(0.536) })
      part(0.318, 0.506, 0.135, 0.395, { ...at(0.192, 0.042), ...stone })
      for (const k of [-1, 0, 1])
        part(0, 0.447 - 0.175 * k, 0.364, 0.165, { ...at(-0.145, 0.168 * k), ...sand })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.371 - 0.175 * k, 0.432 - 0.175 * k, 0.373, 0.173, {
            ...at(-0.145, 0.168 * k),
            ...stone,
          })
      if (!simple)
        for (const n of signs)
          part(0.117, 0.862, 0.029, 0.197, { ...at(0.223 + 0.09 * n, -0.129), ...metal })
      if (!simple) part(0.884, 0.977, 0.243, 0.208, { ...at(0.214, -0.129), ...metal, round: true })
      return
    }

    case '1772.HK': {
      part(0, 0.648, 0.717, 0.279, { ...at(0, -0.221), ...glass })
      for (const k of [-1, 0, 1])
        part(0.618, 0.946 - 0.054 * k, 0.219, 0.285, {
          ...at(k * 0.215, -0.22),
          ...ivory,
          profile: taper(0.344, 0.816),
        })
      part(0, 0.028, 0.746, 0.447, { ...at(0, 0.154, 0.379), ...pool })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.017, 0.048, 0.193, 0.374, { ...at(k * 0.22, 0.167), ...pool, exposedTop: true })
      if (!simple)
        for (const n of signs)
          part(0.01, 0.069, 0.034, 0.482, { ...at(n * 0.105, 0.143), ...ivory })
      if (!simple) part(0.02, 0.08, 0.733, 0.021, { ...at(0, 0.149), ...ivory })
      return
    }

    case '6821.HK': {
      for (const n of signs)
        part(0, 0.618 + n * 0.157, 0.159, 0.207, {
          ...at(0.186 * n, -0.057),
          ...clear,
          round: true,
        })
      for (const n of signs)
        part(0.598 + n * 0.157, 0.843 + n * 0.157, 0.079, 0.079, {
          ...at(0.186 * n, -0.057),
          ...metal,
          round: true,
        })
      part(0, 0.393, 0.624, 0.219, { ...at(0.018, 0.167), ...glass })
      if (!simple)
        for (const n of signs)
          part(0.787 + n * 0.157, 0.843 + n * 0.157, 0.263, 0.282, {
            ...at(0.186 * n, -0.057),
            ...ivory,
            round: true,
          })
      if (!simple)
        for (const n of signs)
          part(0.387 + n * 0.157, 0.463 + n * 0.157, 0.183, 0.224, {
            ...at(0.186 * n, -0.057),
            ...pool,
            round: true,
          })
      if (!simple)
        part(0.312, 0.461, 0.224, 0.118, { ...at(0.003, 0.231), ...ivory, cap: s.clinic })
      return
    }

    case '2196.HK': {
      for (const k of [0, 1, 2]) {
        const x = k === 1 ? 0.092 : -0.081,
          y = k * 0.303
        part(y, y + 0.249, 0.534, 0.39, { ...at(x, -0.033), ...blue })
        part(y + 0.231, k === 2 ? 1 : y + 0.329, 0.567, 0.521, { ...at(x, 0.057), ...ivory })
        if (!simple) part(y + 0.052, y + 0.157, 0.542, 0.217, { ...at(x, 0.087), ...clear })
      }
      if (!simple) part(0.922, 1, 0.252, 0.234, { ...at(-0.087, 0.028), ...clear, cap: s.clinic })
      return
    }

    case '0148.HK': {
      for (const n of signs) part(0, 1, 0.078, 0.316, { ...at(n * 0.271, -0.019), ...stone })
      part(0, 0.183, 0.626, 0.386, { ...at(0, -0.011), ...metal })
      part(0.799, 0.958, 0.626, 0.386, { ...at(0, -0.011), ...metal })
      for (const k of simple ? [0, 3] : [0, 1, 2, 3, 4]) {
        part(0.241 + 0.114 * k, 0.319 + 0.114 * k, 0.476, 0.445, { ...at(0, 0.017), ...amber })
        if (!simple)
          part(0.316 + 0.114 * k, 0.337 + 0.114 * k, 0.483, 0.459, { ...at(0, 0.017), ...planted })
      }
      return
    }

    case '0285.HK': {
      part(0, 1, 0.479, 0.088, { ...at(0, -0.154), ...metal })
      part(0, 0.938, 0.45, 0.068, { ...at(0, 0.143), ...stone })
      part(0.68, 0.91, 0.176, 0.192, { ...at(0.105, -0.031), ...glass, round: true })
      part(0.362, 0.418, 0.113, 0.313, { ...at(-0.098, -0.034), ...amber })
      if (!simple)
        for (const n of signs)
          part(0.081, 0.889, 0.071, 0.126, { ...at(n * 0.191, 0.132), ...metal })
      if (!simple) part(0.213, 0.86, 0.296, 0.112, { ...at(0.026, 0.144), ...lattice })
      if (!simple)
        part(0.672, 0.836, 0.123, 0.128, { ...at(-0.115, -0.063), ...clear, round: true })
      return
    }

    case '9626.HK': {
      part(0, 1, 0.57, 0.386, { ...at(-0.034, -0.091), ...glass })
      for (const k of [0, 1, 2, 3]) {
        const x = k % 2 ? -0.117 : 0.095,
          y = 0.187 + k * 0.193
        part(y, y + 0.074, 0.319 + k * 0.069, 0.108, { ...at(x, 0.148), ...(k % 2 ? ivory : pool) })
        if (!simple) part(y - 0.017, y + 0.012, 0.718, 0.043, { ...at(0, 0.118), ...metal })
        if (!simple) part(y + 0.02, y + 0.05, 0.126, 0.04, { ...at(x - 0.046, 0.193), ...blue })
      }
      if (!simple) part(0, 0.114, 0.548, 0.144, { ...at(0, 0.122), ...stone })
      return
    }

    case '0392.HK': {
      for (const n of signs)
        for (const k of [-1, 0, 1]) {
          const x = k * 0.237,
            z = n * 0.172,
            h = n < 0 ? 0.953 - 0.047 * k : 0.53 - 0.087 * k
          part(0, h, 0.202, 0.208, { ...at(x, z), ...ivory, round: true })
          if (!simple)
            part(h - 0.117, h, 0.22, 0.222, {
              ...at(x, z),
              ...glass,
              round: true,
              profile: taper(0.412),
            })
        }
      if (!simple) part(0.238, 0.306, 0.777, 0.084, { ...at(0, 0.011), ...pool })
      if (!simple) part(0, 0.348, 0.064, 0.091, { ...at(0.361, 0.013), ...metal, round: true })
      return
    }

    case '2607.HK': {
      part(0, 1, 0.435, 0.433, { ...at(-0.13, -0.074), ...lattice })
      part(0, 0.816, 0.159, 0.282, { panel: 'sideFin', ...at(0.224, 0.039), ...stone })
      part(0.392, 0.56, 0.279, 0.168, { ...at(0.154, 0.134), ...amber })
      if (!simple)
        for (const k of [0, 1, 2, 3, 4])
          part(0.077 + k * 0.174, 0.171 + k * 0.174, 0.361, 0.126, {
            ...at(-0.113, 0.169),
            ...ivory,
          })
      if (!simple)
        for (const k of [0, 1, 2, 3])
          part(0.091 + k * 0.174, 0.162 + k * 0.174, 0.166, 0.087, {
            ...at(-0.129, 0.213),
            ...glass,
          })
      if (!simple) part(0.397, 0.548, 0.172, 0.104, { ...at(0.219, 0.226), ...clear })
      return
    }

    case '9863.HK': {
      part(0, 1, 0.492, 0.267, { ...at(0, -0.178), ...glass, cap: s.vent })
      part(0, 0.696, 0.378, 0.361, { ...at(-0.149, 0.132), ...metal, round: true, ring: true })
      part(0, 0.465, 0.277, 0.277, { ...at(0.196, 0.138), ...amber, round: true, ring: true })
      part(0.431, 0.498, 0.337, 0.106, { ...at(0.016, 0.082), ...stone })
      if (!simple) part(0.046, 0.592, 0.094, 0.101, { ...at(0.196, 0.138), ...stone, round: true })
      if (!simple) part(0.047, 0.796, 0.111, 0.122, { ...at(-0.149, 0.132), ...clear, round: true })
      if (!simple)
        for (const h of [0.212, 0.318, 0.385])
          part(h, h + 0.04, 0.297, 0.303, { ...at(0.196, 0.138), ...red, round: true, ring: true })
      return
    }

    case '2018.HK': {
      part(0, 0.946, 0.517, 0.348, { ...at(0, -0.096), ...lattice })
      for (const n of signs)
        part(0.045, 1, 0.091, 0.207, {
          ...at(0.239 * n, 0.104),
          ...metal,
          profile: flare(0.461, 0.872),
        })
      part(0.357, 0.636, 0.359, 0.193, { ...at(0, 0.158), ...amber })
      if (!simple)
        for (const n of signs)
          part(0.182, 0.879, 0.039, 0.072, { ...at(0.178 * n, 0.209), ...stone })
      if (!simple)
        for (const n of signs)
          part(0.384, 0.619, 0.086, 0.112, { ...at(0.175 * n, 0.226), ...ivory })
      if (!simple)
        for (const y of [0.177, 0.283, 0.79, 0.869])
          part(y, y + 0.029, 0.552, 0.318, { ...at(0, -0.119), ...clear })
      return
    }

    case '3898.HK': {
      part(0, 0.253, 0.704, 0.49, { ...at(0, -0.048), ...stone })
      for (const n of signs)
        part(0.232, 1, 0.271, 0.263, { ...at(0.172 * n, -0.138), ...ivory, cap: s.chip })
      for (const n of signs) part(0.622, 0.724, 0.12, 0.314, { ...at(0.171 * n, 0.048), ...metal })
      if (!simple)
        for (const n of signs)
          part(0.026, 0.689, 0.14, 0.092, { ...at(0.172 * n, 0.207), ...amber })
      if (!simple)
        for (const n of signs)
          part(0.336, 0.798, 0.285, 0.274, { ...at(0.171 * n, -0.139), ...lattice })
      if (!simple) part(0.081, 0.167, 0.647, 0.128, { ...at(0, 0.243), ...ivory })
      return
    }

    case '0023.HK': {
      part(0, 0.943, 0.286, 0.484, { panel: 'sideFrame', ...at(-0.163, -0.026), ...ivory })
      part(0, 1, 0.421, 0.268, { ...at(0.093, -0.125), ...glass })
      part(0.284, 0.417, 0.368, 0.297, { ...at(0.145, 0.102), ...amber, yaw: -0.49 })
      if (!simple)
        for (const k of [-2, -1, 0, 1, 2])
          part(0, 0.314, 0.037, 0.046, {
            ...at(0.152 + k * 0.077, 0.137 - k * 0.04),
            ...ivory,
            round: true,
          })
      if (!simple)
        for (const y of [0.423, 0.577, 0.73, 0.868])
          part(y, y + 0.073, 0.295, 0.499, { ...at(-0.162, -0.026), ...lattice })
      if (!simple) part(0, 0.221, 0.249, 0.122, { ...at(0.183, 0.067), ...clear, yaw: -0.49 })
      return
    }

    case '3661.HK': {
      for (const k of [-2, -1, 0, 1, 2]) {
        const h = [0.623, 0.843, 1, 0.677, 0.438][k + 2]
        part(0, h, 0.121, 0.412, { ...at(0.137 * k, -0.038), ...glass })
        if (!simple) part(h - 0.067, h, 0.137, 0.427, { ...at(0.137 * k, -0.038), ...pool })
      }
      if (!simple)
        for (const n of signs)
          part(0, 0.321, 0.105, 0.109, { ...at(0.309 * n, 0.202), ...ivory, round: true })
      if (!simple) part(0.107, 0.17, 0.681, 0.294, { ...at(0, 0.061), ...metal })
      return
    }

    case '1735.HK': {
      part(0, 1, 0.554, 0.278, { ...at(-0.018, -0.181), ...lattice, cap: s.solar })
      for (const k of [-1, 0, 1])
        part(0.043, 0.422 - 0.037 * k, 0.194, 0.387, {
          ...at(k * 0.225, 0.146),
          ...blue,
          yaw: 0.213,
          cap: s.solar,
        })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.329, 0.727, 0.024, 0.261, { ...at(k * 0.226, 0.039), ...metal })
      if (!simple) part(0.67, 0.775, 0.502, 0.109, { ...at(0, -0.024), ...metal })
      if (!simple)
        for (const n of signs)
          part(0.625, 0.986, 0.039, 0.179, { ...at(0.199 * n, -0.089), ...ivory })
      return
    }

    case '1258.HK': {
      part(0, 0.933, 0.414, 0.419, {
        ...at(-0.061, -0.081),
        ...stone,
        round: true,
        profile: taper(0.776),
      })
      part(0, 0.172, 0.225, 0.41, { ...at(0.135, 0.149), ...amber, yaw: -0.361 })
      part(0.914, 1, 0.325, 0.327, { ...at(-0.061, -0.081), ...red, round: true, ring: true })
      if (!simple)
        for (const k of [0, 1, 2, 3, 4])
          part(0.088 + 0.171 * k, 0.169 + 0.171 * k, 0.433 - 0.019 * k, 0.445 - 0.018 * k, {
            ...at(-0.061, -0.081),
            ...metal,
            round: true,
            ring: true,
          })
      if (!simple) part(0.083, 0.764, 0.039, 0.044, { ...at(0.042, 0.062), ...red })
      if (!simple) part(0, 0.203, 0.249, 0.175, { ...at(0.223, 0.284), ...metal })
      return
    }

    case '6655.HK': {
      for (const n of signs)
        part(0, 0.933 + n * 0.067, 0.259, 0.253, {
          ...at(0.186 * n, -0.103),
          ...ivory,
          round: true,
        })
      part(0, 0.472, 0.553, 0.192, { ...at(-0.044, 0.201), ...sand })
      part(0.42, 0.611, 0.093, 0.377, { ...at(-0.136, 0.066), ...metal, yaw: 0.291 })
      if (!simple)
        for (const n of signs)
          for (const y of [0.319, 0.464, 0.792])
            part(y, y + 0.027, 0.269, 0.265, { ...at(0.186 * n, -0.103), ...metal, round: true })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.113, 0.377, 0.094, 0.216, { ...at(0.146 * k, 0.201), ...glass })
      return
    }

    case '0576.HK': {
      for (const n of signs)
        part(0, 0.642 + n * 0.119, 0.198, 0.346, { ...at(n * 0.246, -0.024), ...glass })
      for (const n of signs)
        part(0.608 + n * 0.119, 0.881 + n * 0.119, 0.25, 0.385, {
          ...at(n * 0.246, -0.024),
          ...ivory,
          profile: taper(0.686, 0.428),
        })
      part(0.322, 0.446, 0.397, 0.139, { ...at(0, 0.133), ...clear })
      if (!simple)
        for (const n of signs)
          part(0, 0.013, 0.108, 0.803, {
            ...at(0.067 * n, 0.036, 0.373),
            ...stone,
            exposedTop: true,
          })
      if (!simple)
        for (const n of signs) part(0, 0.342, 0.039, 0.082, { ...at(0.134 * n, 0.135), ...metal })
      if (!simple) part(0.437, 0.479, 0.428, 0.143, { ...at(0, 0.136), ...ivory })
      return
    }

    case '0008.HK': {
      part(0, 0.719, 0.473, 0.399, { ...at(-0.058, -0.114), ...lattice })
      for (const k of [-1, 0, 1])
        part(0.69, 1 - 0.082 * Math.abs(k), 0.034, 0.047, {
          ...at(-0.058 + 0.143 * k, -0.114),
          ...metal,
        })
      part(0, 0.28, 0.586, 0.184, { ...at(0.039, 0.161), ...stone })
      if (!simple)
        for (const n of signs)
          part(0.131, 0.696, 0.043, 0.104, { ...at(0.146 * n, 0.069), ...pool })
      if (!simple)
        for (const n of signs)
          part(0.249, 0.287, 0.051, 0.241, { ...at(0.146 * n, 0.117), ...metal })
      if (!simple) part(0.673, 0.749, 0.479, 0.403, { ...at(0, -0.11), ...blue })
      return
    }

    case '1688.HK': {
      part(0, 1, 0.322, 0.338, { ...at(-0.131, -0.122), ...glass })
      part(0, 0.847, 0.134, 0.179, { ...at(0.172, -0.107), ...metal })
      part(0.719, 0.836, 0.214, 0.517, { ...at(0.114, 0.089), ...amber })
      part(0.562, 0.731, 0.179, 0.166, { ...at(0.131, 0.228), ...stone, round: true })
      if (simple) part(0, 0.349, 0.285, 0.316, { ...at(0.131, 0.228), ...lattice })
      part(0.337, 0.413, 0.362, 0.379, { ...at(0.131, 0.228), ...metal, round: true, ring: true })
      if (!simple) part(0, 0.187, 0.417, 0.327, { ...at(0.141, 0.229), ...lattice })
      if (!simple)
        for (const n of signs)
          part(0.098, 0.37, 0.049, 0.053, { ...at(0.131 + 0.145 * n, 0.218), ...metal })
      return
    }

    case '6963.HK': {
      part(0, 1, 0.406, 0.39, {
        ...at(-0.044, -0.061),
        ...glass,
        round: true,
        profile: taper(0.693),
      })
      part(0.769, 0.883, 0.656, 0.513, { ...at(-0.044, -0.061), ...amber, round: true, ring: true })
      part(0.665, 0.732, 0.581, 0.469, { ...at(-0.044, -0.061), ...amber, round: true, ring: true })
      if (!simple)
        for (let i = -3; i <= 3; i++)
          part(0, 0.084, 0.038, 0.112, {
            ...at(-0.044 + 0.344 * Math.sin(i * 0.492), -0.061 + 0.397 * Math.cos(i * 0.492)),
            ...amber,
            yaw: 0.492 * i,
          })
      if (!simple)
        part(0.017, 0.352, 0.052, 0.049, { ...at(0.086, 0.12), ...metal, profile: taper(0.35) })
      return
    }

    case '1193.HK': {
      part(0, 1, 0.541, 0.28, { ...at(0.033, -0.198), ...lattice })
      for (const n of signs)
        part(0, 0.684, 0.131, 0.15, { ...at(0.161 * n, 0.107), ...metal, round: true })
      for (const n of signs)
        part(0.643, 0.739, 0.194, 0.204, {
          ...at(0.161 * n, 0.107),
          ...red,
          round: true,
          ring: true,
        })
      if (!simple)
        for (const n of signs)
          part(0.188, 0.281, 0.084, 0.491, { ...at(0.161 * n, 0.054), ...pool })
      if (!simple)
        for (const n of signs)
          part(0.524, 0.819, 0.047, 0.053, { ...at(0.161 * n, 0.107), ...stone, round: true })
      if (!simple) part(0.219, 0.314, 0.333, 0.068, { ...at(0, 0.281), ...metal })
      if (!simple) part(0, 0.011, 0.096, 0.718, { ...at(0.33, 0.03), ...sand, exposedTop: true })
      return
    }

    case '0659.HK': {
      part(0, 1, 0.211, 0.246, { ...at(-0.038, -0.018), ...glass })
      part(0.311, 0.412, 0.694, 0.669, { ...at(0.016, -0.059), ...stone, round: true, ring: true })
      if (simple)
        for (const n of signs) part(0, 0.598, 0.065, 0.107, { ...at(0.204 * n, 0.167), ...ivory })
      part(0.577, 0.687, 0.651, 0.619, { ...at(-0.088, 0.041), ...metal, round: true, ring: true })
      part(0.156, 0.331, 0.095, 0.434, { ...at(0.279, 0.142), ...stone, yaw: 0.095 })
      if (!simple)
        for (const n of signs) part(0, 0.591, 0.053, 0.103, { ...at(0.173 * n, 0.166), ...ivory })
      if (!simple)
        for (const n of signs) part(0, 0.61, 0.063, 0.079, { ...at(0.203 * n, -0.219), ...ivory })
      if (!simple) part(0.733, 0.86, 0.265, 0.302, { ...at(-0.038, -0.018), ...clear })
      return
    }

    case '0220.HK': {
      part(0, 1, 0.547, 0.302, { ...at(-0.003, -0.136), ...sand })
      part(0.72, 0.828, 0.648, 0.121, { ...at(0, 0.104), ...metal })
      part(0.092, 0.785, 0.479, 0.072, { ...at(0, 0.026), ...clear })
      if (!simple)
        for (let i = -3; i <= 3; i++)
          part(0.261 - 0.039 * Math.abs(i), 0.777, 0.045, 0.068, {
            ...at(i * 0.066, 0.126),
            ...amber,
            round: true,
          })
      if (!simple)
        for (const n of signs)
          part(0.09, 0.812, 0.049, 0.109, { ...at(0.258 * n, 0.107), ...ivory })
      if (!simple) part(0.042, 0.235, 0.508, 0.201, { ...at(0, 0.181), ...blue })
      return
    }

    case '9995.HK': {
      part(0, 0.694, 0.216, 0.327, { ...at(0, -0.054), ...glass })
      for (const n of signs)
        part(0.556, 0.879, 0.183, 0.277, {
          ...at(n * 0.138, -0.034),
          ...ivory,
          profile: flare(0.385, 0.881),
        })
      for (const n of signs)
        part(0.839, 1, 0.172, 0.25, { ...at(n * 0.19, -0.028), ...planted, cap: s.garden })
      if (!simple)
        for (const n of signs)
          part(0.666, 0.928, 0.074, 0.261, { ...at(n * 0.247, -0.039), ...glass })
      if (!simple)
        for (const n of signs)
          part(0.426, 0.661, 0.102, 0.165, { ...at(n * 0.117, 0.012), ...lattice })
      if (!simple) part(0, 0.158, 0.357, 0.456, { ...at(0, -0.047), ...ivory })
      return
    }
    default:
      plan satisfies never
  }
}
