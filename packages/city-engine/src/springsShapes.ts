import type { SpringsStudiesPlan } from './springsSites'
import type { SiteParts } from './siteParts'
export function springsShape(plan: SpringsStudiesPlan, model: SiteParts) {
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
    case '3858.HK': {
      part(0, 1, 0.166, 0.174, {
        ...at(-0.23, -0.095),
        ...{ ...metal, skin: s.truss },
        profile: taper(0.729),
      })
      part(0, 0.251, 0.621, 0.527, { ...at(0, 0.015), ...sand, round: true, ring: true })
      part(0, 0.154, 0.416, 0.344, { ...at(-0.011, 0.019), ...stone, round: true, ring: true })
      part(0, 0.534, 0.267, 0.206, { ...at(0.182, -0.143), ...stone, profile: taper(0.566) })
      part(0.082, 0.185, 0.371, 0.074, { ...at(0.088, 0.039), ...metal, yaw: 0.713 })
      if (!simple)
        part(0, 0.064, 0.276, 0.234, { ...at(-0.012, 0.025), ...sand, round: true, ring: true })
      if (!simple) part(0.174, 0.232, 0.139, 0.192, { ...at(0.106, -0.038), ...sand })
      if (!simple) part(0.689, 0.882, 0.221, 0.223, { ...at(-0.186, -0.109), ...red })
      if (!simple)
        part(0.341, 0.409, 0.181, 0.233, { ...at(-0.164, -0.027), ...{ ...metal, skin: s.truss } })
      if (!simple) part(0.474, 0.582, 0.114, 0.124, { ...at(0.217, -0.16), ...metal, round: true })
      return
    }

    case '2285.HK': {
      part(0, 0.819, 0.152, 0.191, {
        ...at(-0.079, -0.012),
        ...{ ...blue, skin: s.cooler },
        yaw: 0.139,
        profile: flare(0.741),
      })
      part(0, 0.227, 0.327, 0.266, { ...at(-0.064, -0.018), ...blue })
      part(0.659, 1, 0.411, 0.213, { ...at(-0.027, -0.019), ...planted })
      part(0.727, 0.943, 0.129, 0.143, { ...at(0.184, -0.011), ...metal })
      part(0.802, 0.858, 0.159, 0.042, { ...at(0.269, -0.013), ...stone })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.806 + 0.074 * k, 0.83 + 0.074 * k, 0.126, 0.246, {
            ...at(-0.173, -0.016),
            ...stone,
          })
      if (!simple) part(0.531, 0.679, 0.077, 0.163, { ...at(0.036, 0.022), ...amber })
      if (!simple) part(0.162, 0.249, 0.313, 0.273, { ...at(-0.029, -0.025), ...metal })
      if (!simple) part(0.741, 0.917, 0.075, 0.231, { ...at(0.127, -0.007), ...blue })
      return
    }

    case '1396.HK': {
      part(0, 1, 0.357, 0.184, { ...at(-0.072, -0.076), ...glass, yaw: 0.114 })
      part(0, 0.842, 0.294, 0.169, { ...at(0.113, 0.021), ...clear, yaw: -0.24 })
      part(0, 0.237, 0.526, 0.188, { ...at(-0.015, 0.086), ...ivory })
      part(0, 0.088, 0.298, 0.116, { ...at(0.084, 0.211), ...pool })
      if (!simple) part(0.687, 0.845, 0.186, 0.167, { ...at(-0.183, 0.029), ...clear, yaw: -0.15 })
      if (!simple) part(0.422, 0.578, 0.207, 0.134, { ...at(0.133, 0.102), ...glass, yaw: 0.196 })
      if (!simple) part(0.331, 0.484, 0.219, 0.155, { ...at(-0.128, 0.042), ...clear, yaw: -0.13 })
      if (!simple) part(0.046, 0.129, 0.065, 0.236, { ...at(0.207, 0.203), ...stone })
      if (!simple) part(0.039, 0.124, 0.268, 0.061, { ...at(-0.041, 0.243), ...sand })
      if (!simple) part(0.925, 0.976, 0.361, 0.08, { ...at(-0.032, 0.025), ...rail, yaw: 0.136 })
      return
    }

    case '0666.HK': {
      part(0, 1, 0.38, 0.138, { ...at(-0.026, -0.136), ...{ ...blue, skin: s.cooler } })
      part(0, 0.167, 0.559, 0.371, { ...at(-0.019, 0.04), ...metal })
      for (const n of signs) part(0.153, 0.581, 0.211, 0.156, { ...at(0.119 * n, 0.104), ...blue })
      for (const n of signs)
        part(0.149, 0.728, 0.206, 0.148, { ...at(0.119 * n, -0.055), ...clear })
      if (!simple)
        for (const n of signs) part(0.56, 0.624, 0.19, 0.139, { ...at(0.116 * n, 0.103), ...metal })
      if (!simple)
        for (const n of signs)
          part(0.708, 0.772, 0.186, 0.123, { ...at(0.118 * n, -0.049), ...ivory })
      if (!simple)
        for (const n of signs) part(0.601, 0.659, 0.076, 0.052, { ...at(0.165 * n, 0.104), ...red })
      if (!simple)
        for (const n of signs)
          part(0.603, 0.662, 0.056, 0.06, { ...at(0.053 * n, 0.104), ...stone })
      if (!simple) part(0.638, 0.676, 0.125, 0.043, { ...at(0, 0.104), ...metal })
      return
    }

    case '0639.HK': {
      part(0, 1, 0.256, 0.24, {
        ...at(-0.11, -0.067),
        ...{ ...metal, skin: s.truss },
        profile: taper(0.429),
      })
      part(0, 0.352, 0.48, 0.227, { ...at(-0.053, -0.137), ...red })
      part(0.746, 0.94, 0.243, 0.201, { ...at(-0.11, -0.069), ...sand })
      part(0, 0.561, 0.154, 0.177, { ...at(0.192, -0.056), ...stone })
      if (!simple)
        for (const n of signs)
          part(0, 0.071, 0.604, 0.034, { ...at(0.013, 0.127 + 0.064 * n), ...metal })
      if (!simple)
        for (const n of signs)
          part(0.06, 0.212, 0.178, 0.113, {
            ...at(0.134 * n, 0.131),
            ...stone,
            profile: flare(0.673),
          })
      if (!simple)
        for (const n of signs) part(0.177, 0.229, 0.196, 0.14, { ...at(0.131 * n, 0.131), ...sand })
      if (!simple) part(0.692, 0.772, 0.279, 0.227, { ...at(-0.108, -0.071), ...metal })
      if (!simple)
        part(0.424, 0.629, 0.144, 0.112, { ...at(-0.11, 0.033), ...{ ...blue, skin: s.cooler } })
      if (!simple)
        part(0.46, 0.546, 0.259, 0.073, { ...at(0.041, -0.042), ...{ ...metal, skin: s.truss } })
      return
    }

    case '0817.HK': {
      part(0, 0.468, 0.366, 0.368, { ...at(0, 0), ...glass, profile: taper(0.869) })
      part(0.428, 0.711, 0.293, 0.295, { ...at(0, 0), ...lattice, profile: taper(0.786) })
      part(0.691, 0.877, 0.237, 0.238, { ...at(0, 0), ...clear, profile: taper(0.658) })
      part(0.85, 0.959, 0.163, 0.162, { ...at(0, 0), ...metal, profile: taper(0.416) })
      part(0.932, 1, 0.046, 0.051, { ...at(0, 0), ...metal, profile: taper(0.214) })
      if (!simple) part(0.222, 0.257, 0.402, 0.407, { ...at(0, 0), ...metal })
      if (!simple) part(0.421, 0.463, 0.359, 0.36, { ...at(0, 0), ...metal })
      if (!simple) part(0.581, 0.619, 0.309, 0.311, { ...at(0, 0), ...metal })
      if (!simple) part(0.708, 0.741, 0.261, 0.263, { ...at(0, 0), ...metal })
      if (!simple) part(0.809, 0.838, 0.211, 0.212, { ...at(0, 0), ...metal })
      if (!simple) part(0.873, 0.896, 0.179, 0.184, { ...at(0, 0), ...metal })
      if (!simple)
        for (const n of signs) part(0.07, 0.69, 0.043, 0.315, { ...at(0.143 * n, 0), ...metal })
      if (!simple)
        for (const n of signs) part(0.07, 0.694, 0.313, 0.045, { ...at(0, 0.14 * n), ...metal })
      return
    }

    case '0363.HK': {
      part(0, 1, 0.348, 0.22, { ...at(-0.028, -0.101), ...blue })
      for (const n of signs)
        part(0, 0.968, 0.049, 0.258, { ...at(-0.029 + 0.161 * n, -0.06), ...amber })
      part(0, 0.25, 0.389, 0.104, { ...at(-0.029, 0.069), ...ivory })
      part(0.198, 0.34, 0.48, 0.167, { ...at(0.036, 0.133), ...metal })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.339, 0.959, 0.022, 0.053, { ...at(-0.023 + 0.079 * k, 0.012), ...amber })
      if (!simple)
        for (const n of signs)
          part(0, 0.228, 0.041, 0.047, { ...at(0.034 + 0.185 * n, 0.196), ...sand })
      if (!simple) part(0, 0.09, 0.164, 0.149, { ...at(0.211, 0.175), ...planted })
      if (!simple) part(0.94, 0.989, 0.328, 0.219, { ...at(-0.022, -0.094), ...clear })
      return
    }

    case '6699.HK': {
      part(0, 1, 0.204, 0.159, {
        ...at(-0.14, -0.118),
        ...ivory,
        yaw: -0.26,
        profile: taper(0.628),
      })
      part(0, 0.883, 0.202, 0.165, {
        ...at(0.15, -0.126),
        ...clear,
        yaw: 0.248,
        profile: taper(0.681),
      })
      part(0, 0.136, 0.543, 0.377, { ...at(0.005, 0.071), ...pool, round: true })
      part(0.131, 0.23, 0.525, 0.369, { ...at(-0.003, 0.078), ...clear, round: true, ring: true })
      if (!simple)
        for (const n of signs)
          part(0.121, 0.328, 0.065, 0.094, { ...at(0.2 * n, 0.093), ...ivory, round: true })
      if (!simple)
        for (const n of signs)
          part(0.119, 0.29, 0.068, 0.071, { ...at(0.148 * n, 0.166), ...ivory, round: true })
      if (!simple)
        for (const n of signs)
          part(0.128, 0.326, 0.069, 0.069, { ...at(0.077 * n, 0.204), ...ivory, round: true })
      if (!simple) part(0.131, 0.351, 0.067, 0.068, { ...at(0.001, 0.218), ...ivory, round: true })
      if (!simple) part(0.445, 0.51, 0.253, 0.086, { ...at(-0.009, -0.112), ...metal })
      return
    }

    case '1304.HK': {
      part(0, 1, 0.385, 0.108, { ...at(0.013, -0.163), ...{ ...glass, skin: 6 } })
      part(0, 0.237, 0.458, 0.443, { ...at(-0.019, 0.058), ...metal, round: true, ring: true })
      part(0, 0.676, 0.132, 0.142, { ...at(-0.017, 0.056), ...metal, round: true })
      part(0, 0.511, 0.143, 0.139, { ...at(0.144, -0.064), ...clear })
      if (!simple) part(0.108, 0.512, 0.098, 0.106, { ...at(-0.14, 0.034), ...amber, round: true })
      if (!simple) part(0.116, 0.5, 0.099, 0.114, { ...at(0.113, 0.032), ...amber, round: true })
      if (!simple) part(0.15, 0.422, 0.099, 0.101, { ...at(-0.014, 0.18), ...amber, round: true })
      if (!simple)
        part(0.211, 0.267, 0.365, 0.365, { ...at(-0.019, 0.055), ...blue, round: true, ring: true })
      if (!simple)
        part(0.54, 0.608, 0.162, 0.168, { ...at(-0.013, 0.059), ...metal, round: true, ring: true })
      if (!simple) part(0.793, 0.866, 0.349, 0.042, { ...at(0.007, -0.101), ...ivory })
      return
    }

    case '1277.HK': {
      part(0, 0.539, 0.163, 0.331, { ...at(-0.156, -0.017), ...stone })
      part(0, 0.476, 0.157, 0.339, { ...at(0.157, -0.027), ...stone })
      part(0.409, 0.598, 0.538, 0.363, { ...at(-0.012, -0.008), ...metal })
      part(0.537, 0.812, 0.315, 0.24, { ...at(-0.085, 0.001), ...clear })
      part(0.74, 1, 0.042, 0.047, { ...at(-0.187, -0.055), ...lattice })
      part(0, 0.318, 0.11, 0.141, { ...at(0.239, 0.142), ...{ ...blue, skin: s.cooler } })
      if (!simple)
        part(0.297, 0.622, 0.034, 0.041, { ...at(0.207, 0.123), ...{ ...metal, skin: s.truss } })
      if (!simple) part(0.597, 0.641, 0.117, 0.036, { ...at(0.221, 0.13), ...amber })
      if (!simple) part(0.91, 0.945, 0.11, 0.071, { ...at(-0.181, -0.058), ...blue })
      if (!simple) part(0.719, 0.838, 0.186, 0.111, { ...at(0.009, 0.114), ...ivory })
      if (!simple) part(0.111, 0.267, 0.115, 0.058, { ...at(-0.155, 0.166), ...red })
      return
    }

    case '3877.HK': {
      part(0, 1, 0.122, 0.176, { ...at(-0.221, -0.05), ...clear })
      for (const n of signs) part(0, 0.171, 0.088, 0.417, { ...at(0.146 * n, 0.061), ...stone })
      part(0, 0.281, 0.175, 0.48, { ...at(-0.001, 0.051), ...blue, profile: flare(0.64, 0.737) })
      part(0.522, 0.653, 0.481, 0.111, { ...at(-0.007, -0.073), ...{ ...metal, skin: s.truss } })
      part(0, 0.61, 0.089, 0.084, { ...at(0.189, -0.079), ...lattice })
      if (!simple) part(0.256, 0.429, 0.131, 0.107, { ...at(0.01, -0.098), ...ivory })
      if (!simple) part(0.368, 0.453, 0.158, 0.12, { ...at(-0.007, -0.097), ...glass })
      if (!simple) part(0.231, 0.305, 0.147, 0.22, { ...at(0.014, 0.133), ...sand })
      if (!simple) part(0.173, 0.693, 0.054, 0.068, { ...at(-0.177, -0.073), ...metal })
      if (!simple) part(0.366, 0.57, 0.047, 0.035, { ...at(0.015, -0.041), ...metal })
      if (!simple) part(0.88, 0.99, 0.147, 0.175, { ...at(-0.231, -0.053), ...metal })
      return
    }

    case '1877.HK': {
      part(0, 1, 0.255, 0.222, { ...at(-0.018, -0.112), ...ivory })
      part(0, 0.611, 0.174, 0.187, { ...at(-0.178, 0.038), ...clear, round: true })
      part(0, 0.57, 0.164, 0.186, { ...at(0.013, 0.142), ...metal, round: true })
      part(0, 0.685, 0.17, 0.168, { ...at(0.195, 0.048), ...clear, round: true })
      part(0.589, 0.656, 0.497, 0.137, { ...at(0.022, 0.045), ...lattice })
      if (!simple) part(0.579, 0.712, 0.094, 0.094, { ...at(-0.178, 0.048), ...ivory, round: true })
      if (!simple) part(0.547, 0.658, 0.099, 0.101, { ...at(0.013, 0.141), ...ivory, round: true })
      if (!simple) part(0.619, 0.738, 0.097, 0.101, { ...at(0.193, 0.052), ...ivory, round: true })
      if (!simple) part(0.601, 0.676, 0.074, 0.191, { ...at(0.029, 0.085), ...rail })
      if (!simple) part(0, 0.307, 0.147, 0.196, { ...at(0.178, -0.118), ...blue })
      if (!simple) part(0.247, 0.344, 0.192, 0.157, { ...at(0.168, -0.168), ...ivory })
      if (!simple)
        part(0.892, 0.947, 0.273, 0.217, { ...at(-0.015, -0.103), ...{ ...blue, skin: s.cooler } })
      return
    }

    case '6199.HK': {
      part(0, 0.853, 0.343, 0.217, { ...at(-0.037, -0.107), ...clear })
      part(0, 1, 0.133, 0.292, {
        ...at(-0.192, -0.073),
        ...stone,
        yaw: -0.118,
        profile: taper(0.618),
      })
      part(0, 0.912, 0.106, 0.317, {
        ...at(0.141, -0.04),
        ...ivory,
        yaw: 0.135,
        profile: taper(0.577),
      })
      part(0, 0.399, 0.425, 0.174, { ...at(-0.029, 0.083), ...lattice })
      part(0, 0.221, 0.49, 0.136, { ...at(-0.005, 0.191), ...stone })
      if (!simple) part(0.289, 0.369, 0.451, 0.179, { ...at(-0.024, 0.121), ...ivory })
      if (!simple) part(0, 0.324, 0.22, 0.219, { ...at(0.098, 0.173), ...glass })
      if (!simple) part(0, 0.112, 0.576, 0.118, { ...at(0.019, 0.241), ...ivory })
      if (!simple) part(0.409, 0.763, 0.111, 0.071, { ...at(-0.191, 0.079), ...sand, yaw: -0.143 })
      if (!simple) part(0.361, 0.611, 0.137, 0.096, { ...at(0.17, 0.085), ...stone, yaw: 0.146 })
      return
    }

    case '2869.HK': {
      part(0, 1, 0.182, 0.271, { ...at(-0.163, -0.091), ...ivory, yaw: -0.123 })
      part(0, 0.691, 0.195, 0.162, { ...at(0.192, -0.122), ...sand })
      part(0, 0.413, 0.159, 0.208, { ...at(0.147, 0.085), ...ivory })
      part(0, 0.051, 0.141, 0.531, { ...at(-0.003, 0.008), ...pool })
      part(0.102, 0.165, 0.284, 0.086, { ...at(0.001, 0.143), ...sand })
      if (!simple) part(0, 0.133, 0.227, 0.204, { ...at(-0.151, 0.135), ...planted })
      if (!simple) part(0.326, 0.412, 0.23, 0.217, { ...at(0.133, 0.094), ...stone })
      if (!simple) part(0.294, 0.362, 0.081, 0.293, { ...at(-0.077, -0.037), ...metal })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.313, 0.037, 0.041, { ...at(-0.068, -0.044 + 0.105 * k), ...sand })
      if (!simple) part(0.418, 0.522, 0.178, 0.18, { ...at(0.126, -0.053), ...glass })
      if (!simple) part(0.868, 0.933, 0.22, 0.287, { ...at(-0.173, -0.086), ...stone, yaw: -0.139 })
      return
    }

    case '1651.HK': {
      part(0, 0.166, 0.623, 0.219, { ...at(-0.006, 0.046), ...stone })
      part(0, 1, 0.135, 0.194, { ...at(-0.194, 0.009), ...{ ...blue, skin: s.cooler } })
      part(0.76, 0.931, 0.364, 0.166, { ...at(-0.048, 0.025), ...blue })
      part(0.424, 0.794, 0.081, 0.078, {
        ...at(0.064, 0.051),
        ...metal,
        round: true,
        profile: flare(0.449),
      })
      part(0.151, 0.311, 0.237, 0.231, { ...at(0.04, 0.08), ...metal, round: true })
      part(0, 0.693, 0.143, 0.238, { ...at(0.223, -0.074), ...ivory })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.484, 0.565, 0.026, 0.085, { ...at(0.197 + 0.044 * k, 0.039), ...amber })
      if (!simple)
        part(0.283, 0.351, 0.145, 0.162, { ...at(0.056, 0.077), ...blue, round: true, ring: true })
      if (!simple) part(0.661, 0.775, 0.202, 0.252, { ...at(-0.174, 0.012), ...metal })
      if (!simple)
        part(0.109, 0.18, 0.573, 0.048, { ...at(-0.009, 0.145), ...{ ...metal, skin: s.truss } })
      return
    }

    case '9900.HK': {
      part(0, 1, 0.097, 0.106, { ...at(-0.15, -0.109), ...{ ...metal, skin: s.truss } })
      part(0.809, 0.879, 0.608, 0.099, { ...at(0.008, -0.102), ...lattice })
      part(0.691, 0.802, 0.122, 0.141, { ...at(-0.245, -0.1), ...stone })
      part(0.544, 0.832, 0.047, 0.068, { ...at(0.198, -0.068), ...metal })
      part(0.341, 0.592, 0.198, 0.173, { ...at(0.184, -0.034), ...sand })
      part(0, 0.272, 0.329, 0.24, { ...at(-0.062, 0.035), ...glass })
      if (!simple)
        for (const n of signs)
          part(0, 0.25, 0.046, 0.195, {
            ...at(0.185 + 0.071 * n, -0.042),
            ...{ ...metal, skin: s.truss },
          })
      if (!simple) part(0.621, 0.718, 0.164, 0.167, { ...at(-0.139, -0.115), ...clear })
      if (!simple) part(0.402, 0.563, 0.154, 0.096, { ...at(0.225, 0.021), ...ivory })
      if (!simple) part(0, 0.104, 0.211, 0.138, { ...at(0.162, 0.132), ...planted })
      if (!simple) part(0.706, 0.813, 0.218, 0.123, { ...at(-0.155, -0.119), ...metal })
      return
    }

    case '6060.HK': {
      part(0, 1, 0.32, 0.172, { ...at(0.02, -0.042), ...clear })
      part(0, 0.846, 0.269, 0.108, {
        ...at(-0.136, 0.049),
        ...ivory,
        yaw: -0.473,
        profile: flare(0.453),
      })
      part(0, 0.856, 0.268, 0.124, {
        ...at(0.117, 0.069),
        ...metal,
        yaw: 0.469,
        profile: flare(0.475),
      })
      part(0, 0.22, 0.391, 0.194, { ...at(-0.013, 0.109), ...sand })
      part(0, 0.257, 0.171, 0.169, { ...at(-0.043, 0.189), ...pool, round: true })
      if (!simple) part(0.667, 0.814, 0.067, 0.074, { ...at(-0.014, 0.133), ...amber })
      if (!simple)
        part(0.21, 0.262, 0.199, 0.186, { ...at(-0.041, 0.19), ...metal, round: true, ring: true })
      if (!simple)
        part(0.871, 0.93, 0.322, 0.189, { ...at(0.037, -0.081), ...{ ...metal, skin: s.truss } })
      if (!simple) part(0, 0.58, 0.128, 0.179, { ...at(0.193, -0.082), ...glass })
      return
    }

    case '0069.HK': {
      part(0, 1, 0.192, 0.262, { ...at(-0.157, -0.073), ...sand, yaw: -0.121 })
      part(0, 0.865, 0.231, 0.215, { ...at(0.128, -0.102), ...ivory, yaw: 0.132 })
      part(0, 0.576, 0.088, 0.16, { ...at(-0.002, 0.013), ...pool })
      part(0, 0.116, 0.469, 0.238, { ...at(-0.007, 0.159), ...pool, round: true })
      part(0.542, 0.662, 0.359, 0.172, { ...at(0.014, -0.08), ...glass })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.57 + 0.156 * k, 0.618 + 0.156 * k, 0.248, 0.141, {
            ...at(-0.145, 0.033),
            ...planted,
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.44 + 0.158 * k, 0.494 + 0.158 * k, 0.243, 0.134, {
            ...at(0.14, 0.015),
            ...planted,
          })
      if (!simple) part(0.105, 0.133, 0.067, 0.034, { ...at(0.121, 0.128), ...red, yaw: 0.313 })
      if (!simple) part(0.106, 0.131, 0.057, 0.032, { ...at(-0.034, 0.206), ...amber, yaw: -0.554 })
      if (!simple)
        part(0.088, 0.123, 0.51, 0.269, { ...at(-0.01, 0.158), ...sand, round: true, ring: true })
      return
    }

    case '0579.HK': {
      part(0, 0.709, 0.34, 0.188, { ...at(-0.103, -0.118), ...{ ...blue, skin: s.cooler } })
      part(0.502, 1, 0.123, 0.126, {
        ...at(-0.203, -0.137),
        ...metal,
        round: true,
        profile: taper(0.576),
      })
      part(0, 0.489, 0.158, 0.213, { ...at(0.184, -0.05), ...{ ...metal, skin: s.truss } })
      part(0.184, 0.261, 0.057, 0.356, { ...at(-0.182, 0.065), ...red })
      part(0.196, 0.273, 0.064, 0.366, { ...at(-0.072, 0.059), ...blue })
      if (!simple) part(0.188, 0.267, 0.171, 0.058, { ...at(-0.244, 0.224), ...red })
      if (!simple) part(0.19, 0.269, 0.397, 0.059, { ...at(0.096, 0.212), ...blue })
      if (!simple) part(0, 0.233, 0.261, 0.173, { ...at(-0.116, 0.03), ...stone })
      if (!simple)
        for (const n of signs) part(0, 0.214, 0.065, 0.196, { ...at(0.169 * n, 0.154), ...metal })
      if (!simple) part(0.66, 0.761, 0.17, 0.207, { ...at(0.027, -0.105), ...ivory })
      if (!simple) part(0.401, 0.542, 0.159, 0.174, { ...at(0.161, -0.068), ...clear })
      return
    }

    case '3933.HK': {
      part(0, 1, 0.191, 0.237, { ...at(-0.191, -0.101), ...ivory })
      part(0, 0.574, 0.3, 0.193, { ...at(0.111, -0.064), ...{ ...blue, skin: s.cooler } })
      part(0.276, 0.374, 0.391, 0.127, { ...at(-0.012, -0.134), ...clear })
      part(0, 0.144, 0.561, 0.214, { ...at(-0.016, 0.123), ...metal })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0.126, 0.269, 0.071, 0.069, {
              ...at(-0.022 + 0.142 * k, 0.127 + 0.053 * n),
              ...clear,
              round: true,
            })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0.249, 0.291, 0.059, 0.059, {
              ...at(-0.022 + 0.142 * k, 0.127 + 0.053 * n),
              ...blue,
              round: true,
            })
      if (!simple) part(0.71, 0.785, 0.186, 0.196, { ...at(-0.172, -0.035), ...clear })
      return
    }

    case '1681.HK': {
      part(0, 1, 0.219, 0.201, { ...at(-0.134, -0.077), ...sand, round: true })
      part(0, 0.732, 0.199, 0.197, { ...at(0.154, -0.072), ...ivory, round: true })
      part(0.6, 0.683, 0.364, 0.078, { ...at(0.009, -0.05), ...metal })
      part(0, 0.381, 0.482, 0.145, { ...at(0.01, 0.063), ...stone })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.31 - 0.05 * k, 0.141, 0.146, { ...at(0.161 * k, 0.161), ...sand })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.163 - 0.05 * k, 0.212 - 0.05 * k, 0.07, 0.036, {
            ...at(0.161 * k, 0.234),
            ...metal,
          })
      if (!simple)
        part(0.827, 0.916, 0.238, 0.224, {
          ...at(-0.135, -0.077),
          ...metal,
          round: true,
          ring: true,
        })
      if (!simple)
        part(0.665, 0.702, 0.221, 0.223, {
          ...at(0.163, -0.073),
          ...amber,
          round: true,
          ring: true,
        })
      if (!simple)
        part(0.501, 0.591, 0.218, 0.084, { ...at(0.013, 0.015), ...{ ...metal, skin: s.truss } })
      return
    }

    case '0303.HK': {
      part(0.537, 1, 0.211, 0.212, { ...at(-0.178, -0.059), ...pool, round: true })
      part(0.491, 0.95, 0.213, 0.211, { ...at(0.179, -0.026), ...blue, round: true })
      part(0.615, 0.784, 0.364, 0.138, { ...at(0.008, -0.088), ...clear })
      part(0, 0.661, 0.168, 0.156, { ...at(-0.179, -0.076), ...lattice })
      part(0, 0.279, 0.501, 0.241, { ...at(0.017, 0.081), ...ivory })
      if (!simple) part(0, 0.597, 0.135, 0.126, { ...at(0.162, -0.026), ...metal })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0.267, 0.343, 0.092, 0.065, {
              ...at(0.008 + 0.13 * k, 0.109 + 0.051 * n),
              ...blue,
            })
      if (!simple)
        part(0.826, 0.889, 0.228, 0.218, {
          ...at(-0.18, -0.056),
          ...metal,
          round: true,
          ring: true,
        })
      if (!simple)
        part(0.78, 0.854, 0.227, 0.218, { ...at(0.174, -0.025), ...metal, round: true, ring: true })
      return
    }

    case '0901.HK': {
      part(0.444, 1, 0.363, 0.083, { ...at(-0.09, -0.111), ...clear })
      part(0, 0.553, 0.089, 0.127, { ...at(-0.093, -0.118), ...{ ...metal, skin: s.truss } })
      part(0.284, 0.697, 0.251, 0.119, { ...at(0.162, -0.011), ...glass })
      part(0, 0.338, 0.127, 0.097, { ...at(0.169, -0.019), ...metal })
      part(0, 0.208, 0.486, 0.215, { ...at(0.013, 0.091), ...stone, profile: taper(0.863) })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.093, 0.159, 0.071, 0.082, { ...at(-0.008 + 0.122 * k, 0.194), ...blue })
      if (!simple) part(0.897, 0.935, 0.361, 0.037, { ...at(-0.083, -0.056), ...ivory })
      if (!simple) part(0.631, 0.712, 0.256, 0.041, { ...at(0.16, 0.051), ...metal })
      if (!simple) part(0.471, 0.534, 0.19, 0.158, { ...at(-0.08, -0.113), ...sand })
      return
    }

    case '0340.HK': {
      part(0, 1, 0.249, 0.251, {
        ...at(-0.147, -0.088),
        ...stone,
        yaw: 0.215,
        profile: taper(0.521),
      })
      part(0, 0.726, 0.211, 0.246, {
        ...at(0.002, 0.034),
        ...{ ...blue, skin: s.cooler },
        yaw: -0.284,
        profile: taper(0.69),
      })
      part(0, 0.8, 0.201, 0.179, { ...at(0.176, 0.057), ...sand, yaw: 0.21, profile: taper(0.528) })
      part(0.388, 0.457, 0.315, 0.061, { ...at(-0.093, 0.072), ...amber, yaw: -0.391 })
      if (!simple) part(0.629, 0.733, 0.226, 0.061, { ...at(-0.075, 0.074), ...amber, yaw: 0.361 })
      if (!simple) part(0.432, 0.676, 0.061, 0.06, { ...at(-0.16, 0.063), ...amber })
      if (!simple) part(0.311, 0.378, 0.243, 0.058, { ...at(0.093, 0.171), ...amber, yaw: -0.248 })
      if (!simple) part(0.341, 0.461, 0.063, 0.104, { ...at(0.052, 0.1), ...amber })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.531 + 0.154 * k, 0.571 + 0.154 * k, 0.294, 0.188, {
            ...at(0.143, 0.082),
            ...metal,
            yaw: 0.181,
          })
      return
    }

    case '1626.HK': {
      part(0, 0.791, 0.129, 0.327, { ...at(-0.194, -0.068), ...ivory, yaw: -0.348 })
      part(0, 1, 0.277, 0.101, { ...at(-0.029, -0.088), ...sand, yaw: 0.101 })
      part(0, 0.886, 0.109, 0.266, { ...at(0.141, -0.03), ...ivory, yaw: 0.452 })
      part(0, 0.621, 0.192, 0.092, { ...at(0.186, 0.075), ...sand, yaw: -0.189 })
      part(0.453, 0.543, 0.479, 0.136, { ...at(-0.025, 0.049), ...red, yaw: -0.096 })
      if (!simple) part(0, 0.153, 0.433, 0.211, { ...at(-0.007, 0.156), ...metal })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.147, 0.186, 0.348, 0.031, {
            ...at(-0.028, 0.121 + 0.052 * k),
            ...ivory,
            yaw: -0.081,
          })
      if (!simple)
        part(0.728, 0.869, 0.115, 0.143, { ...at(-0.112, -0.09), ...{ ...blue, skin: s.cooler } })
      return
    }
    default:
      plan satisfies never
  }
}
