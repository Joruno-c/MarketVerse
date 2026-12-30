import type { FilamentStudiesPlan } from './filamentSites'
import type { SiteParts } from './siteParts'
export function filamentShape(plan: FilamentStudiesPlan, model: SiteParts) {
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
    case '688047.SH': {
      part(0, 0.239, 0.498, 0.426, { ...at(0.003, -0.007), ...metal })
      part(0.201, 0.753, 0.321, 0.275, { ...at(0.003, -0.007), ...blue })
      for (const n of signs)
        part(0.213, 1, 0.091, 0.296, {
          ...at(0.179 * n, -0.018),
          ...stone,
          yaw: 0.131 * n,
          profile: taper(0.641, 0.86),
        })
      part(0.592, 0.915, 0.225, 0.22, { ...at(0.005, -0.008), ...amber })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.118, 0.306, 0.081, 0.111, {
            ...at(0.14 * k, 0.181),
            ...{ ...blue, skin: s.cooler },
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.122, 0.31, 0.081, 0.102, { ...at(0.14 * k, -0.173), ...lattice })
      if (!simple)
        for (const n of signs)
          part(0.208, 0.367, 0.108, 0.114, { ...at(0.194 * n, 0.136), ...metal, yaw: -0.226 * n })
      if (!simple) part(0.27, 0.657, 0.167, 0.063, { ...at(0.002, 0.117), ...clear })
      return
    }

    case '600685.SH': {
      part(0, 0.197, 0.551, 0.256, { ...at(0.009, -0.082), ...stone })
      part(0, 0.26, 0.447, 0.194, {
        ...at(-0.057, 0.102),
        ...blue,
        yaw: 0.048,
        profile: flare(0.654, 0.769),
      })
      part(0.209, 0.354, 0.209, 0.13, { ...at(0.013, 0.107), ...ivory })
      part(0.161, 1, 0.097, 0.119, { ...at(0.173, -0.08), ...{ ...metal, skin: s.truss } })
      part(0.846, 0.932, 0.42, 0.101, { ...at(0.058, -0.037), ...red, yaw: 0.23 })
      if (!simple)
        for (const n of signs)
          part(0, 0.561, 0.06, 0.073, { ...at(-0.102, -0.004 + 0.173 * n), ...metal })
      if (!simple) part(0.513, 0.609, 0.083, 0.433, { ...at(-0.103, -0.004), ...red })
      if (!simple) part(0.191, 0.334, 0.108, 0.114, { ...at(-0.172, 0.113), ...sand })
      if (!simple) part(0, 0.052, 0.503, 0.128, { ...at(0.019, 0.163), ...pool })
      if (!simple) part(0.559, 0.778, 0.084, 0.087, { ...at(0.224, -0.097), ...amber })
      return
    }

    case '301611.SZ': {
      part(0, 0.282, 0.471, 0.434, { ...at(-0.03, -0.034), ...ivory, round: true, ring: true })
      part(0, 1, 0.187, 0.26, { ...at(-0.064, -0.049), ...{ ...stone, skin: s.rack } })
      part(0, 0.549, 0.214, 0.176, { ...at(0.169, 0.075), ...blue, yaw: 0.198 })
      part(0.411, 0.602, 0.371, 0.338, { ...at(-0.035, -0.034), ...ivory, round: true, ring: true })
      part(0.697, 0.858, 0.313, 0.298, { ...at(-0.031, -0.037), ...ivory, round: true, ring: true })
      if (!simple)
        part(0.852, 0.934, 0.274, 0.277, {
          ...at(-0.056, -0.05),
          ...metal,
          round: true,
          ring: true,
        })
      if (!simple) part(0.46, 0.602, 0.199, 0.169, { ...at(0.171, 0.079), ...clear })
      if (!simple) part(0.185, 0.814, 0.099, 0.125, { ...at(-0.065, 0.068), ...metal })
      if (!simple) part(0.065, 0.143, 0.289, 0.149, { ...at(0.064, 0.104), ...pool })
      return
    }

    case '603049.SH': {
      part(0, 0.463, 0.367, 0.348, { ...at(-0.096, -0.026), ...stone, round: true })
      part(0.412, 0.68, 0.359, 0.333, {
        ...at(-0.092, -0.019),
        ...{ ...stone, skin: s.rack },
        round: true,
      })
      part(0.637, 0.932, 0.346, 0.324, { ...at(-0.089, -0.013), ...stone, round: true })
      part(0.863, 1, 0.29, 0.271, { ...at(-0.09, -0.017), ...metal, round: true, ring: true })
      part(0, 0.348, 0.177, 0.379, { ...at(0.157, 0.032), ...sand })
      if (!simple)
        part(0.345, 0.405, 0.386, 0.366, {
          ...at(-0.092, -0.021),
          ...metal,
          round: true,
          ring: true,
        })
      if (!simple)
        part(0.584, 0.646, 0.379, 0.356, {
          ...at(-0.09, -0.014),
          ...metal,
          round: true,
          ring: true,
        })
      if (!simple) part(0.275, 0.386, 0.112, 0.27, { ...at(0.154, 0.083), ...stone })
      if (!simple)
        for (const n of signs)
          part(0.294, 0.39, 0.025, 0.284, { ...at(0.153 + 0.062 * n, 0.092), ...amber })
      if (!simple) part(0.068, 0.248, 0.132, 0.211, { ...at(-0.075, 0.091), ...clear })
      return
    }

    case '600663.SH': {
      part(0, 1, 0.164, 0.334, {
        ...at(-0.172, -0.007),
        ...glass,
        yaw: -0.244,
        profile: taper(0.514, 0.633),
      })
      part(0, 0.796, 0.293, 0.301, {
        ...at(0.097, -0.016),
        ...lattice,
        yaw: 0.267,
        profile: flare(0.449, 0.791),
      })
      part(0, 0.238, 0.434, 0.189, { ...at(0.03, 0.082), ...clear, yaw: -0.122 })
      part(0.166, 0.34, 0.366, 0.218, { ...at(-0.043, -0.054), ...planted })
      if (!simple) part(0.112, 0.842, 0.054, 0.061, { ...at(-0.117, 0.086), ...ivory, yaw: -0.18 })
      if (!simple) part(0.27, 0.513, 0.076, 0.131, { ...at(-0.19, 0.051), ...pool })
      if (!simple) part(0.187, 0.661, 0.112, 0.096, { ...at(0.16, 0.056), ...metal })
      if (!simple) part(0.738, 0.809, 0.271, 0.263, { ...at(0.108, -0.03), ...blue, yaw: 0.268 })
      if (!simple) part(0, 0.117, 0.194, 0.116, { ...at(-0.042, 0.168), ...metal })
      return
    }

    case '002261.SZ': {
      part(0, 1, 0.279, 0.242, { ...at(-0.027, -0.061), ...{ ...stone, skin: s.rack } })
      part(0.531, 0.916, 0.193, 0.226, {
        ...at(0.173, -0.013),
        ...{ ...blue, skin: s.cooler },
        yaw: -0.079,
      })
      for (const k of [-1, 0, 1])
        part(0, 0.443 + 0.167 * k, 0.165, 0.224, { ...at(-0.044 + 0.125 * k, 0.087), ...ivory })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.398 + 0.167 * k, 0.464 + 0.167 * k, 0.175, 0.164, {
            ...at(-0.033 + 0.125 * k, 0.123),
            ...pool,
          })
      if (!simple)
        for (const n of signs)
          part(0.287 + 0.17 * n, 0.519 + 0.17 * n, 0.048, 0.169, {
            ...at(-0.095 + 0.126 * n, 0.128),
            ...pool,
          })
      if (!simple) part(0.687, 0.821, 0.113, 0.221, { ...at(0.217, 0.029), ...metal, yaw: -0.073 })
      if (!simple) part(0.784, 0.916, 0.173, 0.131, { ...at(-0.074, 0.017), ...glass })
      return
    }

    case '600298.SH': {
      part(0, 0.861, 0.294, 0.271, {
        ...at(-0.124, -0.048),
        ...metal,
        round: true,
        profile: taper(0.841),
      })
      part(0, 1, 0.18, 0.159, { ...at(0.148, -0.08), ...ivory, round: true })
      part(0, 0.542, 0.2, 0.194, { ...at(0.084, 0.115), ...amber, round: true })
      part(0, 0.293, 0.246, 0.133, { ...at(-0.128, 0.14), ...stone })
      if (!simple)
        part(0.842, 0.928, 0.204, 0.179, {
          ...at(-0.124, -0.048),
          ...amber,
          round: true,
          profile: taper(0.395),
        })
      if (!simple) part(0.801, 0.869, 0.336, 0.076, { ...at(0.043, -0.041), ...amber, yaw: -0.069 })
      if (!simple) part(0.477, 0.881, 0.072, 0.221, { ...at(0.133, 0.02), ...amber })
      if (!simple) part(0.226, 0.302, 0.309, 0.113, { ...at(-0.089, 0.182), ...ivory })
      if (!simple)
        part(0.523, 0.573, 0.285, 0.26, {
          ...at(-0.129, -0.047),
          ...ivory,
          round: true,
          ring: true,
        })
      if (!simple)
        part(0.916, 0.946, 0.207, 0.187, { ...at(0.148, -0.08), ...metal, round: true, ring: true })
      return
    }

    case '000876.SZ': {
      for (const k of [-1, 0, 1])
        part(0, 0.616, 0.141, 0.193, { ...at(-0.067 + 0.133 * k, 0.064), ...ivory, round: true })
      part(0, 1, 0.162, 0.266, { ...at(0.195, 0.001), ...sand })
      part(0.648, 0.736, 0.466, 0.068, { ...at(0.017, 0.028), ...{ ...metal, skin: s.truss } })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.579, 0.686, 0.149, 0.205, {
            ...at(-0.067 + 0.133 * k, 0.064),
            ...amber,
            round: true,
            profile: taper(0.339),
          })
      if (!simple) part(0, 0.353, 0.232, 0.192, { ...at(-0.157, -0.116), ...metal })
      if (!simple) part(0.786, 0.956, 0.118, 0.154, { ...at(0.207, 0.077), ...ivory })
      if (!simple) part(0, 0.431, 0.201, 0.209, { ...at(0.047, -0.076), ...planted })
      if (!simple) part(0.35, 0.696, 0.049, 0.094, { ...at(-0.208, 0.103), ...metal })
      return
    }

    case '601156.SH': {
      part(0, 0.456, 0.531, 0.244, { ...at(-0.004, -0.029), ...metal })
      part(0.311, 0.878, 0.158, 0.228, { ...at(-0.175, -0.029), ...{ ...metal, skin: s.truss } })
      part(0.808, 1, 0.189, 0.251, { ...at(-0.171, -0.023), ...glass, yaw: 0.079 })
      part(0.292, 0.387, 0.377, 0.189, { ...at(0.086, 0.098), ...stone })
      part(0.418, 0.57, 0.151, 0.16, { ...at(0.128, -0.108), ...blue })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.195 + 0.036 * k, 0.117, 0.168, { ...at(0.064 + 0.128 * k, 0.128), ...blue })
      if (!simple) part(0, 0.398, 0.136, 0.139, { ...at(-0.184, 0.112), ...clear })
      if (!simple) part(0.259, 0.376, 0.429, 0.126, { ...at(0.015, -0.17), ...ivory })
      if (!simple) part(0.744, 0.864, 0.219, 0.082, { ...at(-0.174, 0.081), ...pool })
      if (!simple) part(0.323, 0.435, 0.098, 0.108, { ...at(-0.002, 0.059), ...amber })
      return
    }

    case '688796.SH': {
      part(0, 1, 0.411, 0.163, { ...at(-0.006, -0.11), ...ivory })
      for (const k of [-1, 0, 1])
        part(0, 0.648 - 0.109 * k, 0.123, 0.235, {
          ...at(0.178 * k, 0.048),
          ...lattice,
          yaw: -0.186 * k,
        })
      part(0.321, 0.437, 0.523, 0.101, { ...at(0.006, -0.003), ...clear })
      if (!simple) part(0, 0.121, 0.154, 0.181, { ...at(-0.09, 0.129), ...pool, round: true })
      if (!simple)
        part(0.073, 0.168, 0.17, 0.198, { ...at(-0.091, 0.124), ...ivory, round: true, ring: true })
      if (!simple) part(0, 0.281, 0.155, 0.183, { ...at(0.118, 0.107), ...planted })
      if (!simple) part(0.775, 0.882, 0.374, 0.169, { ...at(0.039, -0.082), ...glass })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.472 - 0.106 * k, 0.579 - 0.107 * k, 0.137, 0.164, {
            ...at(0.179 * k, 0.096),
            ...metal,
          })
      return
    }
    default:
      plan satisfies never
  }
}
