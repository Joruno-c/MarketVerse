import type { QuaysStudiesPlan } from './quaysSites'
import type { SiteParts } from './siteParts'
export function quaysShape(plan: QuaysStudiesPlan, model: SiteParts) {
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
    case '2723.HK': {
      part(0, 1, 0.361, 0.279, { ...at(-0.058, -0.103), ...lattice })
      part(0.638, 0.882, 0.292, 0.098, { ...at(-0.154, 0.031), ...glass })
      part(0.421, 0.696, 0.339, 0.122, { ...at(0.061, 0.077), ...blue })
      part(0.178, 0.482, 0.361, 0.157, { ...at(-0.058, 0.133), ...clear })
      part(0, 0.579, 0.121, 0.312, { ...at(0.19, 0.042), ...metal })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.231 + 0.104 * k, 0.312 + 0.104 * k, 0.072, 0.061, {
            ...at(0.227, 0.211),
            ...amber,
          })
      if (!simple) part(0, 0.219, 0.502, 0.282, { ...at(-0.012, 0.109), ...stone })
      if (!simple) part(0.836, 0.919, 0.421, 0.26, { ...at(-0.04, -0.124), ...ivory })
      return
    }

    case '1551.HK': {
      part(0, 1, 0.159, 0.171, { ...at(0, -0.037), ...clear })
      part(0, 0.197, 0.522, 0.231, { ...at(0.013, 0.143), ...glass })
      part(0, 0.553, 0.113, 0.216, { ...at(-0.152, -0.114), ...stone })
      for (const n of signs)
        part(0.554 + 0.068 * n, 0.721 + 0.068 * n, 0.191, 0.161, {
          ...at(0.132 * n, -0.013),
          ...sand,
          yaw: 0.334 * n,
          profile: taper(0.748),
        })
      if (!simple)
        for (const n of signs)
          part(0.324 + 0.061 * n, 0.493 + 0.061 * n, 0.212, 0.184, {
            ...at(0.132 * n, -0.014),
            ...amber,
            yaw: -0.31 * n,
            profile: taper(0.71),
          })
      if (!simple)
        for (const n of signs)
          part(0.763 + 0.053 * n, 0.906 + 0.053 * n, 0.138, 0.143, {
            ...at(0.102 * n, -0.014),
            ...amber,
            yaw: 0.298 * n,
            profile: taper(0.608),
          })
      if (!simple) part(0, 0.347, 0.168, 0.18, { ...at(0.134, -0.147), ...ivory })
      if (!simple) part(0.169, 0.228, 0.554, 0.35, { ...at(0.013, 0.102), ...planted })
      return
    }

    case '2698.HK': {
      part(0, 1, 0.202, 0.417, { panel: 'sideFin', ...at(-0.142, -0.061), ...ivory })
      part(0, 0.811, 0.152, 0.376, { ...at(0.025, -0.07), ...clear })
      part(0, 0.751, 0.095, 0.357, { ...at(0.128, -0.107), ...ivory })
      for (const n of signs)
        part(0, 0.461 - 0.108 * n, 0.224, 0.211, {
          ...at(-0.013 + 0.151 * n, 0.228),
          ...ivory,
          round: true,
        })
      if (!simple)
        for (const n of signs)
          part(0.432 - 0.108 * n, 0.51 - 0.108 * n, 0.195, 0.187, {
            ...at(-0.012 + 0.153 * n, 0.231),
            ...rail,
            round: true,
            ring: true,
          })
      if (!simple) part(0.218, 0.262, 0.459, 0.113, { ...at(-0.013, 0.154), ...metal })
      if (!simple) part(0.692, 0.728, 0.369, 0.455, { ...at(-0.106, -0.052), ...blue })
      if (!simple) part(0, 0.433, 0.137, 0.233, { ...at(0.232, -0.039), ...lattice })
      return
    }

    case '2460.HK': {
      part(0, 0.793, 0.17, 0.169, { ...at(-0.159, -0.167), ...{ ...metal, skin: s.truss } })
      part(0.62, 1, 0.277, 0.272, {
        ...at(-0.153, -0.166),
        ...metal,
        round: true,
        profile: flare(0.613),
      })
      part(0, 0.164, 0.595, 0.277, { ...at(0.023, 0.114), ...{ ...stone, skin: s.rack } })
      part(0, 0.754, 0.23, 0.237, { ...at(0.115, -0.102), ...ivory })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.142, 0.478, 0.123, 0.128, {
            ...at(0.013 + 0.17 * k, 0.132),
            ...clear,
            round: true,
            profile: taper(0.639),
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.473, 0.529, 0.081, 0.084, { ...at(0.013 + 0.17 * k, 0.132), ...pool, round: true })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.55, 0.682, 0.031, 0.033, { ...at(0.012 + 0.172 * k, 0.13), ...metal })
      if (!simple) part(0.671, 0.722, 0.497, 0.175, { ...at(0.025, 0.061), ...metal })
      if (!simple)
        part(0.834, 0.903, 0.271, 0.271, {
          ...at(-0.153, -0.164),
          ...clear,
          round: true,
          ring: true,
        })
      return
    }

    case '1385.HK': {
      part(0, 0.182, 0.529, 0.513, { ...at(-0.009, 0.008), ...stone, yaw: 0.169 })
      part(0.146, 0.279, 0.428, 0.41, { ...at(0, 0.024), ...metal, yaw: 0.174 })
      part(0.226, 1, 0.237, 0.232, { ...at(0, 0.014), ...{ ...glass, skin: 6 }, cap: s.chip })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0.076, 0.143, 0.138, 0.057, {
              ...at(0.281 * n + 0.021 * k, 0.118 * k - 0.048 * n),
              ...metal,
              yaw: 0.174,
            })
      if (!simple) part(0, 0.364, 0.271, 0.122, { ...at(-0.016, 0.203), ...glass })
      if (!simple) part(0.749, 0.792, 0.291, 0.271, { ...at(0, 0.031), ...amber })
      return
    }

    case '2631.HK': {
      part(0, 0.498, 0.244, 0.246, { ...at(-0.144, -0.096), ...stone, round: true })
      part(0.463, 0.87, 0.278, 0.291, {
        ...at(-0.144, -0.096),
        ...metal,
        round: true,
        profile: taper(0.657),
      })
      part(0.834, 1, 0.08, 0.081, { ...at(-0.144, -0.096), ...ivory, round: true })
      part(0.404, 0.558, 0.323, 0.336, { ...at(-0.144, -0.096), ...blue, round: true, ring: true })
      part(0, 0.319, 0.281, 0.284, { ...at(0.163, 0.07), ...glass })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.442 + 0.133 * k, 0.476 + 0.133 * k, 0.252, 0.257, {
            ...at(0.152, 0.06),
            ...clear,
            round: true,
          })
      if (!simple) part(0.281, 0.612, 0.041, 0.039, { ...at(0.216, 0.104), ...metal })
      if (!simple)
        part(0, 0.217, 0.227, 0.194, { ...at(-0.057, 0.134), ...{ ...blue, skin: s.cooler } })
      if (!simple) part(0.86, 0.929, 0.157, 0.159, { ...at(-0.146, -0.096), ...metal, round: true })
      return
    }

    case '6055.HK': {
      part(0, 0.914, 0.239, 0.263, { ...at(-0.15, -0.108), ...sand })
      part(0.88, 1, 0.277, 0.279, { ...at(-0.153, -0.108), ...stone, profile: taper(0.41, 0.827) })
      part(0, 0.527, 0.277, 0.398, { ...at(0.154, 0.064), ...red })
      part(0.508, 0.623, 0.305, 0.432, {
        ...at(0.157, 0.054),
        ...stone,
        profile: taper(0.462, 0.787),
      })
      if (!simple) part(0.59, 0.676, 0.089, 0.317, { ...at(0.153, 0.062), ...lattice })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.536 + 0.121 * k, 0.577 + 0.121 * k, 0.191, 0.047, {
            ...at(-0.147, 0.028),
            ...ivory,
          })
      if (!simple)
        part(0, 0.312, 0.229, 0.242, { ...at(-0.146, 0.142), ...{ ...stone, skin: s.rack } })
      if (!simple) part(0.198, 0.337, 0.207, 0.157, { ...at(0.014, -0.016), ...metal })
      return
    }

    case '2343.HK': {
      part(0, 0.173, 0.744, 0.271, { ...at(0, 0.034), ...stone, profile: flare(0.682) })
      part(0.159, 0.531, 0.164, 0.222, { ...at(-0.248, 0.041), ...ivory })
      part(0.513, 1, 0.056, 0.062, { ...at(-0.266, 0.031), ...{ ...metal, skin: s.truss } })
      for (const n of signs)
        part(0.149, 0.631, 0.042, 0.068, {
          ...at(0.066 + 0.119 * n, 0.038),
          ...{ ...metal, skin: s.truss },
        })
      part(0.131, 0.241, 0.411, 0.196, { ...at(0.036, 0.039), ...lattice })
      if (!simple)
        for (const n of signs)
          part(0.58, 0.636, 0.176, 0.06, {
            ...at(0.064 + 0.124 * n, 0.031),
            ...amber,
            yaw: -0.444 * n,
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.211, 0.283, 0.106, 0.13, { ...at(0.07 + 0.137 * k, 0.039), ...sand })
      if (!simple) part(0.412, 0.525, 0.197, 0.246, { ...at(-0.247, 0.031), ...glass })
      if (!simple) part(0.889, 0.946, 0.123, 0.124, { ...at(-0.265, 0.032), ...red })
      if (!simple) part(0.75, 0.782, 0.166, 0.086, { ...at(-0.27, 0.032), ...metal })
      if (!simple) part(0, 0.052, 0.825, 0.488, { ...at(0.001, 0.035), ...pool, exposedTop: true })
      return
    }

    case '7672.HK': {
      part(0, 1, 0.231, 0.357, { ...at(-0.153, -0.076), ...ivory })
      part(0.621, 0.721, 0.447, 0.232, { ...at(0.074, 0.01), ...{ ...glass, skin: 6 } })
      part(0, 0.288, 0.342, 0.296, { ...at(0.127, 0.094), ...metal })
      part(0, 0.674, 0.109, 0.197, { ...at(0.222, -0.11), ...{ ...stone, skin: s.rack } })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.337, 0.646, 0.023, 0.026, { ...at(0.119 + 0.081 * k, 0.085), ...amber })
      if (!simple)
        part(0.267, 0.339, 0.246, 0.217, { ...at(0.118, 0.084), ...{ ...glass, skin: 6 } })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.443 + 0.198 * k, 0.608 + 0.198 * k, 0.153, 0.089, {
            ...at(-0.169, 0.128),
            ...clear,
          })
      if (!simple) part(0.828, 0.918, 0.263, 0.382, { ...at(-0.132, -0.067), ...stone })
      return
    }

    case '1415.HK': {
      part(0, 0.781, 0.191, 0.184, { ...at(-0.181, -0.104), ...lattice, round: true })
      part(0.743, 1, 0.133, 0.13, { ...at(-0.18, -0.103), ...metal, round: true })
      part(0, 0.278, 0.433, 0.418, { ...at(0.058, 0.027), ...{ ...glass, skin: 6 } })
      part(0.235, 0.516, 0.21, 0.209, { ...at(0.117, -0.056), ...blue, round: true })
      part(0.243, 0.464, 0.155, 0.153, { ...at(-0.007, 0.148), ...glass, round: true })
      if (!simple)
        part(0.446, 0.542, 0.232, 0.237, {
          ...at(0.119, -0.058),
          ...metal,
          round: true,
          ring: true,
        })
      if (!simple)
        part(0.418, 0.477, 0.178, 0.173, {
          ...at(-0.007, 0.148),
          ...metal,
          round: true,
          ring: true,
        })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.49 + 0.164 * k, 0.54 + 0.164 * k, 0.223 - 0.026 * k, 0.223 - 0.026 * k, {
            ...at(-0.181, -0.106),
            ...metal,
            round: true,
            ring: true,
          })
      if (!simple) part(0.247, 0.337, 0.064, 0.064, { ...at(0.163, 0.154), ...ivory, round: true })
      return
    }

    case '6993.HK': {
      part(0, 0.752, 0.332, 0.406, { ...at(-0.065, -0.017), ...clear, profile: taper(0.763, 0.73) })
      part(0.725, 1, 0.157, 0.171, { ...at(-0.079, -0.012), ...blue, round: true })
      part(0.521, 0.642, 0.246, 0.209, { ...at(0.126, 0.019), ...pool })
      part(0.201, 0.598, 0.089, 0.159, { ...at(0.221, 0.018), ...blue })
      part(0.118, 0.245, 0.248, 0.206, { ...at(0.141, 0.017), ...glass })
      if (!simple)
        part(0.662, 0.792, 0.203, 0.221, { ...at(-0.067, -0.018), ...metal, round: true })
      if (!simple) part(0.213, 0.491, 0.178, 0.112, { ...at(-0.08, 0.142), ...blue })
      if (!simple) part(0, 0.123, 0.391, 0.382, { ...at(-0.118, 0.051), ...ivory })
      return
    }

    case '9858.HK': {
      part(0, 0.894, 0.167, 0.171, { ...at(-0.101, -0.19), ...metal, round: true })
      part(0.854, 1, 0.172, 0.181, {
        ...at(-0.101, -0.19),
        ...stone,
        round: true,
        profile: taper(0.227),
      })
      for (const n of signs) part(0, 0.288, 0.168, 0.429, { ...at(0.209 * n, 0.028), ...ivory })
      part(0, 0.164, 0.213, 0.218, { ...at(0.011, 0.093), ...metal, round: true, ring: true })
      if (!simple)
        for (const n of signs)
          part(0.262, 0.417, 0.184, 0.451, {
            ...at(0.209 * n, 0.021),
            ...glass,
            profile: taper(0.175, 0.957),
          })
      if (!simple) part(0, 0.038, 0.304, 0.163, { ...at(-0.086, 0.245), ...planted })
      if (!simple)
        part(0, 0.506, 0.183, 0.146, { ...at(0.133, -0.173), ...{ ...stone, skin: s.rack } })
      if (!simple) part(0, 0.196, 0.128, 0.128, { ...at(0.008, 0.095), ...glass, round: true })
      return
    }

    case '0548.HK': {
      part(0, 1, 0.212, 0.294, { ...at(-0.047, -0.024), ...clear })
      part(0.462, 0.539, 0.714, 0.136, { ...at(-0.022, 0.076), ...metal, yaw: -0.27 })
      part(0.253, 0.319, 0.147, 0.62, { ...at(0.081, -0.061), ...metal, yaw: -0.43 })
      for (const n of signs)
        part(0, 0.5, 0.061, 0.091, { ...at(-0.017 + 0.213 * n, 0.082 + 0.054 * n), ...stone })
      if (!simple) part(0.53, 0.566, 0.708, 0.021, { ...at(-0.016, 0.134), ...rail, yaw: -0.268 })
      if (!simple) part(0, 0.273, 0.093, 0.243, { ...at(0.101, -0.096), ...glass })
      if (!simple) part(0.121, 0.19, 0.285, 0.086, { ...at(-0.064, 0.217), ...blue })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.136, 0.034, 0.043, { ...at(-0.064 + 0.115 * k, 0.214), ...ivory })
      return
    }

    case '0326.HK': {
      part(0, 1, 0.263, 0.283, { ...at(-0.153, -0.088), ...lattice })
      part(0, 0.666, 0.294, 0.304, { ...at(0.133, -0.087), ...{ ...stone, skin: s.rack } })
      part(0, 0.343, 0.483, 0.094, { ...at(-0.043, 0.16), ...blue })
      part(0.316, 0.427, 0.493, 0.092, { ...at(0.005, 0.187), ...ivory, yaw: -0.287 })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.311, 0.433, 0.066, 0.096, {
            ...at(0.006 + 0.145 * k, 0.182 + 0.045 * k),
            ...lattice,
            yaw: -0.286,
          })
      if (!simple) part(0.693, 0.804, 0.134, 0.141, { ...at(0.229, 0.037), ...amber, round: true })
      if (!simple)
        part(0.579, 0.757, 0.07, 0.109, { ...at(0.208, -0.011), ...{ ...metal, skin: s.truss } })
      if (!simple)
        for (const n of signs)
          part(0, 0.278, 0.119, 0.12, { ...at(0.092 + 0.141 * n, 0.038), ...metal })
      return
    }

    case '1456.HK': {
      part(0, 1, 0.235, 0.237, { ...at(-0.152, -0.183), ...glass })
      part(0, 0.534, 0.226, 0.202, { ...at(0.18, -0.109), ...stone })
      for (const n of signs)
        part(0, 0.143, 0.273, 0.255, { ...at(0.134 * n, 0.167), ...ivory, yaw: -0.347 * n })
      part(0, 0.421, 0.38, 0.121, { ...at(-0.024, 0.003), ...clear })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.337, 0.636 + 0.123 * k, 0.075, 0.076, {
            ...at(-0.018 + 0.109 * k, 0.047),
            ...amber,
          })
      if (!simple)
        for (const n of signs)
          part(0.13, 0.177, 0.244, 0.179, { ...at(0.134 * n, 0.167), ...metal, yaw: -0.347 * n })
      if (!simple) part(0.748, 0.839, 0.29, 0.301, { ...at(-0.158, -0.178), ...glass })
      return
    }

    case '2768.HK': {
      part(0, 1, 0.183, 0.23, { ...at(-0.192, -0.09), ...{ ...stone, skin: s.rack } })
      part(0, 0.244, 0.604, 0.148, { ...at(0.018, 0.03), ...metal })
      part(0.231, 0.652, 0.224, 0.181, {
        ...at(-0.145, 0.014),
        ...sand,
        round: true,
        profile: flare(0.417),
      })
      part(0.183, 0.372, 0.179, 0.184, { ...at(0.208, 0.042), ...blue })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.141, 0.084, 0.082, {
            ...at(0.152 + 0.076 * k, 0.185 + 0.046 * k),
            ...red,
            round: true,
          })
      if (!simple) part(0.194, 0.286, 0.089, 0.132, { ...at(0.207, 0.109), ...metal })
      if (!simple)
        part(0.606, 0.683, 0.249, 0.213, {
          ...at(-0.145, 0.012),
          ...metal,
          round: true,
          ring: true,
        })
      if (!simple) part(0, 0.486, 0.189, 0.184, { ...at(0.081, -0.122), ...stone })
      if (!simple) part(0.844, 0.928, 0.224, 0.25, { ...at(-0.195, -0.083), ...amber })
      return
    }

    case '3231.HK': {
      part(0, 1, 0.243, 0.246, { ...at(-0.112, -0.138), ...{ ...blue, skin: s.cooler } })
      part(0.084, 0.571, 0.315, 0.257, { ...at(0.107, 0.109), ...ivory })
      part(0.418, 0.538, 0.241, 0.115, { ...at(0.086, 0.21), ...lattice })
      for (const n of signs)
        part(0, 0.153, 0.089, 0.227, { ...at(0.112 + 0.102 * n, 0.111), ...metal, round: true })
      if (!simple)
        for (const n of signs)
          part(0.161 + 0.077 * (n + 1), 0.273 + 0.075 * (n + 1), 0.212, 0.071, {
            ...at(0.111, 0.22),
            ...clear,
          })
      if (!simple) part(0.539, 0.631, 0.137, 0.142, { ...at(0.109, 0.102), ...blue, round: true })
      if (!simple) part(0.53, 0.609, 0.247, 0.175, { ...at(-0.071, -0.042), ...glass })
      if (!simple) part(0, 0.132, 0.217, 0.223, { ...at(-0.119, 0.118), ...blue })
      if (!simple) part(0, 0.331, 0.146, 0.174, { ...at(0.212, -0.132), ...metal })
      return
    }

    case '3896.HK': {
      part(0, 0.18, 0.561, 0.287, { ...at(0.034, 0.093), ...blue })
      for (const n of signs)
        part(0.167, 0.887 + 0.113 * n, 0.179, 0.205, {
          ...at(0.034 + n * 0.161, 0.088),
          ...{ ...stone, skin: s.rack },
        })
      part(0, 0.584, 0.287, 0.108, { ...at(-0.09, -0.213), ...lattice })
      part(0.341, 0.423, 0.081, 0.311, { ...at(-0.112, -0.061), ...clear })
      if (!simple)
        for (const n of signs)
          part(0.781 + 0.123 * n, 0.844 + 0.123 * n, 0.216, 0.237, {
            ...at(0.034 + n * 0.161, 0.087),
            ...{ ...blue, skin: s.cooler },
          })
      if (!simple) part(0.654, 0.724, 0.409, 0.07, { ...at(0.019, 0.048), ...metal })
      if (!simple)
        part(0.512, 0.633, 0.191, 0.114, { ...at(-0.096, -0.193), ...{ ...blue, skin: s.cooler } })
      if (!simple) part(0, 0.329, 0.129, 0.188, { ...at(0.087, -0.136), ...sand })
      return
    }

    case '9985.HK': {
      part(0, 1, 0.482, 0.193, { ...at(-0.051, -0.123), ...stone })
      part(0.296, 0.469, 0.432, 0.233, { ...at(0.004, -0.009), ...{ ...stone, skin: s.rack } })
      part(0, 0.242, 0.51, 0.163, { ...at(0.003, 0.197), ...glass })
      for (const k of [-1, 0, 1])
        part(0.235, 0.318, 0.084, 0.364, { ...at(0.007 + 0.139 * k, 0.125), ...red })
      if (!simple)
        for (const n of signs)
          part(0, 0.322, 0.046, 0.116, { ...at(0.009 + 0.214 * n, 0.031), ...metal })
      if (!simple) part(0.691, 0.792, 0.473, 0.249, { ...at(-0.073, -0.073), ...red })
      if (!simple) part(0, 0.632, 0.249, 0.17, { ...at(0.189, -0.071), ...lattice })
      return
    }

    case '1686.HK': {
      part(0, 1, 0.367, 0.413, { ...at(-0.062, -0.051), ...{ ...stone, skin: s.rack } })
      part(0, 0.732, 0.146, 0.348, { ...at(0.171, -0.033), ...lattice })
      part(0.287, 0.33, 0.074, 0.396, { ...at(0.21, 0.09), ...amber })
      part(0.297, 0.897, 0.072, 0.146, { ...at(0.21, -0.158), ...amber })
      if (!simple) part(0.856, 0.901, 0.358, 0.058, { ...at(0.082, -0.192), ...amber })
      if (!simple) part(0.297, 0.336, 0.319, 0.059, { ...at(0.096, 0.143), ...blue })
      if (!simple) part(0.021, 0.327, 0.064, 0.068, { ...at(0.18, 0.168), ...blue })
      if (!simple) part(0, 0.069, 0.34, 0.189, { ...at(0.023, 0.124), ...blue })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.531 + 0.192 * k, 0.642 + 0.192 * k, 0.257, 0.101, {
            ...at(-0.077, 0.136),
            ...{ ...blue, skin: s.cooler },
          })
      return
    }

    case '6088.HK': {
      part(0, 1, 0.341, 0.253, { ...at(-0.093, -0.163), ...lattice })
      for (const n of signs) part(0, 0.511, 0.117, 0.289, { ...at(0.238 * n, 0.085), ...metal })
      part(0.46, 0.543, 0.531, 0.304, { ...at(0.002, 0.077), ...metal })
      part(0, 0.108, 0.529, 0.339, { ...at(0.003, 0.069), ...stone })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.079, 0.238, 0.047, 0.367, { ...at(0.121 * k, 0.064), ...amber })
      if (!simple)
        for (const n of signs) part(0.167, 0.341, 0.191, 0.154, { ...at(0.245 * n, 0.09), ...blue })
      if (!simple) part(0.708, 0.791, 0.373, 0.23, { ...at(-0.089, -0.145), ...glass })
      if (!simple)
        part(0, 0.669, 0.132, 0.212, { ...at(0.142, -0.108), ...{ ...stone, skin: s.rack } })
      return
    }

    case '0189.HK': {
      part(0, 1, 0.198, 0.355, { ...at(-0.203, -0.018), ...{ ...blue, skin: s.cooler } })
      for (const n of signs)
        part(0, 0.63 + 0.147 * n, 0.19, 0.187, { ...at(0.132, 0.174 * n), ...metal, round: true })
      part(0.281, 0.334, 0.053, 0.338, { ...at(0.139, -0.004), ...blue })
      part(0.436, 0.512, 0.334, 0.043, { ...at(-0.049, 0.196), ...blue })
      if (!simple)
        for (const n of signs)
          part(0.568 + 0.147 * n, 0.682 + 0.147 * n, 0.222, 0.224, {
            ...at(0.131, 0.173 * n),
            ...ivory,
            round: true,
            ring: true,
          })
      if (!simple) part(0.322, 0.531, 0.076, 0.158, { ...at(0.156, 0.133), ...blue })
      if (!simple) part(0.43, 0.492, 0.065, 0.286, { ...at(0.148, -0.085), ...pool })
      if (!simple) part(0.737, 0.836, 0.278, 0.221, { ...at(-0.187, 0.066), ...metal })
      if (!simple)
        part(0, 0.173, 0.316, 0.184, { ...at(0.081, 0.005), ...{ ...stone, skin: s.rack } })
      return
    }

    case '6651.HK': {
      part(0, 1, 0.233, 0.324, { ...at(-0.17, -0.026), ...glass })
      part(0, 1, 0.233, 0.324, { ...at(0.17, -0.026), ...{ ...metal, skin: s.truss } })
      for (const n of signs) part(0.53, 0.59, 0.268, 0.356, { ...at(0.171 * n, -0.024), ...metal })
      part(0, 0.12, 0.397, 0.238, { ...at(0.008, 0.111), ...lattice })
      if (!simple)
        for (const n of signs)
          part(0.884, 0.916, 0.265, 0.358, { ...at(0.171 * n, -0.024), ...metal })
      if (!simple)
        for (const n of signs)
          part(0.232, 0.276, 0.265, 0.358, { ...at(0.171 * n, -0.024), ...metal })
      if (!simple) part(0.474, 0.544, 0.281, 0.083, { ...at(0.002, -0.108), ...clear })
      if (!simple) part(0.109, 0.164, 0.17, 0.183, { ...at(0.041, 0.134), ...pool })
      return
    }

    case '0317.HK': {
      part(0, 0.28, 0.129, 0.581, { ...at(-0.211, 0.032), ...stone })
      part(0, 0.251, 0.124, 0.603, { ...at(0.208, 0.023), ...stone })
      part(0, 0.177, 0.235, 0.517, { ...at(0.002, 0.008), ...red, profile: flare(0.447) })
      part(0.201, 1, 0.086, 0.134, { ...at(-0.226, -0.121), ...{ ...metal, skin: s.truss } })
      part(0.793, 0.89, 0.507, 0.077, { ...at(0.005, -0.13), ...{ ...metal, skin: s.truss } })
      if (!simple)
        part(0.219, 0.829, 0.061, 0.065, { ...at(0.19, -0.114), ...{ ...metal, skin: s.truss } })
      if (!simple) part(0.44, 0.835, 0.037, 0.044, { ...at(0.009, -0.123), ...metal })
      if (!simple) part(0.352, 0.493, 0.183, 0.172, { ...at(0.012, -0.118), ...ivory })
      if (!simple)
        for (const n of signs)
          part(0.159, 0.271, 0.032, 0.396, { ...at(0.093 * n, 0.022), ...stone })
      if (!simple) part(0.137, 0.393, 0.177, 0.16, { ...at(0.027, -0.181), ...glass })
      if (!simple) part(0, 0.054, 0.344, 0.19, { ...at(0.012, 0.282), ...pool, exposedTop: true })
      return
    }

    case '2880.HK': {
      for (const n of signs)
        part(0, 0.861 + 0.139 * n, 0.105, 0.172, {
          ...at(0.182 * n, -0.094),
          ...{ ...metal, skin: s.truss },
        })
      for (const n of signs)
        part(0.704 + 0.12 * n, 0.798 + 0.12 * n, 0.064, 0.459, {
          ...at(0.181 * n, 0.031),
          ...amber,
        })
      part(0, 0.051, 0.659, 0.267, { ...at(0.001, 0.155), ...pool, exposedTop: true })
      part(0, 0.102, 0.561, 0.223, { ...at(-0.017, -0.146), ...metal })
      if (!simple)
        for (const n of signs)
          part(0.295, 0.722 + 0.131 * n, 0.026, 0.042, { ...at(0.18 * n, 0.189), ...lattice })
      if (!simple)
        for (const n of signs)
          part(0.254, 0.349, 0.109, 0.14, { ...at(0.179 * n, 0.193), ...stone })
      if (!simple) part(0.094, 0.219, 0.202, 0.101, { ...at(-0.017, -0.183), ...blue })
      if (!simple) part(0, 0.096, 0.187, 0.114, { ...at(-0.057, -0.039), ...lattice })
      if (!simple) part(0.084, 0.214, 0.121, 0.127, { ...at(-0.038, -0.052), ...red })
      if (!simple) part(0.056, 0.185, 0.066, 0.119, { ...at(-0.102, 0.013), ...metal })
      return
    }
    default:
      plan satisfies never
  }
}
