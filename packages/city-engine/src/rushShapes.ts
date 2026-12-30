import type { RushStudiesPlan } from './rushSites'
import type { SiteParts } from './siteParts'
export function rushShape(plan: RushStudiesPlan, model: SiteParts) {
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
    case '688630.SH': {
      part(0, 1, 0.191, 0.247, { ...at(-0.197, -0.115), ...lattice })
      part(0, 0.709, 0.095, 0.121, { ...at(0.113, -0.129), ...{ ...metal, skin: s.truss } })
      part(0.63, 0.708, 0.431, 0.121, { ...at(0.014, -0.117), ...metal })
      part(0.557, 0.678, 0.073, 0.399, { ...at(0.092, 0.03), ...metal })
      part(0, 0.119, 0.432, 0.282, { ...at(0.082, 0.131), ...{ ...glass, skin: 6 } })
      if (!simple)
        part(0.339, 0.593, 0.122, 0.111, {
          ...at(0.084, 0.113),
          ...blue,
          round: true,
          profile: taper(0.382),
        })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.109, 0.148, 0.031, 0.119, { ...at(-0.062 + 0.068 * k, 0.159), ...amber })
      if (!simple) part(0, 0.21, 0.094, 0.373, { ...at(-0.187, 0.11), ...stone })
      if (!simple) part(0, 0.259, 0.076, 0.289, { ...at(0.244, 0.079), ...stone })
      return
    }

    case '601061.SH': {
      part(0, 1, 0.267, 0.332, { ...at(-0.176, -0.058), ...sand, yaw: 0.177, profile: taper(0.64) })
      part(0, 0.655, 0.248, 0.39, {
        ...at(0.024, 0.016),
        ...stone,
        yaw: 0.121,
        profile: taper(0.702),
      })
      part(0, 0.351, 0.208, 0.411, {
        ...at(0.181, 0.076),
        ...sand,
        yaw: 0.17,
        profile: taper(0.734),
      })
      if (!simple) part(0.284, 0.811, 0.079, 0.064, { ...at(-0.146, 0.087), ...amber })
      if (!simple)
        part(0.286, 0.351, 0.396, 0.052, {
          ...at(0.057, 0.204),
          ...{ ...metal, skin: s.truss },
          yaw: -0.114,
        })
      if (!simple)
        part(0.315, 0.637, 0.057, 0.076, { ...at(-0.037, 0.156), ...{ ...metal, skin: s.truss } })
      if (!simple)
        part(0.541, 0.624, 0.195, 0.056, { ...at(-0.097, 0.112), ...{ ...metal, skin: s.truss } })
      if (!simple) part(0.16, 0.217, 0.252, 0.337, { ...at(0.169, 0.121), ...sand })
      if (!simple) part(0.877, 0.966, 0.192, 0.211, { ...at(-0.14, -0.089), ...stone })
      return
    }

    case '601216.SH': {
      part(0, 1, 0.12, 0.158, { ...at(-0.19, -0.146), ...metal })
      part(0, 0.792, 0.149, 0.196, { ...at(0.122, -0.147), ...{ ...stone, skin: s.rack } })
      part(0, 0.171, 0.602, 0.19, { ...at(0, 0.132), ...stone })
      for (const k of [-1, 0, 1])
        part(0.145, 0.457, 0.16, 0.196, { ...at(0.181 * k, 0.107), ...sand })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.426, 0.55, 0.081, 0.091, { ...at(0.181 * k, 0.104), ...metal, round: true })
      if (!simple) part(0.487, 0.563, 0.489, 0.085, { ...at(0.011, 0.109), ...lattice })
      if (!simple) part(0.472, 0.564, 0.083, 0.304, { ...at(0.137, 0.009), ...metal })
      if (!simple) part(0.767, 0.849, 0.146, 0.171, { ...at(-0.195, -0.14), ...red })
      return
    }

    case '600295.SH': {
      part(0, 1, 0.4, 0.293, { ...at(0.021, -0.074), ...ivory })
      for (const n of signs)
        part(0, 0.456 - 0.095 * n, 0.172, 0.165, {
          ...at(0.192 * n, 0.16),
          ...sand,
          round: true,
          profile: taper(0.777),
        })
      part(0, 0.254, 0.233, 0.141, { ...at(0.014, 0.133), ...glass })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.302, 0.917, 0.041, 0.066, { ...at(0.012 + 0.122 * k, 0.067), ...sand })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.647 + 0.168 * k, 0.69 + 0.168 * k, 0.421, 0.068, { ...at(-0.015, 0.082), ...blue })
      if (!simple)
        for (const n of signs)
          part(0.416 - 0.095 * n, 0.49 - 0.095 * n, 0.178, 0.163, {
            ...at(0.192 * n, 0.156),
            ...metal,
            round: true,
          })
      if (!simple) part(0.918, 0.971, 0.414, 0.283, { ...at(0.022, -0.091), ...stone })
      return
    }

    case '002409.SZ': {
      part(0, 1, 0.262, 0.219, { ...at(-0.147, -0.134), ...{ ...blue, skin: s.cooler } })
      for (const k of [-1, 0, 1])
        part(0, 0.491 + 0.11 * k, 0.151, 0.155, {
          ...at(0.099 + 0.136 * k, 0.053 + 0.088 * k),
          ...metal,
          round: true,
        })
      part(0, 0.716, 0.134, 0.114, { ...at(0.143, -0.155), ...{ ...metal, skin: s.truss } })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.475 + 0.11 * k, 0.548 + 0.11 * k, 0.077, 0.075, {
            ...at(0.098 + 0.136 * k, 0.05 + 0.088 * k),
            ...blue,
            round: true,
          })
      if (!simple) part(0.616, 0.687, 0.067, 0.339, { ...at(0.142, -0.021), ...metal })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.504 + 0.098 * k, 0.717, 0.038, 0.042, {
            ...at(0.102 + 0.134 * k, 0.053 + 0.088 * k),
            ...amber,
          })
      if (!simple) part(0.698, 0.743, 0.368, 0.062, { ...at(0.078, 0.027), ...metal, yaw: -0.551 })
      return
    }

    case '601231.SH': {
      part(0, 0.162, 0.629, 0.422, { ...at(0.003, 0.015), ...{ ...glass, skin: 6 } })
      part(0.145, 1, 0.171, 0.221, { ...at(-0.183, -0.051), ...{ ...stone, skin: s.rack } })
      part(0.151, 0.681, 0.246, 0.249, { ...at(0.129, 0.024), ...lattice })
      part(0.216, 0.526, 0.131, 0.204, { ...at(-0.102, 0.03), ...glass })
      if (!simple) part(0.937, 0.986, 0.224, 0.284, { ...at(-0.184, -0.05), ...metal })
      if (!simple) part(0.701, 0.751, 0.13, 0.301, { ...at(0.185, 0.024), ...metal })
      if (!simple) part(0.701, 0.751, 0.127, 0.302, { ...at(0.04, 0.022), ...metal })
      if (!simple)
        for (const n of signs)
          part(0.651, 0.721, 0.046, 0.037, {
            ...at(0.115 + n * 0.087, 0.037),
            ...{ ...metal, skin: s.truss },
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.126, 0.197, 0.066, 0.063, { ...at(0.124 * k, 0.199), ...amber })
      return
    }

    case '603156.SH': {
      part(0, 0.61, 0.445, 0.196, { ...at(-0.01, -0.134), ...{ ...stone, skin: s.rack } })
      for (const n of signs)
        part(0.577, 0.918 + 0.082 * n, 0.122, 0.138, {
          ...at(0.117 * n, -0.126),
          ...metal,
          round: true,
        })
      for (const n of signs)
        part(0, 0.361, 0.189, 0.266, {
          ...at(0.168 * n, 0.128),
          ...sand,
          round: true,
          yaw: 0.351 * n,
          profile: taper(0.628),
        })
      if (!simple) part(0.735, 0.777, 0.267, 0.036, { ...at(0, -0.154), ...amber })
      if (!simple)
        for (const n of signs)
          part(0.297, 0.394, 0.14, 0.201, {
            ...at(0.163 * n, 0.117),
            ...stone,
            round: true,
            yaw: 0.362 * n,
            profile: taper(0.351),
          })
      if (!simple) part(0, 0.143, 0.312, 0.17, { ...at(-0.005, 0.037), ...clear })
      if (!simple) part(0, 0.021, 0.084, 0.387, { ...at(-0.014, 0.159), ...metal })
      return
    }

    case '000066.SZ': {
      part(0, 0.89, 0.461, 0.225, { ...at(-0.044, -0.111), ...stone })
      for (const k of [-1, 0, 1])
        part(0.843, 1, 0.109, 0.237, { ...at(-0.041 + 0.154 * k, -0.099), ...lattice })
      part(0, 0.535, 0.251, 0.227, { ...at(0.035, 0.09), ...{ ...stone, skin: s.rack } })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.288 + 0.09 * k, 0.323 + 0.09 * k, 0.189, 0.047, { ...at(0.039, 0.213), ...metal })
      if (!simple) part(0, 0.338, 0.166, 0.35, { ...at(0.177, 0.032), ...glass })
      if (!simple) part(0.607, 0.691, 0.51, 0.266, { ...at(-0.051, -0.118), ...metal })
      if (!simple) part(0, 0.226, 0.137, 0.19, { ...at(-0.193, 0.142), ...blue })
      return
    }

    case '002812.SZ': {
      for (const n of signs)
        part(0, 0.893 + 0.107 * n, 0.11, 0.273, { ...at(0.201 * n, -0.015), ...clear })
      part(0.202, 0.779, 0.376, 0.047, { ...at(0, 0.057), ...ivory })
      part(0, 0.097, 0.542, 0.159, { ...at(0.001, 0.149), ...glass })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.084, 0.269, 0.11, 0.123, { ...at(0.164 * k, 0.151), ...metal, round: true })
      if (!simple)
        for (const n of signs)
          part(0.716, 0.767, 0.144, 0.306, { ...at(0.207 * n, -0.021), ...pool })
      if (!simple) part(0.586, 0.649, 0.436, 0.071, { ...at(0, -0.114), ...metal })
      return
    }

    case '603083.SH': {
      part(0, 1, 0.23, 0.189, { ...at(-0.111, -0.162), ...glass })
      part(0, 0.253, 0.231, 0.391, { ...at(0.022, -0.036), ...{ ...glass, skin: 6 } })
      part(0, 0.412, 0.456, 0.202, { ...at(0.056, 0.126), ...metal })
      for (const n of signs)
        part(0.13, 0.353, 0.149, 0.157, { ...at(0.054 + 0.109 * n, 0.222), ...blue })
      if (!simple)
        for (const n of signs)
          part(0.168, 0.313, 0.087, 0.082, { ...at(0.055 + 0.108 * n, 0.275), ...clear })
      if (!simple) part(0.723, 0.796, 0.301, 0.218, { ...at(-0.111, -0.176), ...lattice })
      if (!simple) part(0.406, 0.448, 0.387, 0.189, { ...at(0.046, 0.123), ...stone })
      if (!simple)
        part(0, 0.667, 0.131, 0.162, { ...at(0.139, -0.174), ...{ ...stone, skin: s.rack } })
      return
    }

    case '688428.SH': {
      part(0, 1, 0.224, 0.223, { ...at(-0.173, -0.14), ...ivory, cap: s.clinic })
      part(0, 0.651, 0.15, 0.229, { ...at(0.196, 0.095), ...clear })
      part(0, 0.368, 0.317, 0.298, { ...at(-0.079, 0.063), ...lattice, round: true, ring: true })
      part(0.272, 0.345, 0.235, 0.085, { ...at(0.092, 0.074), ...glass })
      if (!simple)
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3
          part(0.28, 0.409, 0.147, 0.064, {
            ...at(-0.079 + 0.132 * Math.sin(a), 0.063 + 0.132 * Math.cos(a)),
            ...metal,
            yaw: a,
          })
        }
      if (!simple) part(0.51, 0.584, 0.239, 0.257, { ...at(-0.193, -0.121), ...blue })
      if (!simple)
        part(0, 0.341, 0.174, 0.127, { ...at(0.068, -0.152), ...{ ...blue, skin: s.cooler } })
      return
    }

    case '601577.SH': {
      part(0, 1, 0.19, 0.227, { ...at(-0.034, -0.097), ...glass })
      part(0, 0.904, 0.18, 0.218, {
        ...at(-0.165, -0.034),
        ...ivory,
        yaw: -0.234,
        profile: taper(0.231, 0.411),
      })
      part(0, 0.665, 0.21, 0.227, {
        ...at(0.153, 0.029),
        ...clear,
        yaw: -0.37,
        profile: taper(0.308, 0.576),
      })
      part(0, 0.038, 0.478, 0.18, { ...at(0.018, 0.201), ...pool, exposedTop: true })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.312 - 0.097 * k, 0.293 + 0.051 * k, 0.109, {
            ...at(0.042, 0.132 + 0.056 * k),
            ...stone,
          })
      if (!simple) part(0.848, 0.924, 0.234, 0.233, { ...at(-0.037, -0.108), ...metal })
      if (!simple) part(0, 0.347, 0.139, 0.178, { ...at(0.184, -0.122), ...lattice })
      return
    }

    case '600418.SH': {
      part(0, 1, 0.436, 0.229, { ...at(0.018, -0.148), ...lattice, cap: s.solar })
      part(0, 0.136, 0.557, 0.195, { ...at(0.003, 0.135), ...metal })
      for (const n of signs)
        part(0, 0.684, 0.078, 0.104, { ...at(0.194 * n, 0.066), ...{ ...metal, skin: s.truss } })
      part(0.642, 0.725, 0.47, 0.11, { ...at(0, 0.072), ...amber })
      if (!simple)
        for (const n of signs)
          part(0.441, 0.49, 0.181, 0.054, { ...at(0.162 * n, 0.104), ...metal, yaw: -0.344 * n })
      if (!simple)
        for (const n of signs)
          part(0.292, 0.483, 0.053, 0.045, { ...at(0.11 * n, 0.121), ...amber })
      if (!simple)
        part(0.126, 0.278, 0.346, 0.148, { ...at(-0.014, 0.145), ...glass, profile: taper(0.63) })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.829, 0.894, 0.102, 0.136, { ...at(0.13 * k, -0.069), ...clear })
      return
    }

    case '001389.SZ': {
      part(0, 1, 0.166, 0.44, { ...at(-0.145, -0.021), ...{ ...glass, skin: 6 } })
      part(0, 0.749, 0.179, 0.201, { ...at(0.011, -0.129), ...metal })
      part(0, 0.364, 0.18, 0.227, { ...at(0.163, 0.121), ...{ ...blue, skin: s.cooler } })
      for (const n of signs)
        part(0.169, 0.236, 0.431, 0.043, { ...at(0.002, 0.07 + 0.078 * n), ...sand })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.511 + 0.162 * k, 0.6 + 0.162 * k, 0.103, 0.107, {
            ...at(-0.115, 0.182),
            ...metal,
            round: true,
            ring: true,
          })
      if (!simple) part(0.276, 0.344, 0.17, 0.164, { ...at(0.196, 0.014), ...glass })
      if (!simple) part(0.868, 0.944, 0.232, 0.473, { ...at(-0.14, -0.022), ...blue })
      return
    }

    case '000021.SZ': {
      part(0, 1, 0.329, 0.207, { ...at(-0.123, -0.131), ...{ ...stone, skin: s.rack } })
      part(0, 0.239, 0.451, 0.312, { ...at(0.07, 0.127), ...stone })
      part(0.214, 0.378, 0.293, 0.28, { ...at(0.016, 0.119), ...metal, round: true })
      part(0.19, 0.486, 0.079, 0.084, { ...at(0.198, 0.023), ...{ ...metal, skin: s.truss } })
      if (!simple) part(0.403, 0.453, 0.281, 0.056, { ...at(0.094, 0.096), ...metal, yaw: 0.653 })
      if (!simple) part(0.318, 0.437, 0.071, 0.072, { ...at(0.024, 0.108), ...blue, round: true })
      if (!simple)
        part(0.342, 0.392, 0.294, 0.28, { ...at(0.016, 0.119), ...rail, round: true, ring: true })
      if (!simple) part(0.524, 0.591, 0.368, 0.227, { ...at(-0.133, -0.136), ...blue })
      return
    }

    case '300316.SZ': {
      part(0, 0.761, 0.281, 0.276, { ...at(-0.087, 0.043), ...metal, round: true })
      part(0.728, 0.842, 0.299, 0.296, {
        ...at(-0.087, 0.042),
        ...stone,
        round: true,
        profile: taper(0.479),
      })
      part(0.807, 1, 0.071, 0.072, { ...at(-0.087, 0.042), ...metal, round: true })
      part(0, 0.924, 0.114, 0.179, { ...at(0.124, -0.096), ...{ ...metal, skin: s.truss } })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.434 + 0.224 * k, 0.474 + 0.224 * k, 0.334, 0.328, {
            ...at(-0.086, 0.043),
            ...metal,
            round: true,
            ring: true,
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.436 + 0.223 * k, 0.472 + 0.223 * k, 0.173, 0.061, {
            ...at(0.058, -0.073),
            ...metal,
            yaw: 0.524,
          })
      if (!simple)
        part(0, 0.293, 0.321, 0.117, { ...at(-0.014, -0.208), ...{ ...blue, skin: s.cooler } })
      if (!simple) part(0.87, 0.917, 0.107, 0.11, { ...at(-0.087, 0.042), ...amber })
      return
    }

    case '603459.SH': {
      part(0, 0.831, 0.223, 0.358, { ...at(-0.114, 0.083), ...red, yaw: -0.445 })
      part(0, 1, 0.223, 0.321, { ...at(0.109, -0.107), ...{ ...glass, skin: 6 }, yaw: -0.445 })
      part(0, 0.566, 0.248, 0.137, { ...at(-0.041, -0.084), ...stone })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.16, 0.321, 0.237, 0.054, {
            ...at(0.152, -0.161 + 0.111 * k),
            ...sand,
            yaw: -0.464,
          })
      if (!simple) part(0.433, 0.49, 0.254, 0.048, { ...at(-0.143, 0.021), ...ivory })
      if (!simple) part(0.451, 0.507, 0.067, 0.224, { ...at(-0.041, 0.115), ...ivory })
      if (!simple) part(0.748, 0.803, 0.256, 0.377, { ...at(0.126, -0.089), ...metal, yaw: -0.445 })
      return
    }

    case '002078.SZ': {
      part(0, 1, 0.128, 0.121, { ...at(-0.043, -0.17), ...{ ...metal, skin: s.truss } })
      for (const n of signs)
        part(0, 0.383 + 0.091 * n, 0.262, 0.274, {
          ...at(0.148 * n, 0.089),
          ...ivory,
          round: true,
          ring: true,
        })
      part(0.796, 0.858, 0.417, 0.092, { ...at(-0.019, -0.072), ...metal })
      if (!simple)
        for (const n of signs)
          part(0.337 + 0.091 * n, 0.418 + 0.091 * n, 0.224, 0.216, {
            ...at(0.148 * n, 0.089),
            ...metal,
            round: true,
            ring: true,
          })
      if (!simple)
        for (const n of signs)
          part(0, 0.429 + 0.091 * n, 0.147, 0.138, {
            ...at(0.146 * n, 0.087),
            ...sand,
            round: true,
            ring: true,
          })
      if (!simple) part(0, 0.067, 0.62, 0.488, { ...at(-0.006, 0.026), ...stone })
      if (!simple) part(0, 0.018, 0.664, 0.172, { ...at(-0.015, 0.252), ...pool, exposedTop: true })
      if (!simple) part(0.624, 0.817, 0.029, 0.036, { ...at(0.144, -0.103), ...metal })
      return
    }

    case '600918.SH': {
      for (const n of signs)
        part(0, 0.827 + 0.173 * n, 0.195, 0.267, {
          ...at(0.154 * n, -0.09),
          ...{ ...stone, skin: s.rack },
        })
      part(0, 0.133, 0.38, 0.323, { ...at(-0.006, -0.075), ...blue })
      part(0, 0.28, 0.28, 0.166, { ...at(-0.007, 0.183), ...{ ...blue, skin: s.cooler } })
      part(0.212, 0.669, 0.039, 0.036, { ...at(0.098, 0.174), ...metal, round: true })
      if (!simple)
        for (const n of signs)
          part(0.678 + 0.123 * n, 0.749 + 0.123 * n, 0.238, 0.304, {
            ...at(0.154 * n, -0.091),
            ...glass,
          })
      if (!simple) part(0.591, 0.637, 0.052, 0.051, { ...at(0.098, 0.174), ...sand })
      if (!simple)
        part(0.429, 0.471, 0.426, 0.076, { ...at(0.019, -0.166), ...{ ...metal, skin: s.truss } })
      return
    }

    case '688188.SH': {
      part(0, 1, 0.173, 0.347, { ...at(-0.157, -0.067), ...{ ...stone, skin: s.rack } })
      part(0, 0.184, 0.392, 0.34, { ...at(0.053, 0.104), ...stone })
      part(0.667, 0.735, 0.443, 0.104, { ...at(0.007, 0.011), ...metal })
      part(0.337, 0.709, 0.091, 0.118, { ...at(0.098, 0.042), ...blue, profile: flare(0.481) })
      if (!simple) part(0.288, 0.402, 0.052, 0.061, { ...at(0.089, 0.043), ...metal, round: true })
      if (!simple) part(0.173, 0.197, 0.272, 0.031, { ...at(0.039, 0.173), ...amber })
      if (!simple) part(0.173, 0.198, 0.034, 0.162, { ...at(0.128, 0.113), ...amber })
      if (!simple) part(0.796, 0.879, 0.221, 0.361, { ...at(-0.151, -0.083), ...glass })
      if (!simple) part(0, 0.438, 0.169, 0.204, { ...at(-0.027, -0.146), ...lattice })
      return
    }

    case '603369.SH': {
      part(0, 0.804, 0.443, 0.195, { ...at(-0.066, -0.132), ...stone })
      part(0.787, 0.926, 0.491, 0.235, {
        ...at(-0.066, -0.134),
        ...sand,
        profile: taper(0.903, 0.528),
      })
      part(0.911, 1, 0.326, 0.066, { ...at(-0.063, -0.135), ...lattice })
      part(0, 0.351, 0.271, 0.256, { ...at(0.103, 0.049), ...metal })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.286, 0.141, 0.14, {
            ...at(-0.01 + 0.162 * k, 0.142),
            ...metal,
            round: true,
            profile: flare(0.721),
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.274, 0.358, 0.154, 0.155, {
            ...at(-0.011 + 0.163 * k, 0.14),
            ...sand,
            round: true,
            profile: taper(0.372),
          })
      if (!simple) part(0, 0.542, 0.12, 0.271, { ...at(0.233, -0.09), ...red })
      return
    }

    case '688385.SH': {
      part(0, 1, 0.316, 0.225, { ...at(-0.072, -0.166), ...lattice })
      part(0, 0.184, 0.517, 0.347, { ...at(0.016, 0.097), ...{ ...glass, skin: 6 } })
      part(0.492, 0.657, 0.376, 0.16, { ...at(-0.067, -0.092), ...metal })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0.178, 0.278, 0.112, 0.124, {
              ...at(0.016 + 0.139 * k, 0.098 + 0.098 * n),
              ...blue,
            })
      if (!simple) part(0.172, 0.222, 0.498, 0.036, { ...at(0.017, 0.095), ...amber })
      if (!simple) part(0.171, 0.223, 0.021, 0.35, { ...at(0.041, 0.089), ...amber })
      if (!simple) part(0.837, 0.903, 0.36, 0.297, { ...at(-0.068, -0.161), ...clear })
      return
    }

    case '600601.SH': {
      part(0, 1, 0.119, 0.331, { ...at(-0.176, -0.068), ...{ ...glass, skin: 6 } })
      part(0, 0.826, 0.131, 0.344, { ...at(0.178, 0.051), ...glass })
      part(0.547, 0.616, 0.381, 0.109, { ...at(0.011, 0.027), ...metal })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.432 + 0.169 * k, 0.464 + 0.169 * k, 0.344, 0.067, {
            ...at(0.005, -0.067),
            ...metal,
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.379 + 0.116 * k, 0.416 + 0.116 * k, 0.355, 0.052, {
            ...at(0.005, 0.087),
            ...clear,
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.456 + 0.121 * k, 0.528 + 0.121 * k, 0.107, 0.183, { ...at(0.23, 0.03), ...sand })
      if (!simple)
        part(0, 0.167, 0.327, 0.138, { ...at(-0.031, -0.19), ...{ ...stone, skin: s.rack } })
      return
    }

    case '600498.SH': {
      part(0, 1, 0.322, 0.236, { ...at(-0.123, -0.147), ...{ ...stone, skin: s.rack } })
      part(0, 0.594, 0.147, 0.28, { ...at(0.206, 0.057), ...{ ...blue, skin: s.cooler } })
      for (const n of signs)
        part(0, 0.548, 0.062, 0.133, { ...at(-0.086 + 0.11 * n, 0.13), ...ivory })
      part(0.409, 0.536, 0.231, 0.103, { ...at(-0.09, 0.126), ...blue })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.168 + 0.074 * k, 0.204 + 0.071 * k, 0.366, 0.038, {
            ...at(0.052, 0.055 + 0.053 * k),
            ...metal,
            yaw: -0.22,
          })
      if (!simple) part(0.489, 0.611, 0.124, 0.112, { ...at(-0.081, 0.118), ...clear, round: true })
      if (!simple) part(0.811, 0.891, 0.302, 0.297, { ...at(-0.09, -0.142), ...glass })
      return
    }

    case '002074.SZ': {
      for (const n of signs)
        part(0, 0.907 + 0.093 * n, 0.103, 0.218, {
          ...at(0.206 * n, -0.04),
          ...{ ...metal, skin: s.truss },
        })
      part(0.859, 0.915, 0.487, 0.221, { ...at(0.004, -0.038), ...sand })
      part(0, 0.167, 0.55, 0.314, { ...at(0, 0.026), ...blue })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0.429 + 0.172 * k + 0.035 * n, 0.57 + 0.172 * k + 0.035 * n, 0.161, 0.168, {
              ...at(0.088 * n, 0.008),
              ...metal,
            })
      if (!simple)
        for (const n of signs)
          part(0.604, 0.884, 0.047, 0.057, { ...at(0.115 * n, -0.011), ...amber })
      if (!simple)
        for (const n of signs)
          part(0.152, 0.292, 0.158, 0.196, {
            ...at(0.089 * n, -0.023),
            ...{ ...stone, skin: s.rack },
          })
      if (!simple) part(0, 0.149, 0.336, 0.172, { ...at(-0.053, 0.149), ...stone })
      return
    }
    default:
      plan satisfies never
  }
}
