import type { OrchidStudiesPlan } from './orchidSites'
import type { SiteParts } from './siteParts'
export function orchidShape(plan: OrchidStudiesPlan, model: SiteParts) {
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
    case '2580.HK': {
      part(0, 1, 0.412, 0.205, {
        ...at(-0.065, -0.111),
        ...{ ...blue, skin: s.cooler },
        yaw: 0.089,
      })
      part(0, 0.754, 0.243, 0.199, { ...at(0.101, -0.028), ...ivory, yaw: -0.32 })
      part(0, 0.294, 0.571, 0.237, { ...at(-0.009, 0.109), ...ivory })
      for (const n of signs)
        part(0.259, 0.357, 0.21, 0.211, {
          ...at(0.141 * n, 0.112),
          ...metal,
          round: true,
          ring: true,
        })
      if (!simple)
        for (const n of signs)
          part(0.264, 0.396, 0.065, 0.066, { ...at(0.141 * n, 0.111), ...blue, round: true })
      if (!simple)
        for (const n of signs)
          part(0.32, 0.362, 0.188, 0.045, { ...at(0.141 * n, 0.113), ...metal, yaw: 0.67 })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.642 + 0.087 * k, 0.689 + 0.087 * k, 0.335, 0.112, {
            ...at(-0.054, 0.002),
            ...clear,
            yaw: 0.091,
          })
      return
    }

    case '1860.HK': {
      part(0, 1, 0.241, 0.197, { ...at(0.033, -0.064), ...glass })
      part(0.218, 0.911, 0.127, 0.253, {
        ...at(-0.126, -0.019),
        ...{ ...glass, skin: 6 },
        yaw: -0.363,
      })
      part(0.161, 0.691, 0.173, 0.144, { ...at(0.148, 0.076), ...blue, yaw: 0.466 })
      part(0.334, 0.769, 0.233, 0.087, { ...at(-0.041, 0.113), ...clear })
      part(0, 0.279, 0.44, 0.26, { ...at(-0.016, 0.008), ...metal })
      if (!simple) part(0.278, 0.367, 0.258, 0.095, { ...at(-0.041, 0.139), ...amber })
      if (!simple) part(0.569, 0.647, 0.178, 0.089, { ...at(0.169, 0.132), ...red, yaw: 0.421 })
      if (!simple) part(0.197, 0.277, 0.142, 0.139, { ...at(-0.166, 0.072), ...ivory })
      if (!simple) part(0.903, 0.977, 0.27, 0.211, { ...at(0.017, -0.06), ...rail })
      return
    }

    case '0440.HK': {
      part(0, 0.915, 0.411, 0.133, { ...at(-0.008, -0.136), ...glass })
      for (const n of signs) part(0, 0.584, 0.081, 0.127, { ...at(0.193 * n, 0.083), ...stone })
      part(0.494, 0.65, 0.485, 0.139, { ...at(0.009, 0.083), ...metal })
      for (const n of signs) part(0, 1, 0.066, 0.097, { ...at(0.124 * n, -0.018), ...amber })
      if (!simple)
        for (const n of signs) part(0, 0.455, 0.044, 0.086, { ...at(0.11 * n, 0.044), ...ivory })
      if (!simple) part(0.398, 0.492, 0.276, 0.095, { ...at(0, 0.034), ...sand })
      if (!simple) part(0.687, 0.793, 0.445, 0.079, { ...at(-0.011, -0.071), ...clear })
      if (!simple) part(0, 0.194, 0.281, 0.143, { ...at(0, -0.007), ...ivory })
      return
    }

    case '2630.HK': {
      part(0, 1, 0.145, 0.217, { ...at(-0.186, -0.106), ...stone, profile: taper(0.67) })
      part(0, 0.757, 0.194, 0.161, { ...at(-0.033, -0.135), ...glass })
      part(0, 0.517, 0.189, 0.178, { ...at(0.156, -0.144), ...sand })
      part(0, 0.097, 0.547, 0.284, { ...at(0.012, 0.074), ...pool })
      part(0, 0.421, 0.178, 0.177, { ...at(0.161, 0.046), ...clear, round: true })
      if (!simple) part(0.162, 0.224, 0.303, 0.068, { ...at(-0.028, 0.083), ...ivory })
      if (!simple) part(0, 0.282, 0.141, 0.138, { ...at(-0.144, 0.059), ...sand })
      if (!simple)
        part(0.296, 0.373, 0.203, 0.201, { ...at(0.162, 0.045), ...ivory, round: true, ring: true })
      if (!simple) part(0.582, 0.681, 0.195, 0.21, { ...at(0.001, -0.113), ...planted })
      if (!simple) part(0.076, 0.127, 0.237, 0.181, { ...at(-0.127, 0.111), ...planted })
      return
    }

    case '2715.HK': {
      part(0, 0.283, 0.242, 0.237, { ...at(-0.159, 0.024), ...blue, round: true })
      part(0.213, 0.926, 0.142, 0.167, { ...at(-0.164, 0.025), ...blue, profile: taper(0.676) })
      part(0.772, 1, 0.173, 0.181, { ...at(-0.152, 0.028), ...stone, round: true })
      part(0.812, 0.907, 0.361, 0.091, { ...at(0.02, 0.015), ...metal, yaw: 0.071 })
      part(0.583, 0.902, 0.087, 0.101, { ...at(0.18, 0.026), ...blue })
      part(0, 0.225, 0.317, 0.312, { ...at(0.123, 0.045), ...stone })
      if (!simple)
        for (const n of signs)
          part(0.382, 0.673, 0.036, 0.068, { ...at(0.181 + 0.049 * n, 0.023), ...metal })
      if (!simple) part(0.192, 0.388, 0.113, 0.103, { ...at(0.18, 0.028), ...amber })
      if (!simple)
        part(0.783, 0.837, 0.19, 0.194, { ...at(-0.146, 0.026), ...amber, round: true, ring: true })
      if (!simple)
        part(0.129, 0.236, 0.276, 0.26, { ...at(-0.161, 0.022), ...metal, round: true, ring: true })
      return
    }

    case '2314.HK': {
      part(0, 1, 0.261, 0.257, { ...at(-0.146, 0.057), ...ivory, round: true, ring: true })
      part(0, 0.706, 0.237, 0.24, { ...at(0.142, 0.119), ...sand, round: true, ring: true })
      part(0.366, 0.593, 0.313, 0.092, { ...at(0.029, 0.044), ...ivory, yaw: -0.237 })
      part(0, 0.561, 0.473, 0.175, { ...at(0.041, -0.127), ...{ ...blue, skin: s.cooler } })
      if (!simple)
        part(0.818, 0.936, 0.272, 0.271, {
          ...at(-0.145, 0.057),
          ...metal,
          round: true,
          ring: true,
        })
      if (!simple)
        part(0.608, 0.681, 0.251, 0.253, { ...at(0.144, 0.117), ...ivory, round: true, ring: true })
      if (!simple) part(0.351, 0.517, 0.182, 0.206, { ...at(-0.005, -0.032), ...ivory })
      if (!simple) part(0.453, 0.539, 0.408, 0.18, { ...at(0.017, -0.112), ...metal })
      if (!simple) part(0.107, 0.371, 0.23, 0.191, { ...at(-0.148, -0.078), ...clear })
      return
    }

    case '0586.HK': {
      part(0, 0.552, 0.301, 0.289, { ...at(-0.143, -0.003), ...stone })
      part(0, 0.741, 0.193, 0.201, { ...at(0.113, 0.098), ...metal, round: true })
      part(0, 1, 0.115, 0.127, { ...at(0.214, -0.122), ...blue, profile: taper(0.732) })
      part(0.381, 0.468, 0.301, 0.068, { ...at(-0.014, 0.086), ...metal })
      part(0.619, 0.714, 0.067, 0.228, { ...at(0.183, 0.004), ...metal, yaw: 0.297 })
      if (!simple)
        part(0.905, 1, 0.127, 0.131, { ...at(0.215, -0.123), ...ivory, round: true, ring: true })
      if (!simple)
        part(0.52, 0.587, 0.221, 0.217, { ...at(0.114, 0.101), ...metal, round: true, ring: true })
      if (!simple)
        part(0.419, 0.591, 0.311, 0.208, { ...at(-0.156, -0.003), ...{ ...blue, skin: s.cooler } })
      if (!simple) part(0, 0.303, 0.208, 0.094, { ...at(-0.143, 0.151), ...planted })
      return
    }

    case '2299.HK': {
      part(0, 1, 0.288, 0.184, { ...at(-0.066, -0.12), ...lattice })
      part(0.656, 0.895, 0.515, 0.167, { ...at(0.004, 0.012), ...{ ...blue, skin: s.cooler } })
      for (const k of [-1, 0, 1])
        part(0, 0.382, 0.132, 0.137, { ...at(0.18 * k, 0.098), ...sand, round: true })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.337, 0.423, 0.166, 0.166, { ...at(0.18 * k, 0.088), ...metal, round: true })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.112, 0.182, 0.149, 0.15, {
            ...at(0.18 * k, 0.089),
            ...metal,
            round: true,
            ring: true,
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.305, 0.706, 0.027, 0.031, { ...at(0.18 * k, 0.067), ...ivory })
      if (!simple) part(0.709, 0.776, 0.381, 0.155, { ...at(0.019, -0.072), ...metal })
      return
    }

    case '1112.HK': {
      part(0, 0.472, 0.328, 0.329, { ...at(-0.103, -0.044), ...clear, round: true })
      part(0.449, 0.922, 0.337, 0.338, { ...at(-0.103, -0.044), ...ivory, round: true })
      part(0.877, 1, 0.363, 0.364, { ...at(-0.103, -0.044), ...amber, round: true })
      part(0, 0.304, 0.21, 0.221, { ...at(0.169, 0.098), ...stone })
      if (!simple)
        part(0.282, 0.351, 0.206, 0.21, { ...at(0.142, 0.116), ...clear, round: true, ring: true })
      if (!simple) part(0.271, 0.346, 0.068, 0.312, { ...at(0.091, -0.032), ...clear, yaw: -0.438 })
      if (!simple)
        part(0.41, 0.478, 0.358, 0.353, { ...at(-0.104, -0.042), ...blue, round: true, ring: true })
      if (!simple) part(0.474, 0.744, 0.171, 0.112, { ...at(-0.123, 0.082), ...pool })
      if (!simple)
        part(0.794, 0.842, 0.349, 0.341, {
          ...at(-0.104, -0.044),
          ...metal,
          round: true,
          ring: true,
        })
      return
    }

    case '0338.HK': {
      part(0, 1, 0.164, 0.156, {
        ...at(-0.183, -0.062),
        ...metal,
        round: true,
        profile: taper(0.756),
      })
      for (const n of signs)
        part(0, 0.383, 0.201, 0.201, { ...at(0.048 + 0.116 * n, 0.119), ...stone, round: true })
      part(0, 0.546, 0.143, 0.167, { ...at(0.182, -0.114), ...lattice })
      part(0.455, 0.542, 0.476, 0.123, { ...at(-0.013, -0.062), ...{ ...metal, skin: s.truss } })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.602 + 0.156 * k, 0.651 + 0.156 * k, 0.187, 0.181, {
            ...at(-0.183, -0.061),
            ...metal,
            round: true,
            ring: true,
          })
      if (!simple) part(0.54, 0.583, 0.392, 0.055, { ...at(0.003, -0.056), ...red })
      if (!simple) part(0.528, 0.585, 0.066, 0.208, { ...at(0.168, 0.011), ...red })
      if (!simple) part(0.334, 0.544, 0.075, 0.069, { ...at(0.161, 0.076), ...red, round: true })
      if (!simple)
        for (const n of signs)
          part(0.351, 0.416, 0.189, 0.193, {
            ...at(0.05 + 0.118 * n, 0.122),
            ...metal,
            round: true,
          })
      return
    }

    case '2596.HK': {
      part(0, 1, 0.339, 0.303, {
        ...at(0.002, -0.055),
        ...glass,
        yaw: 0.197,
        profile: taper(0.572, 0.821),
      })
      part(0, 0.321, 0.316, 0.211, { ...at(-0.069, 0.061), ...ivory, yaw: -0.173 })
      part(0, 0.108, 0.353, 0.105, { ...at(-0.127, 0.169), ...pool, yaw: 0.341 })
      part(0, 0.093, 0.366, 0.129, { ...at(0.116, 0.173), ...planted, yaw: -0.378 })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.526 + 0.178 * k, 0.57 + 0.178 * k, 0.354 - 0.053 * k, 0.325 - 0.038 * k, {
            ...at(-0.011, -0.023),
            ...metal,
            round: true,
            ring: true,
          })
      if (!simple) part(0, 0.283, 0.235, 0.136, { ...at(0.086, 0.111), ...clear, yaw: 0.119 })
      if (!simple) part(0.796, 0.969, 0.101, 0.13, { ...at(0.017, -0.14), ...metal })
      if (!simple) part(0, 0.072, 0.126, 0.23, { ...at(0.009, 0.239), ...pool })
      return
    }

    case '6731.HK': {
      for (const n of signs)
        part(0, 0.239, 0.199, 0.202, { ...at(0.185 * n, 0.05), ...blue, round: true, ring: true })
      part(0.11, 0.704, 0.072, 0.122, { ...at(-0.178, 0.034), ...metal })
      part(0.143, 0.61, 0.083, 0.148, { ...at(0.193, 0.01), ...metal })
      part(0.676, 1, 0.337, 0.174, { ...at(-0.005, 0.033), ...blue })
      part(0.576, 0.716, 0.269, 0.133, { ...at(0.081, 0.021), ...stone })
      if (!simple) part(0.584, 0.731, 0.243, 0.096, { ...at(-0.093, 0.022), ...lattice })
      if (!simple)
        for (const n of signs)
          part(0.481, 0.574, 0.139, 0.139, { ...at(0.186 * n, 0.027), ...metal, round: true })
      if (!simple)
        for (const n of signs)
          part(0.165, 0.233, 0.222, 0.222, {
            ...at(0.183 * n, 0.054),
            ...metal,
            round: true,
            ring: true,
          })
      if (!simple) part(0.744, 0.886, 0.142, 0.057, { ...at(0, 0.127), ...{ ...glass, skin: 6 } })
      return
    }

    case '3900.HK': {
      part(0, 1, 0.173, 0.427, { ...at(-0.173, -0.011), ...ivory, yaw: -0.062 })
      part(0, 0.82, 0.17, 0.358, { ...at(0.165, -0.062), ...sand, yaw: 0.057 })
      part(0, 0.108, 0.264, 0.366, { ...at(0.003, 0.008), ...planted })
      part(0, 0.188, 0.347, 0.058, { ...at(-0.063, 0.193), ...stone })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.529 + 0.202 * k, 0.612 + 0.202 * k, 0.157, 0.227, {
            ...at(-0.116, 0.014),
            ...clear,
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.448 + 0.184 * k, 0.506 + 0.184 * k, 0.162, 0.172, {
            ...at(0.121, -0.046),
            ...ivory,
          })
      if (!simple) part(0, 0.142, 0.117, 0.121, { ...at(0.183, 0.172), ...stone })
      if (!simple)
        part(0.061, 0.215, 0.099, 0.075, { ...at(-0.079, 0.091), ...planted, round: true })
      if (!simple) part(0.924, 0.994, 0.196, 0.445, { ...at(-0.173, -0.016), ...blue })
      return
    }

    case '3928.HK': {
      part(0, 1, 0.315, 0.221, { ...at(-0.098, -0.096), ...{ ...stone, skin: s.rack } })
      part(0, 0.41, 0.164, 0.183, { ...at(0.176, -0.119), ...sand })
      part(0.142, 0.249, 0.129, 0.309, { ...at(-0.087, 0.116), ...{ ...metal, skin: s.truss } })
      part(0.359, 0.439, 0.383, 0.118, { ...at(0.088, 0.035), ...metal, yaw: -0.242 })
      if (!simple)
        part(0, 0.366, 0.097, 0.113, { ...at(-0.085, 0.198), ...{ ...blue, skin: s.cooler } })
      if (!simple) part(0, 0.163, 0.133, 0.111, { ...at(0.049, 0.14), ...sand })
      if (!simple) part(0.144, 0.333, 0.137, 0.129, { ...at(0.021, 0.063), ...amber })
      if (!simple) part(0.286, 0.481, 0.157, 0.135, { ...at(0.077, 0.062), ...blue })
      if (!simple)
        part(0, 0.37, 0.074, 0.121, { ...at(0.208, 0.052), ...{ ...metal, skin: s.truss } })
      if (!simple) part(0.579, 0.656, 0.349, 0.226, { ...at(-0.088, -0.043), ...red })
      return
    }

    case '1081.HK': {
      part(0, 1, 0.217, 0.216, { ...at(-0.136, 0.041), ...metal, round: true, ring: true })
      part(0, 0.627, 0.229, 0.234, { ...at(0.096, 0.112), ...stone, round: true, ring: true })
      part(0, 0.221, 0.578, 0.123, { ...at(0.025, -0.163), ...{ ...metal, skin: s.truss } })
      part(0, 0.089, 0.555, 0.231, { ...at(-0.006, 0.146), ...pool })
      if (!simple)
        part(0.889, 0.966, 0.246, 0.245, {
          ...at(-0.135, 0.042),
          ...amber,
          round: true,
          ring: true,
        })
      if (!simple)
        part(0.532, 0.606, 0.256, 0.247, { ...at(0.095, 0.11), ...amber, round: true, ring: true })
      if (!simple) part(0.19, 0.812, 0.092, 0.092, { ...at(0.19, -0.141), ...lattice })
      if (!simple) part(0.72, 0.818, 0.344, 0.097, { ...at(0.08, -0.122), ...metal })
      if (!simple) part(0.196, 0.248, 0.484, 0.068, { ...at(0.056, -0.139), ...metal })
      return
    }

    case '6616.HK': {
      part(0, 1, 0.188, 0.177, { ...at(-0.033, -0.045), ...clear, yaw: -0.342 })
      part(0.121, 0.326, 0.424, 0.291, { ...at(-0.041, 0.017), ...ivory, yaw: -0.193 })
      part(0.429, 0.581, 0.443, 0.259, { ...at(0.021, -0.041), ...ivory, yaw: 0.287 })
      part(0.661, 0.784, 0.339, 0.311, { ...at(-0.045, 0.034), ...ivory, yaw: 0.51 })
      part(0, 0.165, 0.433, 0.315, { ...at(0.029, 0.013), ...amber, yaw: 0.182 })
      if (!simple) part(0.319, 0.423, 0.337, 0.206, { ...at(0.043, -0.023), ...glass, yaw: -0.146 })
      if (!simple) part(0.563, 0.629, 0.362, 0.303, { ...at(-0.047, 0.046), ...pool, yaw: 0.363 })
      if (!simple) part(0.809, 0.931, 0.266, 0.221, { ...at(0.023, 0.013), ...clear, yaw: -0.267 })
      if (!simple) part(0.023, 0.239, 0.151, 0.157, { ...at(0.133, 0.033), ...sand })
      return
    }

    case '9917.HK': {
      part(0, 1, 0.386, 0.187, { ...at(0.013, -0.122), ...{ ...blue, skin: s.cooler } })
      part(0, 0.141, 0.476, 0.305, { ...at(0.01, 0.079), ...{ ...glass, skin: 6 } })
      for (const n of signs) part(0.126, 0.582, 0.166, 0.128, { ...at(0.111 * n, 0.008), ...blue })
      for (const n of signs) part(0.13, 0.426, 0.16, 0.123, { ...at(0.111 * n, 0.171), ...glass })
      if (!simple) part(0.153, 0.291, 0.421, 0.054, { ...at(0.004, 0.074), ...metal })
      if (!simple) part(0.142, 0.395, 0.044, 0.311, { ...at(0.011, 0.066), ...metal })
      if (!simple)
        for (const n of signs)
          part(0.433, 0.501, 0.191, 0.151, { ...at(0.115 * n, 0.008), ...stone })
      if (!simple)
        for (const n of signs)
          part(0.331, 0.381, 0.181, 0.151, { ...at(0.116 * n, 0.156), ...clear })
      if (!simple)
        part(0.867, 0.962, 0.403, 0.186, { ...at(0.002, -0.131), ...{ ...metal, skin: s.truss } })
      return
    }

    case '9668.HK': {
      part(0, 1, 0.319, 0.159, { ...at(-0.103, -0.036), ...glass, yaw: -0.302 })
      part(0, 0.837, 0.172, 0.272, { ...at(0.12, 0.021), ...blue, yaw: 0.324 })
      part(0, 0.148, 0.549, 0.134, { ...at(0.002, 0.157), ...pool })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.481 + 0.224 * k, 0.526 + 0.224 * k, 0.331, 0.182, {
            ...at(-0.106, -0.023),
            ...ivory,
            yaw: -0.311,
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.481 + 0.224 * k, 0.526 + 0.224 * k, 0.199, 0.293, {
            ...at(0.119, 0.019),
            ...ivory,
            yaw: 0.316,
          })
      if (!simple) part(0, 0.197, 0.346, 0.119, { ...at(0.022, 0.076), ...stone })
      if (!simple) part(0.111, 0.267, 0.249, 0.109, { ...at(0.041, 0.123), ...clear })
      return
    }

    case '1316.HK': {
      part(0.76, 1, 0.281, 0.275, { ...at(-0.114, -0.039), ...metal, round: true, ring: true })
      part(0.185, 0.861, 0.07, 0.077, { ...at(-0.116, -0.041), ...metal })
      part(0, 0.321, 0.312, 0.107, { ...at(-0.026, 0.039), ...{ ...blue, skin: s.cooler } })
      for (const n of signs)
        part(0, 0.283, 0.149, 0.15, { ...at(0.221 * n, 0.114), ...blue, round: true })
      part(0.754, 0.882, 0.108, 0.153, { ...at(-0.103, -0.104), ...metal })
      if (!simple)
        for (const n of signs)
          part(0.135, 0.198, 0.224, 0.041, { ...at(0.121 * n, 0.082), ...metal, yaw: -0.413 * n })
      if (!simple) part(0.842, 0.92, 0.233, 0.04, { ...at(-0.108, -0.039), ...metal })
      if (!simple) part(0.267, 0.386, 0.161, 0.165, { ...at(0.102, 0.011), ...stone })
      if (!simple)
        for (const n of signs)
          part(0.188, 0.226, 0.167, 0.164, {
            ...at(0.223 * n, 0.113),
            ...metal,
            round: true,
            ring: true,
          })
      return
    }

    case '3800.HK': {
      part(0.416, 1, 0.233, 0.247, { ...at(-0.103, -0.034), ...metal, round: true })
      part(0.223, 0.483, 0.229, 0.238, {
        ...at(-0.103, -0.034),
        ...stone,
        round: true,
        profile: flare(0.327),
      })
      part(0, 0.177, 0.329, 0.228, { ...at(0.041, 0.111), ...ivory })
      part(0, 0.434, 0.154, 0.189, { ...at(0.198, -0.07), ...{ ...blue, skin: s.cooler } })
      part(0, 0.691, 0.086, 0.128, { ...at(-0.216, -0.114), ...{ ...metal, skin: s.truss } })
      if (!simple) part(0.164, 0.331, 0.091, 0.179, { ...at(-0.017, 0.035), ...metal, yaw: -0.465 })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.157, 0.235, 0.064, 0.063, {
            ...at(0.029 + 0.087 * k, 0.121),
            ...stone,
            round: true,
          })
      if (!simple)
        part(0.143, 0.185, 0.297, 0.241, { ...at(0.012, 0.098), ...metal, round: true, ring: true })
      if (!simple) part(0.817, 0.879, 0.248, 0.256, { ...at(-0.103, -0.034), ...lattice })
      if (!simple) part(0.112, 0.214, 0.173, 0.137, { ...at(0.12, 0.019), ...sand })
      return
    }

    case '3752.HK': {
      part(0, 0.803, 0.081, 0.138, { ...at(-0.199, -0.093), ...{ ...metal, skin: s.truss } })
      part(0, 0.562, 0.103, 0.138, { ...at(0.201, 0.063), ...{ ...blue, skin: s.cooler } })
      part(0.746, 0.884, 0.312, 0.115, { ...at(-0.102, -0.061), ...blue })
      part(0.476, 0.586, 0.229, 0.105, { ...at(0.12, 0.041), ...metal })
      part(0, 0.283, 0.219, 0.224, { ...at(-0.005, 0.033), ...sand })
      part(0.775, 1, 0.125, 0.136, { ...at(-0.189, -0.091), ...blue, round: true })
      if (!simple) part(0.51, 0.801, 0.076, 0.086, { ...at(0.005, -0.038), ...metal })
      if (!simple) part(0.392, 0.551, 0.081, 0.094, { ...at(0.022, 0.065), ...amber })
      if (!simple) part(0.431, 0.603, 0.161, 0.163, { ...at(0.198, 0.052), ...metal, round: true })
      if (!simple)
        part(0.077, 0.171, 0.172, 0.174, {
          ...at(-0.171, -0.095),
          ...metal,
          round: true,
          ring: true,
        })
      if (!simple) part(0.086, 0.142, 0.221, 0.097, { ...at(0.088, -0.014), ...stone })
      return
    }

    case '1866.HK': {
      part(0, 1, 0.208, 0.213, { ...at(-0.155, -0.048), ...ivory, round: true })
      part(0.797, 0.917, 0.31, 0.303, { ...at(-0.154, -0.051), ...metal, round: true })
      part(0, 0.504, 0.181, 0.209, { ...at(0.131, 0.053), ...{ ...blue, skin: s.cooler } })
      part(0, 0.377, 0.301, 0.157, { ...at(0.067, -0.142), ...sand, profile: taper(0.536) })
      part(0.274, 0.333, 0.149, 0.237, { ...at(0.102, -0.04), ...glass })
      if (!simple)
        part(0.871, 0.951, 0.326, 0.319, {
          ...at(-0.149, -0.05),
          ...ivory,
          round: true,
          ring: true,
        })
      if (!simple) part(0.669, 0.734, 0.25, 0.068, { ...at(-0.023, 0.006), ...metal })
      if (!simple)
        part(0.417, 0.717, 0.068, 0.067, { ...at(0.076, 0.014), ...{ ...metal, skin: s.truss } })
      if (!simple) part(0, 0.231, 0.173, 0.194, { ...at(0.178, 0.161), ...stone })
      if (!simple)
        part(0.326, 0.468, 0.227, 0.229, {
          ...at(-0.159, -0.043),
          ...blue,
          round: true,
          ring: true,
        })
      return
    }

    case '0179.HK': {
      part(0, 0.811, 0.324, 0.116, { ...at(0.017, -0.105), ...metal })
      for (const n of signs) part(0, 0.744, 0.084, 0.23, { ...at(0.153 * n, 0.025), ...stone })
      part(0, 1, 0.066, 0.067, { ...at(0, 0.009), ...metal, round: true })
      part(0, 0.143, 0.311, 0.267, { ...at(0.011, 0.024), ...blue })
      if (!simple)
        for (const n of signs)
          part(0.172, 0.654, 0.105, 0.14, { ...at(0.079 * n, 0.058), ...amber, round: true })
      if (!simple)
        for (const n of signs)
          part(0.023, 0.127, 0.074, 0.218, { ...at(0.148 * n, 0.178), ...amber })
      if (!simple)
        part(0.71, 0.794, 0.274, 0.271, { ...at(0.016, 0.004), ...metal, round: true, ring: true })
      if (!simple) part(0.044, 0.165, 0.454, 0.357, { ...at(0.004, -0.033), ...rail })
      return
    }

    case '9636.HK': {
      part(0, 1, 0.285, 0.081, { ...at(-0.12, -0.107), ...blue, yaw: 0.198 })
      part(0, 0.854, 0.259, 0.109, { ...at(0.107, -0.017), ...clear, yaw: -0.274 })
      part(0, 0.624, 0.41, 0.087, { ...at(0.033, 0.127), ...glass, yaw: 0.131 })
      part(0.496, 0.559, 0.128, 0.373, { ...at(0.01, 0.019), ...amber, yaw: -0.347 })
      if (!simple) part(0.127, 0.363, 0.051, 0.064, { ...at(-0.093, 0.193), ...ivory })
      if (!simple) part(0.132, 0.507, 0.053, 0.061, { ...at(0.024, 0.182), ...pool })
      if (!simple) part(0.138, 0.429, 0.055, 0.058, { ...at(0.136, 0.156), ...red })
      if (!simple) part(0.825, 0.886, 0.296, 0.116, { ...at(-0.113, -0.079), ...metal, yaw: 0.198 })
      return
    }

    case '0853.HK': {
      part(0, 1, 0.121, 0.131, { ...at(-0.076, -0.041), ...red, round: true })
      for (const k of [-1, 0, 1])
        part(0.432 + 0.27 * k, 0.72 + 0.266 * k, 0.251, 0.25, {
          ...at(-0.075, -0.04),
          ...lattice,
          round: true,
          ring: true,
        })
      part(0, 0.167, 0.302, 0.306, { ...at(-0.072, -0.039), ...metal, round: true })
      part(0, 0.184, 0.18, 0.327, { ...at(0.141, 0.107), ...{ ...blue, skin: s.cooler } })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.436 + 0.27 * k, 0.487 + 0.27 * k, 0.274, 0.28, {
            ...at(-0.074, -0.038),
            ...metal,
            round: true,
            ring: true,
          })
      if (!simple) part(0.133, 0.257, 0.12, 0.296, { ...at(0.177, 0.074), ...clear })
      if (!simple)
        part(0.434, 0.822, 0.071, 0.255, { ...at(-0.077, -0.039), ...{ ...metal, skin: s.truss } })
      return
    }
    default:
      plan satisfies never
  }
}
