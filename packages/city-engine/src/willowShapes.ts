import type { WillowStudiesPlan } from './willowSites'
import type { SiteParts } from './siteParts'
export function willowShape(plan: WillowStudiesPlan, model: SiteParts) {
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
    case 'CPNG': {
      part(0, 0.713, 0.204, 0.252, { ...at(-0.205, -0.116), ...{ ...stone, skin: s.rack } })
      part(0, 0.542, 0.242, 0.256, { ...at(0.172, -0.101), ...{ ...stone, skin: s.rack } })
      part(0, 1, 0.163, 0.141, { ...at(-0.032, -0.102), ...lattice })
      part(0, 0.181, 0.611, 0.156, { ...at(0, 0.082), ...metal })
      if (!simple)
        for (const n of signs) part(0, 0.066, 0.067, 0.266, { ...at(0.146 * n, 0.204), ...rail })
      if (!simple) part(0.058, 0.157, 0.126, 0.073, { ...at(-0.146, 0.255), ...amber })
      if (!simple) part(0.063, 0.162, 0.132, 0.066, { ...at(0.146, 0.176), ...blue })
      if (!simple)
        part(0.612, 0.696, 0.425, 0.079, { ...at(0.014, -0.022), ...{ ...metal, skin: s.truss } })
      if (!simple) part(0.47, 0.913, 0.06, 0.033, { ...at(-0.032, -0.018), ...blue })
      return
    }

    case 'TEAM': {
      part(0, 1, 0.345, 0.298, {
        ...at(0, -0.03),
        ...{ ...metal, skin: s.truss },
        yaw: 0.123,
        profile: taper(0.741),
      })
      part(0, 0.923, 0.233, 0.244, { ...at(0, 0.057), ...glass })
      part(0.285, 0.359, 0.426, 0.342, { ...at(0, 0.06), ...sand, yaw: 0.081 })
      part(0.576, 0.642, 0.378, 0.326, { ...at(0, 0.032), ...sand, yaw: 0.127 })
      part(0.847, 0.897, 0.315, 0.319, { ...at(0, 0.01), ...sand, yaw: 0.162 })
      if (!simple) part(0.357, 0.399, 0.136, 0.116, { ...at(0.123, 0.111), ...planted })
      if (!simple) part(0.635, 0.682, 0.121, 0.141, { ...at(-0.108, 0.083), ...planted })
      if (!simple) part(0.897, 0.936, 0.185, 0.067, { ...at(-0.013, 0.154), ...planted })
      if (!simple)
        for (const n of signs)
          part(0.097, 0.9, 0.035, 0.047, {
            ...at(0.137 * n, 0.156),
            ...{ ...metal, skin: s.truss },
          })
      if (!simple) part(0.961, 0.997, 0.256, 0.264, { ...at(0, -0.024), ...metal })
      return
    }

    case 'IR': {
      part(0, 0.555, 0.341, 0.317, { ...at(-0.014, -0.024), ...{ ...blue, skin: s.cooler } })
      part(0, 1, 0.163, 0.175, { ...at(-0.239, 0.025), ...blue, round: true })
      part(0, 0.788, 0.168, 0.158, { ...at(0.218, 0.089), ...metal, round: true })
      part(0.547, 0.609, 0.352, 0.347, { ...at(-0.01, -0.033), ...metal })
      if (!simple)
        part(0.923, 0.981, 0.202, 0.193, {
          ...at(-0.237, 0.027),
          ...metal,
          round: true,
          ring: true,
        })
      if (!simple)
        part(0.699, 0.751, 0.201, 0.209, { ...at(0.219, 0.089), ...amber, round: true, ring: true })
      if (!simple) part(0.79, 0.858, 0.165, 0.05, { ...at(-0.179, 0.013), ...metal })
      if (!simple) part(0.561, 0.818, 0.047, 0.054, { ...at(-0.119, 0.037), ...metal })
      if (!simple) part(0.665, 0.731, 0.132, 0.048, { ...at(0.156, 0.107), ...blue })
      if (!simple) part(0.574, 0.728, 0.044, 0.053, { ...at(0.104, 0.102), ...blue })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.098, 0.521, 0.029, 0.056, { ...at(0.095 * k, 0.134), ...metal })
      return
    }

    case 'WTW': {
      part(0, 1, 0.292, 0.298, { ...at(0.134, -0.096), ...glass, yaw: -0.182 })
      part(0, 0.736, 0.283, 0.283, {
        ...at(-0.12, -0.033),
        ...clear,
        exposedTop: true,
        yaw: -0.183,
      })
      part(0, 0.409, 0.359, 0.174, { ...at(-0.065, 0.162), ...glass, yaw: -0.181 })
      if (!simple) part(0.691, 0.736, 0.438, 0.308, { ...at(0.047, -0.04), ...metal, yaw: -0.182 })
      if (!simple) part(0.396, 0.444, 0.409, 0.36, { ...at(-0.074, 0.071), ...metal, yaw: -0.182 })
      if (!simple) part(0.943, 0.976, 0.325, 0.328, { ...at(0.135, -0.093), ...rail, yaw: -0.182 })
      if (!simple) part(0, 0.166, 0.171, 0.165, { ...at(-0.197, 0.113), ...stone })
      if (!simple)
        part(0.024, 0.872, 0.067, 0.058, {
          ...at(0.177, 0.062),
          ...{ ...metal, skin: s.truss },
          yaw: -0.176,
        })
      return
    }

    case 'AWK': {
      part(0, 0.155, 0.361, 0.361, { ...at(-0.146, 0.106), ...pool, round: true })
      part(0, 0.239, 0.259, 0.259, { ...at(0.184, 0.124), ...pool, round: true })
      part(0, 1, 0.244, 0.209, { ...at(0.032, -0.158), ...ivory })
      part(0.141, 0.193, 0.369, 0.364, { ...at(-0.148, 0.106), ...metal, round: true, ring: true })
      if (!simple)
        part(0.211, 0.242, 0.277, 0.279, { ...at(0.181, 0.127), ...metal, round: true, ring: true })
      if (!simple) part(0.14, 0.255, 0.058, 0.057, { ...at(-0.145, 0.11), ...metal, round: true })
      if (!simple) part(0.197, 0.251, 0.047, 0.046, { ...at(0.181, 0.126), ...metal, round: true })
      if (!simple) part(0.249, 0.294, 0.472, 0.048, { ...at(0.016, 0.119), ...ivory })
      if (!simple)
        part(0.095, 0.654, 0.091, 0.104, { ...at(-0.09, -0.085), ...{ ...blue, skin: s.cooler } })
      if (!simple) part(0.536, 0.676, 0.271, 0.093, { ...at(0.037, -0.084), ...clear })
      return
    }

    case 'MCHP': {
      part(0, 0.326, 0.584, 0.312, { ...at(0, -0.068), ...lattice })
      part(0.316, 0.877, 0.508, 0.288, { ...at(0.031, -0.075), ...ivory })
      part(0, 1, 0.123, 0.192, { ...at(-0.23, -0.056), ...{ ...blue, skin: s.cooler } })
      part(0, 0.231, 0.451, 0.164, { ...at(0.029, 0.149), ...{ ...glass, skin: 6 } })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.847, 0.952, 0.097, 0.211, {
            ...at(0.029 + k * 0.148, -0.069),
            ...{ ...blue, skin: s.cooler },
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.42, 0.526, 0.095, 0.052, {
            ...at(0.034 + k * 0.126, 0.081),
            ...{ ...metal, skin: s.truss },
          })
      if (!simple) part(0.268, 0.314, 0.481, 0.086, { ...at(0.031, 0.096), ...metal })
      if (!simple) part(0, 0.301, 0.082, 0.211, { ...at(0.233, 0.039), ...metal, round: true })
      return
    }

    case 'NTR': {
      part(0, 1, 0.182, 0.192, {
        ...at(-0.201, -0.11),
        ...{ ...metal, skin: s.truss },
        profile: taper(0.54),
      })
      part(0, 0.357, 0.317, 0.297, {
        ...at(0.148, 0.097),
        ...sand,
        yaw: 0.164,
        profile: taper(0.479),
      })
      part(0.262, 0.334, 0.418, 0.06, { ...at(-0.035, 0.017), ...lattice, yaw: -0.625 })
      if (!simple) part(0.818, 0.931, 0.213, 0.198, { ...at(-0.184, -0.078), ...red })
      if (!simple) part(0, 0.284, 0.23, 0.263, { ...at(-0.218, -0.161), ...stone })
      if (!simple) part(0.315, 0.373, 0.186, 0.179, { ...at(0.101, 0.106), ...metal })
      if (!simple) part(0, 0.101, 0.196, 0.156, { ...at(-0.19, 0.144), ...sand })
      if (!simple) part(0, 0.271, 0.065, 0.206, { ...at(-0.196, 0.079), ...metal })
      if (!simple) part(0, 0.211, 0.129, 0.222, { ...at(0.24, -0.085), ...stone })
      return
    }

    case 'LH': {
      part(0, 1, 0.371, 0.18, { ...at(0.029, -0.157), ...clear })
      part(0.148, 0.323, 0.136, 0.308, { ...at(0.014, -0.013), ...ivory })
      part(0, 0.211, 0.461, 0.171, { ...at(-0.014, 0.157), ...{ ...glass, skin: 6 } })
      part(0, 0.626, 0.112, 0.217, { ...at(0.212, -0.074), ...metal })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.202, 0.403, 0.082, 0.083, {
            ...at(-0.024 + 0.137 * k, 0.158),
            ...clear,
            round: true,
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.387, 0.432, 0.094, 0.094, {
            ...at(-0.024 + 0.137 * k, 0.154),
            ...blue,
            round: true,
          })
      if (!simple) part(0.271, 0.38, 0.042, 0.291, { ...at(-0.077, 0.027), ...metal })
      if (!simple) part(0.669, 0.747, 0.193, 0.146, { ...at(-0.11, -0.099), ...ivory })
      return
    }

    case 'FTS': {
      part(0, 0.728, 0.545, 0.246, { ...at(-0.035, -0.122), ...stone, profile: taper(0.622) })
      part(0, 1, 0.123, 0.219, { ...at(0.244, -0.075), ...clear })
      for (const n of signs)
        part(0, 0.267, 0.208, 0.199, { ...at(0.131 * n, 0.13), ...metal, round: true })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.202, 0.696, 0.077, 0.121, { ...at(0.142 * k - 0.027, -0.004), ...blue })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.191, 0.245, 0.075, 0.211, { ...at(0.142 * k - 0.027, 0.078), ...blue })
      if (!simple)
        for (const n of signs)
          part(0.263, 0.299, 0.176, 0.166, {
            ...at(0.131 * n, 0.133),
            ...pool,
            round: true,
            ring: true,
          })
      if (!simple) part(0.703, 0.747, 0.443, 0.177, { ...at(-0.024, -0.095), ...rail })
      if (!simple) part(0.843, 0.943, 0.201, 0.256, { ...at(0.224, -0.073), ...ivory })
      return
    }

    case 'UMC': {
      part(0, 0.779, 0.176, 0.482, { ...at(-0.159, -0.045), ...ivory })
      part(0, 1, 0.199, 0.421, { ...at(0.124, -0.044), ...clear })
      part(0.225, 0.314, 0.293, 0.363, { ...at(-0.005, 0.005), ...{ ...glass, skin: 6 } })
      part(0, 0.165, 0.259, 0.262, { ...at(0.119, 0.209), ...metal, round: true })
      if (!simple)
        part(0.162, 0.184, 0.219, 0.219, {
          ...at(0.122, 0.21),
          ...{ ...glass, skin: 6 },
          round: true,
        })
      if (!simple)
        part(0.313, 0.352, 0.071, 0.287, { ...at(-0.015, 0.01), ...{ ...blue, skin: s.cooler } })
      if (!simple)
        part(0.75, 0.807, 0.112, 0.386, { ...at(-0.157, -0.041), ...{ ...blue, skin: s.cooler } })
      if (!simple) part(0.945, 0.987, 0.164, 0.23, { ...at(0.122, -0.088), ...metal })
      if (!simple) part(0.191, 0.665, 0.064, 0.316, { ...at(0.232, -0.067), ...lattice })
      return
    }

    case 'DG': {
      part(0, 0.793, 0.213, 0.204, { ...at(-0.169, -0.113), ...{ ...stone, skin: s.rack } })
      part(0, 1, 0.219, 0.179, { ...at(0.064, -0.136), ...{ ...stone, skin: s.rack } })
      part(0, 0.552, 0.147, 0.173, { ...at(0.207, 0.031), ...{ ...stone, skin: s.rack } })
      part(0, 0.348, 0.453, 0.143, { ...at(-0.034, 0.135), ...clear })
      part(0.331, 0.407, 0.503, 0.191, { ...at(-0.04, 0.184), ...amber })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.342, 0.103, 0.124, { ...at(-0.119 + 0.122 * k, -0.223), ...sand })
      if (!simple)
        for (const n of signs)
          part(0, 0.369, 0.044, 0.052, { ...at(-0.04 + 0.204 * n, 0.257), ...amber })
      if (!simple) part(0, 0.184, 0.358, 0.213, { ...at(-0.051, -0.036), ...metal })
      if (!simple) part(0.561, 0.624, 0.218, 0.069, { ...at(-0.16, 0.003), ...amber })
      return
    }

    case 'RYAAY': {
      part(0, 0.749, 0.563, 0.137, { ...at(0, -0.164), ...metal })
      for (const n of signs)
        part(0, 0.705, 0.109, 0.259, { ...at(0.222 * n, -0.038), ...{ ...blue, skin: s.cooler } })
      part(0.691, 0.812, 0.587, 0.342, { ...at(0.018, -0.091), ...{ ...metal, skin: s.truss } })
      part(0.742, 1, 0.117, 0.167, { ...at(-0.216, -0.079), ...clear })
      part(0.169, 0.319, 0.109, 0.464, { ...at(0.01, 0.089), ...ivory, profile: flare(0.41) })
      if (!simple) part(0.211, 0.261, 0.411, 0.102, { ...at(0.01, 0.024), ...ivory, yaw: 0.144 })
      if (!simple) part(0.261, 0.307, 0.083, 0.091, { ...at(0.006, 0.251), ...blue })
      if (!simple)
        part(0, 0.211, 0.074, 0.12, { ...at(0.124, 0.183), ...{ ...metal, skin: s.truss } })
      if (!simple) part(0.2, 0.26, 0.139, 0.067, { ...at(0.122, 0.171), ...amber })
      if (!simple) part(0, 0.239, 0.081, 0.106, { ...at(-0.011, -0.103), ...metal })
      return
    }

    case 'RPRX': {
      part(0, 1, 0.206, 0.231, { ...at(-0.065, -0.05), ...clear })
      part(0.172, 0.376, 0.335, 0.319, { ...at(-0.054, -0.046), ...ivory, yaw: -0.07 })
      part(0.436, 0.627, 0.353, 0.302, { ...at(0.022, -0.064), ...ivory, yaw: 0.153 })
      part(0.691, 0.906, 0.29, 0.315, { ...at(-0.089, -0.021), ...ivory, yaw: 0.32 })
      part(0, 0.411, 0.116, 0.342, { ...at(0.219, 0.023), ...sand })
      if (!simple) part(0.194, 0.328, 0.087, 0.109, { ...at(-0.084, 0.119), ...blue, round: true })
      if (!simple) part(0.303, 0.424, 0.086, 0.11, { ...at(-0.084, 0.119), ...ivory, round: true })
      if (!simple) part(0.153, 0.211, 0.259, 0.102, { ...at(-0.094, 0.176), ...metal })
      if (!simple) part(0.591, 0.663, 0.221, 0.118, { ...at(0.101, 0.061), ...rail })
      return
    }

    case 'TDY': {
      part(0, 0.387, 0.337, 0.328, { ...at(0.017, -0.11), ...metal, round: true })
      part(0.366, 0.865, 0.381, 0.306, { ...at(0.014, -0.095), ...{ ...blue, skin: s.cooler } })
      part(0.484, 0.731, 0.216, 0.29, { ...at(0.007, 0.114), ...blue })
      part(0, 1, 0.109, 0.152, { ...at(-0.228, 0.034), ...{ ...glass, skin: 6 } })
      if (!simple) part(0.463, 0.744, 0.256, 0.071, { ...at(0.012, 0.238), ...metal })
      if (!simple) part(0.506, 0.688, 0.147, 0.073, { ...at(0.007, 0.298), ...clear })
      if (!simple) part(0.664, 0.981, 0.075, 0.051, { ...at(-0.229, 0.119), ...red })
      if (!simple) part(0.384, 0.669, 0.075, 0.051, { ...at(-0.229, 0.119), ...amber })
      if (!simple) part(0.106, 0.389, 0.075, 0.051, { ...at(-0.229, 0.119), ...pool })
      if (!simple)
        part(0.182, 0.237, 0.379, 0.362, {
          ...at(0.016, -0.097),
          ...metal,
          round: true,
          ring: true,
        })
      return
    }

    case 'STLD': {
      part(0, 0.485, 0.394, 0.393, { ...at(0.016, 0.047), ...stone, round: true })
      part(0.462, 0.582, 0.416, 0.418, { ...at(0.017, 0.048), ...metal, round: true, ring: true })
      part(0, 1, 0.151, 0.157, { ...at(-0.199, -0.139), ...{ ...metal, skin: s.truss } })
      part(0.838, 0.911, 0.407, 0.247, { ...at(-0.037, -0.049), ...metal })
      part(0, 0.355, 0.187, 0.181, {
        ...at(0.235, 0.121),
        ...blue,
        round: true,
        profile: flare(0.512),
      })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.507, 0.867, 0.054, 0.055, { ...at(0.078 * k, 0.034), ...metal, round: true })
      if (!simple)
        part(0.405, 0.46, 0.446, 0.445, { ...at(0.015, 0.048), ...amber, round: true, ring: true })
      if (!simple)
        part(0.268, 0.298, 0.499, 0.496, { ...at(0.016, 0.048), ...metal, round: true, ring: true })
      if (!simple)
        part(0.311, 0.36, 0.203, 0.198, { ...at(0.232, 0.124), ...metal, round: true, ring: true })
      if (!simple)
        part(0, 0.853, 0.077, 0.079, { ...at(0.043, -0.138), ...{ ...metal, skin: s.truss } })
      return
    }

    case 'CNC': {
      part(0, 1, 0.192, 0.279, { ...at(-0.209, -0.096), ...clear, yaw: -0.183 })
      part(0, 0.781, 0.229, 0.273, { ...at(0.188, 0.001), ...glass, yaw: 0.149 })
      part(0.518, 0.627, 0.251, 0.088, { ...at(-0.079, 0.015), ...blue, yaw: -0.391 })
      part(0.518, 0.627, 0.198, 0.088, { ...at(0.089, 0.032), ...clear, yaw: 0.27 })
      part(0, 0.249, 0.391, 0.183, { ...at(-0.018, 0.115), ...ivory })
      if (!simple) part(0.192, 0.276, 0.394, 0.169, { ...at(-0.033, 0.164), ...blue })
      if (!simple) part(0, 0.095, 0.235, 0.104, { ...at(-0.092, 0.236), ...planted })
      if (!simple) part(0, 0.153, 0.201, 0.129, { ...at(0.147, 0.213), ...ivory })
      if (!simple) part(0.143, 0.169, 0.163, 0.109, { ...at(0.143, 0.217), ...planted })
      if (!simple) part(0.72, 0.773, 0.233, 0.074, { ...at(0.18, 0.124), ...metal, yaw: 0.138 })
      return
    }

    case 'VRSN': {
      part(0, 0.913, 0.102, 0.151, { ...at(0, -0.089), ...lattice })
      part(0.832, 1, 0.163, 0.184, { ...at(0, -0.047), ...{ ...glass, skin: 6 } })
      part(0.714, 0.79, 0.401, 0.119, { ...at(0, -0.01), ...metal })
      for (const n of signs)
        part(0.354, 0.735, 0.059, 0.087, {
          ...at(0.176 * n, -0.012),
          ...{ ...metal, skin: s.truss },
        })
      if (!simple)
        for (const n of signs)
          part(0.352, 0.425, 0.213, 0.115, { ...at(0.176 * n, 0.031), ...metal })
      if (!simple) part(0.214, 0.371, 0.092, 0.113, { ...at(-0.26, 0.062), ...red })
      if (!simple) part(0.231, 0.383, 0.107, 0.097, { ...at(-0.089, 0.064), ...blue })
      if (!simple) part(0.217, 0.364, 0.098, 0.102, { ...at(0.092, 0.063), ...pool })
      if (!simple) part(0.243, 0.397, 0.091, 0.105, { ...at(0.261, 0.061), ...amber })
      if (!simple) part(0, 0.196, 0.514, 0.334, { ...at(0, -0.055), ...stone })
      return
    }

    case 'ADM': {
      for (const k of [-1, 0, 1])
        part(0, 0.738, 0.133, 0.182, { ...at(-0.108 + 0.131 * k, 0.054), ...ivory, round: true })
      part(0.71, 0.788, 0.414, 0.092, { ...at(-0.112, 0.049), ...{ ...metal, skin: s.truss } })
      part(0, 1, 0.196, 0.211, { ...at(0.17, -0.082), ...sand })
      part(0, 0.509, 0.167, 0.184, { ...at(0.221, 0.087), ...lattice })
      if (!simple) part(0, 0.294, 0.199, 0.166, { ...at(0.117, 0.127), ...metal })
      if (!simple)
        part(0.473, 0.534, 0.274, 0.073, {
          ...at(-0.011, 0.016),
          ...{ ...metal, skin: s.truss },
          yaw: 0.307,
        })
      if (!simple) part(0.749, 0.862, 0.071, 0.078, { ...at(-0.234, 0.031), ...stone })
      if (!simple) part(0, 0.163, 0.364, 0.097, { ...at(-0.066, 0.132), ...sand })
      return
    }

    case 'EQT': {
      part(0, 1, 0.237, 0.257, { ...at(-0.127, -0.056), ...lattice, profile: taper(0.23) })
      part(0.69, 0.762, 0.239, 0.212, { ...at(-0.116, -0.026), ...{ ...metal, skin: s.truss } })
      part(0, 0.476, 0.216, 0.199, { ...at(0.186, -0.105), ...stone })
      part(0, 0.114, 0.39, 0.129, { ...at(0.059, 0.142), ...metal })
      if (!simple)
        for (const n of signs)
          part(0.111, 0.178, 0.374, 0.046, { ...at(0.038, 0.145 + 0.041 * n), ...blue })
      if (!simple)
        for (const n of signs)
          part(0.116, 0.178, 0.045, 0.327, { ...at(0.193 + 0.043 * n, 0.024), ...blue })
      if (!simple) part(0, 0.365, 0.092, 0.114, { ...at(-0.125, 0.087), ...metal, round: true })
      if (!simple)
        part(0.316, 0.378, 0.131, 0.137, {
          ...at(-0.125, 0.084),
          ...amber,
          round: true,
          ring: true,
        })
      if (!simple)
        part(0.452, 0.507, 0.123, 0.128, { ...at(0.207, -0.084), ...{ ...blue, skin: s.cooler } })
      if (!simple) part(0.921, 0.981, 0.11, 0.127, { ...at(-0.124, -0.058), ...metal })
      return
    }

    case 'AEE': {
      part(0, 1, 0.127, 0.125, {
        ...at(-0.221, -0.134),
        ...{ ...metal, skin: s.truss },
        profile: taper(0.42),
      })
      part(0, 0.794, 0.127, 0.132, { ...at(0.207, -0.119), ...lattice, profile: taper(0.518) })
      part(0.674, 0.745, 0.469, 0.068, { ...at(-0.014, -0.118), ...metal })
      part(0, 0.153, 0.613, 0.341, { ...at(-0.006, 0.092), ...planted })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0.14, 0.212, 0.151, 0.116, { ...at(0.182 * k, 0.086 + 0.083 * n), ...glass })
      if (!simple) part(0.832, 0.884, 0.201, 0.089, { ...at(-0.224, -0.123), ...metal })
      if (!simple)
        part(0.352, 0.405, 0.175, 0.183, { ...at(0.211, -0.113), ...{ ...blue, skin: s.cooler } })
      if (!simple) part(0, 0.362, 0.164, 0.103, { ...at(-0.061, -0.083), ...blue })
      return
    }

    case 'DGX': {
      part(0, 1, 0.198, 0.266, { ...at(-0.167, -0.041), ...ivory })
      part(0, 0.747, 0.168, 0.239, { ...at(0.147, 0.033), ...{ ...blue, skin: s.cooler } })
      part(0.176, 0.252, 0.481, 0.386, { ...at(-0.006, 0.099), ...blue, round: true, ring: true })
      part(0, 0.452, 0.231, 0.164, { ...at(0.034, -0.078), ...clear })
      if (!simple) part(0.243, 0.321, 0.068, 0.066, { ...at(-0.184, 0.193), ...amber })
      if (!simple) part(0.239, 0.332, 0.056, 0.059, { ...at(-0.049, 0.257), ...ivory })
      if (!simple) part(0.245, 0.317, 0.062, 0.063, { ...at(0.09, 0.254), ...pool })
      if (!simple) part(0.221, 0.325, 0.061, 0.069, { ...at(0.213, 0.159), ...ivory })
      if (!simple) part(0.725, 0.803, 0.222, 0.239, { ...at(-0.164, -0.066), ...metal })
      return
    }

    case 'DXCM': {
      part(0, 1, 0.276, 0.143, { ...at(0.116, -0.108), ...clear })
      part(0, 0.509, 0.286, 0.122, { ...at(0.059, -0.035), ...ivory })
      part(0, 0.125, 0.449, 0.285, { ...at(-0.073, 0.122), ...ivory, round: true })
      part(0.112, 0.275, 0.151, 0.137, {
        ...at(-0.082, 0.117),
        ...ivory,
        round: true,
        profile: taper(0.792),
      })
      if (!simple)
        part(0.189, 0.23, 0.17, 0.166, { ...at(-0.082, 0.116), ...pool, round: true, ring: true })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.635, 0.901, 0.048, 0.039, { ...at(0.117 + 0.072 * k, -0.019), ...blue })
      if (!simple) part(0.339, 0.416, 0.305, 0.07, { ...at(0.097, 0.021), ...metal })
      if (!simple) part(0, 0.512, 0.123, 0.174, { ...at(-0.209, -0.087), ...sand })
      return
    }

    case 'CPRT': {
      part(0, 1, 0.141, 0.172, { ...at(-0.204, -0.169), ...lattice })
      part(0.752, 0.928, 0.245, 0.224, { ...at(-0.133, -0.064), ...clear })
      part(0, 0.571, 0.266, 0.192, { ...at(0.148, -0.136), ...blue })
      part(0, 0.355, 0.19, 0.161, { ...at(0.166, -0.021), ...clear })
      part(0, 0.052, 0.578, 0.292, { ...at(0, 0.127), ...stone })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0.05, 0.105, 0.129, 0.055, { ...at(0.157 * n, 0.132 + k * 0.084), ...metal })
      if (!simple) part(0, 0.131, 0.042, 0.201, { ...at(-0.021, 0.032), ...amber })
      if (!simple) part(0, 0.138, 0.202, 0.147, { ...at(-0.067, -0.112), ...ivory })
      return
    }

    case 'TS': {
      part(0, 1, 0.259, 0.168, { ...at(-0.148, -0.127), ...lattice })
      part(0, 0.567, 0.243, 0.182, { ...at(0.111, -0.109), ...stone })
      part(0, 0.638, 0.152, 0.151, { ...at(-0.211, 0.124), ...metal, round: true, ring: true })
      part(0, 0.822, 0.211, 0.202, { ...at(-0.004, 0.082), ...blue, round: true, ring: true })
      part(0, 0.461, 0.164, 0.169, { ...at(0.199, 0.129), ...metal, round: true, ring: true })
      if (!simple)
        part(0.589, 0.651, 0.177, 0.182, {
          ...at(-0.211, 0.124),
          ...stone,
          round: true,
          ring: true,
        })
      if (!simple)
        part(0.739, 0.829, 0.234, 0.231, {
          ...at(-0.004, 0.082),
          ...metal,
          round: true,
          ring: true,
        })
      if (!simple)
        part(0.388, 0.473, 0.201, 0.198, { ...at(0.199, 0.129), ...amber, round: true, ring: true })
      if (!simple) part(0.76, 0.882, 0.317, 0.234, { ...at(-0.123, -0.118), ...metal })
      if (!simple)
        part(0.433, 0.521, 0.26, 0.239, { ...at(0.081, -0.074), ...{ ...metal, skin: s.truss } })
      return
    }

    case 'PBA': {
      part(0, 1, 0.21, 0.169, { ...at(-0.067, -0.128), ...{ ...metal, skin: s.truss } })
      part(0, 0.711, 0.197, 0.222, { ...at(0.175, -0.107), ...{ ...blue, skin: s.cooler } })
      for (const n of signs)
        part(0, 0.373, 0.217, 0.223, { ...at(0.184 * n, 0.125), ...metal, round: true })
      part(0.225, 0.295, 0.261, 0.056, { ...at(-0.064, 0.044), ...metal, yaw: -0.73 })
      if (!simple)
        for (const n of signs)
          part(0.214, 0.268, 0.05, 0.212, { ...at(0.174 * n, 0.011), ...metal })
      if (!simple) part(0.231, 0.286, 0.246, 0.053, { ...at(-0.043, -0.076), ...blue, yaw: -0.32 })
      if (!simple)
        for (const n of signs)
          part(0.365, 0.41, 0.169, 0.161, {
            ...at(0.171 * n, 0.119),
            ...blue,
            round: true,
            ring: true,
          })
      if (!simple)
        for (const n of signs)
          part(0.392, 0.444, 0.071, 0.068, { ...at(0.187 * n, 0.125), ...metal })
      if (!simple)
        part(0.755, 0.837, 0.213, 0.199, { ...at(-0.118, -0.111), ...{ ...glass, skin: 6 } })
      return
    }
    default:
      plan satisfies never
  }
}
