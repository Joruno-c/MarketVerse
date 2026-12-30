import type { CobaltStudiesPlan } from './cobaltSites'
import type { SiteParts } from './siteParts'
export function cobaltShape(plan: CobaltStudiesPlan, model: SiteParts) {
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
    case '000933.SZ': {
      part(0, 0.672, 0.486, 0.19, { ...at(-0.156, -0.133), ...{ ...stone, skin: s.rack } })
      part(0, 1, 0.137, 0.199, { ...at(-0.316, 0.034), ...stone, cap: s.vent })
      part(0, 0.396, 0.26, 0.26, { ...at(0.229, 0.163), ...metal, round: true })
      part(0.359, 0.42, 0.573, 0.048, { ...at(0.026, 0.074), ...amber, yaw: -0.496 })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.27, 0.071, 0.06, { ...at(-0.043 + 0.121 * k, -0.033), ...glass })
      if (!simple)
        part(0.394, 0.476, 0.218, 0.218, {
          ...at(0.219, 0.161),
          ...stone,
          round: true,
          profile: taper(0.36),
        })
      if (!simple) part(0, 0.476, 0.196, 0.191, { ...at(0.162, -0.166), ...lattice })
      if (!simple)
        part(0, 0.403, 0.027, 0.049, { ...at(-0.108, 0.023), ...{ ...metal, skin: s.truss } })
      return
    }

    case '300979.SZ': {
      part(0, 1, 0.231, 0.278, { ...at(-0.157, -0.104), ...glass })
      part(0, 0.772, 0.226, 0.275, { ...at(0.147, -0.114), ...ivory })
      for (const n of signs)
        part(0, 0.241, 0.259, 0.545, { ...at(0.15 * n, 0.028), ...ivory, round: true })
      part(0.663, 0.746, 0.266, 0.158, { ...at(-0.006, -0.096), ...red })
      if (!simple)
        for (const n of signs)
          part(0.228, 0.329, 0.227, 0.433, { ...at(0.156 * n, 0.045), ...blue, round: true })
      if (!simple)
        for (const n of signs) part(0.31, 0.398, 0.272, 0.29, { ...at(0.156 * n, -0.082), ...sand })
      if (!simple)
        for (const n of signs)
          part(0.453, 0.482, 0.501, 0.042, { ...at(0, 0.086), ...ivory, yaw: 0.257 * n })
      if (!simple)
        for (const n of signs)
          part(0.551, 0.576, 0.47, 0.041, { ...at(0, 0.092), ...amber, yaw: -0.258 * n })
      return
    }

    case '002064.SZ': {
      part(0, 1, 0.486, 0.218, { ...at(-0.08, -0.164), ...clear, cap: s.edge })
      for (const n of signs)
        part(0, 0.678, 0.182, 0.181, { ...at(0.168 * n, 0.146), ...sand, round: true })
      for (const n of signs)
        part(0.661, 0.711, 0.284, 0.28, { ...at(0.168 * n, 0.146), ...metal, round: true })
      if (!simple)
        for (const n of signs)
          part(0, 0.102, 0.273, 0.273, { ...at(0.168 * n, 0.146), ...metal, round: true })
      if (!simple)
        for (const n of signs)
          part(0.69, 0.792, 0.089, 0.089, { ...at(0.168 * n, 0.146), ...stone, round: true })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.309, 0.919, 0.018, 0.028, { ...at(-0.048 + 0.079 * k, -0.049), ...metal })
      if (!simple) part(0.906, 0.937, 0.311, 0.053, { ...at(-0.023, -0.052), ...ivory })
      return
    }

    case '688777.SH': {
      part(0, 1, 0.404, 0.321, { ...at(-0.117, -0.087), ...lattice })
      part(0, 0.461, 0.263, 0.427, { ...at(0.203, 0.067), ...{ ...stone, skin: s.rack } })
      part(0.619, 0.915, 0.25, 0.271, { ...at(-0.244, 0.092), ...clear })
      part(0, 0.19, 0.545, 0.128, { ...at(-0.124, 0.219), ...stone })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.168, 0.362, 0.135, 0.063, {
            ...at(-0.118 + 0.159 * k, 0.212),
            ...blue,
            yaw: -0.19 * k,
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.306, 0.32, 0.108, 0.046, { ...at(-0.118 + 0.159 * k, 0.24), ...pool })
      if (!simple)
        part(0.431, 0.519, 0.195, 0.135, { ...at(0.217, 0.012), ...{ ...blue, skin: s.cooler } })
      if (!simple) part(0.895, 0.932, 0.303, 0.271, { ...at(-0.244, 0.113), ...metal })
      return
    }

    case '300832.SZ': {
      part(0, 1, 0.453, 0.272, { ...at(-0.082, -0.145), ...ivory, cap: s.clinic })
      part(0.556, 0.749, 0.348, 0.173, { ...at(-0.023, -0.032), ...blue })
      part(0, 0.191, 0.389, 0.371, { ...at(-0.144, 0.155), ...clear, round: true, ring: true })
      part(0, 0.166, 0.226, 0.571, { ...at(0.207, 0.044), ...glass })
      if (!simple) part(0, 0.148, 0.25, 0.252, { ...at(-0.14, 0.153), ...metal, round: true })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.144, 0.332, 0.131, 0.133, { ...at(0.211, 0.053 + 0.165 * k), ...ivory })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.327, 0.382, 0.152, 0.151, { ...at(0.211, 0.053 + 0.165 * k), ...pool })
      if (!simple) part(0.588, 0.63, 0.243, 0.071, { ...at(-0.031, 0.032), ...clear })
      return
    }

    case '688432.SH': {
      part(0, 1, 0.288, 0.285, { ...at(-0.132, -0.151), ...lattice, round: true })
      part(0, 0.604, 0.19, 0.26, { ...at(0.086, -0.128), ...clear })
      part(0, 0.427, 0.167, 0.225, { ...at(-0.044, 0.064), ...metal })
      part(0, 0.123, 0.398, 0.247, { ...at(0.123, 0.174), ...pool, exposedTop: true })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.337 + 0.113 * k, 0.38 + 0.113 * k, 0.371, 0.381, {
            ...at(-0.031 - 0.057 * k, 0.09 - 0.04 * k),
            ...blue,
            round: true,
          })
      if (!simple)
        part(0.877, 0.925, 0.329, 0.326, { ...at(-0.129, -0.147), ...metal, round: true })
      if (!simple)
        part(0, 0.173, 0.462, 0.329, { ...at(0.121, 0.195), ...metal, round: true, ring: true })
      return
    }

    case '300223.SZ': {
      part(0, 0.196, 0.652, 0.592, { ...at(0, 0), ...blue })
      part(0.173, 1, 0.327, 0.329, { ...at(0, -0.031), ...{ ...glass, skin: 6 }, cap: s.chip })
      for (const n of signs)
        part(0.186, 0.491, 0.137, 0.269, { ...at(0.228 * n, 0.117), ...lattice })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0.052, 0.112, 0.133, 0.061, { ...at(0.327 * n, 0.139 * k), ...amber })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.07, 0.117, 0.05, 0.149, { ...at(0.123 * k, 0.284), ...amber })
      if (!simple) part(0.752, 0.814, 0.363, 0.367, { ...at(0, -0.028), ...metal })
      return
    }

    case '002532.SZ': {
      part(0, 0.625, 0.517, 0.251, {
        ...at(0.082, -0.175),
        ...{ ...stone, skin: s.rack },
        cap: s.solar,
      })
      part(0, 1, 0.178, 0.257, { ...at(-0.239, -0.066), ...stone })
      part(0.069, 0.935, 0.211, 0.072, { ...at(-0.189, 0.055), ...metal })
      part(0.077, 0.128, 0.576, 0.226, { ...at(0.063, 0.14), ...metal })
      if (!simple)
        for (const n of signs)
          part(0, 0.238, 0.142, 0.141, { ...at(0.076 + 0.124 * n, 0.144), ...stone, round: true })
      if (!simple)
        for (const n of signs)
          part(0.212, 0.293, 0.172, 0.174, {
            ...at(0.076 + 0.124 * n, 0.144),
            ...metal,
            round: true,
          })
      if (!simple) part(0.274, 0.328, 0.427, 0.135, { ...at(0.093, 0.146), ...ivory })
      if (!simple) part(0.27, 0.317, 0.13, 0.135, { ...at(-0.164, 0.135), ...metal })
      if (!simple) part(0.374, 0.438, 0.232, 0.263, { ...at(0.274, -0.148), ...blue })
      return
    }

    case '002850.SZ': {
      for (const n of signs)
        part(0, 1, 0.127, 0.293, { ...at(0.23 * n, -0.015), ...{ ...metal, skin: s.truss } })
      part(0.733, 0.894, 0.617, 0.273, { ...at(0, -0.024), ...metal })
      part(0.478, 0.754, 0.201, 0.222, { ...at(0, 0.032), ...{ ...stone, skin: s.rack } })
      part(0, 0.23, 0.656, 0.216, { ...at(0, 0.185), ...glass })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.222, 0.257, 0.166, 0.117, { ...at(0.196 * k, 0.22), ...ivory })
      if (!simple) part(0.447, 0.506, 0.287, 0.223, { ...at(0, 0.031), ...blue })
      if (!simple)
        for (const n of signs)
          part(0.319, 0.411, 0.163, 0.146, { ...at(0.229 * n, 0.093), ...amber })
      return
    }

    case '002428.SZ': {
      part(0, 0.58, 0.498, 0.267, { ...at(0.047, -0.102), ...stone })
      part(0.505, 1, 0.105, 0.128, { ...at(0.193, -0.169), ...{ ...metal, skin: s.truss } })
      part(0, 0.125, 0.619, 0.348, { ...at(-0.043, 0.139), ...sand })
      part(0.101, 0.794, 0.198, 0.179, {
        ...at(-0.205, 0.097),
        ...blue,
        yaw: -0.451,
        profile: taper(0.372, 0.596),
      })
      part(0.107, 0.659, 0.146, 0.207, {
        ...at(0.054, 0.102),
        ...glass,
        yaw: 0.163,
        profile: taper(0.47),
      })
      part(0.105, 0.447, 0.171, 0.152, {
        ...at(0.173, 0.218),
        ...lattice,
        yaw: 0.68,
        profile: taper(0.288),
      })
      if (!simple) part(0.882, 0.964, 0.236, 0.23, { ...at(0.187, -0.182), ...red })
      if (!simple)
        part(0.423, 0.641, 0.253, 0.202, { ...at(-0.076, -0.023), ...{ ...metal, skin: s.truss } })
      if (!simple)
        part(0.113, 0.383, 0.177, 0.124, {
          ...at(-0.144, 0.242),
          ...metal,
          yaw: -0.39,
          profile: taper(0.395),
        })
      return
    }

    case '688781.SH': {
      part(0, 1, 0.521, 0.229, { ...at(-0.005, -0.092), ...{ ...glass, skin: 6 } })
      part(0.394, 0.887, 0.473, 0.081, { ...at(-0.002, 0.042), ...lattice })
      part(0, 0.146, 0.538, 0.252, { ...at(0, 0.181), ...clear })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.653 + 0.142 * k, 0.766 + 0.142 * k, 0.099, 0.057, { ...at(-0.126, 0.093), ...red })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.611 + 0.14 * k, 0.721 + 0.14 * k, 0.102, 0.056, {
            ...at(-0.004, 0.093),
            ...planted,
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.559 + 0.14 * k, 0.683 + 0.14 * k, 0.093, 0.055, { ...at(0.116, 0.095), ...blue })
      if (!simple) part(0.124, 0.213, 0.282, 0.271, { ...at(0.054, 0.184), ...metal, round: true })
      if (!simple) part(0.191, 0.23, 0.318, 0.304, { ...at(0.054, 0.181), ...clear })
      return
    }

    case '600901.SH': {
      part(0, 1, 0.124, 0.354, { ...at(-0.179, -0.154), ...ivory })
      part(0, 0.888, 0.123, 0.427, { ...at(0.016, -0.015), ...clear })
      part(0, 0.741, 0.125, 0.422, { ...at(0.206, 0.078), ...ivory })
      part(0.241, 0.697, 0.59, 0.12, { ...at(-0.014, -0.11), ...metal })
      part(0.476, 0.731, 0.214, 0.26, { ...at(0.174, 0.216), ...glass, yaw: 0.381 })
      if (!simple) part(0, 0.186, 0.526, 0.342, { ...at(0.026, 0.135), ...lattice })
      if (!simple) part(0.753, 0.825, 0.175, 0.376, { ...at(-0.157, -0.152), ...amber })
      if (!simple)
        for (const n of signs)
          part(0.312, 0.446, 0.179, 0.26, { ...at(0.013 + n * 0.187, -0.147), ...stone })
      return
    }

    case '688322.SH': {
      part(0, 1, 0.362, 0.243, { ...at(-0.057, -0.146), ...clear })
      part(0.511, 0.678, 0.628, 0.246, { ...at(0.014, -0.001), ...metal })
      for (const n of signs)
        part(0.573, 0.737, 0.187, 0.219, { ...at(0.219 * n, 0.072), ...blue, round: true })
      if (!simple)
        for (const n of signs)
          part(0.731, 0.764, 0.215, 0.23, {
            ...at(0.219 * n, 0.079),
            ...metal,
            round: true,
            ring: true,
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.223 - 0.051 * k, 0.473, 0.11, { ...at(-0.013, 0.161 + 0.093 * k), ...stone })
      if (!simple) part(0, 0.523, 0.126, 0.186, { ...at(0.193, -0.171), ...lattice })
      if (!simple) part(0.858, 0.921, 0.304, 0.119, { ...at(-0.101, -0.041), ...pool })
      return
    }

    case '000703.SZ': {
      part(0, 1, 0.116, 0.121, {
        ...at(-0.181, -0.061),
        ...{ ...stone, skin: s.rack },
        round: true,
      })
      part(0, 0.863, 0.109, 0.112, { ...at(0.121, -0.193), ...metal, round: true })
      for (const n of signs)
        part(0, 0.289, 0.233, 0.233, { ...at(0.168 * n, 0.191), ...ivory, round: true })
      part(0, 0.185, 0.55, 0.318, { ...at(-0.019, 0.038), ...{ ...metal, skin: s.truss } })
      if (!simple)
        for (const n of signs)
          part(0.242, 0.31, 0.247, 0.251, {
            ...at(0.165 * n, 0.187),
            ...metal,
            round: true,
            ring: true,
          })
      if (!simple) part(0.308, 0.341, 0.612, 0.064, { ...at(0.016, 0.036), ...amber, yaw: -0.741 })
      if (!simple) part(0.371, 0.405, 0.667, 0.067, { ...at(-0.013, -0.016), ...metal, yaw: 0.637 })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.704 + 0.196 * k, 0.749 + 0.196 * k, 0.153, 0.158, {
            ...at(-0.183, -0.059),
            ...metal,
            round: true,
          })
      if (!simple) part(0.787, 0.846, 0.145, 0.141, { ...at(0.119, -0.193), ...ivory })
      return
    }

    case '688775.SH': {
      part(0, 1, 0.364, 0.253, { ...at(0, -0.065), ...blue })
      for (const n of signs)
        part(0.597, 0.85, 0.26, 0.173, { ...at(0, -0.065 + 0.161 * n), ...lattice, round: true })
      part(0, 0.245, 0.487, 0.179, { ...at(0.085, 0.167), ...clear })
      if (!simple)
        for (const n of signs)
          part(0.563, 0.621, 0.306, 0.207, {
            ...at(0.002, -0.059 + 0.152 * n),
            ...metal,
            round: true,
          })
      if (!simple)
        for (const n of signs)
          part(0.83, 0.889, 0.306, 0.197, {
            ...at(0.002, -0.059 + 0.152 * n),
            ...metal,
            round: true,
          })
      if (!simple)
        for (const n of signs)
          part(0.593, 0.879, 0.047, 0.424, { ...at(0.003 + 0.133 * n, -0.063), ...metal })
      if (!simple) part(0.074, 0.22, 0.357, 0.081, { ...at(0.091, 0.235), ...glass })
      if (!simple) part(0.933, 0.983, 0.231, 0.268, { ...at(-0.092, -0.087), ...red })
      return
    }

    case '000831.SZ': {
      part(0, 1, 0.307, 0.344, { ...at(-0.173, -0.117), ...glass, cap: s.edge })
      part(0, 0.686, 0.246, 0.286, { ...at(0.141, -0.117), ...stone })
      for (const k of [-1, 0, 1])
        part(0, 0.311 + 0.099 * k, 0.171, 0.209, {
          ...at(0.011 + 0.19 * k, 0.148),
          ...ivory,
          round: true,
        })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.299 + 0.099 * k, 0.345 + 0.099 * k, 0.183, 0.216, {
            ...at(0.012 + 0.189 * k, 0.148),
            ...metal,
            round: true,
            ring: true,
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.317 + 0.102 * k, 0.492, 0.039, 0.042, { ...at(0.004 + 0.188 * k, 0.15), ...amber })
      if (!simple) part(0.473, 0.519, 0.528, 0.038, { ...at(0.011, 0.148), ...amber })
      if (!simple) part(0.464, 0.518, 0.04, 0.293, { ...at(0.196, 0.017), ...amber })
      return
    }

    case '300475.SZ': {
      part(0, 0.154, 0.59, 0.553, { ...at(0, 0.018), ...metal })
      part(0.143, 1, 0.481, 0.083, { ...at(0, -0.162), ...{ ...glass, skin: 6 } })
      part(0.142, 0.837, 0.483, 0.096, { ...at(0.012, 0.017), ...glass })
      part(0.141, 0.681, 0.482, 0.091, { ...at(0.029, 0.197), ...{ ...glass, skin: 6 } })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.14, 0.252, 0.055, 0.036, { ...at(0.031 + 0.117 * k, 0.241), ...amber })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.38, 0.562, 0.109, 0.045, { ...at(0.025 + 0.15 * k, 0.246), ...lattice })
      if (!simple)
        for (const n of signs)
          part(0.119, 0.196, 0.059, 0.634, { ...at(0.252 * n, 0.001), ...blue })
      return
    }

    case '600968.SH': {
      part(0, 0.159, 0.74, 0.31, { ...at(0.002, -0.014), ...red, profile: flare(0.67) })
      part(0.143, 0.72, 0.224, 0.271, { ...at(-0.201, -0.027), ...ivory })
      part(0.145, 1, 0.114, 0.115, { ...at(0.259, -0.066), ...{ ...metal, skin: s.truss } })
      part(0.156, 0.414, 0.233, 0.181, { ...at(0.038, 0.019), ...{ ...stone, skin: s.rack } })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.416 + 0.169 * k, 0.455 + 0.169 * k, 0.271, 0.319, {
            ...at(-0.201, -0.014),
            ...metal,
          })
      if (!simple) part(0.831, 0.888, 0.192, 0.187, { ...at(0.259, -0.066), ...amber })
      if (!simple) part(0.432, 0.468, 0.314, 0.058, { ...at(0.142, -0.024), ...sand })
      if (!simple)
        for (const n of signs)
          part(0.129, 0.201, 0.389, 0.053, { ...at(0.065, 0.164 * n - 0.016), ...rail })
      if (!simple) part(0, 0.045, 0.811, 0.519, { ...at(0.006, 0.022), ...pool, exposedTop: true })
      return
    }

    case '000999.SZ': {
      part(0, 1, 0.383, 0.229, { ...at(-0.126, -0.173), ...ivory, cap: s.clinic })
      part(0, 0.732, 0.225, 0.386, { ...at(0.172, -0.092), ...ivory })
      part(0, 0.351, 0.164, 0.162, { ...at(0.234, 0.184), ...metal, round: true })
      part(0, 0.497, 0.193, 0.357, { ...at(-0.232, 0.099), ...clear })
      if (!simple) part(0.871, 0.942, 0.422, 0.267, { ...at(-0.126, -0.165), ...pool })
      if (!simple) part(0.704, 0.77, 0.258, 0.407, { ...at(0.172, -0.092), ...pool })
      if (!simple) part(0.468, 0.523, 0.229, 0.393, { ...at(-0.234, 0.113), ...pool })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.071, 0.23, 0.084, { ...at(-0.001, 0.146 + 0.097 * k), ...planted })
      if (!simple)
        part(0.302, 0.374, 0.18, 0.18, { ...at(0.235, 0.183), ...metal, round: true, ring: true })
      return
    }

    case '601456.SH': {
      part(0, 0.814, 0.182, 0.377, { ...at(-0.211, -0.064), ...clear })
      part(0, 0.929, 0.221, 0.314, { ...at(0.188, -0.102), ...lattice })
      part(0, 1, 0.196, 0.261, { ...at(-0.013, -0.036), ...amber })
      part(0, 0.172, 0.567, 0.214, { ...at(0.014, 0.171), ...glass, yaw: 0.093 })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.407 + 0.21 * k, 0.433 + 0.21 * k, 0.226, 0.425, {
            ...at(-0.214, -0.062),
            ...metal,
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.487 + 0.237 * k, 0.519 + 0.237 * k, 0.263, 0.373, {
            ...at(0.181, -0.098),
            ...ivory,
          })
      if (!simple) part(0.31, 0.789, 0.089, 0.087, { ...at(-0.015, 0.116), ...glass })
      if (!simple)
        part(0.159, 0.202, 0.641, 0.165, {
          ...at(0.042, 0.221),
          ...ivory,
          yaw: 0.12,
          profile: taper(0.869),
        })
      return
    }

    case '300757.SZ': {
      part(0, 0.762, 0.231, 0.379, { ...at(-0.201, -0.075), ...{ ...stone, skin: s.rack } })
      part(0.631, 1, 0.086, 0.134, { ...at(-0.243, -0.18), ...{ ...metal, skin: s.truss } })
      part(0.692, 0.784, 0.643, 0.118, { ...at(0.042, -0.044), ...metal })
      part(0.46, 0.739, 0.084, 0.106, { ...at(0.242, -0.042), ...amber })
      for (const n of signs)
        part(0, 0.307, 0.354, 0.115, {
          ...at(0.107, 0.061 + n * 0.163),
          ...{ ...stone, skin: s.rack },
        })
      if (!simple) part(0.453, 0.497, 0.217, 0.114, { ...at(0.238, -0.042), ...stone })
      if (!simple)
        for (const n of signs)
          part(0.365, 0.477, 0.046, 0.105, { ...at(0.235 + n * 0.091, -0.04), ...metal })
      if (!simple)
        for (const n of signs)
          part(0.24, 0.29, 0.397, 0.128, { ...at(0.091, 0.061 + n * 0.166), ...blue })
      if (!simple) part(0, 0.317, 0.174, 0.201, { ...at(-0.231, 0.201), ...glass })
      return
    }

    case '001391.SZ': {
      part(0, 1, 0.347, 0.287, { ...at(-0.138, -0.148), ...clear })
      part(0.368, 0.439, 0.656, 0.293, { ...at(0.009, 0.149), ...metal })
      for (const n of signs) part(0, 0.384, 0.051, 0.067, { ...at(0.274 * n, 0.116), ...stone })
      part(0, 0.691, 0.095, 0.241, {
        ...at(0.236, -0.157),
        ...blue,
        yaw: -0.253,
        profile: taper(0.577, 0.431),
      })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.211, 0.151, 0.14, { ...at(0.183 * k, 0.225), ...lattice })
      if (!simple) part(0.012, 0.044, 0.625, 0.18, { ...at(-0.004, 0.213), ...ivory })
      if (!simple) part(0.331, 0.391, 0.128, 0.221, { ...at(0.231, -0.157), ...red, yaw: -0.25 })
      if (!simple) part(0.693, 0.741, 0.157, 0.195, { ...at(0.036, -0.093), ...lattice })
      return
    }

    case '002032.SZ': {
      part(0, 1, 0.481, 0.158, { ...at(-0.077, -0.182), ...{ ...stone, skin: s.rack } })
      part(0, 0.366, 0.461, 0.453, {
        ...at(0.039, 0.111),
        ...stone,
        round: true,
        profile: flare(0.77),
      })
      part(0.357, 0.476, 0.485, 0.481, {
        ...at(0.039, 0.111),
        ...metal,
        round: true,
        profile: taper(0.69),
      })
      part(0.273, 0.347, 0.077, 0.301, { ...at(-0.102, -0.062), ...lattice, yaw: 0.58 })
      if (!simple)
        for (const n of signs)
          part(0.241, 0.316, 0.127, 0.122, { ...at(0.039 + 0.245 * n, 0.101), ...lattice })
      if (!simple) part(0.451, 0.534, 0.122, 0.123, { ...at(0.04, 0.106), ...blue, round: true })
      if (!simple)
        part(0.328, 0.374, 0.499, 0.489, { ...at(0.039, 0.11), ...metal, round: true, ring: true })
      if (!simple) part(0.871, 0.941, 0.499, 0.194, { ...at(-0.075, -0.181), ...blue })
      return
    }

    case '600177.SH': {
      part(0, 1, 0.441, 0.277, { ...at(0.02, -0.056), ...blue })
      for (const n of signs)
        part(0.51, 0.968, 0.156, 0.177, {
          ...at(0.018 + n * 0.115, 0.083),
          ...ivory,
          yaw: -0.524 * n,
          profile: taper(0.473, 0.88),
        })
      part(0, 0.213, 0.551, 0.238, { ...at(-0.027, 0.166), ...glass })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.376 + 0.093 * k, 0.426 + 0.093 * k, 0.049, 0.077, {
            ...at(0.017, 0.102),
            ...amber,
            round: true,
          })
      if (!simple) part(0, 0.682, 0.213, 0.301, { ...at(-0.171, -0.115), ...lattice })
      if (!simple) part(0.175, 0.224, 0.61, 0.192, { ...at(0.029, 0.228), ...metal })
      if (!simple) part(0.296, 0.365, 0.116, 0.061, { ...at(0.133, 0.083), ...ivory })
      return
    }

    case '002837.SZ': {
      part(0, 1, 0.215, 0.347, { ...at(-0.189, -0.061), ...{ ...blue, skin: s.cooler } })
      part(0, 0.661, 0.285, 0.211, { ...at(0.171, -0.144), ...lattice })
      part(0, 0.129, 0.574, 0.144, { ...at(0.015, 0.193), ...metal })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.107, 0.489, 0.097, 0.183, {
            ...at(0.024 + 0.162 * k, 0.189),
            ...{ ...blue, skin: s.cooler },
          })
      if (!simple) part(0.462, 0.523, 0.481, 0.046, { ...at(0.015, 0.189), ...pool })
      if (!simple) part(0.468, 0.521, 0.054, 0.281, { ...at(-0.215, 0.07), ...pool })
      if (!simple) part(0.171, 0.226, 0.048, 0.286, { ...at(0.211, 0.056), ...blue })
      if (!simple) part(0.758, 0.821, 0.259, 0.378, { ...at(-0.185, -0.045), ...metal })
      if (!simple) part(0.538, 0.638, 0.227, 0.166, { ...at(0.17, -0.075), ...glass })
      return
    }
    default:
      plan satisfies never
  }
}
