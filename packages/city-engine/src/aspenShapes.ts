import type { AspenStudiesPlan } from './aspenSites'
import type { SiteParts } from './siteParts'
export function aspenShape(plan: AspenStudiesPlan, model: SiteParts) {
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
    case 'FWONA': {
      part(0, 0.359, 0.547, 0.269, { ...at(0.005, -0.057), ...glass, yaw: 0.092 })
      part(0.303, 0.567, 0.228, 0.33, {
        ...at(-0.196, -0.042),
        ...metal,
        yaw: -0.073,
        profile: taper(0.703, 0.637),
      })
      part(0.319, 0.761, 0.208, 0.271, {
        ...at(-0.021, -0.011),
        ...ivory,
        yaw: 0.171,
        profile: taper(0.812, 0.934),
      })
      part(0.324, 1, 0.176, 0.319, {
        ...at(0.139, -0.012),
        ...metal,
        yaw: 0.218,
        profile: flare(0.326, 0.746),
      })
      part(0.282, 0.631, 0.136, 0.224, { ...at(0.219, 0.018), ...{ ...metal, skin: s.truss } })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.281, 0.121, 0.093, { ...at(-0.008 + 0.146 * k, 0.09), ...blue })
      if (!simple) part(0.247, 0.337, 0.564, 0.108, { ...at(0.021, 0.109), ...red, yaw: 0.091 })
      if (!simple) part(0, 0.076, 0.541, 0.13, { ...at(-0.011, 0.179), ...stone })
      if (!simple) part(0.757, 0.91, 0.148, 0.038, { ...at(0.169, 0.155), ...clear, yaw: -0.089 })
      return
    }

    case 'VRSK': {
      part(0, 1, 0.359, 0.201, { ...at(-0.058, -0.077), ...{ ...stone, skin: s.rack } })
      part(0, 0.679, 0.199, 0.18, { ...at(0.148, 0.034), ...glass })
      part(0.733, 0.841, 0.393, 0.19, { ...at(-0.087, 0.027), ...clear })
      part(0.288, 0.429, 0.377, 0.217, { ...at(0.026, 0.074), ...glass })
      if (!simple) part(0.531, 0.757, 0.113, 0.134, { ...at(-0.169, 0.111), ...pool })
      if (!simple) part(0.241, 0.417, 0.143, 0.138, { ...at(0.078, 0.159), ...amber })
      if (!simple) part(0.608, 0.798, 0.122, 0.151, { ...at(0.139, 0.062), ...metal })
      if (!simple) part(0, 0.21, 0.329, 0.283, { ...at(-0.089, 0.022), ...stone })
      if (!simple)
        part(0.88, 0.921, 0.384, 0.229, { ...at(-0.06, -0.059), ...{ ...metal, skin: s.truss } })
      return
    }

    case 'CBRS': {
      part(0, 0.118, 0.487, 0.482, { ...at(-0.032, 0.04), ...metal, round: true })
      part(0.096, 0.198, 0.308, 0.322, { ...at(-0.031, 0.041), ...{ ...glass, skin: 6 } })
      part(0, 1, 0.303, 0.191, { ...at(0.087, -0.137), ...{ ...blue, skin: s.cooler } })
      part(0, 0.842, 0.135, 0.156, { ...at(-0.186, -0.068), ...lattice })
      if (!simple)
        for (const n of signs)
          part(0.372, 0.767, 0.057, 0.139, { ...at(0.11 * n - 0.009, -0.042), ...blue })
      if (!simple)
        for (const n of signs)
          part(0.171, 0.474, 0.055, 0.054, { ...at(0.11 * n - 0.01, 0.024), ...metal })
      if (!simple)
        for (const n of signs)
          part(0.571, 0.643, 0.061, 0.136, { ...at(0.11 * n - 0.01, -0.017), ...pool })
      if (!simple)
        part(0.072, 0.139, 0.511, 0.506, {
          ...at(-0.029, 0.036),
          ...metal,
          round: true,
          ring: true,
        })
      if (!simple)
        part(0.836, 0.908, 0.224, 0.191, { ...at(0.123, -0.116), ...{ ...glass, skin: 6 } })
      return
    }

    case 'DLTR': {
      part(0, 0.628, 0.173, 0.272, { ...at(-0.207, -0.078), ...{ ...stone, skin: s.rack } })
      part(0, 1, 0.196, 0.194, { ...at(0.003, -0.119), ...lattice })
      part(0, 0.796, 0.168, 0.264, { ...at(0.19, -0.06), ...{ ...stone, skin: s.rack } })
      part(0.336, 0.444, 0.579, 0.207, { ...at(-0.005, 0.063), ...planted })
      part(0, 0.175, 0.169, 0.225, { ...at(-0.098, 0.124), ...glass })
      if (!simple)
        for (const n of signs) part(0, 0.37, 0.039, 0.043, { ...at(0.247 * n, 0.135), ...ivory })
      if (!simple) part(0, 0.087, 0.149, 0.161, { ...at(0.086, 0.168), ...metal })
      if (!simple)
        part(0.085, 0.143, 0.164, 0.179, { ...at(0.087, 0.17), ...{ ...metal, skin: s.truss } })
      if (!simple) part(0.32, 0.388, 0.512, 0.068, { ...at(-0.011, 0.161), ...ivory })
      if (!simple) part(0.153, 0.298, 0.393, 0.139, { ...at(-0.002, 0.031), ...clear })
      return
    }

    case 'CTSH': {
      for (const n of signs) part(0, 0.462, 0.133, 0.179, { ...at(0.071 * n, -0.031), ...glass })
      for (const n of signs)
        part(0.367, 0.856, 0.156, 0.237, { ...at(0.156 * n, -0.049), ...clear, yaw: -0.141 * n })
      part(0.764, 1, 0.416, 0.211, { ...at(0.026, -0.047), ...ivory })
      if (!simple)
        for (const n of signs)
          part(0.312, 0.411, 0.231, 0.229, { ...at(0.127 * n, -0.042), ...metal, yaw: -0.169 * n })
      if (!simple) part(0.809, 0.922, 0.31, 0.056, { ...at(-0.002, 0.064), ...blue })
      if (!simple) part(0.954, 0.982, 0.234, 0.239, { ...at(-0.033, -0.049), ...planted })
      if (!simple) part(0, 0.162, 0.33, 0.162, { ...at(-0.009, 0.121), ...sand })
      if (!simple) part(0.113, 0.183, 0.404, 0.135, { ...at(-0.014, 0.087), ...lattice })
      return
    }

    case 'MTB': {
      part(0.265, 1, 0.425, 0.241, { ...at(-0.011, -0.064), ...blue })
      part(0, 0.332, 0.379, 0.183, { ...at(-0.017, -0.069), ...clear })
      part(0.244, 0.363, 0.473, 0.303, { ...at(-0.011, -0.02), ...ivory })
      part(0, 0.071, 0.561, 0.347, { ...at(-0.012, 0.076), ...stone })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.068, 0.319, 0.04, 0.066, { ...at(0.174 * k, 0.086), ...ivory })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.309, 0.97, 0.028, 0.053, { ...at(0.122 * k, 0.044), ...ivory })
      if (!simple)
        for (const n of signs)
          part(0.262, 0.926, 0.042, 0.236, { ...at(0.202 * n, -0.038), ...ivory })
      if (!simple) part(0.965, 0.994, 0.443, 0.255, { ...at(-0.008, -0.065), ...metal })
      if (!simple) part(0.067, 0.112, 0.201, 0.213, { ...at(0.016, 0.11), ...sand })
      return
    }

    case 'VICI': {
      part(0, 0.816, 0.17, 0.338, { ...at(-0.152, -0.022), ...sand, yaw: -0.163 })
      part(0, 0.64, 0.188, 0.324, { ...at(0.166, -0.043), ...ivory, yaw: 0.234 })
      part(0, 1, 0.113, 0.125, { ...at(0.007, -0.159), ...sand, profile: taper(0.614) })
      part(0, 0.092, 0.134, 0.387, { ...at(-0.002, 0.079), ...pool })
      part(0.121, 0.214, 0.349, 0.075, { ...at(0.007, 0.12), ...stone })
      if (!simple)
        for (const n of signs) part(0, 0.272, 0.104, 0.162, { ...at(0.155 * n, 0.118), ...sand })
      if (!simple)
        for (const n of signs)
          part(0.244, 0.303, 0.175, 0.161, { ...at(0.127 * n, 0.126), ...metal })
      if (!simple) part(0.79, 0.906, 0.154, 0.157, { ...at(0.007, -0.156), ...glass })
      if (!simple)
        part(0.88, 0.984, 0.168, 0.163, { ...at(0.005, -0.16), ...red, profile: taper(0.32) })
      if (!simple) part(0.687, 0.77, 0.197, 0.293, { ...at(-0.141, -0.005), ...clear, yaw: -0.177 })
      if (!simple) part(0.551, 0.603, 0.218, 0.316, { ...at(0.151, -0.048), ...rail, yaw: 0.229 })
      return
    }

    case 'BSP': {
      part(0, 1, 0.21, 0.176, { ...at(-0.114, -0.125), ...{ ...metal, skin: s.truss } })
      part(0, 0.282, 0.322, 0.272, { ...at(0.048, 0.058), ...clear })
      part(0.324, 0.603, 0.341, 0.321, { ...at(0.016, 0.019), ...glass, yaw: -0.116 })
      part(0.633, 0.927, 0.506, 0.345, { ...at(0.004, 0.021), ...sand, yaw: 0.127 })
      if (!simple) part(0.267, 0.338, 0.386, 0.326, { ...at(0.047, 0.043), ...ivory })
      if (!simple) part(0.589, 0.658, 0.415, 0.337, { ...at(0.014, 0.024), ...ivory, yaw: -0.108 })
      if (!simple) part(0.735, 0.872, 0.422, 0.094, { ...at(0.009, 0.18), ...clear, yaw: 0.123 })
      if (!simple) part(0.905, 0.977, 0.35, 0.197, { ...at(0.02, 0.063), ...planted, yaw: 0.129 })
      if (!simple) part(0, 0.265, 0.152, 0.162, { ...at(-0.173, 0.12), ...metal })
      return
    }

    case 'OTIS': {
      for (const n of signs) part(0, 1, 0.178, 0.24, { ...at(0.114 * n, -0.023), ...lattice })
      part(0.873, 0.971, 0.496, 0.226, { ...at(0.007, -0.055), ...glass })
      part(0.56, 0.792, 0.137, 0.104, { ...at(-0.119, 0.098), ...metal })
      part(0.181, 0.425, 0.139, 0.102, { ...at(0.113, 0.098), ...blue })
      if (!simple)
        for (const n of signs) part(0, 0.101, 0.186, 0.141, { ...at(0.114 * n, 0.122), ...sand })
      if (!simple)
        for (const n of signs)
          part(0.081, 0.844, 0.188, 0.038, {
            ...at(0.116 * n, 0.088),
            ...{ ...metal, skin: s.truss },
          })
      if (!simple) part(0.633, 0.744, 0.09, 0.036, { ...at(-0.118, 0.151), ...pool })
      if (!simple) part(0.219, 0.353, 0.089, 0.044, { ...at(0.117, 0.151), ...ivory })
      if (!simple) part(0.772, 0.819, 0.442, 0.21, { ...at(0.012, -0.06), ...metal })
      return
    }

    case 'TW': {
      part(0, 1, 0.123, 0.267, { ...at(-0.225, -0.043), ...glass })
      part(0, 0.679, 0.134, 0.24, { ...at(-0.093, 0.013), ...clear })
      part(0, 0.53, 0.123, 0.245, { ...at(0.087, -0.032), ...blue })
      part(0, 0.81, 0.13, 0.221, { ...at(0.21, 0.06), ...glass })
      part(0.357, 0.437, 0.494, 0.095, { ...at(0.012, -0.097), ...ivory })
      if (!simple) part(0.284, 0.497, 0.128, 0.145, { ...at(0.003, -0.07), ...amber })
      if (!simple) part(0.514, 0.59, 0.241, 0.098, { ...at(-0.165, 0.081), ...planted })
      if (!simple) part(0.269, 0.343, 0.244, 0.083, { ...at(0.117, 0.114), ...red })
      if (!simple) part(0, 0.144, 0.384, 0.184, { ...at(-0.009, 0.042), ...stone })
      return
    }

    case 'CNP': {
      part(0, 1, 0.137, 0.132, { ...at(-0.183, -0.123), ...lattice, profile: taper(0.621) })
      part(0, 0.596, 0.317, 0.271, { ...at(0.085, -0.07), ...{ ...blue, skin: s.cooler } })
      part(0.726, 0.793, 0.429, 0.104, { ...at(-0.098, -0.109), ...metal })
      part(0.124, 0.217, 0.449, 0.063, { ...at(0.008, 0.144), ...blue })
      part(0, 0.272, 0.085, 0.308, { ...at(0.179, 0.03), ...pool })
      if (!simple)
        for (const n of signs)
          part(0.618, 0.77, 0.06, 0.053, {
            ...at(-0.139 + 0.132 * n, -0.118),
            ...ivory,
            round: true,
          })
      if (!simple) part(0, 0.193, 0.078, 0.184, { ...at(-0.21, 0.089), ...stone })
      if (!simple) part(0.517, 0.641, 0.218, 0.26, { ...at(0.109, -0.043), ...clear })
      if (!simple)
        part(0.309, 0.414, 0.178, 0.161, { ...at(-0.167, -0.089), ...{ ...metal, skin: s.truss } })
      return
    }

    case 'CHD': {
      part(0, 0.616, 0.303, 0.269, {
        ...at(-0.064, -0.076),
        ...clear,
        round: true,
        profile: flare(0.807),
      })
      part(0.573, 0.878, 0.315, 0.274, {
        ...at(-0.064, -0.076),
        ...ivory,
        round: true,
        profile: taper(0.37),
      })
      part(0.831, 1, 0.147, 0.136, { ...at(-0.064, -0.076), ...amber, round: true })
      part(0.511, 0.594, 0.186, 0.064, { ...at(0.115, -0.066), ...metal })
      part(0, 0.149, 0.26, 0.166, { ...at(0.118, -0.037), ...metal })
      part(0, 0.266, 0.172, 0.164, { ...at(0.129, 0.149), ...ivory, round: true, ring: true })
      if (!simple) part(0.121, 0.549, 0.059, 0.094, { ...at(0.207, -0.055), ...glass })
      if (!simple) part(0.152, 0.466, 0.203, 0.088, { ...at(-0.068, 0.035), ...amber })
      if (!simple)
        part(0.234, 0.279, 0.194, 0.177, { ...at(0.134, 0.149), ...blue, round: true, ring: true })
      return
    }

    case 'BBD': {
      part(0, 1, 0.181, 0.229, { ...at(-0.166, -0.084), ...red })
      part(0, 0.174, 0.571, 0.144, { ...at(0.023, -0.127), ...stone })
      part(0.282, 0.375, 0.411, 0.09, { ...at(-0.002, -0.002), ...ivory })
      part(0, 0.43, 0.207, 0.212, { ...at(0.204, 0.044), ...clear, round: true })
      if (!simple) part(0.296, 0.37, 0.077, 0.27, { ...at(0.13, 0.078), ...sand })
      if (!simple) part(0, 0.239, 0.291, 0.083, { ...at(0.052, 0.171), ...stone })
      if (!simple) part(0.132, 0.773, 0.071, 0.214, { ...at(-0.151, 0.061), ...glass })
      if (!simple)
        part(0.362, 0.446, 0.233, 0.225, { ...at(0.204, 0.044), ...metal, round: true, ring: true })
      if (!simple) part(0, 0.084, 0.213, 0.19, { ...at(-0.022, 0.069), ...planted })
      return
    }

    case 'ES': {
      for (const n of signs)
        part(0, 0.882, 0.087, 0.13, { ...at(0.201 * n, -0.064), ...{ ...metal, skin: s.truss } })
      part(0.771, 0.921, 0.562, 0.153, { ...at(0.003, -0.064), ...metal })
      part(0.8, 1, 0.123, 0.153, { ...at(0.204, -0.056), ...metal })
      part(0, 0.354, 0.211, 0.173, { ...at(-0.111, 0.099), ...blue })
      part(0, 0.49, 0.172, 0.216, { ...at(0.124, 0.116), ...{ ...blue, skin: s.cooler } })
      if (!simple)
        for (const n of signs)
          part(0.465, 0.794, 0.056, 0.063, { ...at(0.123 * n, -0.041), ...ivory, round: true })
      if (!simple)
        for (const n of signs)
          part(0.542, 0.603, 0.088, 0.091, {
            ...at(0.122 * n, -0.037),
            ...ivory,
            round: true,
            ring: true,
          })
      if (!simple) part(0.159, 0.201, 0.241, 0.054, { ...at(-0.012, 0.108), ...clear })
      if (!simple) part(0.402, 0.486, 0.197, 0.21, { ...at(0.12, 0.103), ...amber })
      return
    }

    case 'FE': {
      part(0, 1, 0.145, 0.135, { ...at(-0.189, -0.108), ...lattice, profile: taper(0.451) })
      part(0, 0.79, 0.133, 0.136, {
        ...at(0.028, -0.038),
        ...{ ...metal, skin: s.truss },
        profile: taper(0.463),
      })
      part(0, 0.613, 0.139, 0.131, { ...at(0.211, 0.096), ...lattice, profile: taper(0.563) })
      part(0.676, 0.728, 0.297, 0.058, { ...at(-0.081, -0.076), ...metal, yaw: -0.336 })
      part(0.491, 0.549, 0.292, 0.047, { ...at(0.13, 0.043), ...metal, yaw: -0.623 })
      part(0, 0.305, 0.304, 0.214, { ...at(-0.071, 0.122), ...glass })
      if (!simple) part(0.861, 0.908, 0.225, 0.077, { ...at(-0.19, -0.108), ...ivory })
      if (!simple) part(0.696, 0.747, 0.171, 0.083, { ...at(0.029, -0.024), ...sand })
      if (!simple) part(0.544, 0.593, 0.194, 0.079, { ...at(0.209, 0.089), ...blue })
      if (!simple) part(0.264, 0.338, 0.347, 0.219, { ...at(-0.079, 0.117), ...ivory })
      return
    }

    case 'ZM': {
      part(0, 1, 0.189, 0.192, { ...at(-0.111, -0.082), ...clear })
      part(0, 0.783, 0.197, 0.206, { ...at(0.116, -0.093), ...glass })
      part(0, 0.68, 0.188, 0.135, { ...at(-0.112, 0.071), ...metal })
      part(0, 0.516, 0.198, 0.153, { ...at(0.107, 0.089), ...clear })
      part(0.351, 0.442, 0.469, 0.085, { ...at(0.001, 0.123), ...blue })
      if (!simple)
        for (const n of signs)
          part(0.148, 0.619, 0.039, 0.091, { ...at(0.204 * n, 0.105), ...blue })
      if (!simple)
        part(0.583, 0.714, 0.165, 0.11, {
          ...at(0.225, -0.028),
          ...blue,
          yaw: -0.281,
          profile: taper(0.765),
        })
      if (!simple) part(0.599, 0.693, 0.092, 0.091, { ...at(0.293, -0.019), ...stone })
      if (!simple) part(0.155, 0.203, 0.428, 0.076, { ...at(0.012, 0.123), ...blue })
      return
    }

    case 'DRI': {
      part(0, 1, 0.409, 0.114, { ...at(0.003, -0.16), ...sand })
      part(0.576, 0.704, 0.527, 0.223, { ...at(-0.014, -0.098), ...metal })
      part(0, 0.194, 0.469, 0.139, { ...at(0.002, 0.082), ...ivory })
      part(0, 0.402, 0.196, 0.065, { ...at(-0.122, 0.205), ...blue })
      part(0, 0.271, 0.188, 0.066, { ...at(0.122, 0.206), ...red })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.179, 0.243, 0.103, 0.105, { ...at(0.144 * k, 0.078), ...metal, round: true })
      if (!simple) part(0.412, 0.504, 0.341, 0.174, { ...at(0.003, -0.118), ...clear })
      if (!simple)
        part(0.86, 0.936, 0.375, 0.167, { ...at(-0.002, -0.143), ...{ ...blue, skin: s.cooler } })
      if (!simple) part(0.121, 0.197, 0.456, 0.176, { ...at(0.001, 0.022), ...sand })
      return
    }

    case 'CLS': {
      part(0, 1, 0.228, 0.204, { ...at(-0.153, -0.086), ...{ ...stone, skin: s.rack } })
      part(0, 0.621, 0.234, 0.216, { ...at(0.135, 0.002), ...{ ...blue, skin: s.cooler } })
      part(0.141, 0.216, 0.382, 0.101, { ...at(-0.021, 0.131), ...lattice })
      part(0, 0.241, 0.118, 0.128, { ...at(-0.161, 0.141), ...metal })
      for (const n of signs)
        part(0.446, 0.514, 0.316, 0.058, { ...at(0.033, -0.042 + 0.063 * n), ...metal })
      if (!simple) part(0.347, 0.846, 0.171, 0.131, { ...at(-0.185, 0.022), ...blue })
      if (!simple)
        part(0.437, 0.662, 0.23, 0.123, { ...at(0.166, 0.079), ...{ ...glass, skin: 6 } })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.185, 0.264, 0.061, 0.064, { ...at(-0.021 + 0.091 * k, 0.127), ...ivory })
      return
    }

    case 'WST': {
      part(0, 0.509, 0.29, 0.286, { ...at(-0.082, -0.084), ...clear, round: true })
      part(0.475, 0.672, 0.296, 0.289, {
        ...at(-0.081, -0.086),
        ...ivory,
        round: true,
        profile: taper(0.612),
      })
      part(0.619, 0.882, 0.198, 0.196, { ...at(-0.082, -0.085), ...metal, round: true })
      part(0.789, 1, 0.176, 0.184, { ...at(-0.083, -0.085), ...stone, round: true })
      part(0, 0.21, 0.271, 0.19, { ...at(0.143, 0.111), ...blue })
      if (!simple)
        part(0.621, 0.73, 0.238, 0.234, {
          ...at(-0.081, -0.083),
          ...metal,
          round: true,
          ring: true,
        })
      if (!simple)
        part(0.812, 0.892, 0.231, 0.228, {
          ...at(-0.082, -0.086),
          ...stone,
          round: true,
          ring: true,
        })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.206, 0.304, 0.068, 0.07, {
            ...at(0.145 + 0.081 * k, 0.111),
            ...metal,
            round: true,
          })
      if (!simple)
        part(0.213, 0.271, 0.316, 0.309, {
          ...at(-0.084, -0.085),
          ...pool,
          round: true,
          ring: true,
        })
      return
    }

    case 'VG': {
      part(0, 1, 0.23, 0.131, { ...at(-0.015, -0.164), ...{ ...blue, skin: s.cooler } })
      for (const n of signs)
        part(0, 0.395, 0.211, 0.198, { ...at(0.147 * n, 0.039), ...ivory, round: true })
      part(0, 0.089, 0.39, 0.102, { ...at(0.008, 0.213), ...pool })
      part(0.327, 0.398, 0.064, 0.372, { ...at(0.009, 0.063), ...lattice })
      if (!simple)
        for (const n of signs)
          part(0.395, 0.485, 0.068, 0.119, { ...at(0.121 * n, 0.05), ...metal })
      if (!simple) part(0.429, 0.497, 0.331, 0.057, { ...at(-0.01, 0.01), ...metal })
      if (!simple)
        part(0.333, 0.641, 0.047, 0.069, { ...at(0.01, 0.174), ...{ ...metal, skin: s.truss } })
      if (!simple) part(0.617, 0.665, 0.081, 0.19, { ...at(-0.013, 0.192), ...metal })
      if (!simple) part(0.701, 0.819, 0.218, 0.099, { ...at(0.001, -0.078), ...clear })
      return
    }

    case 'HBAN': {
      part(0, 0.247, 0.529, 0.342, { ...at(-0.011, -0.027), ...stone })
      part(0.202, 1, 0.231, 0.237, { ...at(-0.106, -0.036), ...clear })
      part(0.223, 0.821, 0.193, 0.201, { ...at(0.109, -0.072), ...glass })
      part(0.809, 0.978, 0.25, 0.24, {
        ...at(-0.107, -0.041),
        ...planted,
        profile: taper(0.328, 0.943),
      })
      part(0.698, 0.853, 0.22, 0.228, {
        ...at(0.112, -0.071),
        ...planted,
        profile: taper(0.329, 0.967),
      })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.119, 0.602, 0.061, 0.103, { ...at(0.131 * k, 0.104), ...metal })
      if (!simple) part(0.188, 0.296, 0.458, 0.221, { ...at(0.011, 0.114), ...sand })
      if (!simple) part(0.338, 0.423, 0.306, 0.167, { ...at(0.064, -0.066), ...ivory })
      return
    }

    case 'AER': {
      part(0, 0.567, 0.127, 0.484, { ...at(0.009, 0.037), ...metal, round: true })
      for (const n of signs)
        part(0.251, 0.414, 0.332, 0.089, { ...at(0.134 * n, -0.018), ...metal, yaw: 0.467 * n })
      part(0.411, 1, 0.071, 0.174, { ...at(0, -0.144), ...blue, profile: taper(0.421, 0.735) })
      if (!simple)
        for (const n of signs)
          part(0.113, 0.296, 0.087, 0.083, { ...at(0.145 * n, 0.019), ...stone, round: true })
      if (!simple) part(0.429, 0.49, 0.132, 0.152, { ...at(0.017, 0.176), ...clear })
      if (!simple)
        for (const n of signs)
          part(0.61, 0.683, 0.139, 0.07, { ...at(0.067 * n, -0.181), ...ivory, yaw: 0.222 * n })
      return
    }

    case 'PPG': {
      part(0, 0.751, 0.292, 0.269, { ...at(-0.037, -0.046), ...glass })
      part(0.713, 0.943, 0.261, 0.241, { ...at(-0.037, -0.046), ...glass, profile: taper(0.752) })
      part(0.44, 1, 0.073, 0.068, { ...at(-0.177, -0.162), ...metal, profile: taper(0.143) })
      part(0.44, 1, 0.074, 0.072, { ...at(0.099, 0.071), ...metal, profile: taper(0.156) })
      part(0, 0.354, 0.19, 0.148, { ...at(0.179, -0.128), ...clear })
      part(0, 0.401, 0.247, 0.157, { ...at(-0.147, 0.149), ...glass })
      if (!simple)
        for (const n of signs)
          part(0.534, 1, 0.075, 0.075, {
            ...at(-0.037 + 0.137 * n, -0.046 - 0.122 * n),
            ...metal,
            profile: taper(0.113),
          })
      if (!simple)
        for (const n of signs)
          part(0.286, 0.531, 0.048, 0.05, {
            ...at(0.183 + 0.082 * n, -0.091),
            ...metal,
            profile: taper(0.155),
          })
      if (!simple)
        for (const n of signs)
          part(0.304, 0.571, 0.051, 0.054, {
            ...at(-0.147 + 0.113 * n, 0.179),
            ...metal,
            profile: taper(0.141),
          })
      if (!simple) part(0, 0.135, 0.227, 0.201, { ...at(0.127, 0.115), ...pool })
      if (!simple) part(0.644, 0.713, 0.293, 0.28, { ...at(-0.036, -0.042), ...rail })
      return
    }

    case 'ULTA': {
      part(0, 1, 0.401, 0.125, { ...at(0.024, -0.153), ...clear, exposedTop: true })
      part(0, 0.19, 0.542, 0.197, { ...at(-0.012, 0.034), ...sand })
      for (const k of [-1, 0, 1])
        part(0.159, 0.41, 0.102, 0.104, { ...at(-0.046 + 0.139 * k, 0.036), ...metal, round: true })
      if (!simple)
        part(0.33, 0.667, 0.082, 0.086, {
          ...at(-0.185, 0.036),
          ...red,
          round: true,
          profile: taper(0.69),
        })
      if (!simple) part(0.356, 0.526, 0.087, 0.088, { ...at(-0.046, 0.036), ...sand, round: true })
      if (!simple) part(0.391, 0.787, 0.087, 0.084, { ...at(0.093, 0.036), ...amber, round: true })
      if (!simple) part(0, 0.171, 0.168, 0.168, { ...at(0.167, 0.187), ...ivory, round: true })
      if (!simple)
        part(0.11, 0.194, 0.18, 0.18, { ...at(0.167, 0.186), ...metal, round: true, ring: true })
      if (!simple) part(0.918, 0.973, 0.444, 0.145, { ...at(-0.026, -0.127), ...metal })
      return
    }

    case 'IHG': {
      part(0, 1, 0.354, 0.21, { ...at(-0.069, -0.067), ...clear })
      part(0, 0.812, 0.135, 0.207, { ...at(0.151, -0.037), ...glass })
      part(0, 0.255, 0.464, 0.209, { ...at(-0.002, 0.111), ...ivory })
      part(0.773, 0.89, 0.394, 0.224, { ...at(0.041, 0.007), ...pool })
      if (!simple) part(0.768, 0.957, 0.093, 0.122, { ...at(0.181, 0.021), ...metal })
      if (!simple) part(0.903, 0.97, 0.193, 0.17, { ...at(0.161, 0.054), ...blue })
      if (!simple) part(0.277, 0.711, 0.273, 0.179, { ...at(-0.096, -0.021), ...lattice })
      if (!simple) part(0.136, 0.214, 0.388, 0.102, { ...at(-0.002, 0.198), ...glass })
      if (!simple) part(0, 0.093, 0.547, 0.096, { ...at(-0.009, 0.241), ...pool })
      return
    }

    case 'DOV': {
      part(0, 0.603, 0.282, 0.278, { ...at(-0.056, -0.027), ...metal, round: true })
      part(0.496, 1, 0.205, 0.201, { ...at(-0.055, -0.029), ...blue, round: true })
      part(0.174, 0.292, 0.241, 0.113, { ...at(-0.159, 0.031), ...stone })
      part(0.409, 0.517, 0.276, 0.107, { ...at(0.171, -0.003), ...metal })
      part(0, 0.331, 0.225, 0.234, { ...at(0.158, 0.12), ...{ ...blue, skin: s.cooler } })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.689 + 0.102 * k, 0.727 + 0.102 * k, 0.237, 0.238, {
            ...at(-0.056, -0.033),
            ...metal,
            round: true,
            ring: true,
          })
      if (!simple) part(0.283, 0.439, 0.057, 0.063, { ...at(0.156, 0.116), ...stone })
      if (!simple)
        part(0.419, 0.506, 0.152, 0.151, { ...at(0.156, 0.116), ...red, round: true, ring: true })
      if (!simple) part(0.442, 0.492, 0.133, 0.038, { ...at(0.156, 0.116), ...metal })
      if (!simple) part(0, 0.126, 0.475, 0.218, { ...at(-0.005, 0.104), ...stone })
      return
    }
    default:
      plan satisfies never
  }
}
