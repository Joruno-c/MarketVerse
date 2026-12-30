import type { KeystoneStudiesPlan } from './keystoneSites'
import type { SiteParts } from './siteParts'
export function keystoneShape(plan: KeystoneStudiesPlan, model: SiteParts) {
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
    case 'RVMD': {
      part(0, 1, 0.221, 0.27, { ...at(-0.042, -0.086), ...ivory, cap: s.clinic })
      part(0, 0.366, 0.15, 0.161, { ...at(-0.228, 0.141), ...blue, round: true })
      part(0, 0.648, 0.148, 0.142, { ...at(0.013, 0.213), ...clear, round: true })
      part(0, 0.846, 0.14, 0.146, { ...at(0.213, -0.026), ...glass, round: true })
      if (!simple) part(0.258, 0.309, 0.319, 0.039, { ...at(-0.126, 0.027), ...pool, yaw: 0.84 })
      if (!simple) part(0.556, 0.607, 0.037, 0.237, { ...at(0.012, 0.114), ...metal })
      if (!simple) part(0.726, 0.772, 0.116, 0.04, { ...at(0.053, -0.039), ...amber })
      if (!simple) part(0.726, 0.772, 0.065, 0.04, { ...at(0.172, -0.039), ...amber })
      if (!simple)
        for (const n of signs)
          part(0.327 + 0.19 * (n + 1), 0.369 + 0.19 * (n + 1), 0.201, 0.237, {
            ...at(0.009 + n * 0.214, 0.06 - 0.082 * n),
            ...metal,
            round: true,
          })
      if (!simple) part(0, 0.328, 0.293, 0.218, { ...at(0.024, -0.205), ...lattice })
      return
    }

    case 'AU': {
      part(0, 0.932, 0.212, 0.246, { ...at(-0.163, -0.088), ...{ ...metal, skin: s.truss } })
      for (const n of signs)
        part(0.876, 1, 0.132, 0.137, {
          ...at(-0.156 + 0.087 * n, -0.089),
          ...metal,
          round: true,
          ring: true,
        })
      part(0, 0.376, 0.252, 0.223, { ...at(0.194, 0.12), ...sand })
      part(0.317, 0.404, 0.456, 0.084, { ...at(0.029, 0.037), ...amber, yaw: -0.564 })
      if (!simple) part(0.813, 0.866, 0.321, 0.298, { ...at(-0.173, -0.087), ...stone })
      if (!simple) part(0, 0.376, 0.041, 0.082, { ...at(0.019, 0.036), ...metal })
      if (!simple) part(0.382, 0.496, 0.104, 0.126, { ...at(0.109, 0.086), ...lattice })
      if (!simple) part(0, 0.103, 0.301, 0.202, { ...at(-0.151, 0.175), ...sand, exposedTop: true })
      return
    }

    case 'PAYX': {
      part(0, 1, 0.139, 0.331, { ...at(-0.199, -0.114), ...glass })
      part(0, 0.835, 0.205, 0.356, { ...at(-0.031, 0.011), ...ivory })
      part(0, 0.713, 0.226, 0.298, { ...at(0.189, 0.129), ...clear })
      part(0, 0.137, 0.521, 0.073, { ...at(0.039, 0.244), ...stone })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.411 + 0.171 * k, 0.449 + 0.171 * k, 0.287, 0.059, {
            ...at(0.168, 0.264),
            ...metal,
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.479 + 0.18 * k, 0.51 + 0.18 * k, 0.219, 0.052, { ...at(-0.045, 0.189), ...glass })
      if (!simple) part(0.131, 0.171, 0.567, 0.112, { ...at(0.026, 0.243), ...amber })
      return
    }

    case 'AIG': {
      part(0, 1, 0.372, 0.253, { ...at(-0.021, -0.088), ...lattice })
      part(0, 0.347, 0.422, 0.202, { ...at(0.064, 0.133), ...clear })
      part(0.502, 0.994, 0.122, 0.145, { ...at(-0.181, 0.034), ...stone })
      part(0, 0.344, 0.095, 0.146, { ...at(0.233, 0.17), ...ivory })
      if (!simple) part(0.902, 0.977, 0.258, 0.083, { ...at(-0.129, 0.053), ...stone })
      if (!simple) part(0.303, 0.351, 0.263, 0.077, { ...at(0.134, 0.218), ...ivory })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.627 + 0.142 * k, 0.657 + 0.142 * k, 0.389, 0.286, {
            ...at(-0.027, -0.081),
            ...metal,
          })
      if (!simple) part(0.209, 0.266, 0.438, 0.129, { ...at(0.053, 0.251), ...glass })
      return
    }

    case 'SYY': {
      part(0, 1, 0.467, 0.241, { ...at(-0.075, -0.126), ...{ ...blue, skin: s.cooler } })
      part(0, 0.641, 0.199, 0.269, { ...at(0.178, -0.018), ...blue })
      part(0.279, 0.367, 0.607, 0.309, { ...at(0.01, 0.135), ...metal })
      part(0, 0.292, 0.162, 0.316, { ...at(-0.189, 0.137), ...ivory })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.065, 0.26, 0.144, 0.123, { ...at(0.012 + 0.201 * k, 0.04), ...lattice })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.336, 0.472, 0.14, 0.118, {
            ...at(0.014 + 0.2 * k, 0.036),
            ...{ ...blue, skin: s.cooler },
          })
      if (!simple) part(0, 0.234, 0.127, 0.278, { ...at(0.018, 0.211), ...ivory })
      if (!simple) part(0, 0.187, 0.13, 0.211, { ...at(0.215, 0.226), ...ivory })
      if (!simple) part(0, 0.128, 0.138, 0.074, { ...at(0.204, 0.319), ...blue })
      if (!simple) part(0.642, 0.712, 0.449, 0.193, { ...at(-0.053, -0.064), ...glass })
      return
    }

    case 'CBRE': {
      part(0, 1, 0.319, 0.214, { ...at(0.011, -0.09), ...clear, cap: s.garden })
      part(0, 0.739, 0.126, 0.153, { ...at(-0.183, -0.129), ...stone })
      part(0.489, 0.544, 0.491, 0.337, { ...at(-0.082, 0.036), ...metal })
      part(0.737, 0.807, 0.491, 0.326, { ...at(0.076, 0.012), ...planted })
      part(0.271, 0.324, 0.503, 0.292, { ...at(0.062, 0.081), ...ivory })
      if (!simple) part(0.313, 0.499, 0.103, 0.163, { ...at(-0.144, 0.101), ...glass })
      if (!simple) part(0.482, 0.767, 0.098, 0.153, { ...at(0.101, 0.061), ...lattice })
      if (!simple) part(0, 0.309, 0.326, 0.231, { ...at(-0.019, 0.134), ...clear })
      if (!simple)
        for (const n of signs)
          part(0.121, 0.818, 0.026, 0.043, { ...at(0.059 + 0.122 * n, 0.177), ...metal })
      return
    }

    case 'WEC': {
      part(0, 0.526, 0.285, 0.31, { ...at(-0.18, -0.112), ...{ ...stone, skin: s.rack } })
      part(0.519, 1, 0.071, 0.075, { ...at(-0.173, -0.121), ...metal, round: true })
      part(0, 0.868, 0.088, 0.085, { ...at(0.009, -0.142), ...stone, round: true })
      part(0, 0.389, 0.213, 0.318, { ...at(0.184, 0.107), ...lattice })
      part(0, 0.662, 0.082, 0.109, { ...at(0.237, -0.193), ...{ ...metal, skin: s.truss } })
      part(0, 0.288, 0.351, 0.194, { ...at(0.026, 0.121), ...{ ...blue, skin: s.cooler } })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.256, 0.355, 0.104, 0.108, {
            ...at(0.044 + 0.144 * k, 0.151),
            ...{ ...blue, skin: s.cooler },
          })
      if (!simple)
        for (const n of signs)
          part(0.811 + 0.102 * n, 0.852 + 0.102 * n, 0.081, 0.082, {
            ...at(-0.174, -0.118),
            ...red,
            round: true,
          })
      if (!simple) part(0.552, 0.599, 0.218, 0.066, { ...at(0.237, -0.195), ...metal })
      if (!simple) part(0.733, 0.775, 0.102, 0.105, { ...at(-0.005, -0.14), ...amber, round: true })
      return
    }

    case 'INSM': {
      part(0, 1, 0.293, 0.241, { ...at(0.008, -0.114), ...ivory })
      for (const n of signs)
        part(0, 0.393 + 0.091 * n, 0.167, 0.227, { ...at(0.223 * n, 0.134), ...glass })
      part(0.41, 0.885, 0.081, 0.081, { ...at(0, 0.053), ...clear, round: true })
      for (const n of signs)
        part(0.307 + 0.073 * n, 0.395 + 0.073 * n, 0.262, 0.064, {
          ...at(0.114 * n, 0.097),
          ...blue,
          yaw: -0.337 * n,
        })
      if (!simple)
        for (const n of signs)
          part(0.289 + 0.083 * n, 0.449 + 0.083 * n, 0.192, 0.254, {
            ...at(0.228 * n, 0.132),
            ...metal,
          })
      if (!simple) part(0.267, 0.59, 0.079, 0.112, { ...at(0.002, 0.031), ...blue })
      if (!simple) part(0.796, 0.86, 0.348, 0.285, { ...at(0.004, -0.105), ...clear })
      if (!simple) part(0, 0.141, 0.318, 0.251, { ...at(0.006, 0.107), ...planted })
      return
    }

    case 'MDLN': {
      part(0, 0.82, 0.418, 0.254, { ...at(-0.109, -0.135), ...{ ...stone, skin: s.rack } })
      part(0, 1, 0.12, 0.281, { ...at(0.211, -0.033), ...{ ...metal, skin: s.truss } })
      part(0, 0.245, 0.623, 0.174, { ...at(-0.013, 0.129), ...metal })
      part(0, 0.424, 0.15, 0.171, { ...at(0.217, 0.202), ...ivory, cap: s.clinic })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.482, 0.66, 0.107, 0.091, { ...at(-0.117 + 0.122 * k, 0.022), ...blue })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.248, 0.423, 0.107, 0.091, { ...at(-0.117 + 0.122 * k, 0.022), ...sand })
      if (!simple) part(0.216, 0.305, 0.363, 0.115, { ...at(-0.131, 0.131), ...clear })
      if (!simple) part(0.816, 0.884, 0.192, 0.327, { ...at(0.167, -0.014), ...metal })
      if (!simple) part(0.201, 0.322, 0.153, 0.161, { ...at(0.091, 0.122), ...lattice })
      return
    }

    case 'BIP': {
      part(0, 1, 0.145, 0.277, { ...at(-0.234, -0.045), ...stone })
      part(0, 0.874, 0.118, 0.327, { ...at(0.199, -0.012), ...{ ...metal, skin: s.truss } })
      part(0.711, 0.866, 0.552, 0.189, { ...at(-0.024, -0.04), ...{ ...metal, skin: s.truss } })
      for (const n of signs)
        part(0, 0.241, 0.153, 0.477, { ...at(-0.018 + 0.092 * n, 0.066), ...lattice })
      if (!simple) part(0.448, 0.742, 0.042, 0.069, { ...at(-0.116, 0.033), ...metal })
      if (!simple) part(0.428, 0.493, 0.119, 0.118, { ...at(-0.113, 0.033), ...amber })
      if (!simple)
        for (const n of signs)
          part(0.227, 0.297, 0.166, 0.435, {
            ...at(-0.023 + n * 0.096, 0.048),
            ...{ ...stone, skin: s.rack },
          })
      if (!simple) part(0, 0.302, 0.213, 0.27, { ...at(0.171, 0.181), ...sand })
      return
    }

    case 'SLF': {
      part(0, 0.337, 0.641, 0.471, { ...at(0.005, 0.023), ...stone })
      part(0.323, 0.658, 0.483, 0.297, { ...at(0.009, -0.071), ...sand })
      part(0.634, 1, 0.312, 0.203, { ...at(0.016, -0.091), ...stone, cap: s.edge })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.373, 0.046, 0.061, { ...at(-0.161 + 0.151 * k, 0.269), ...ivory, round: true })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.373, 0.039, 0.057, { ...at(0.147 + 0.073 * k, 0.269), ...ivory, round: true })
      if (!simple) part(0.332, 0.382, 0.673, 0.117, { ...at(0.004, 0.269), ...metal })
      if (!simple) part(0.637, 0.683, 0.526, 0.318, { ...at(0.009, -0.071), ...stone })
      if (!simple) part(0.847, 0.916, 0.358, 0.25, { ...at(0.017, -0.092), ...metal })
      return
    }

    case 'CCI': {
      part(0, 1, 0.176, 0.182, {
        ...at(-0.103, -0.031),
        ...{ ...metal, skin: s.truss },
        profile: taper(0.443),
      })
      part(0.529, 0.573, 0.343, 0.336, { ...at(-0.104, -0.023), ...metal, round: true, ring: true })
      part(0.816, 0.858, 0.252, 0.263, { ...at(-0.105, -0.026), ...metal, round: true, ring: true })
      part(0, 0.397, 0.251, 0.341, { ...at(0.168, 0.088), ...stone })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.822, 0.984, 0.06, 0.074, {
            ...at(-0.101 + 0.097 * k, -0.061 + 0.091 * (1 - k * k)),
            ...ivory,
            yaw: 0.53 * k,
          })
      if (!simple)
        part(0.45, 0.872, 0.231, 0.225, { ...at(-0.101, -0.024), ...metal, profile: taper(0.847) })
      if (!simple)
        for (const n of signs)
          part(0.36, 0.599, 0.032, 0.026, { ...at(0.171 + 0.084 * n, 0.128), ...metal })
      if (!simple) part(0.359, 0.417, 0.311, 0.36, { ...at(0.168, 0.084), ...glass })
      return
    }

    case 'P': {
      part(0, 1, 0.379, 0.302, { ...at(-0.083, -0.094), ...{ ...stone, skin: s.rack } })
      part(0, 0.594, 0.191, 0.283, { ...at(0.187, 0.014), ...lattice })
      part(0.211, 0.345, 0.341, 0.368, { ...at(-0.09, 0.116), ...amber })
      if (!simple)
        for (const n of signs)
          part(0.647 + 0.108 * n, 0.751 + 0.108 * n, 0.318, 0.211, {
            ...at(-0.084, 0.05),
            ...amber,
          })
      if (!simple)
        for (const n of signs)
          part(0.175, 0.227, 0.046, 0.371, { ...at(-0.081 + 0.156 * n, 0.142), ...metal })
      if (!simple) part(0.291, 0.321, 0.235, 0.198, { ...at(-0.085, 0.221), ...stone })
      if (!simple) part(0.854, 0.918, 0.355, 0.286, { ...at(-0.013, -0.144), ...blue })
      return
    }

    case 'OKTA': {
      part(0, 0.871, 0.367, 0.223, { ...at(-0.051, -0.081), ...glass })
      part(0.844, 1, 0.196, 0.203, { ...at(-0.12, -0.063), ...amber, round: true, ring: true })
      part(0.905, 0.969, 0.193, 0.041, { ...at(0.034, -0.062), ...amber })
      for (const n of signs)
        part(0, 0.504, 0.062, 0.105, { ...at(-0.073 + 0.162 * n, 0.107), ...stone })
      part(0.456, 0.543, 0.394, 0.126, { ...at(-0.072, 0.105), ...metal })
      if (!simple) part(0.901, 0.964, 0.047, 0.104, { ...at(0.104, -0.046), ...amber })
      if (!simple)
        for (const n of signs)
          part(0, 0.311, 0.046, 0.109, { ...at(0.086 + 0.139 * n, 0.223), ...blue })
      if (!simple) part(0.299, 0.351, 0.336, 0.127, { ...at(0.087, 0.22), ...blue })
      if (!simple) part(0, 0.66, 0.141, 0.177, { ...at(0.231, -0.136), ...lattice })
      return
    }

    case 'HEI.A': {
      part(0, 1, 0.302, 0.206, { ...at(-0.168, -0.103), ...lattice })
      part(0, 0.358, 0.343, 0.449, { ...at(0.128, 0.046), ...stone })
      part(0.335, 0.565, 0.345, 0.338, { ...at(0.112, 0.087), ...metal, round: true, ring: true })
      if (!simple) part(0.34, 0.511, 0.194, 0.191, { ...at(0.112, 0.087), ...blue, round: true })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.477, 0.552, 0.036, 0.286, { ...at(0.112, 0.087), ...metal, yaw: 1.046 * k })
      if (!simple) part(0.511, 0.61, 0.067, 0.066, { ...at(0.112, 0.088), ...stone, round: true })
      if (!simple) part(0, 0.296, 0.249, 0.257, { ...at(-0.195, 0.077), ...glass })
      if (!simple)
        part(0.321, 0.581, 0.151, 0.217, { ...at(0.216, -0.103), ...{ ...stone, skin: s.rack } })
      return
    }

    case 'DHI': {
      part(0, 1, 0.337, 0.217, { ...at(0.029, -0.164), ...glass, cap: s.garden })
      for (const k of [-1, 0, 1])
        part(0, 0.308 + 0.139 * (1 - k * k), 0.157, 0.245, { ...at(0.191 * k, 0.126), ...sand })
      part(0.414, 0.592, 0.197, 0.282, { ...at(0, 0.134), ...metal, profile: taper(0.134, 0.877) })
      if (!simple)
        for (const n of signs)
          part(0.281, 0.426, 0.182, 0.275, {
            ...at(0.192 * n, 0.124),
            ...red,
            profile: taper(0.137, 0.875),
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.192, 0.066, 0.044, { ...at(0.193 * k, 0.249), ...clear })
      if (!simple) part(0, 0.023, 0.06, 0.573, { ...at(-0.116, 0.067), ...stone })
      if (!simple) part(0, 0.491, 0.141, 0.191, { ...at(0.243, -0.034), ...ivory })
      return
    }

    case 'JD': {
      part(0, 1, 0.229, 0.413, { ...at(-0.175, -0.057), ...{ ...stone, skin: s.rack } })
      part(0, 0.621, 0.21, 0.249, { ...at(0.163, -0.131), ...lattice })
      part(0.336, 0.397, 0.453, 0.089, { ...at(0.034, 0.016), ...red })
      for (const n of signs)
        part(0.317, 0.385, 0.076, 0.31, { ...at(0.115 + n * 0.077, 0.142), ...red, yaw: 0.517 * n })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.388, 0.471, 0.079, 0.066, { ...at(0.019 + 0.115 * k, 0.026), ...sand })
      if (!simple)
        for (const n of signs)
          part(0, 0.351, 0.119, 0.126, { ...at(0.123 + n * 0.148, 0.246), ...stone })
      if (!simple) part(0.793, 0.862, 0.276, 0.459, { ...at(-0.182, -0.071), ...metal })
      if (!simple) part(0, 0.286, 0.291, 0.149, { ...at(-0.15, 0.163), ...glass })
      return
    }

    case 'STM': {
      part(0, 1, 0.356, 0.234, { ...at(-0.106, -0.086), ...ivory })
      part(0, 0.501, 0.189, 0.251, { ...at(0.223, 0.105), ...{ ...stone, skin: s.rack } })
      part(0, 0.69, 0.187, 0.181, { ...at(0.211, -0.185), ...stone })
      part(0, 0.491, 0.22, 0.21, { ...at(-0.063, 0.097), ...clear, round: true })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.347 + 0.13 * k, 0.402 + 0.129 * k, 0.359, 0.363, {
            ...at(-0.059, 0.077),
            ...metal,
            round: true,
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.34 + 0.059 * k, 0.371 + 0.059 * k, 0.029, 0.28, { ...at(0.196, -0.023), ...amber })
      if (!simple) part(0.749, 0.851, 0.353, 0.244, { ...at(-0.128, -0.08), ...blue })
      if (!simple)
        part(0.671, 0.756, 0.116, 0.115, { ...at(0.221, -0.163), ...{ ...blue, skin: s.cooler } })
      return
    }

    case 'PEG': {
      part(0, 0.671, 0.383, 0.387, {
        ...at(-0.124, -0.046),
        ...stone,
        round: true,
        profile: taper(0.61),
      })
      part(0.647, 0.978, 0.292, 0.295, {
        ...at(-0.124, -0.046),
        ...stone,
        round: true,
        profile: flare(0.797),
      })
      part(0.967, 1, 0.322, 0.321, { ...at(-0.124, -0.046), ...metal, round: true, ring: true })
      part(0, 0.344, 0.231, 0.376, { ...at(0.193, 0.065), ...lattice })
      if (!simple)
        part(0.336, 0.543, 0.188, 0.184, {
          ...at(0.181, 0.163),
          ...ivory,
          round: true,
          profile: taper(0.54),
        })
      if (!simple)
        part(0, 0.447, 0.147, 0.151, { ...at(0.227, -0.194), ...{ ...metal, skin: s.truss } })
      if (!simple)
        part(0.106, 0.166, 0.388, 0.389, {
          ...at(-0.123, -0.047),
          ...metal,
          round: true,
          ring: true,
        })
      if (!simple) part(0, 0.147, 0.39, 0.134, { ...at(-0.112, 0.197), ...clear })
      return
    }

    case 'VOD': {
      part(0, 1, 0.216, 0.216, { ...at(0.003, -0.111), ...lattice })
      for (const n of signs) part(0, 0.531, 0.157, 0.186, { ...at(0.222 * n, -0.133), ...stone })
      for (const n of signs) part(0, 0.437, 0.129, 0.176, { ...at(0.249 * n, 0.092), ...ivory })
      if (!simple)
        for (const n of signs)
          part(0, 0.291, 0.187, 0.114, { ...at(0.125 * n, 0.226), ...glass, yaw: 0.262 * n })
      if (!simple)
        for (const n of signs)
          part(0.164, 0.243, 0.083, 0.372, { ...at(0.207 * n, 0.047), ...clear })
      if (!simple) part(0, 0.111, 0.366, 0.243, { ...at(0.002, 0.038), ...pool, exposedTop: true })
      if (!simple) part(0.793, 0.847, 0.283, 0.281, { ...at(-0.008, -0.11), ...red })
      if (!simple) part(0.199, 0.282, 0.523, 0.047, { ...at(0, 0.015), ...metal })
      return
    }

    case 'VMC': {
      part(0, 1, 0.226, 0.242, {
        ...at(-0.021, -0.035),
        ...{ ...stone, skin: s.rack },
        cap: s.vent,
      })
      part(0, 0.334, 0.239, 0.245, { ...at(-0.239, 0.113), ...sand, profile: taper(0.26) })
      part(0, 0.453, 0.241, 0.231, {
        ...at(0.211, -0.125),
        ...stone,
        yaw: 0.246,
        profile: taper(0.345),
      })
      part(0.519, 0.571, 0.333, 0.063, {
        ...at(-0.118, 0.053),
        ...{ ...metal, skin: s.truss },
        yaw: 0.762,
      })
      part(0.67, 0.719, 0.406, 0.054, { ...at(0.138, -0.079), ...metal, yaw: 0.414 })
      if (!simple) part(0, 0.546, 0.046, 0.051, { ...at(-0.254, 0.162), ...metal })
      if (!simple)
        part(0, 0.699, 0.05, 0.052, { ...at(0.274, -0.148), ...{ ...metal, skin: s.truss } })
      if (!simple) part(0, 0.247, 0.251, 0.143, { ...at(0.098, 0.196), ...stone })
      if (!simple) part(0.835, 0.937, 0.245, 0.261, { ...at(-0.018, -0.022), ...amber })
      return
    }

    case 'PRU': {
      part(0.169, 1, 0.509, 0.183, { ...at(0.024, -0.091), ...glass })
      part(0, 0.254, 0.473, 0.381, {
        ...at(-0.077, -0.025),
        ...stone,
        yaw: -0.293,
        profile: taper(0.671, 0.752),
      })
      part(0, 0.187, 0.357, 0.358, {
        ...at(0.125, 0.057),
        ...stone,
        yaw: 0.297,
        profile: taper(0.631, 0.76),
      })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.569 + 0.167 * k, 0.597 + 0.167 * k, 0.54, 0.224, {
            ...at(0.024, -0.086),
            ...metal,
          })
      if (!simple) part(0, 0.411, 0.132, 0.184, { ...at(0.201, 0.058), ...lattice })
      if (!simple)
        part(0, 0.151, 0.193, 0.196, {
          ...at(-0.194, 0.128),
          ...sand,
          yaw: 0.463,
          profile: taper(0.592),
        })
      if (!simple) part(0, 0.087, 0.351, 0.164, { ...at(-0.027, 0.251), ...clear })
      return
    }

    case 'UAL': {
      part(0, 1, 0.511, 0.186, { ...at(0.004, -0.193), ...clear })
      for (const n of signs)
        part(0, 0.431, 0.13, 0.196, { ...at(0.173 * n, 0.098), ...{ ...metal, skin: s.truss } })
      for (const n of signs)
        part(0.407, 0.663, 0.251, 0.284, {
          ...at(0.172 * n, 0.103),
          ...ivory,
          round: true,
          profile: taper(0.755),
        })
      if (!simple)
        for (const n of signs)
          part(0.535, 0.607, 0.238, 0.151, { ...at(0.174 * n, 0.201), ...blue })
      if (!simple)
        for (const n of signs)
          part(0.374, 0.447, 0.276, 0.331, { ...at(0.173 * n, 0.087), ...metal })
      if (!simple)
        for (const n of signs)
          part(0.402, 0.489, 0.118, 0.185, { ...at(0.168 * n, -0.079), ...glass })
      if (!simple) part(0.824, 0.897, 0.566, 0.219, { ...at(-0.007, -0.169), ...lattice })
      return
    }

    case 'CIEN': {
      part(0, 1, 0.218, 0.366, { ...at(-0.197, -0.057), ...glass })
      part(0, 0.286, 0.286, 0.291, { ...at(0.139, 0.096), ...{ ...stone, skin: s.rack } })
      part(0.276, 0.447, 0.291, 0.276, { ...at(0.149, 0.098), ...metal, round: true, ring: true })
      part(0.581, 0.626, 0.411, 0.05, { ...at(-0.021, -0.071), ...pool })
      if (!simple) part(0.421, 0.619, 0.032, 0.197, { ...at(0.153, 0.009), ...pool })
      if (!simple) part(0.714, 0.757, 0.474, 0.041, { ...at(0.027, -0.021), ...amber })
      if (!simple) part(0.373, 0.756, 0.048, 0.143, { ...at(0.223, 0.033), ...amber })
      if (!simple) part(0.28, 0.456, 0.132, 0.131, { ...at(0.118, 0.084), ...blue, round: true })
      if (!simple)
        part(0, 0.537, 0.283, 0.156, { ...at(0.13, -0.162), ...{ ...blue, skin: s.cooler } })
      return
    }

    case 'HSY': {
      part(0, 0.613, 0.54, 0.248, { ...at(0.018, -0.082), ...sand })
      part(0.58, 1, 0.089, 0.091, { ...at(-0.178, -0.097), ...ivory, round: true })
      part(0.582, 0.923, 0.091, 0.094, { ...at(0.16, -0.091), ...ivory, round: true })
      part(0, 0.186, 0.526, 0.215, { ...at(-0.004, 0.145), ...stone })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.173, 0.368, 0.159, 0.169, {
            ...at(0.172 * k, 0.133),
            ...sand,
            profile: taper(0.76),
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.602, 0.691, 0.174, 0.232, {
            ...at(0.181 * k, -0.076),
            ...sand,
            profile: taper(0.687),
          })
      if (!simple)
        for (const n of signs)
          part(0.741, 0.795, 0.108, 0.112, {
            ...at(-0.011 + 0.173 * n, -0.094),
            ...red,
            round: true,
          })
      if (!simple) part(0.273, 0.503, 0.149, 0.151, { ...at(0.001, 0.034), ...clear })
      return
    }

    case 'ALC': {
      part(0, 1, 0.241, 0.242, { ...at(-0.157, -0.107), ...ivory, cap: s.clinic })
      part(0, 0.213, 0.241, 0.31, { ...at(0.116, 0.121), ...glass })
      part(0.607, 0.754, 0.264, 0.265, { ...at(0.109, 0.093), ...blue, round: true, ring: true })
      part(0.564, 0.658, 0.094, 0.326, { ...at(-0.071, 0.018), ...metal })
      part(0.601, 0.691, 0.248, 0.073, { ...at(0.046, 0.107), ...metal })
      if (!simple) part(0.204, 0.252, 0.316, 0.197, { ...at(0.117, 0.119), ...stone })
      if (!simple) part(0.68, 0.782, 0.185, 0.181, { ...at(0.109, 0.094), ...clear, round: true })
      if (!simple) part(0, 0.418, 0.211, 0.164, { ...at(0.117, -0.154), ...blue })
      if (!simple)
        part(0.521, 0.697, 0.112, 0.115, { ...at(-0.08, 0.157), ...{ ...blue, skin: s.cooler } })
      if (!simple) part(0, 0.286, 0.059, 0.137, { ...at(0.223, 0.196), ...ivory })
      return
    }
    default:
      plan satisfies never
  }
}
