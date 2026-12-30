import type { CrestStudiesPlan } from './crestSites'
import type { SiteParts } from './siteParts'
export function crestShape(plan: CrestStudiesPlan, model: SiteParts) {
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
    case 'FOX': {
      part(0, 1, 0.359, 0.207, { ...at(0.019, -0.152), ...lattice })
      for (const n of signs)
        part(0, 0.611, 0.111, 0.223, { ...at(0.214 * n, 0.021), ...blue, yaw: -0.339 * n })
      part(0, 0.165, 0.44, 0.289, { ...at(-0.003, 0.134), ...planted })
      part(0.681, 0.773, 0.608, 0.113, { ...at(0.012, 0.008), ...{ ...metal, skin: s.truss } })
      if (!simple)
        for (const n of signs)
          part(0.263, 0.497, 0.156, 0.26, { ...at(0.173 * n, 0.05), ...glass, yaw: -0.351 * n })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.581, 0.718, 0.069, 0.093, { ...at(0.194 * k, 0.054), ...amber, round: true })
      if (!simple) part(0.151, 0.242, 0.287, 0.114, { ...at(0.002, 0.118), ...ivory })
      if (!simple) part(0.419, 0.491, 0.321, 0.151, { ...at(0.031, -0.077), ...red })
      return
    }

    case 'KB': {
      part(0, 1, 0.372, 0.341, { ...at(-0.051, -0.071), ...glass })
      part(0, 0.782, 0.148, 0.271, { ...at(0.162, 0.055), ...metal })
      part(0, 0.182, 0.41, 0.244, { ...at(-0.039, 0.138), ...clear })
      if (!simple) part(0.292, 0.384, 0.367, 0.13, { ...at(-0.041, 0.081), ...clear })
      if (!simple) part(0.479, 0.562, 0.367, 0.131, { ...at(-0.041, 0.081), ...clear })
      if (!simple) part(0.79, 0.877, 0.367, 0.129, { ...at(-0.041, 0.081), ...clear })
      if (!simple) part(0.298, 0.329, 0.401, 0.137, { ...at(-0.041, 0.081), ...amber })
      if (!simple) part(0.475, 0.507, 0.402, 0.137, { ...at(-0.041, 0.081), ...amber })
      if (!simple) part(0.797, 0.828, 0.403, 0.137, { ...at(-0.041, 0.081), ...amber })
      if (!simple) part(0.91, 0.958, 0.397, 0.319, { ...at(-0.044, -0.046), ...stone })
      return
    }

    case 'GEHC': {
      part(0, 1, 0.259, 0.168, { ...at(-0.113, -0.163), ...ivory, cap: s.clinic })
      part(0, 0.281, 0.381, 0.383, { ...at(-0.025, 0.027), ...ivory, round: true, ring: true })
      part(0.262, 0.496, 0.401, 0.398, { ...at(-0.025, 0.027), ...ivory, round: true, ring: true })
      part(0, 0.112, 0.137, 0.273, { ...at(-0.024, 0.222), ...metal })
      if (!simple) part(0.101, 0.176, 0.142, 0.316, { ...at(-0.024, 0.221), ...clear })
      if (!simple)
        part(0.235, 0.283, 0.423, 0.42, { ...at(-0.026, 0.027), ...blue, round: true, ring: true })
      if (!simple)
        part(0.441, 0.518, 0.372, 0.371, {
          ...at(-0.025, 0.027),
          ...metal,
          round: true,
          ring: true,
        })
      if (!simple) part(0, 0.647, 0.176, 0.274, { ...at(0.189, -0.096), ...lattice })
      if (!simple) part(0.291, 0.423, 0.109, 0.178, { ...at(0.197, 0.034), ...pool })
      return
    }

    case 'SN': {
      part(0, 1, 0.428, 0.217, { ...at(-0.063, -0.167), ...stone })
      part(0, 0.15, 0.153, 0.159, { ...at(-0.148, 0.112), ...lattice })
      part(0.136, 0.538, 0.202, 0.204, {
        ...at(-0.146, 0.109),
        ...clear,
        round: true,
        profile: flare(0.667),
      })
      part(0, 0.318, 0.236, 0.235, { ...at(0.132, 0.077), ...metal })
      if (!simple) part(0.068, 0.241, 0.193, 0.072, { ...at(0.133, 0.186), ...blue })
      if (!simple)
        part(0.519, 0.568, 0.213, 0.219, {
          ...at(-0.151, 0.114),
          ...metal,
          round: true,
          ring: true,
        })
      if (!simple) part(0.247, 0.473, 0.057, 0.118, { ...at(-0.243, 0.143), ...ivory })
      if (!simple) part(0.29, 0.352, 0.279, 0.24, { ...at(0.16, 0.087), ...sand })
      if (!simple) part(0.634, 0.773, 0.416, 0.266, { ...at(-0.07, -0.153), ...ivory })
      return
    }

    case 'IBKR': {
      part(0, 1, 0.219, 0.199, { ...at(-0.045, -0.123), ...lattice })
      for (const k of [-1, 0, 1])
        part(0.403, 0.649, 0.184, 0.065, {
          ...at(0.19 * k, 0.017 + 0.055 * k * k),
          ...blue,
          yaw: -0.474 * k,
        })
      part(0, 0.154, 0.411, 0.09, { ...at(-0.011, 0.214), ...metal })
      part(0.449, 0.521, 0.535, 0.105, { ...at(0.001, 0.01), ...stone })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.478, 0.572, 0.118, 0.036, {
            ...at(0.191 * k, 0.049 + 0.05 * k * k),
            ...glass,
            yaw: -0.474 * k,
          })
      if (!simple) part(0.137, 0.171, 0.396, 0.112, { ...at(-0.01, 0.237), ...ivory })
      if (!simple) part(0, 0.435, 0.133, 0.197, { ...at(0.212, -0.108), ...clear })
      return
    }

    case 'TER': {
      for (const n of signs)
        part(0, 0.941 + 0.059 * n, 0.119, 0.261, {
          ...at(0.201 * n, -0.052),
          ...{ ...metal, skin: s.truss },
        })
      part(0.723, 0.807, 0.486, 0.183, { ...at(-0.002, -0.03), ...metal })
      part(0.44, 0.798, 0.246, 0.188, { ...at(0.007, 0.017), ...{ ...stone, skin: s.rack } })
      part(0, 0.237, 0.363, 0.283, { ...at(-0.012, 0.103), ...blue })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.271, 0.477, 0.033, 0.037, { ...at(0.077 * k, 0.036), ...amber })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.212, 0.259, 0.066, 0.067, { ...at(0.084 * k, 0.117), ...{ ...glass, skin: 6 } })
      if (!simple) part(0.171, 0.218, 0.482, 0.35, { ...at(-0.016, 0.129), ...stone })
      if (!simple) part(0.741, 0.844, 0.167, 0.27, { ...at(-0.21, -0.023), ...red })
      return
    }

    case 'BSBR': {
      part(0, 1, 0.241, 0.324, { ...at(-0.04, -0.082), ...clear })
      part(0, 0.943, 0.094, 0.376, {
        ...at(-0.181, 0.034),
        ...red,
        yaw: -0.295,
        profile: taper(0.476, 0.197),
      })
      part(0, 0.691, 0.119, 0.347, {
        ...at(0.149, 0.076),
        ...red,
        yaw: 0.213,
        profile: taper(0.773, 0.39),
      })
      part(0, 0.212, 0.593, 0.166, { ...at(0.003, 0.185), ...glass })
      if (!simple) part(0.745, 0.805, 0.299, 0.35, { ...at(-0.037, -0.077), ...ivory })
      if (!simple) part(0.188, 0.244, 0.603, 0.186, { ...at(0.016, 0.217), ...metal })
      if (!simple) part(0, 0.468, 0.129, 0.179, { ...at(-0.216, -0.111), ...stone })
      return
    }

    case 'ODFL': {
      part(0, 0.279, 0.132, 0.481, { ...at(-0.02, -0.018), ...metal })
      part(0, 1, 0.174, 0.219, { ...at(-0.163, -0.154), ...{ ...stone, skin: s.rack } })
      part(0, 0.157, 0.241, 0.133, { ...at(0.135, 0.038), ...planted })
      part(0, 0.181, 0.242, 0.087, { ...at(0.136, -0.137), ...stone })
      part(0, 0.121, 0.227, 0.136, { ...at(-0.172, 0.125), ...ivory })
      if (!simple) part(0.854, 0.979, 0.214, 0.234, { ...at(-0.171, -0.138), ...glass })
      if (!simple) part(0, 0.119, 0.105, 0.13, { ...at(0.249, 0.044), ...metal })
      if (!simple) part(0, 0.117, 0.092, 0.115, { ...at(-0.287, 0.126), ...blue })
      if (!simple) part(0, 0.113, 0.105, 0.091, { ...at(0.246, -0.142), ...planted })
      if (!simple) part(0.243, 0.301, 0.22, 0.533, { ...at(-0.005, 0.008), ...lattice })
      return
    }

    case 'IX': {
      part(0, 1, 0.184, 0.361, { ...at(-0.119, -0.066), ...glass })
      part(0, 0.86, 0.248, 0.227, { ...at(0.112, 0.083), ...clear })
      part(0, 0.899, 0.151, 0.141, { ...at(-0.006, 0.023), ...metal })
      if (!simple) part(0.576, 0.939, 0.054, 0.196, { ...at(-0.026, 0.082), ...ivory })
      if (!simple) part(0.386, 0.614, 0.152, 0.056, { ...at(0.041, 0.154), ...ivory })
      if (!simple) part(0.106, 0.413, 0.055, 0.143, { ...at(0.112, 0.169), ...ivory })
      if (!simple) part(0, 0.129, 0.421, 0.262, { ...at(-0.04, 0.139), ...clear })
      if (!simple) part(0.736, 0.819, 0.192, 0.132, { ...at(0.034, -0.116), ...lattice })
      return
    }

    case 'RMD': {
      part(0, 1, 0.222, 0.271, { ...at(-0.105, -0.097), ...ivory })
      part(0, 0.209, 0.221, 0.247, { ...at(0.146, 0.118), ...{ ...blue, skin: s.cooler } })
      part(0.681, 0.814, 0.281, 0.246, { ...at(0.047, 0.024), ...blue, round: true, ring: true })
      part(0.169, 0.649, 0.053, 0.057, { ...at(0.222, 0.121), ...metal })
      if (!simple) part(0.609, 0.714, 0.228, 0.071, { ...at(0.146, 0.089), ...clear })
      if (!simple)
        part(0.735, 0.862, 0.206, 0.211, { ...at(0.042, 0.027), ...metal, round: true, ring: true })
      if (!simple) part(0.465, 0.616, 0.222, 0.253, { ...at(0.017, -0.014), ...blue })
      if (!simple) part(0, 0.314, 0.196, 0.231, { ...at(-0.132, 0.144), ...glass })
      return
    }

    case 'NTAP': {
      part(0, 1, 0.295, 0.259, { ...at(-0.126, -0.122), ...lattice })
      for (const n of signs) part(0, 0.787, 0.052, 0.25, { ...at(0.171 * n, 0.099), ...ivory })
      part(0.768, 0.842, 0.393, 0.291, { ...at(0.004, 0.099), ...ivory })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.424 + 0.223 * k, 0.611 + 0.223 * k, 0.284, 0.261, {
            ...at(-0.004, 0.101 + 0.056 * (1 - k * k)),
            ...{ ...stone, skin: s.rack },
          })
      if (!simple)
        for (const n of signs)
          part(0.416, 0.453, 0.039, 0.243, { ...at(0.142 * n, 0.192), ...metal })
      if (!simple) part(0, 0.568, 0.214, 0.214, { ...at(0.15, -0.085), ...stone })
      if (!simple) part(0.891, 0.936, 0.361, 0.283, { ...at(-0.134, -0.127), ...blue })
      return
    }

    case 'HIG': {
      part(0, 0.743, 0.288, 0.231, { ...at(-0.013, -0.058), ...sand })
      for (const n of signs) part(0.672, 0.719, 0.27, 0.091, { ...at(0.158 * n, -0.05), ...metal })
      for (const n of signs)
        part(0.708, 1, 0.043, 0.043, { ...at(0.189 * n, -0.05), ...amber, round: true })
      part(0, 0.331, 0.393, 0.183, { ...at(-0.023, 0.149), ...clear })
      if (!simple)
        for (const n of signs)
          part(0.814, 0.843, 0.116, 0.052, { ...at(0.233 * n, -0.05), ...amber })
      if (!simple)
        for (const n of signs)
          part(0.821, 0.928, 0.032, 0.043, { ...at(0.288 * n, -0.047), ...amber, round: true })
      if (!simple)
        for (const n of signs)
          part(0.707, 0.87, 0.033, 0.033, { ...at(0.078 * n, -0.06), ...amber, round: true })
      if (!simple) part(0.564, 0.639, 0.348, 0.281, { ...at(-0.013, -0.06), ...stone })
      return
    }

    case 'GMAB': {
      part(0, 1, 0.231, 0.235, { ...at(-0.168, -0.115), ...clear, cap: s.clinic })
      part(0, 0.838, 0.201, 0.226, { ...at(0.155, 0.105), ...ivory })
      part(0.331, 0.424, 0.411, 0.108, { ...at(-0.004, 0.006), ...lattice, yaw: -0.511 })
      part(0.394, 0.638, 0.079, 0.083, { ...at(-0.006, 0.003), ...metal })
      if (!simple)
        for (const n of signs)
          part(0.571, 0.651, 0.179, 0.071, {
            ...at(0.061 * n, 0.011 + 0.061 * n),
            ...pool,
            yaw: -0.651,
          })
      if (!simple)
        for (const n of signs)
          part(0.619, 0.811, 0.044, 0.058, { ...at(0.109 * n, 0.016 + 0.107 * n), ...glass })
      if (!simple) part(0.693, 0.742, 0.22, 0.282, { ...at(0.18, 0.128), ...ivory })
      if (!simple) part(0, 0.203, 0.298, 0.251, { ...at(0.099, -0.13), ...planted })
      return
    }

    case 'ALAB': {
      part(0, 1, 0.19, 0.326, { ...at(-0.188, -0.081), ...{ ...stone, skin: s.rack } })
      part(0, 0.734, 0.157, 0.371, { ...at(0.178, 0.044), ...{ ...stone, skin: s.rack } })
      for (const k of [-1, 0, 1])
        part(0.426 + 0.143 * k, 0.464 + 0.143 * k, 0.383, 0.048, {
          ...at(0.012, -0.032 + 0.067 * k),
          ...sand,
          yaw: -0.215,
        })
      if (!simple)
        for (const n of signs)
          part(0.228, 0.681, 0.079, 0.26, { ...at(0.116 * n, -0.009), ...lattice })
      if (!simple) part(0.642, 0.741, 0.21, 0.384, { ...at(0.187, 0.047), ...metal })
      if (!simple)
        part(0.876, 0.948, 0.218, 0.356, { ...at(-0.189, -0.077), ...{ ...glass, skin: 6 } })
      if (!simple) part(0, 0.114, 0.432, 0.208, { ...at(0.018, 0.183), ...blue })
      return
    }

    case 'PCG': {
      part(0, 1, 0.161, 0.205, {
        ...at(-0.208, -0.109),
        ...{ ...metal, skin: s.truss },
        profile: taper(0.371),
      })
      part(0, 0.226, 0.601, 0.113, { ...at(-0.001, 0.149), ...stone, profile: taper(0.933, 0.62) })
      part(0, 0.561, 0.309, 0.224, { ...at(0.08, -0.128), ...lattice })
      part(0, 0.202, 0.126, 0.31, { ...at(0.024, -0.042), ...pool })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.314, 0.073, 0.082, { ...at(0.132 * k, 0.087), ...metal, round: true })
      if (!simple) part(0.672, 0.717, 0.267, 0.079, { ...at(-0.192, -0.111), ...metal })
      if (!simple) part(0.874, 0.92, 0.23, 0.071, { ...at(-0.19, -0.113), ...metal })
      if (!simple) part(0, 0.046, 0.461, 0.178, { ...at(0.034, 0.233), ...pool, exposedTop: true })
      if (!simple)
        part(0.541, 0.637, 0.243, 0.168, { ...at(0.074, -0.134), ...{ ...blue, skin: s.cooler } })
      return
    }

    case 'ACGL': {
      part(0, 1, 0.221, 0.155, { ...at(-0.013, -0.174), ...ivory })
      for (const n of signs) part(0, 0.739, 0.071, 0.203, { ...at(0.221 * n, 0.031), ...stone })
      part(0.717, 0.783, 0.521, 0.218, { ...at(-0.004, 0.022), ...stone })
      part(0, 0.07, 0.44, 0.181, { ...at(-0.001, 0.197), ...pool, exposedTop: true })
      if (!simple)
        for (const n of signs) part(0, 0.472, 0.057, 0.178, { ...at(0.125 * n, 0.056), ...amber })
      if (!simple) part(0.448, 0.504, 0.293, 0.196, { ...at(0, 0.054), ...amber })
      if (!simple) part(0.671, 0.729, 0.32, 0.126, { ...at(-0.011, -0.128), ...glass })
      if (!simple) part(0, 0.171, 0.21, 0.112, { ...at(-0.034, 0.118), ...metal })
      return
    }

    case 'AXON': {
      part(0, 0.829, 0.31, 0.351, { ...at(0, -0.057), ...blue })
      part(0.091, 0.701, 0.112, 0.095, { ...at(0.183, -0.091), ...metal })
      part(0.798, 1, 0.216, 0.229, { ...at(-0.05, -0.029), ...lattice, round: true, ring: true })
      if (!simple) part(0.773, 0.951, 0.129, 0.12, { ...at(-0.053, -0.028), ...clear, round: true })
      if (!simple)
        part(0.931, 0.987, 0.231, 0.236, {
          ...at(-0.054, -0.034),
          ...metal,
          round: true,
          ring: true,
        })
      if (!simple) part(0.258, 0.423, 0.118, 0.128, { ...at(0.037, 0.146), ...red, round: true })
      if (!simple) part(0.457, 0.512, 0.203, 0.047, { ...at(0.042, 0.121), ...metal })
      if (!simple) part(0.631, 0.719, 0.135, 0.201, { ...at(0.179, -0.043), ...stone })
      if (!simple) part(0, 0.163, 0.121, 0.126, { ...at(-0.122, 0.149), ...stone })
      return
    }

    case 'ILMN': {
      part(0, 1, 0.314, 0.247, { ...at(0.094, -0.076), ...ivory, cap: s.clinic })
      part(0.246, 0.738, 0.247, 0.183, { ...at(0.084, 0.026), ...lattice })
      part(0, 0.211, 0.379, 0.187, { ...at(0.065, 0.166), ...metal })
      part(0, 0.538, 0.116, 0.232, { ...at(-0.229, 0.021), ...glass })
      if (!simple) part(0.192, 0.288, 0.087, 0.144, { ...at(-0.05, 0.182), ...pool })
      if (!simple) part(0.192, 0.283, 0.088, 0.146, { ...at(0.06, 0.182), ...amber })
      if (!simple) part(0.192, 0.29, 0.083, 0.144, { ...at(0.172, 0.182), ...red })
      if (!simple) part(0.406, 0.586, 0.151, 0.187, { ...at(-0.231, 0.065), ...blue })
      if (!simple) part(0.687, 0.796, 0.341, 0.184, { ...at(0.093, 0.031), ...ivory })
      return
    }

    case 'EXR': {
      part(0, 1, 0.237, 0.183, {
        ...at(-0.133, -0.154),
        ...{ ...stone, skin: s.rack },
        cap: s.vent,
      })
      for (const n of signs) part(0, 0.38, 0.171, 0.453, { ...at(0.212 * n, 0.036), ...stone })
      part(0, 0.03, 0.327, 0.491, { ...at(-0.003, 0.051), ...metal })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0, 0.277, 0.079, 0.108, { ...at(0.136 * n, 0.054 + 0.136 * k), ...planted })
      if (!simple)
        for (const n of signs)
          part(0.352, 0.414, 0.197, 0.478, { ...at(0.209 * n, 0.023), ...ivory })
      if (!simple) part(0.743, 0.803, 0.259, 0.231, { ...at(-0.135, -0.157), ...planted })
      return
    }

    case 'MTD': {
      part(0, 1, 0.092, 0.119, { ...at(0.006, -0.071), ...metal })
      part(0.71, 0.769, 0.591, 0.109, { ...at(0.003, 0.012), ...stone })
      for (const n of signs) part(0.416, 0.736, 0.033, 0.041, { ...at(0.233 * n, 0.037), ...metal })
      for (const n of signs)
        part(0.373, 0.46, 0.203, 0.201, {
          ...at(0.233 * n, 0.042),
          ...metal,
          round: true,
          profile: flare(0.612),
        })
      if (!simple) part(0, 0.212, 0.398, 0.341, { ...at(-0.008, 0.021), ...ivory })
      if (!simple) part(0.041, 0.183, 0.223, 0.067, { ...at(0.013, 0.179), ...blue })
      if (!simple) part(0.687, 0.849, 0.132, 0.154, { ...at(0, -0.004), ...glass })
      if (!simple) part(0.88, 0.927, 0.144, 0.141, { ...at(0.007, -0.053), ...amber })
      return
    }

    case 'GFI': {
      part(0, 1, 0.183, 0.196, {
        ...at(-0.148, 0.091),
        ...{ ...metal, skin: s.truss },
        profile: taper(0.647),
      })
      part(0, 0.753, 0.147, 0.152, { ...at(0.163, -0.106), ...{ ...metal, skin: s.truss } })
      part(0.447, 0.538, 0.386, 0.093, { ...at(0.019, -0.021), ...metal, yaw: 0.551 })
      part(0, 0.364, 0.276, 0.293, { ...at(-0.132, 0.117), ...stone })
      part(0, 0.29, 0.245, 0.259, { ...at(0.164, -0.123), ...sand })
      if (!simple) part(0.87, 0.984, 0.212, 0.171, { ...at(-0.152, 0.093), ...amber })
      if (!simple) part(0.631, 0.711, 0.191, 0.191, { ...at(0.149, -0.094), ...stone })
      if (!simple)
        part(0, 0.196, 0.281, 0.114, { ...at(0.05, 0.182), ...{ ...stone, skin: s.rack } })
      if (!simple) part(0, 0.118, 0.117, 0.119, { ...at(0.082, 0.238), ...lattice })
      return
    }

    case 'ERIC': {
      part(0, 1, 0.095, 0.122, { ...at(-0.061, -0.076), ...{ ...metal, skin: s.truss } })
      part(0.591, 0.842, 0.072, 0.085, { ...at(-0.144, -0.053), ...ivory })
      part(0.709, 0.942, 0.074, 0.078, { ...at(0.013, -0.037), ...ivory })
      part(0.441, 0.729, 0.136, 0.071, { ...at(-0.044, -0.157), ...ivory })
      for (const n of signs)
        part(0, 0.378 - 0.104 * n, 0.178, 0.161, { ...at(0.174 * n, 0.121), ...clear })
      if (!simple) part(0.194, 0.261, 0.38, 0.122, { ...at(0.004, 0.124), ...glass })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.635 + 0.121 * k, 0.684 + 0.121 * k, 0.203, 0.181, {
            ...at(-0.042, -0.079),
            ...metal,
          })
      if (!simple) part(0, 0.201, 0.183, 0.222, { ...at(-0.063, -0.047), ...stone })
      return
    }

    case 'ROIV': {
      part(0, 1, 0.175, 0.253, { ...at(-0.173, -0.023), ...clear })
      part(0, 0.713, 0.229, 0.126, { ...at(0.11, -0.165), ...ivory })
      part(0, 0.569, 0.195, 0.193, { ...at(0.156, 0.154), ...lattice })
      part(0.572, 0.641, 0.441, 0.061, { ...at(0.011, -0.126), ...{ ...stone, skin: s.rack } })
      part(0.426, 0.517, 0.086, 0.331, { ...at(0.169, -0.007), ...metal })
      if (!simple)
        for (const n of signs)
          part(0, 0.087, 0.284, 0.235, { ...at(0.004 * n + 0.024, 0.044 * n), ...planted })
      if (!simple)
        part(0.801, 0.928, 0.172, 0.239, { ...at(-0.162, -0.051), ...{ ...blue, skin: s.cooler } })
      if (!simple) part(0.523, 0.646, 0.129, 0.149, { ...at(0.096, 0.151), ...stone })
      if (!simple) part(0.411, 0.467, 0.277, 0.11, { ...at(0.027, -0.123), ...blue })
      return
    }

    case 'ZTS': {
      part(0, 1, 0.258, 0.213, { ...at(-0.014, -0.118), ...ivory, cap: s.clinic })
      for (const n of signs)
        part(0, 0.658 + 0.126 * n, 0.173, 0.137, { ...at(0.213 * n, 0.012), ...clear })
      part(0, 0.188, 0.208, 0.177, { ...at(-0.026, 0.143), ...metal, round: true })
      if (!simple)
        for (const n of signs)
          part(0, 0.13, 0.087, 0.091, { ...at(-0.028 + 0.068 * n, 0.264), ...pool, round: true })
      if (!simple)
        for (const n of signs)
          part(0, 0.103, 0.083, 0.089, { ...at(-0.028 + 0.151 * n, 0.181), ...blue, round: true })
      if (!simple) part(0.728, 0.786, 0.294, 0.235, { ...at(0.005, -0.094), ...glass })
      if (!simple) part(0, 0.297, 0.191, 0.17, { ...at(0.184, -0.16), ...stone })
      return
    }

    case 'IRM': {
      part(0, 1, 0.333, 0.225, { ...at(-0.109, -0.139), ...{ ...stone, skin: s.rack } })
      part(0, 0.607, 0.152, 0.327, { ...at(0.153, 0.013), ...stone })
      part(0.732, 0.815, 0.479, 0.333, { ...at(-0.113, -0.068), ...stone, yaw: -0.163 })
      part(0, 0.187, 0.486, 0.275, { ...at(-0.002, 0.104), ...sand, yaw: 0.067 })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.166, 0.589, 0.086, 0.153, {
            ...at(-0.121 + 0.097 * k, 0.033),
            ...{ ...stone, skin: s.rack },
          })
      if (!simple) part(0.517, 0.594, 0.418, 0.204, { ...at(-0.043, 0.046), ...stone, yaw: 0.174 })
      if (!simple) part(0, 0.361, 0.155, 0.164, { ...at(0.133, 0.171), ...metal, round: true })
      if (!simple)
        part(0.876, 0.995, 0.381, 0.259, {
          ...at(-0.083, -0.128),
          ...sand,
          yaw: -0.278,
          profile: taper(0.688),
        })
      return
    }

    case 'SUNB': {
      part(0, 0.793, 0.187, 0.204, { ...at(-0.091, -0.082), ...{ ...metal, skin: s.truss } })
      part(0.763, 0.892, 0.329, 0.309, { ...at(-0.106, -0.079), ...metal })
      part(0.872, 1, 0.339, 0.322, { ...at(-0.104, -0.077), ...rail })
      part(0, 0.423, 0.215, 0.281, { ...at(0.179, 0.074), ...{ ...stone, skin: s.rack } })
      part(0, 0.218, 0.261, 0.114, { ...at(-0.126, 0.176), ...sand })
      if (!simple)
        for (const n of signs)
          part(0, 0.109, 0.081, 0.138, {
            ...at(-0.129 + n * 0.089, 0.183),
            ...lattice,
            round: true,
          })
      if (!simple) part(0.197, 0.31, 0.083, 0.131, { ...at(-0.216, 0.173), ...blue })
      if (!simple) part(0.379, 0.498, 0.236, 0.282, { ...at(0.17, 0.104), ...glass })
      if (!simple) part(0.396, 0.44, 0.224, 0.214, { ...at(-0.082, -0.09), ...amber })
      return
    }
    default:
      plan satisfies never
  }
}
