import type { SailStudiesPlan } from './sailSites'
import type { SiteParts } from './siteParts'
export function sailShape(plan: SailStudiesPlan, model: SiteParts) {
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
    case 'DLR': {
      part(0, 0.786, 0.653, 0.447, { ...at(0, 0.013), ...lattice })
      part(0.752, 1, 0.556, 0.397, { ...at(-0.019, -0.011), ...stone, cap: s.vent })
      for (const n of signs) part(0.052, 0.89, 0.094, 0.222, { ...at(n * 0.298, 0.171), ...sand })
      if (!simple)
        for (let i = -3; i <= 3; i++)
          part(0.052, 0.784, 0.033, 0.051, { ...at(i * 0.074, 0.239), ...sand })
      if (!simple) part(0.678, 0.736, 0.672, 0.053, { ...at(0, 0.251), ...amber })
      if (!simple)
        for (const n of signs) part(0.63, 0.821, 0.076, 0.361, { ...at(n * 0.31, -0.055), ...sand })
      return
    }

    case 'TRGP': {
      part(0, 0.648, 0.348, 0.224, { ...at(-0.047, -0.183), ...stone, cap: s.vent })
      for (const n of signs) part(0, 0.892, 0.073, 0.104, { ...at(n * 0.201, 0.151), ...metal })
      for (const n of signs)
        part(0.844, 1, 0.122, 0.559, { ...at(n * 0.127, 0.061), ...blue, yaw: -0.38 * n })
      part(0.706, 0.871, 0.184, 0.323, { ...at(0, 0.003), ...glass })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.335, 0.142, 0.183, { ...at(0.162 * k, -0.266), ...ivory, round: true })
      if (!simple)
        for (const n of signs) part(0.736, 0.94, 0.08, 0.121, { ...at(n * 0.252, 0.251), ...amber })
      if (!simple)
        for (const n of signs)
          part(0.711, 0.77, 0.071, 0.548, { ...at(n * 0.12, 0.061), ...metal, yaw: -0.38 * n })
      return
    }

    case 'LNG': {
      part(0, 1, 0.185, 0.209, { ...at(0, -0.135), ...lattice, cap: s.vent })
      for (let i = 0; i < 5; i++) {
        const a = 1.25664 * i
        part(0, 0.489 + 0.061 * Math.cos(a), 0.217, 0.216, {
          ...at(Math.sin(a) * 0.271, -0.041 - Math.cos(a) * 0.251),
          ...ivory,
          round: true,
          profile: taper(0.94),
        })
        if (!simple)
          part(0.277, 0.307, 0.226, 0.226, {
            ...at(Math.sin(a) * 0.271, -0.041 - Math.cos(a) * 0.251),
            ...blue,
            round: true,
          })
      }
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.116, 0.111, 0.319, { ...at(0.175 * k, 0.271), ...pool })
      if (!simple) part(0.829, 0.882, 0.207, 0.227, { ...at(0, -0.134), ...amber })
      return
    }

    case 'SLB': {
      for (const n of signs)
        part(0, 0.73, 0.19, 0.557, { ...at(n * 0.253, -0.043), ...lattice, cap: s.garden })
      for (const n of signs) part(0.608, 1, 0.032, 0.045, { ...at(n * 0.195, 0.161), ...metal })
      part(0.718, 0.807, 0.358, 0.588, { ...at(0, -0.024, 1.09), ...ivory })
      if (!simple)
        for (const n of signs)
          part(0.799, 0.894, 0.135, 0.592, { ...at(n * 0.146, -0.027), ...ivory })
      if (!simple)
        for (const n of signs)
          part(0.864, 0.963, 0.086, 0.616, { ...at(n * 0.233, -0.032), ...ivory })
      if (!simple)
        for (const n of signs) part(0.609, 1, 0.031, 0.046, { ...at(n * 0.195, -0.241), ...metal })
      if (!simple) part(0.143, 0.759, 0.292, 0.454, { ...at(0, -0.038), ...clear })
      if (!simple) part(0.481, 0.516, 0.384, 0.033, { ...at(0, 0.226), ...stone })
      return
    }

    case 'ROST': {
      part(0, 1, 0.422, 0.367, { ...at(-0.015, -0.024), ...lattice, cap: s.edge })
      part(0.582, 0.663, 0.451, 0.289, { ...at(-0.102, 0.115), ...blue })
      part(0.679, 0.763, 0.478, 0.282, { ...at(0.056, 0.163), ...blue })
      if (!simple) part(0.598, 0.641, 0.431, 0.03, { ...at(-0.112, 0.264), ...clear })
      if (!simple) part(0.694, 0.741, 0.473, 0.031, { ...at(0.057, 0.308), ...clear })
      if (!simple)
        for (const n of signs)
          part(0, 0.975, 0.043, 0.412, { panel: 'sideBand', ...at(n * 0.179, -0.045), ...metal })
      if (!simple) part(0, 0.125, 0.582, 0.321, { ...at(0, 0.122), ...sand })
      return
    }

    case 'ALL': {
      part(0, 1, 0.566, 0.191, { ...at(0.014, -0.218), ...glass, cap: s.garden })
      for (const n of signs)
        part(0, 0.622 + 0.093 * n, 0.168, 0.362, {
          ...at(n * 0.222, 0.017),
          ...lattice,
          yaw: -0.17 * n,
        })
      part(0, 0.054, 0.309, 0.374, { ...at(0, 0.129), ...pool, round: true, exposedTop: true })
      part(0.288, 0.361, 0.23, 0.099, { ...at(-0.12, 0.174), ...clear })
      part(0.417, 0.483, 0.307, 0.096, { ...at(0.128, 0.201), ...clear })
      if (!simple)
        for (const n of signs)
          part(0, 0.429 + 0.06 * n, 0.042, 0.049, { ...at(n * 0.025, 0.194), ...sand })
      if (!simple)
        for (const n of signs)
          part(0.651, 0.731, 0.119, 0.191, { ...at(n * 0.22, -0.129), ...ivory })
      if (!simple) part(0.3, 0.423, 0.102, 0.091, { ...at(0, 0.192), ...lattice })
      return
    }

    case 'CAH': {
      part(0, 1, 0.448, 0.228, { ...at(0, -0.187), ...ivory, cap: s.clinic })
      part(0, 0.671, 0.223, 0.428, { ...at(-0.228, 0.018), ...glass, yaw: -0.21 })
      part(0, 0.544, 0.251, 0.322, { ...at(0.208, 0.071), ...glass, yaw: 0.36 })
      part(0.575, 0.791, 0.213, 0.219, { ...at(-0.183, 0.145), ...clear })
      part(0.225, 0.444, 0.236, 0.276, { ...at(0.116, 0.122, 1.24), ...clear })
      if (!simple)
        for (const n of signs)
          part(0.571 + 0.097 * (n + 1), 0.594 + 0.097 * (n + 1), 0.237, 0.24, {
            ...at(-0.182, 0.147),
            ...red,
          })
      if (!simple)
        for (const n of signs)
          part(0.215 + 0.103 * (n + 1), 0.239 + 0.103 * (n + 1), 0.257, 0.292, {
            ...at(0.116, 0.122, 1.24),
            ...red,
          })
      if (!simple) part(0, 0.171, 0.235, 0.246, { ...at(0.009, 0.039), ...planted })
      return
    }

    case 'NXPI': {
      part(0, 0.352, 0.557, 0.572, { ...at(0, 0), ...stone })
      part(0.339, 0.419, 0.394, 0.395, { ...at(-0.064, 0.073), ...clear, round: true })
      part(0, 1, 0.188, 0.219, { ...at(0.211, -0.209), ...lattice })
      part(0.83, 0.916, 0.409, 0.09, { ...at(0.083, -0.091), ...metal, yaw: 0.732 })
      part(0.468, 0.861, 0.047, 0.048, {
        ...at(-0.052, 0.024),
        ...amber,
        round: true,
        profile: flare(0.42),
      })
      if (!simple)
        part(0.411, 0.435, 0.318, 0.318, {
          ...at(-0.063, 0.072),
          ...amber,
          round: true,
          ring: true,
        })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.411, 0.445, 0.032, 0.184, { ...at(0.051 * k - 0.065, 0.087), ...ivory })
      if (!simple) part(0.933, 0.966, 0.204, 0.232, { ...at(0.211, -0.212), ...blue })
      return
    }

    case 'NU': {
      part(0, 1, 0.265, 0.436, { ...at(-0.173, -0.084), ...glass, yaw: 0.168, cap: s.garden })
      part(0, 0.873, 0.239, 0.463, { ...at(0.143, 0.062), ...lattice, yaw: 0.168 })
      part(0.541, 0.651, 0.507, 0.159, { ...at(-0.058, -0.138), ...clear, yaw: 0.168 })
      part(0.121, 0.209, 0.532, 0.326, {
        ...at(0.023, 0.066),
        ...{ skin: s.enamel, color: { r: 0.33, g: 0.083, b: 0.626 } },
        yaw: 0.168,
      })
      if (!simple)
        for (let i = 0; i < 3; i++)
          part(0.333 + i * 0.192, 0.374 + i * 0.192, 0.26, 0.488, {
            ...at(0.143, 0.062),
            ...{ skin: s.enamel, color: { r: 0.33, g: 0.083, b: 0.626 } },
            yaw: 0.168,
          })
      if (!simple) part(0.779, 0.835, 0.458, 0.121, { ...at(-0.066, 0.135), ...clear, yaw: 0.168 })
      if (!simple)
        part(0.922, 0.957, 0.286, 0.456, {
          ...at(-0.166, -0.082),
          ...{ skin: s.enamel, color: { r: 0.452, g: 0.116, b: 0.772 } },
          yaw: 0.168,
        })
      return
    }

    case 'NDAQ': {
      part(0, 1, 0.287, 0.344, { ...at(-0.102, -0.108), ...stone })
      part(0, 0.923, 0.421, 0.427, { ...at(0.054, 0.069), ...blue, round: true })
      part(0.915, 0.949, 0.443, 0.449, { ...at(0.054, 0.069), ...metal, round: true })
      part(0, 0.787, 0.183, 0.233, { ...at(-0.146, 0.113), ...glass })
      if (!simple)
        for (let i = 0; i < 7; i++)
          part(0.124 + i * 0.112, 0.144 + i * 0.112, 0.438, 0.444, {
            ...at(0.054, 0.069),
            ...pool,
            round: true,
          })
      if (!simple) part(0.031, 0.112, 0.471, 0.477, { ...at(0.054, 0.077), ...clear, round: true })
      if (!simple) part(0, 0.514, 0.133, 0.207, { ...at(0.221, -0.076), ...lattice })
      return
    }

    case 'EW': {
      part(0, 0.683, 0.31, 0.31, { ...at(0, -0.021), ...clear, round: true })
      for (let i = 0; i < 3; i++) {
        const a = -0.39 + i * 2.0944,
          x = 0.19 * Math.sin(a),
          z = 0.19 * Math.cos(a),
          y = 1 - i * 0.105
        part(0, y, 0.368, 0.182, {
          ...at(x, z),
          ...ivory,
          round: true,
          yaw: a,
          profile: taper(0.916, 0.768),
        })
        if (!simple)
          part(0.62 * y, 0.71 * y, 0.349, 0.171, { ...at(x, z), ...glass, round: true, yaw: a })
        if (!simple)
          part(0.847 * y, 0.927 * y, 0.358, 0.166, {
            ...at(x, z),
            ...red,
            round: true,
            ring: true,
            yaw: a,
          })
      }
      if (!simple)
        part(0.678, 0.703, 0.265, 0.265, { ...at(0, -0.021), ...planted, round: true, ring: true })
      return
    }

    case 'WPM': {
      part(0, 0.22, 0.63, 0.539, { ...at(-0.042, -0.042), ...sand, yaw: -0.22 })
      part(0.196, 0.419, 0.527, 0.404, { ...at(0, -0.079), ...stone, yaw: -0.44 })
      part(0.395, 0.56, 0.409, 0.293, { ...at(0.038, -0.111), ...sand, yaw: -0.58 })
      part(0.521, 1, 0.194, 0.189, { ...at(0.138, -0.126), ...lattice, yaw: -0.63, cap: s.vent })
      part(0.38, 0.681, 0.123, 0.433, { ...at(0.003, 0.032), ...amber, yaw: -0.576 })
      if (!simple)
        for (let i = 0; i < 4; i++)
          part(0, 0.21 + 0.118 * i, 0.097, 0.121, {
            ...at(-0.233 + 0.054 * i, 0.223 - 0.077 * i),
            ...amber,
            yaw: -0.536,
          })
      if (!simple) part(0.729, 0.788, 0.164, 0.245, { ...at(0.155, -0.112), ...metal, yaw: -0.625 })
      return
    }

    case 'PSA': {
      part(0, 0.636, 0.572, 0.322, { ...at(-0.035, -0.097), ...stone })
      part(0.605, 0.696, 0.612, 0.356, { ...at(-0.031, -0.093), ...red })
      part(0, 1, 0.135, 0.206, { ...at(0.184, 0.046), ...red })
      part(0, 0.316, 0.414, 0.219, { ...at(-0.123, 0.148), ...ivory })
      part(0.304, 0.364, 0.493, 0.243, { ...at(-0.092, 0.149), ...amber })
      if (!simple)
        for (let i = -2; i <= 2; i++)
          part(0.021, 0.266, 0.064, 0.026, { ...at(-0.128 + i * 0.075, 0.261), ...red })
      if (!simple)
        for (const n of signs)
          part(0.767 + n * 0.084, 0.833 + n * 0.084, 0.091, 0.025, {
            ...at(0.184, 0.147),
            ...ivory,
          })
      if (!simple) part(0, 0.343, 0.144, 0.229, { ...at(0.293, 0.012), ...stone })
      return
    }

    case 'FAST': {
      part(0, 0.216, 0.635, 0.462, { ...at(0, -0.03), ...ivory })
      part(0.183, 1, 0.58, 0.366, { ...at(0, -0.064), ...glass, cap: s.garden })
      for (const n of signs) part(0.186, 1, 0.064, 0.168, { ...at(n * 0.242, 0.087), ...sand })
      if (!simple)
        for (let i = 0; i < 4; i++)
          part(0.758 - i * 0.19, 0.796 - i * 0.19, 0.611, 0.423, { ...at(0, -0.055), ...sand })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.201, 0.983, 0.034, 0.054, { ...at(k * 0.118, 0.154), ...stone })
      if (!simple) part(0.94, 0.989, 0.661, 0.457, { ...at(0, -0.012), ...sand })
      if (!simple) part(0.166, 0.211, 0.276, 0.215, { ...at(0, 0.237), ...ivory })
      return
    }

    case 'CMI': {
      part(0, 1, 0.489, 0.361, { ...at(-0.064, -0.101), ...lattice, cap: s.garden })
      part(0, 0.641, 0.171, 0.467, { panel: 'sideFrame', ...at(0.226, -0.034), ...stone })
      part(0.483, 0.565, 0.654, 0.099, { ...at(-0.015, 0.222), ...planted })
      part(0.489, 0.575, 0.104, 0.335, { ...at(0.264, 0.098), ...planted })
      part(0.431, 0.487, 0.125, 0.301, { ...at(-0.241, 0.109), ...ivory })
      if (!simple)
        for (let i = -3; i <= 3; i++)
          part(0, 0.499, 0.037, 0.045, { ...at(i * 0.092 - 0.02, 0.223), ...ivory })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.36, 0.691, 0.085, 0.041, { ...at(k * 0.127 - 0.065, 0.084), ...planted })
      if (!simple) part(0.426, 0.488, 0.045, 0.183, { ...at(0.077, 0.141), ...metal })
      return
    }

    case 'TEL': {
      part(0, 0.578, 0.467, 0.341, { ...at(0, -0.041), ...stone })
      for (const n of signs)
        part(0.539, 1, 0.084, 0.141, {
          ...at(n * 0.116, -0.042),
          ...amber,
          profile: taper(0.817, 0.677),
        })
      for (const n of signs)
        part(0.213, 0.453, 0.123, 0.205, {
          ...at(n * 0.267, -0.053),
          ...ivory,
          profile: flare(0.64),
        })
      part(0.533, 0.617, 0.491, 0.373, { ...at(0, -0.069), ...metal })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.07, 0.441, 0.082, 0.109, { ...at(0.126 * k, 0.151), ...red })
      if (!simple)
        for (const n of signs)
          part(0.131, 0.288, 0.063, 0.218, { ...at(n * 0.223, 0.133), ...amber })
      return
    }

    case 'HOOD': {
      part(0, 0.331, 0.581, 0.437, { ...at(0.022, -0.068), ...stone })
      part(0.266, 1, 0.202, 0.227, { ...at(-0.139, -0.145), ...lattice })
      part(0.214, 0.749, 0.216, 0.269, { ...at(0.106, 0.042), ...clear })
      part(0, 0.524, 0.17, 0.176, { ...at(-0.157, 0.201), ...glass })
      part(0.637, 0.721, 0.649, 0.069, { ...at(0, 0.018), ...planted })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.58, 0.665, 0.047, 0.531, { ...at(k * 0.191, 0.001), ...planted })
      if (!simple)
        for (const n of signs) part(0, 0.676, 0.033, 0.074, { ...at(n * 0.267, 0.112), ...metal })
      if (!simple) part(0.286, 0.543, 0.124, 0.135, { ...at(0.237, -0.19), ...clear })
      if (!simple) part(0, 0.175, 0.153, 0.107, { ...at(0.048, 0.244), ...planted })
      return
    }

    case 'NWG': {
      part(0, 1, 0.269, 0.269, { ...at(0, 0), ...stone, round: true })
      for (let i = 0; i < 3; i++) {
        const a = i * 2.0944,
          x = 0.172 * Math.sin(a),
          z = 0.172 * Math.cos(a),
          y = 0.968 - i * 0.101
        part(0, y, 0.22, 0.254, { ...at(x, z), ...glass, yaw: a })
        if (!simple) part(0.12, y - 0.04, 0.233, 0.168, { ...at(x, z), ...lattice, yaw: a + 0.294 })
        if (!simple) part(y - 0.042, y - 0.011, 0.239, 0.271, { ...at(x, z), ...metal, yaw: a })
      }
      if (!simple) part(0.9, 0.983, 0.282, 0.282, { ...at(0, 0), ...red, round: true, ring: true })
      return
    }

    case 'CRH': {
      part(0, 1, 0.233, 0.264, { ...at(-0.156, -0.098), ...lattice, cap: s.vent })
      part(0.216, 0.393, 0.552, 0.139, { ...at(0.094, 0.055), ...sand, yaw: -0.635 })
      part(0, 0.483, 0.139, 0.171, { ...at(0.254, 0.177), ...stone })
      part(0, 0.809, 0.161, 0.16, { ...at(0.114, -0.181), ...ivory, round: true })
      part(0, 0.93, 0.072, 0.079, { ...at(0.223, -0.212), ...metal, round: true })
      if (!simple)
        for (let i = -2; i <= 2; i++)
          part(0.208, 0.405, 0.028, 0.165, {
            ...at(0.091 + 0.079 * i, 0.052 + 0.058 * i),
            ...metal,
            yaw: -0.635,
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.655 + 0.14 * k, 0.689 + 0.14 * k, 0.314, 0.299, { ...at(-0.166, -0.101), ...sand })
      if (!simple) part(0, 0.333, 0.267, 0.16, { ...at(-0.084, 0.166), ...amber })
      return
    }

    case 'HPE': {
      for (const n of signs)
        part(0, 0.869 + 0.131 * n, 0.201, 0.319, { ...at(n * 0.235, -0.072), ...lattice })
      part(0.747, 0.822, 0.58, 0.097, { ...at(0, 0.092), ...planted })
      part(0.238, 0.314, 0.581, 0.097, { ...at(0, 0.092), ...planted })
      for (const n of signs)
        part(0.264, 0.804, 0.053, 0.094, { ...at(n * 0.268, 0.092), ...planted })
      if (!simple) part(0.536, 0.636, 0.405, 0.151, { ...at(0, -0.02), ...clear })
      if (!simple)
        for (const n of signs)
          part(0.176, 0.239, 0.218, 0.389, { ...at(n * 0.244, -0.061), ...ivory })
      if (!simple)
        for (const n of signs) part(0.77, 0.81, 0.202, 0.351, { ...at(n * 0.24, -0.066), ...stone })
      return
    }
    default:
      plan satisfies never
  }
}
