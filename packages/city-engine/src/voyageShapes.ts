import type { VoyageStudiesPlan } from './voyageSites'
import type { SiteParts } from './siteParts'
export function voyageShape(plan: VoyageStudiesPlan, model: SiteParts) {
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
    case '0780.HK': {
      part(0.028, 0.85, 0.237, 0.281, { ...at(-0.153, -0.098), ...glass })
      part(0.825, 1, 0.325, 0.356, { ...at(-0.153, -0.098), ...clear, profile: flare(0.722) })
      part(0.066, 0.705, 0.193, 0.236, { ...at(0.16, 0.051), ...clear })
      part(0.69, 0.797, 0.264, 0.318, { ...at(0.16, 0.051), ...glass, profile: flare(0.74) })
      part(0, 0.159, 0.594, 0.443, { ...at(0, 0.047), ...planted })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.163 - 0.05 * k, 0.22 - 0.05 * k, 0.557 - 0.065 * k, 0.257, {
            ...at(-0.018, 0.12 + 0.058 * k),
            ...planted,
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.087, 0.884, 0.019, 0.051, { ...at(-0.144 + 0.077 * k, 0.041), ...metal })
      if (!simple)
        for (const n of signs)
          part(0.096, 0.718, 0.02, 0.059, { ...at(0.159 + 0.052 * n, 0.168), ...ivory })
      return
    }

    case '3696.HK': {
      part(0, 1, 0.246, 0.258, { ...at(0.167, -0.082), ...blue, cap: s.clinic })
      part(0, 0.239, 0.415, 0.403, { ...at(-0.128, 0.087), ...ivory, round: true, ring: true })
      part(0, 0.639, 0.079, 0.075, { ...at(-0.131, 0.091), ...{ ...metal, skin: s.truss } })
      part(0.566, 0.642, 0.257, 0.055, { ...at(-0.066, 0.071), ...metal })
      if (!simple) part(0.393, 0.591, 0.04, 0.032, { ...at(0.042, 0.071), ...glass })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.362, 0.112, 0.111, { ...at(-0.129 + 0.144 * k, -0.21), ...clear, round: true })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.344, 0.399, 0.127, 0.129, {
            ...at(-0.128 + 0.143 * k, -0.209),
            ...metal,
            round: true,
          })
      if (!simple) part(0.387, 0.426, 0.541, 0.037, { ...at(-0.085, -0.203), ...amber })
      if (!simple) part(0.79, 0.858, 0.263, 0.286, { ...at(0.167, -0.082), ...ivory })
      if (!simple)
        part(0.224, 0.276, 0.388, 0.376, {
          ...at(-0.128, 0.092),
          ...clear,
          round: true,
          ring: true,
        })
      return
    }

    case '3323.HK': {
      part(0, 1, 0.191, 0.219, { ...at(-0.213, -0.143), ...{ ...metal, skin: s.truss } })
      part(0, 0.806, 0.152, 0.162, { ...at(-0.123, -0.082), ...metal })
      part(0, 0.561, 0.281, 0.273, { ...at(0.187, 0.044), ...stone, round: true })
      part(0, 0.231, 0.479, 0.107, { ...at(0.002, 0.143), ...{ ...stone, skin: s.rack } })
      part(0.121, 0.337, 0.146, 0.265, { ...at(-0.148, 0.013), ...sand })
      if (!simple)
        part(0.54, 0.666, 0.286, 0.279, {
          ...at(0.178, 0.041),
          ...metal,
          round: true,
          profile: taper(0.388),
        })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.648 + 0.196 * k, 0.698 + 0.196 * k, 0.248, 0.269, {
            ...at(-0.206, -0.137),
            ...stone,
          })
      if (!simple)
        part(0.529, 0.593, 0.473, 0.037, { ...at(-0.02, 0.036), ...{ ...metal, skin: s.truss } })
      return
    }

    case '1128.HK': {
      part(0, 1, 0.263, 0.144, { ...at(0, -0.167), ...amber })
      for (const n of signs)
        part(0, 0.828, 0.235, 0.149, { ...at(0.22 * n, -0.119), ...amber, yaw: -0.439 * n })
      part(0, 0.049, 0.574, 0.348, { ...at(0, 0.128), ...pool, round: true })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.57 + 0.237 * k, 0.596 + 0.237 * k, 0.281, 0.157, { ...at(0, -0.164), ...glass })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0.478 + 0.202 * k, 0.506 + 0.202 * k, 0.244, 0.163, {
              ...at(0.22 * n, -0.112),
              ...glass,
              yaw: -0.439 * n,
            })
      if (!simple)
        for (const n of signs)
          part(0.034, 0.241, 0.032, 0.036, { ...at(0.134 * n, 0.094), ...clear, round: true })
      if (!simple)
        part(0.034, 0.387, 0.036, 0.036, {
          ...at(0.003, 0.139),
          ...pool,
          round: true,
          profile: flare(0.531),
        })
      if (!simple)
        part(0, 0.06, 0.436, 0.244, { ...at(0.012, 0.092), ...metal, round: true, ring: true })
      if (!simple) part(0, 0.635, 0.442, 0.215, { ...at(0, -0.219), ...lattice })
      return
    }

    case '0142.HK': {
      part(0.148, 1, 0.305, 0.448, { ...at(-0.028, -0.043), ...glass })
      part(0.148, 1, 0.459, 0.295, { ...at(-0.026, -0.045), ...glass })
      for (const n of signs)
        part(0, 0.228, 0.089, 0.097, { ...at(-0.027 + 0.166 * n, -0.136), ...stone })
      part(0, 0.275, 0.259, 0.215, { ...at(0.142, 0.158), ...lattice })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.601 + 0.243 * k, 0.636 + 0.243 * k, 0.482, 0.329, {
            ...at(-0.025, -0.043),
            ...metal,
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.601 + 0.243 * k, 0.636 + 0.243 * k, 0.335, 0.467, {
            ...at(-0.025, -0.043),
            ...metal,
          })
      if (!simple) part(0.154, 0.193, 0.518, 0.519, { ...at(-0.024, -0.044), ...metal, yaw: 0.784 })
      if (!simple) part(0, 0.072, 0.347, 0.184, { ...at(-0.057, 0.195), ...sand })
      return
    }

    case '1440.HK': {
      part(0, 0.845, 0.283, 0.322, { ...at(-0.066, -0.096), ...glass })
      part(0.829, 0.953, 0.486, 0.184, { ...at(-0.046, -0.046), ...ivory, yaw: 0.683 })
      part(0.943, 1, 0.485, 0.182, { ...at(-0.046, -0.046), ...metal, yaw: -0.686 })
      part(0, 0.282, 0.519, 0.304, { ...at(0.048, 0.13), ...lattice })
      part(0, 0.157, 0.217, 0.128, { ...at(0.065, 0.274), ...clear })
      if (!simple) part(0.846, 0.949, 0.191, 0.551, { ...at(-0.063, -0.071), ...amber })
      if (!simple) part(0, 0.52, 0.153, 0.232, { ...at(0.19, -0.104), ...blue })
      if (!simple)
        for (const n of signs)
          part(0.112, 0.189, 0.046, 0.127, { ...at(0.068 + 0.136 * n, 0.254), ...metal })
      return
    }

    case '1910.HK': {
      for (const n of signs) part(0.1, 0.788, 0.5, 0.251, { ...at(-0.016, 0.129 * n), ...blue })
      for (const n of signs)
        part(0.772, 0.978, 0.038, 0.04, { ...at(-0.016 + 0.106 * n, 0.032), ...metal })
      part(0.953, 1, 0.319, 0.074, { ...at(-0.013, 0.031), ...lattice })
      if (!simple)
        for (const n of signs)
          part(0.424 + 0.168 * n, 0.479 + 0.168 * n, 0.45, 0.044, {
            ...at(-0.024, 0.261),
            ...metal,
          })
      if (!simple)
        for (const n of signs)
          part(0.424 + 0.168 * n, 0.479 + 0.168 * n, 0.452, 0.038, {
            ...at(-0.024, -0.254),
            ...metal,
          })
      part(0, 0.751, 0.531, 0.058, { ...at(-0.026, -0.002), ...stone })
      if (!simple)
        for (const n of signs)
          part(0, 0.151, 0.108, 0.111, {
            ...at(-0.016 + 0.167 * n, 0.129),
            ...lattice,
            round: true,
          })
      if (!simple)
        for (const n of signs)
          part(0, 0.151, 0.11, 0.11, { ...at(-0.016 + 0.167 * n, -0.133), ...lattice, round: true })
      if (!simple) part(0.448, 0.521, 0.082, 0.181, { ...at(0.231, 0.023), ...sand })
      return
    }

    case '2276.HK': {
      part(0, 1, 0.181, 0.232, { ...at(-0.196, -0.082), ...{ ...stone, skin: s.rack } })
      part(0, 0.53, 0.348, 0.187, { ...at(0.122, -0.161), ...clear })
      part(0, 0.407, 0.166, 0.299, { ...at(0.225, 0.116), ...ivory })
      part(0, 0.245, 0.391, 0.341, { ...at(-0.079, 0.126), ...clear, round: true })
      part(0.201, 0.641, 0.073, 0.071, { ...at(-0.163, 0.043), ...stone })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.432 + 0.147 * k, 0.472 + 0.147 * k, 0.332, 0.303, {
            ...at(-0.074, 0.123),
            ...clear,
            round: true,
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.427 + 0.147 * k, 0.45 + 0.147 * k, 0.371, 0.346, {
            ...at(-0.074, 0.123),
            ...metal,
            round: true,
            ring: true,
          })
      if (!simple) part(0.224, 0.292, 0.346, 0.32, { ...at(-0.093, 0.116), ...metal })
      if (!simple) part(0.882, 0.937, 0.216, 0.246, { ...at(-0.18, -0.071), ...blue })
      return
    }

    case '1729.HK': {
      part(0, 1, 0.465, 0.243, { ...at(-0.057, -0.126), ...lattice })
      part(0, 0.227, 0.552, 0.224, { ...at(0.046, 0.172), ...stone })
      part(0.148, 0.891, 0.102, 0.109, { ...at(0.213, -0.103), ...blue })
      part(0.848, 0.917, 0.232, 0.105, { ...at(0.146, -0.109), ...blue })
      if (!simple) part(0.191, 0.246, 0.092, 0.351, { ...at(0.219, 0.035), ...blue })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.211, 0.738, 0.051, 0.053, {
            ...at(-0.047 + 0.143 * k, 0.164),
            ...metal,
            round: true,
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.72, 0.773, 0.056, 0.052, {
            ...at(-0.047 + 0.143 * k, 0.164),
            ...amber,
            round: true,
          })
      if (!simple) part(0.24, 0.396, 0.438, 0.165, { ...at(-0.046, 0.139), ...glass })
      return
    }

    case '9698.HK': {
      part(0, 0.841, 0.209, 0.298, { ...at(-0.175, -0.149), ...{ ...stone, skin: s.rack } })
      part(0, 1, 0.188, 0.288, { ...at(0.127, -0.148), ...{ ...stone, skin: s.rack } })
      for (const n of signs)
        part(0, 0.592, 0.209, 0.25, {
          ...at(-0.03 + 0.151 * n, 0.166),
          ...{ ...stone, skin: s.rack },
        })
      part(0.416, 0.532, 0.373, 0.217, { ...at(0.092, 0.032), ...{ ...metal, skin: s.truss } })
      if (!simple)
        for (const n of signs)
          part(0.581, 0.727, 0.134, 0.213, {
            ...at(-0.022 + 0.151 * n, 0.167),
            ...{ ...blue, skin: s.cooler },
          })
      if (!simple)
        part(0.821, 0.928, 0.151, 0.221, { ...at(-0.17, -0.146), ...{ ...blue, skin: s.cooler } })
      if (!simple) part(0.834, 0.902, 0.261, 0.267, { ...at(0.13, -0.128), ...blue })
      if (!simple) part(0, 0.187, 0.263, 0.499, { ...at(-0.018, -0.026), ...clear })
      if (!simple) part(0.419, 0.497, 0.105, 0.451, { ...at(0.239, 0.016), ...amber })
      return
    }

    case '2225.HK': {
      part(0, 1, 0.343, 0.283, { ...at(-0.04, -0.091), ...ivory, cap: s.clinic })
      part(0.253, 0.835, 0.149, 0.302, { ...at(0.203, 0.014), ...blue })
      part(0, 0.233, 0.211, 0.309, { ...at(-0.191, 0.086), ...metal })
      part(0.197, 0.841, 0.066, 0.08, { ...at(-0.211, 0.084), ...glass })
      if (!simple) part(0.792, 0.872, 0.372, 0.058, { ...at(-0.056, 0.095), ...metal })
      if (!simple) part(0.107, 0.195, 0.086, 0.207, { ...at(-0.214, 0.175), ...blue })
      if (!simple) part(0.116, 0.211, 0.103, 0.106, { ...at(-0.218, 0.277), ...clear, round: true })
      if (!simple) part(0.369, 0.719, 0.217, 0.166, { ...at(0.186, 0.125), ...glass })
      if (!simple) part(0.891, 0.939, 0.366, 0.367, { ...at(-0.044, -0.079), ...stone })
      return
    }

    case '2367.HK': {
      part(0, 0.902, 0.164, 0.17, { ...at(-0.179, 0.054), ...clear, round: true })
      part(0, 1, 0.168, 0.164, { ...at(0.16, 0.082), ...glass, round: true })
      part(0, 0.791, 0.183, 0.173, { ...at(0, -0.184), ...blue, round: true })
      part(0.497, 0.577, 0.438, 0.11, { ...at(0.005, 0.056), ...metal })
      if (!simple)
        for (const n of signs)
          part(0.391 + 0.236 * n, 0.471 + 0.236 * n, 0.317, 0.112, {
            ...at(-0.084, -0.066),
            ...ivory,
            yaw: 0.94,
          })
      if (!simple)
        for (const n of signs)
          part(0.49 + 0.224 * n, 0.57 + 0.224 * n, 0.351, 0.113, {
            ...at(0.083, -0.041),
            ...glass,
            yaw: -1.02,
          })
      if (!simple)
        for (const n of signs)
          part(0.49 + 0.24 * n, 0.571 + 0.24 * n, 0.444, 0.106, {
            ...at(0.004, 0.066),
            ...amber,
            yaw: 0.126 * n,
          })
      if (!simple)
        part(0.671, 0.739, 0.234, 0.221, { ...at(-0.002, -0.181), ...metal, round: true })
      return
    }

    case '0013.HK': {
      part(0, 0.507, 0.157, 0.158, { ...at(-0.089, 0.023), ...ivory, round: true })
      part(0.489, 1, 0.16, 0.159, {
        ...at(-0.089, 0.023),
        ...red,
        round: true,
        profile: taper(0.733),
      })
      part(0, 0.612, 0.187, 0.291, { ...at(-0.222, -0.111), ...clear })
      part(0, 0.524, 0.298, 0.198, { ...at(0.035, -0.168), ...ivory })
      part(0, 0.337, 0.203, 0.374, { ...at(0.178, 0.074), ...glass })
      if (!simple) part(0.432, 0.558, 0.188, 0.188, { ...at(-0.089, 0.021), ...metal, round: true })
      if (!simple) part(0.572, 0.667, 0.214, 0.309, { ...at(-0.216, -0.106), ...planted })
      if (!simple)
        part(0.499, 0.584, 0.192, 0.131, { ...at(0.091, -0.16), ...{ ...blue, skin: s.cooler } })
      if (!simple) part(0.296, 0.366, 0.172, 0.267, { ...at(0.221, 0.058), ...blue })
      return
    }

    case '0136.HK': {
      part(0, 1, 0.264, 0.331, { ...at(0.137, -0.11), ...lattice })
      part(0, 0.694, 0.153, 0.234, { ...at(-0.178, -0.076), ...metal })
      part(0.441, 0.547, 0.275, 0.312, { ...at(-0.179, 0.047), ...stone, round: true })
      part(0.693, 0.803, 0.208, 0.209, { ...at(-0.154, 0.088), ...metal, round: true })
      part(0, 0.288, 0.537, 0.093, { ...at(0.03, 0.219), ...ivory })
      if (!simple) part(0.491, 0.529, 0.371, 0.093, { ...at(-0.092, 0.108), ...lattice })
      if (!simple) part(0.231, 0.528, 0.093, 0.094, { ...at(0.081, 0.152), ...stone })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.486, 0.519, 0.047, 0.089, { ...at(-0.061 + 0.123 * k, 0.127), ...amber })
      if (!simple)
        part(0.538, 0.609, 0.123, 0.116, { ...at(-0.194, 0.045), ...lattice, round: true })
      if (!simple) part(0.788, 0.852, 0.092, 0.09, { ...at(-0.15, 0.093), ...lattice, round: true })
      if (!simple) part(0.053, 0.217, 0.411, 0.138, { ...at(0.035, 0.208), ...clear })
      return
    }

    case '1606.HK': {
      part(0, 1, 0.204, 0.454, { ...at(0, -0.043), ...clear })
      for (const n of signs)
        part(0.479, 0.583, 0.442, 0.159, { ...at(0.177 * n, 0.013), ...ivory, yaw: -0.449 * n })
      part(0, 0.182, 0.356, 0.266, { ...at(-0.019, 0.162), ...glass })
      if (!simple)
        for (const n of signs)
          part(0.368, 0.49, 0.122, 0.123, { ...at(0.24 * n, 0.045), ...metal, round: true })
      if (!simple)
        for (const n of signs)
          part(0.337, 0.39, 0.071, 0.071, { ...at(0.244 * n, 0.046), ...lattice, round: true })
      if (!simple) part(0.726, 0.954, 0.142, 0.31, { ...at(0, -0.189), ...metal })
      if (!simple) part(0.865, 0.936, 0.251, 0.277, { ...at(-0.004, -0.049), ...blue })
      return
    }

    case '6680.HK': {
      part(0, 0.267, 0.554, 0.292, { ...at(0, -0.011), ...lattice })
      for (const n of signs) part(0.22, 0.881, 0.197, 0.29, { ...at(0.179 * n, -0.011), ...metal })
      part(0.859, 1, 0.218, 0.327, { ...at(-0.179, -0.011), ...red })
      part(0.859, 1, 0.218, 0.327, { ...at(0.18, -0.011), ...blue })
      if (!simple)
        for (const n of signs)
          part(0.372, 0.457, 0.211, 0.327, { ...at(0.18 * n, -0.013), ...glass })
      if (!simple)
        for (const n of signs)
          part(0.754, 0.796, 0.219, 0.333, { ...at(0.183 * n, -0.011), ...amber })
      if (!simple) part(0, 0.108, 0.377, 0.143, { ...at(-0.031, 0.194), ...stone })
      if (!simple) part(0.044, 0.166, 0.126, 0.087, { ...at(0.012, 0.199), ...metal, round: true })
      return
    }

    case '2510.HK': {
      part(0, 1, 0.218, 0.264, { ...at(-0.19, -0.151), ...{ ...metal, skin: s.truss } })
      part(0, 0.856, 0.087, 0.122, { ...at(0.246, -0.067), ...metal })
      part(0.821, 0.899, 0.625, 0.084, { ...at(0.044, -0.092), ...{ ...metal, skin: s.truss } })
      part(0, 0.361, 0.279, 0.169, { ...at(0.146, 0.171), ...blue })
      part(0, 0.254, 0.266, 0.147, { ...at(-0.183, 0.196), ...red })
      part(0, 0.246, 0.297, 0.139, { ...at(-0.077, -0.021), ...glass })
      if (!simple) part(0.224, 0.409, 0.304, 0.134, { ...at(0.017, -0.018), ...sand })
      if (!simple) part(0.711, 0.848, 0.071, 0.381, { ...at(0.136, 0.037), ...metal })
      if (!simple) part(0.56, 0.743, 0.039, 0.066, { ...at(0.133, 0.193), ...lattice })
      if (!simple) part(0.528, 0.583, 0.227, 0.133, { ...at(0.142, 0.182), ...amber })
      if (!simple) part(0.322, 0.414, 0.254, 0.119, { ...at(0.157, 0.166), ...ivory })
      if (!simple)
        part(0, 0.055, 0.671, 0.306, { ...at(-0.021, -0.188), ...pool, exposedTop: true })
      return
    }

    case '2238.HK': {
      part(0, 1, 0.229, 0.369, { ...at(-0.189, -0.074), ...ivory, cap: s.solar })
      part(0, 0.659, 0.232, 0.331, { ...at(0.161, -0.068), ...{ ...stone, skin: s.rack } })
      part(0.319, 0.472, 0.448, 0.152, { ...at(-0.015, -0.004), ...clear })
      part(0, 0.143, 0.515, 0.224, { ...at(-0.017, 0.12), ...metal })
      if (!simple) part(0.128, 0.296, 0.398, 0.177, { ...at(-0.016, 0.182), ...blue })
      if (!simple)
        part(0.257, 0.379, 0.234, 0.143, { ...at(-0.016, 0.174), ...glass, profile: taper(0.589) })
      if (!simple)
        for (const n of signs)
          part(0.107, 0.194, 0.088, 0.077, { ...at(0.137 * n, 0.271), ...lattice, round: true })
      if (!simple)
        for (const n of signs)
          part(0.107, 0.194, 0.087, 0.078, { ...at(0.137 * n, 0.107), ...lattice, round: true })
      if (!simple)
        part(0.576, 0.718, 0.168, 0.201, { ...at(0.174, -0.028), ...{ ...blue, skin: s.cooler } })
      return
    }

    case '2356.HK': {
      part(0, 1, 0.472, 0.209, { ...at(0.001, -0.118), ...blue })
      for (const n of signs) part(0, 0.543, 0.095, 0.228, { ...at(0.217 * n, 0.066), ...metal })
      part(0, 0.339, 0.371, 0.376, { ...at(0.016, 0.093), ...stone, round: true })
      if (!simple)
        part(0.31, 0.423, 0.405, 0.414, { ...at(0.012, 0.091), ...metal, round: true, ring: true })
      if (!simple) part(0.351, 0.399, 0.264, 0.045, { ...at(0.015, 0.092), ...amber })
      if (!simple) part(0.351, 0.399, 0.047, 0.263, { ...at(0.015, 0.092), ...amber })
      if (!simple) part(0.319, 0.471, 0.073, 0.074, { ...at(0.013, 0.087), ...metal, round: true })
      if (!simple) part(0.799, 0.867, 0.508, 0.251, { ...at(0.004, -0.094), ...clear })
      if (!simple) part(0.915, 0.975, 0.512, 0.227, { ...at(0.001, -0.11), ...stone })
      return
    }

    case '9969.HK': {
      part(0, 1, 0.336, 0.19, { ...at(-0.133, -0.154), ...glass, cap: s.clinic })
      part(0, 0.714, 0.211, 0.273, { ...at(0.194, -0.092), ...ivory })
      for (const n of signs)
        part(0, 0.392, 0.209, 0.208, { ...at(-0.037 + 0.152 * n, 0.127), ...metal, round: true })
      part(0.517, 0.627, 0.494, 0.254, { ...at(0.012, 0.075), ...ivory, yaw: 0.227 })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.417 + 0.118 * k, 0.449 + 0.118 * k, 0.412, 0.032, {
            ...at(0.122, -0.076),
            ...metal,
          })
      if (!simple)
        for (const n of signs)
          part(0.376, 0.449, 0.223, 0.22, {
            ...at(-0.037 + 0.152 * n, 0.127),
            ...blue,
            round: true,
            profile: taper(0.511),
          })
      if (!simple)
        part(0.383, 0.561, 0.04, 0.069, { ...at(-0.173, 0.048), ...{ ...metal, skin: s.truss } })
      if (!simple)
        part(0, 0.568, 0.046, 0.051, { ...at(0.172, 0.09), ...{ ...metal, skin: s.truss } })
      return
    }

    case '1579.HK': {
      part(0, 1, 0.451, 0.269, { ...at(-0.058, -0.14), ...{ ...stone, skin: s.rack } })
      part(0, 0.196, 0.609, 0.161, { ...at(0, 0.132), ...red })
      for (const k of [-1, 0, 1])
        part(0.167, 0.516, 0.164, 0.186, {
          ...at(0.182 * k, 0.119),
          ...sand,
          round: true,
          profile: flare(0.346),
        })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.508, 0.554, 0.179, 0.199, {
            ...at(0.182 * k, 0.119),
            ...metal,
            round: true,
            ring: true,
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.54, 0.627, 0.048, 0.202, { ...at(0.182 * k, 0.057), ...metal })
      if (!simple) part(0, 0.647, 0.181, 0.247, { ...at(0.219, -0.082), ...ivory })
      if (!simple) part(0.76, 0.838, 0.37, 0.274, { ...at(-0.084, -0.116), ...red })
      return
    }

    case '2315.HK': {
      part(0, 0.648, 0.196, 0.252, { ...at(0.013, 0.035), ...lattice })
      for (const n of signs)
        part(0.577, 0.757, 0.304, 0.117, { ...at(0.197 * n, 0.046), ...clear, yaw: -0.551 * n })
      for (const n of signs) part(0.723, 1, 0.167, 0.219, { ...at(0.236 * n, 0.094), ...ivory })
      part(0, 0.313, 0.401, 0.314, { ...at(0.044, -0.093), ...glass })
      if (!simple)
        for (const n of signs)
          part(0.851, 0.932, 0.194, 0.231, { ...at(0.241 * n, 0.104), ...blue })
      if (!simple) part(0.289, 0.397, 0.228, 0.277, { ...at(0.015, 0.042), ...metal })
      if (!simple)
        part(0.191, 0.35, 0.194, 0.283, { ...at(0.011, -0.155), ...{ ...blue, skin: s.cooler } })
      return
    }

    case '3931.HK': {
      part(0, 0.117, 0.655, 0.437, { ...at(0, 0.016), ...blue })
      for (const k of [-1, 0, 1])
        part(0.09, 0.845, 0.155, 0.322, { ...at(0.199 * k, 0.023), ...metal })
      part(0.818, 1, 0.067, 0.092, { ...at(-0.199, 0.109), ...red })
      part(0.818, 1, 0.067, 0.092, { ...at(0.198, -0.071), ...lattice })
      if (!simple)
        for (const n of signs) part(0.823, 0.915, 0.074, 0.088, { ...at(0, 0.12 * n), ...amber })
      if (!simple) part(0.825, 0.937, 0.076, 0.074, { ...at(0.199, 0.116), ...red })
      if (!simple) part(0.837, 0.966, 0.076, 0.084, { ...at(-0.199, -0.094), ...lattice })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.615, 0.666, 0.173, 0.344, { ...at(0.201 * k, 0.021), ...clear })
      if (!simple) part(0.059, 0.198, 0.666, 0.084, { ...at(0, 0.21), ...stone })
      return
    }

    case '2689.HK': {
      part(0, 1, 0.288, 0.224, { ...at(0.097, -0.135), ...{ ...stone, skin: s.rack } })
      part(0, 0.756, 0.163, 0.179, { ...at(-0.137, -0.096), ...{ ...metal, skin: s.truss } })
      for (const n of signs)
        part(0, 0.367, 0.269, 0.269, { ...at(0.151 * n, 0.124), ...sand, round: true })
      part(0.113, 0.742, 0.277, 0.036, { ...at(-0.057, 0.001), ...ivory })
      if (!simple)
        for (const n of signs)
          part(0.354, 0.418, 0.285, 0.286, {
            ...at(0.151 * n, 0.124),
            ...metal,
            round: true,
            ring: true,
          })
      if (!simple)
        for (const n of signs)
          part(0.36, 0.453, 0.102, 0.099, { ...at(0.151 * n, 0.124), ...stone, round: true })
      if (!simple)
        for (const n of signs)
          part(0.489 + 0.189 * n, 0.561 + 0.189 * n, 0.329, 0.104, {
            ...at(-0.065, 0.006),
            ...metal,
          })
      if (!simple) part(0.798, 0.878, 0.328, 0.252, { ...at(0.108, -0.13), ...blue })
      return
    }

    case '2525.HK': {
      part(0, 0.679, 0.382, 0.358, { ...at(-0.073, -0.071), ...metal, round: true })
      part(0.665, 0.914, 0.412, 0.403, { ...at(-0.073, -0.071), ...lattice, round: true })
      part(0.898, 1, 0.389, 0.38, {
        ...at(-0.073, -0.071),
        ...ivory,
        round: true,
        profile: taper(0.672),
      })
      for (const k of [-1, 0, 1])
        part(0, 0.143, 0.078, 0.367, { ...at(0.041 + 0.178 * k, 0.176), ...glass, yaw: 0.476 * k })
      if (!simple)
        part(0.655, 0.713, 0.445, 0.431, {
          ...at(-0.073, -0.071),
          ...pool,
          round: true,
          ring: true,
        })
      if (!simple)
        part(0.836, 0.882, 0.427, 0.423, {
          ...at(-0.073, -0.071),
          ...metal,
          round: true,
          ring: true,
        })
      if (!simple)
        part(0, 0.539, 0.265, 0.186, { ...at(0.17, -0.134), ...{ ...stone, skin: s.rack } })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.133, 0.167, 0.035, 0.332, {
            ...at(0.042 + 0.178 * k, 0.169),
            ...amber,
            yaw: 0.476 * k,
          })
      return
    }
    default:
      plan satisfies never
  }
}
