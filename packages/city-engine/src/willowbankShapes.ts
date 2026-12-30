import type { WillowbankStudiesPlan } from './willowbankSites'
import type { SiteParts } from './siteParts'
export function willowbankShape(plan: WillowbankStudiesPlan, model: SiteParts) {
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
    case '300751.SZ': {
      part(0, 0.181, 0.482, 0.291, { ...at(0.001, 0.078), ...blue })
      part(0, 1, 0.136, 0.176, { ...at(-0.206, -0.064), ...{ ...metal, skin: s.truss } })
      part(0, 0.816, 0.135, 0.166, { ...at(0.172, -0.059), ...stone })
      part(0.573, 0.688, 0.499, 0.216, { ...at(0.008, 0.014), ...metal })
      part(0.317, 0.4, 0.408, 0.245, { ...at(0.005, 0.079), ...lattice })
      if (!simple) part(0.387, 0.517, 0.066, 0.245, { ...at(0.011, 0.071), ...ivory })
      if (!simple) part(0.478, 0.672, 0.079, 0.115, { ...at(-0.028, 0.046), ...blue })
      if (!simple) part(0.157, 0.226, 0.382, 0.232, { ...at(0.004, 0.079), ...glass })
      if (!simple)
        part(0.791, 0.891, 0.188, 0.218, { ...at(-0.192, -0.063), ...{ ...blue, skin: s.cooler } })
      return
    }

    case '002625.SZ': {
      part(0, 1, 0.423, 0.101, { ...at(0.009, -0.104), ...blue, yaw: -0.078 })
      part(0, 0.663, 0.151, 0.112, { ...at(-0.136, 0.067), ...clear })
      part(0, 0.753, 0.137, 0.122, { ...at(0.164, 0.059), ...metal })
      for (const k of [-1, 0, 1])
        part(0, 0.833, 0.115, 0.131, {
          ...at(0.003 + 0.124 * k, 0.001),
          ...metal,
          round: true,
          ring: true,
        })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.624, 0.681, 0.13, 0.149, {
            ...at(0.003 + 0.124 * k, 0.001),
            ...amber,
            round: true,
            ring: true,
          })
      if (!simple) part(0, 0.278, 0.106, 0.104, { ...at(0.002, 0.037), ...{ ...glass, skin: 6 } })
      if (!simple) part(0.89, 0.972, 0.37, 0.171, { ...at(-0.012, -0.068), ...metal })
      if (!simple) part(0, 0.193, 0.456, 0.115, { ...at(0.006, 0.123), ...ivory })
      return
    }

    case '002558.SZ': {
      part(0, 1, 0.188, 0.219, { ...at(-0.18, -0.114), ...sand })
      part(0, 0.678, 0.198, 0.207, { ...at(0.165, -0.063), ...stone })
      part(0.473, 0.565, 0.392, 0.104, { ...at(0.007, 0.002), ...{ ...metal, skin: s.truss } })
      for (const n of signs) part(0, 0.405, 0.11, 0.193, { ...at(0.105 * n, 0.053), ...metal })
      part(0.332, 0.457, 0.363, 0.149, { ...at(0.001, 0.098), ...sand })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.342 + 0.154 * k, 0.172, 0.115, {
            ...at(-0.157 - 0.043 * k, 0.109 - 0.095 * k),
            ...amber,
          })
      if (!simple) part(0.817, 0.891, 0.249, 0.249, { ...at(-0.164, -0.095), ...stone })
      if (!simple) part(0.866, 0.984, 0.216, 0.036, { ...at(-0.079, -0.072), ...red })
      if (!simple) part(0.526, 0.661, 0.243, 0.237, { ...at(0.178, -0.057), ...metal })
      if (!simple) part(0.079, 0.172, 0.152, 0.213, { ...at(0.121, 0.106), ...blue })
      return
    }

    case '601555.SH': {
      part(0, 1, 0.337, 0.135, { ...at(-0.059, -0.149), ...clear })
      part(0, 0.09, 0.393, 0.339, { ...at(0.087, 0.026), ...pool })
      part(0, 0.267, 0.114, 0.302, { ...at(-0.146, 0.077), ...ivory })
      part(0.203, 0.275, 0.377, 0.076, { ...at(0.008, 0.172), ...stone })
      part(0, 0.352, 0.152, 0.131, { ...at(0.184, 0.124), ...sand })
      if (!simple)
        part(0.329, 0.443, 0.215, 0.189, { ...at(0.182, 0.125), ...blue, profile: taper(0.413) })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.234, 0.035, 0.046, { ...at(-0.043 + 0.083 * k, 0.161), ...metal })
      if (!simple) part(0.455, 0.523, 0.329, 0.165, { ...at(-0.104, -0.082), ...ivory })
      if (!simple) part(0.913, 0.983, 0.373, 0.19, { ...at(-0.079, -0.13), ...rail })
      if (!simple) part(0.072, 0.157, 0.224, 0.187, { ...at(-0.11, 0.061), ...planted })
      return
    }

    case '603699.SH': {
      part(0, 0.46, 0.269, 0.268, { ...at(0.001, 0.018), ...metal, round: true })
      part(0.376, 0.894, 0.072, 0.071, { ...at(0.001, 0.012), ...blue })
      for (const n of signs) part(0.153, 0.338, 0.199, 0.151, { ...at(0.18 * n, 0.015), ...metal })
      part(0.863, 1, 0.374, 0.373, { ...at(0.001, 0.011), ...red, round: true, ring: true })
      part(0.877, 0.964, 0.326, 0.056, { ...at(0, 0.013), ...red })
      if (!simple)
        for (const n of signs)
          part(0.101, 0.391, 0.073, 0.226, { ...at(0.247 * n, 0.018), ...stone })
      if (!simple)
        for (const n of signs)
          part(0.36, 0.621, 0.052, 0.075, {
            ...at(0.107 * n, 0.009),
            ...{ ...metal, skin: s.truss },
          })
      if (!simple) part(0.566, 0.663, 0.269, 0.149, { ...at(0.001, 0.012), ...metal })
      if (!simple) part(0.88, 0.953, 0.046, 0.326, { ...at(0.001, 0.01), ...red })
      if (!simple) part(0, 0.239, 0.35, 0.225, { ...at(0.011, -0.074), ...stone })
      return
    }

    case '300373.SZ': {
      part(0, 0.755, 0.34, 0.098, { ...at(0.025, -0.066), ...metal })
      part(0.637, 1, 0.221, 0.221, { ...at(0.026, -0.063), ...metal, round: true, ring: true })
      part(0.232, 0.692, 0.372, 0.182, { ...at(0.015, 0.029), ...blue })
      for (const k of [-1, 0, 1])
        part(0, 0.315, 0.054, 0.051, { ...at(0.014 + 0.129 * k, 0.071), ...stone })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.082, 0.061, 0.198, { ...at(0.015 + 0.129 * k, 0.145), ...metal })
      if (!simple)
        part(0.418, 0.612, 0.216, 0.063, { ...at(0.007, 0.115), ...{ ...glass, skin: 6 } })
      if (!simple) part(0.631, 0.688, 0.367, 0.194, { ...at(0.02, -0.074), ...ivory })
      return
    }

    case '300347.SZ': {
      part(0, 0.934, 0.176, 0.278, { ...at(-0.17, -0.06), ...clear })
      part(0, 1, 0.219, 0.133, { ...at(0.031, -0.158), ...ivory })
      part(0, 0.672, 0.166, 0.21, { ...at(0.174, 0.008), ...sand })
      part(0.344, 0.432, 0.486, 0.061, { ...at(-0.006, 0.081), ...ivory })
      if (!simple) part(0.337, 0.428, 0.068, 0.294, { ...at(0.02, -0.051), ...ivory })
      if (!simple) part(0, 0.252, 0.128, 0.18, { ...at(-0.167, 0.029), ...glass })
      if (!simple) part(0, 0.208, 0.124, 0.177, { ...at(0.033, -0.053), ...blue })
      if (!simple) part(0, 0.227, 0.159, 0.196, { ...at(0.206, 0.071), ...clear })
      if (!simple) part(0, 0.124, 0.245, 0.196, { ...at(0.035, 0.148), ...planted })
      if (!simple) part(0.793, 0.867, 0.199, 0.267, { ...at(-0.167, -0.019), ...stone })
      return
    }

    case '301358.SZ': {
      part(0.461, 1, 0.201, 0.211, { ...at(-0.149, -0.078), ...stone, round: true })
      part(0.433, 0.83, 0.214, 0.219, { ...at(0.115, -0.09), ...metal, round: true })
      for (const n of signs)
        part(0.225, 0.503, 0.203, 0.215, {
          ...at(-0.018 + 0.134 * n, -0.074),
          ...sand,
          round: true,
          profile: flare(0.353),
        })
      part(0, 0.257, 0.578, 0.217, { ...at(-0.012, 0.027), ...{ ...blue, skin: s.cooler } })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.113, 0.119, 0.137, { ...at(-0.023 + 0.157 * k, 0.176), ...ivory })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.093, 0.139, 0.078, 0.091, {
            ...at(-0.023 + 0.157 * k, 0.173),
            ...stone,
            round: true,
            ring: true,
          })
      if (!simple)
        part(0.837, 0.892, 0.224, 0.217, {
          ...at(-0.141, -0.081),
          ...metal,
          round: true,
          ring: true,
        })
      if (!simple)
        part(0.742, 0.788, 0.224, 0.221, {
          ...at(0.117, -0.089),
          ...amber,
          round: true,
          ring: true,
        })
      if (!simple) part(0.109, 0.261, 0.387, 0.238, { ...at(0.08, 0.054), ...lattice })
      return
    }

    case '000729.SZ': {
      for (const k of [-1, 0, 1])
        part(0.178, 0.825, 0.156, 0.194, { ...at(0.172 * k, -0.038), ...metal, round: true })
      part(0.747, 0.91, 0.548, 0.079, { ...at(0.006, -0.039), ...{ ...metal, skin: s.truss } })
      part(0.806, 1, 0.091, 0.088, { ...at(0.005, -0.044), ...metal, round: true })
      part(0, 0.263, 0.521, 0.173, { ...at(0, 0.067), ...stone })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.061, 0.268, 0.156, 0.189, {
            ...at(0.172 * k, -0.038),
            ...stone,
            round: true,
            profile: flare(0.319),
          })
      if (!simple)
        for (const n of signs)
          part(0.783, 0.897, 0.114, 0.119, { ...at(0.173 * n, -0.039), ...ivory, round: true })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.61, 0.657, 0.167, 0.206, {
            ...at(0.172 * k, -0.038),
            ...amber,
            round: true,
            ring: true,
          })
      if (!simple) part(0, 0.157, 0.284, 0.156, { ...at(0.147, 0.138), ...glass })
      return
    }

    case '688213.SH': {
      part(0, 0.191, 0.456, 0.387, { ...at(0.021, 0.015), ...{ ...glass, skin: 6 } })
      part(0.16, 1, 0.183, 0.183, { ...at(0.023, 0.013), ...blue, round: true })
      part(0, 0.636, 0.112, 0.144, { ...at(-0.173, -0.077), ...clear })
      if (!simple)
        for (const n of signs)
          part(0.321, 0.851, 0.097, 0.115, {
            ...at(0.018 + 0.127 * n, 0.012),
            ...metal,
            yaw: 0.379,
          })
      if (!simple)
        for (const n of signs)
          part(0.319, 0.851, 0.084, 0.115, {
            ...at(0.021 + 0.061 * n, 0.007 + 0.119 * n),
            ...metal,
            yaw: 1.463,
          })
      if (!simple)
        for (const n of signs)
          part(0.321, 0.849, 0.099, 0.113, {
            ...at(0.023 - 0.069 * n, 0.003 + 0.116 * n),
            ...metal,
            yaw: -0.681,
          })
      if (!simple)
        part(0.788, 0.853, 0.327, 0.328, { ...at(0.019, 0.015), ...metal, round: true, ring: true })
      if (!simple)
        part(0.91, 0.991, 0.241, 0.244, { ...at(0.026, 0.012), ...stone, round: true, ring: true })
      if (!simple)
        part(0.104, 0.18, 0.446, 0.445, { ...at(0.016, 0.016), ...metal, round: true, ring: true })
      return
    }

    case '301511.SZ': {
      part(0.157, 1, 0.235, 0.237, { ...at(-0.124, -0.005), ...metal, round: true })
      part(0.093, 0.722, 0.159, 0.16, { ...at(0.175, 0.071), ...sand, round: true })
      part(0.396, 0.697, 0.341, 0.072, { ...at(0.038, 0.032), ...sand, yaw: -0.193 })
      part(0, 0.185, 0.551, 0.334, { ...at(0.013, 0.023), ...stone })
      if (!simple)
        part(0.846, 0.957, 0.26, 0.261, { ...at(-0.12, -0.005), ...amber, round: true, ring: true })
      if (!simple)
        part(0.636, 0.721, 0.187, 0.183, { ...at(0.169, 0.074), ...metal, round: true, ring: true })
      if (!simple) part(0.181, 0.482, 0.131, 0.125, { ...at(0.011, -0.094), ...metal, round: true })
      if (!simple)
        part(0.144, 0.235, 0.483, 0.118, { ...at(-0.023, 0.139), ...{ ...metal, skin: s.truss } })
      if (!simple)
        part(0.182, 0.369, 0.153, 0.168, { ...at(0.002, -0.075), ...{ ...blue, skin: s.cooler } })
      return
    }

    case '600206.SH': {
      part(0, 1, 0.422, 0.116, { ...at(-0.001, -0.173), ...{ ...blue, skin: s.cooler } })
      part(0, 0.762, 0.126, 0.127, { ...at(-0.006, 0.023), ...metal })
      for (const k of [-1, 0, 1])
        part(0.501 + 0.211 * k, 0.605 + 0.211 * k, 0.329, 0.325, {
          ...at(-0.003, 0.043),
          ...metal,
          round: true,
        })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.473 + 0.211 * k, 0.527 + 0.211 * k, 0.341, 0.339, {
            ...at(-0.003, 0.043),
            ...sand,
            round: true,
          })
      if (!simple) part(0.77, 0.879, 0.416, 0.149, { ...at(0.007, -0.133), ...stone })
      if (!simple) part(0, 0.136, 0.387, 0.281, { ...at(-0.012, 0.098), ...blue })
      return
    }

    case '000960.SZ': {
      part(0, 1, 0.234, 0.18, { ...at(-0.074, -0.128), ...glass })
      part(0, 0.722, 0.203, 0.175, { ...at(0.143, -0.092), ...stone })
      part(0, 0.338, 0.294, 0.168, {
        ...at(-0.107, 0.044),
        ...metal,
        yaw: 0.122,
        profile: taper(0.711),
      })
      part(0, 0.183, 0.26, 0.152, {
        ...at(0.13, 0.141),
        ...ivory,
        yaw: -0.131,
        profile: taper(0.689),
      })
      if (!simple)
        part(0, 0.128, 0.288, 0.124, {
          ...at(-0.099, 0.181),
          ...metal,
          yaw: -0.098,
          profile: taper(0.629),
        })
      if (!simple) part(0.327, 0.411, 0.214, 0.117, { ...at(-0.11, 0.049), ...ivory, yaw: 0.185 })
      if (!simple)
        part(0.421, 0.482, 0.161, 0.085, {
          ...at(0.058, -0.013),
          ...{ ...metal, skin: s.truss },
          yaw: 0.294,
        })
      if (!simple)
        part(0.586, 0.639, 0.179, 0.091, {
          ...at(0.061, 0.001),
          ...{ ...metal, skin: s.truss },
          yaw: -0.401,
        })
      if (!simple) part(0.361, 0.483, 0.169, 0.085, { ...at(0.171, 0.018), ...ivory })
      return
    }

    case '603939.SH': {
      part(0, 1, 0.218, 0.118, { ...at(-0.134, -0.086), ...{ ...stone, skin: s.rack } })
      part(0, 0.764, 0.214, 0.147, { ...at(0.097, -0.104), ...lattice })
      part(0.124, 0.627, 0.476, 0.173, { ...at(-0.004, 0.007), ...clear })
      part(0.391, 0.452, 0.56, 0.138, { ...at(0.009, 0.109), ...planted })
      part(0, 0.169, 0.284, 0.132, { ...at(0.136, 0.138), ...ivory })
      if (!simple) part(0.389, 0.789, 0.053, 0.048, { ...at(-0.112, 0.176), ...planted })
      if (!simple) part(0.551, 0.629, 0.167, 0.049, { ...at(-0.112, 0.178), ...planted })
      if (!simple) part(0, 0.212, 0.257, 0.193, { ...at(-0.092, 0.083), ...blue })
      if (!simple) part(0.316, 0.444, 0.213, 0.133, { ...at(0.089, 0.083), ...ivory })
      return
    }

    case '920045.BJ': {
      part(0, 1, 0.151, 0.232, { ...at(-0.135, -0.068), ...lattice })
      part(0, 0.426, 0.35, 0.21, { ...at(0.023, 0.028), ...ivory })
      part(0.357, 0.794, 0.35, 0.186, { ...at(-0.011, -0.001), ...ivory })
      part(0, 0.529, 0.203, 0.218, { ...at(0.197, -0.002), ...clear, round: true, ring: true })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.183, 0.283, 0.078, 0.133, { ...at(0.11 * k, 0.155), ...blue })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.536, 0.664, 0.081, 0.143, { ...at(0.105 * k, 0.114), ...blue })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.29 + 0.136 * k, 0.357 + 0.136 * k, 0.222, 0.233, {
            ...at(0.198, -0.001),
            ...metal,
            round: true,
            ring: true,
          })
      if (!simple) part(0.382, 0.452, 0.361, 0.247, { ...at(-0.019, 0.046), ...stone })
      return
    }

    case '301656.SZ': {
      part(0, 0.136, 0.514, 0.344, { ...at(-0.011, 0.017), ...{ ...metal, skin: s.truss } })
      part(0.118, 1, 0.269, 0.264, { ...at(-0.116, -0.017), ...metal, round: true })
      part(0.104, 0.704, 0.224, 0.223, { ...at(0.124, -0.008), ...{ ...glass, skin: 6 } })
      part(0.323, 0.573, 0.108, 0.169, { ...at(0.161, 0.148), ...blue })
      if (!simple)
        part(0.867, 0.924, 0.288, 0.287, {
          ...at(-0.115, -0.017),
          ...metal,
          round: true,
          ring: true,
        })
      if (!simple)
        part(0.626, 0.689, 0.278, 0.275, {
          ...at(-0.118, -0.01),
          ...stone,
          round: true,
          ring: true,
        })
      if (!simple)
        part(0.562, 0.711, 0.24, 0.159, { ...at(0.13, 0.041), ...{ ...blue, skin: s.cooler } })
      if (!simple) part(0.271, 0.619, 0.147, 0.059, { ...at(0.154, 0.194), ...metal })
      if (!simple) part(0.26, 0.77, 0.073, 0.076, { ...at(-0.14, 0.109), ...metal })
      return
    }

    case '600497.SH': {
      part(0.467, 1, 0.233, 0.18, { ...at(-0.171, -0.098), ...sand, profile: flare(0.459) })
      part(0, 0.618, 0.106, 0.115, { ...at(-0.186, -0.108), ...{ ...metal, skin: s.truss } })
      for (const n of signs)
        part(0, 0.248, 0.179, 0.178, { ...at(0.018 + 0.111 * n, 0.107), ...metal, round: true })
      part(0.507, 0.571, 0.425, 0.207, { ...at(0.021, 0.04), ...metal })
      part(0, 0.813, 0.203, 0.134, { ...at(0.124, -0.103), ...lattice })
      if (!simple)
        for (const n of signs)
          part(0.211, 0.54, 0.048, 0.059, { ...at(0.015 + 0.11 * n, 0.114), ...metal })
      if (!simple)
        for (const n of signs)
          part(0.211, 0.266, 0.174, 0.174, {
            ...at(0.016 + 0.108 * n, 0.107),
            ...blue,
            round: true,
            ring: true,
          })
      if (!simple)
        part(0.609, 0.738, 0.376, 0.088, { ...at(-0.027, -0.101), ...{ ...metal, skin: s.truss } })
      if (!simple) part(0.322, 0.578, 0.062, 0.233, { ...at(0.174, 0.049), ...stone })
      if (!simple)
        part(0.188, 0.252, 0.401, 0.181, { ...at(0.009, -0.041), ...{ ...blue, skin: s.cooler } })
      return
    }

    case '000921.SZ': {
      part(0.211, 1, 0.214, 0.262, { ...at(-0.124, 0.024), ...ivory })
      part(0.226, 0.996, 0.214, 0.266, { ...at(0.116, 0.029), ...clear })
      part(0, 0.274, 0.462, 0.297, { ...at(-0.004, 0.029), ...stone })
      part(0.221, 0.973, 0.061, 0.166, { ...at(-0.001, -0.038), ...blue })
      if (!simple) part(0.513, 0.878, 0.043, 0.058, { ...at(-0.036, 0.169), ...metal })
      if (!simple) part(0.393, 0.847, 0.037, 0.061, { ...at(0.035, 0.17), ...stone })
      if (!simple) part(0.096, 0.209, 0.371, 0.131, { ...at(0.003, 0.138), ...ivory })
      if (!simple) part(0.547, 0.726, 0.102, 0.091, { ...at(-0.143, 0.152), ...blue })
      if (!simple) part(0.222, 0.283, 0.461, 0.259, { ...at(0.003, 0.062), ...rail })
      return
    }

    case '000636.SZ': {
      part(0, 1, 0.379, 0.193, { ...at(0.021, -0.115), ...{ ...glass, skin: 6 } })
      part(0, 0.168, 0.508, 0.278, { ...at(0.005, 0.063), ...metal })
      part(0.112, 0.288, 0.33, 0.159, { ...at(-0.017, 0.093), ...glass, yaw: 0.179 })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.146, 0.481 - 0.093 * k, 0.239, 0.072, {
            ...at(0.007, 0.074 + 0.09 * k),
            ...blue,
            yaw: -0.106 * k,
          })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0.14, 0.485 - 0.083 * k, 0.084, 0.078, {
              ...at(0.151 * n, 0.072 + 0.09 * k),
              ...ivory,
              yaw: -0.123 * k,
            })
      if (!simple) part(0.801, 0.903, 0.231, 0.083, { ...at(0.022, -0.021), ...metal })
      return
    }

    case '300395.SZ': {
      part(0, 1, 0.135, 0.151, { ...at(-0.142, -0.112), ...lattice })
      part(0, 0.69, 0.214, 0.214, { ...at(0.076, -0.099), ...{ ...blue, skin: s.cooler } })
      for (const k of [-1, 0, 1])
        part(0, 0.559 + 0.176 * k, 0.146, 0.154, {
          ...at(0.172 * k, 0.117),
          ...clear,
          round: true,
          ring: true,
        })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.534 + 0.176 * k, 0.578 + 0.176 * k, 0.166, 0.174, {
            ...at(0.172 * k, 0.117),
            ...ivory,
            round: true,
            ring: true,
          })
      if (!simple)
        part(0.866, 0.928, 0.187, 0.185, { ...at(-0.145, -0.109), ...{ ...metal, skin: s.truss } })
      if (!simple) part(0.583, 0.617, 0.224, 0.085, { ...at(0.003, -0.075), ...metal })
      if (!simple) part(0, 0.291, 0.289, 0.175, { ...at(0.111, 0.012), ...stone })
      return
    }

    case '600085.SH': {
      part(0, 1, 0.312, 0.211, { ...at(-0.022, -0.067), ...sand })
      part(0.75, 0.966, 0.446, 0.36, {
        ...at(-0.024, -0.031),
        ...blue,
        profile: taper(0.524, 0.633),
      })
      part(0, 0.439, 0.463, 0.228, { ...at(0.014, 0.039), ...sand })
      part(0.388, 0.583, 0.548, 0.316, {
        ...at(0.013, 0.061),
        ...stone,
        profile: taper(0.632, 0.693),
      })
      if (!simple) part(0.252, 0.396, 0.261, 0.057, { ...at(-0.011, 0.15), ...amber })
      if (!simple)
        for (const n of signs)
          part(0, 0.34, 0.107, 0.182, { ...at(0.199 * n, 0.114), ...{ ...stone, skin: s.rack } })
      if (!simple)
        for (const n of signs) part(0, 0.48, 0.041, 0.089, { ...at(0.139 * n, 0.146), ...red })
      if (!simple) part(0, 0.201, 0.169, 0.125, { ...at(-0.013, 0.124), ...clear })
      return
    }

    case '603236.SH': {
      part(0, 0.139, 0.522, 0.329, { ...at(0.003, 0.012), ...{ ...glass, skin: 6 } })
      part(0.116, 0.799, 0.267, 0.184, { ...at(-0.079, -0.061), ...metal })
      part(0.129, 0.521, 0.181, 0.179, { ...at(0.132, 0.007), ...stone })
      part(0.112, 1, 0.043, 0.057, { ...at(0.163, -0.102), ...{ ...metal, skin: s.truss } })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.099, 0.186, 0.074, 0.117, { ...at(0.121 * k, 0.154), ...amber })
      if (!simple) part(0.727, 0.806, 0.254, 0.179, { ...at(-0.077, -0.064), ...glass })
      if (!simple) part(0.351, 0.419, 0.204, 0.175, { ...at(0.141, 0.029), ...metal })
      if (!simple) part(0.864, 0.931, 0.174, 0.056, { ...at(0.096, -0.099), ...blue })
      if (!simple) part(0.696, 0.907, 0.037, 0.056, { ...at(0.025, -0.093), ...metal })
      return
    }

    case '002601.SZ': {
      part(0, 1, 0.242, 0.235, {
        ...at(-0.128, -0.053),
        ...ivory,
        round: true,
        profile: taper(0.719),
      })
      part(0, 0.745, 0.215, 0.189, { ...at(0.099, -0.112), ...{ ...blue, skin: s.cooler } })
      part(0, 0.198, 0.45, 0.163, { ...at(0.028, 0.119), ...stone })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.182, 0.326, 0.119, 0.143, {
            ...at(0.044 + 0.133 * k, 0.123),
            ...ivory,
            profile: flare(0.823),
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.553 + 0.161 * k, 0.616 + 0.161 * k, 0.244 - 0.015 * k, 0.24 - 0.015 * k, {
            ...at(-0.125, -0.053),
            ...metal,
            round: true,
            ring: true,
          })
      if (!simple)
        part(0.591, 0.66, 0.173, 0.132, { ...at(0.088, -0.029), ...{ ...glass, skin: 6 } })
      if (!simple) part(0, 0.149, 0.376, 0.07, { ...at(0.071, 0.192), ...sand })
      return
    }

    case '000423.SZ': {
      for (const n of signs)
        part(0, 1 - 0.102 * (n + 1), 0.135, 0.244, { ...at(0.19 * n, -0.067), ...sand })
      for (const k of [-1, 0, 1])
        part(0.432 + 0.194 * k, 0.488 + 0.194 * k, 0.364, 0.171, { ...at(0.001, -0.023), ...metal })
      part(0, 0.111, 0.48, 0.131, { ...at(0.005, 0.116), ...stone })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.483 + 0.194 * k, 0.559 + 0.194 * k, 0.267, 0.118, {
            ...at(-0.002, -0.018),
            ...blue,
          })
      if (!simple)
        for (const n of signs) part(0, 0.216, 0.092, 0.237, { ...at(0.209 * n, 0.064), ...sand })
      if (!simple)
        part(0.81, 0.927, 0.15, 0.264, { ...at(-0.19, -0.064), ...blue, profile: taper(0.477) })
      if (!simple)
        part(0.691, 0.783, 0.172, 0.281, { ...at(0.19, -0.072), ...stone, profile: taper(0.51) })
      return
    }
    default:
      plan satisfies never
  }
}
