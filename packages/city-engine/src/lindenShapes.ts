import type { LindenStudiesPlan } from './lindenSites'
import type { SiteParts } from './siteParts'
export function lindenShape(plan: LindenStudiesPlan, model: SiteParts) {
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
    case 'CASY': {
      part(0, 0.569, 0.286, 0.179, { ...at(-0.132, -0.113), ...clear })
      part(0, 1, 0.181, 0.153, { ...at(0.116, -0.112), ...sand })
      part(0.436, 0.515, 0.541, 0.223, { ...at(-0.031, 0.093), ...red })
      part(0.447, 0.512, 0.121, 0.312, { ...at(0.187, 0.017), ...red })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.217, 0.064, 0.083, { ...at(0.177 * k - 0.03, 0.139), ...metal })
      if (!simple)
        for (const n of signs)
          part(0, 0.469, 0.041, 0.129, { ...at(-0.027 + 0.216 * n, 0.032), ...ivory })
      if (!simple)
        part(0.629, 0.883, 0.133, 0.071, { ...at(0.112, -0.029), ...{ ...blue, skin: s.cooler } })
      if (!simple) part(0.667, 0.712, 0.101, 0.041, { ...at(0.115, 0.001), ...amber })
      return
    }

    case 'RJF': {
      part(0, 1, 0.176, 0.342, { ...at(-0.179, -0.041), ...glass, yaw: -0.061 })
      part(0, 0.694, 0.294, 0.154, { ...at(0.131, -0.139), ...ivory })
      part(0.229, 0.338, 0.304, 0.111, { ...at(-0.015, -0.119), ...metal })
      part(0, 0.074, 0.306, 0.247, { ...at(0.066, 0.109), ...pool, round: true })
      if (!simple)
        part(0.052, 0.348, 0.089, 0.092, {
          ...at(0.087, 0.117),
          ...red,
          yaw: 0.542,
          profile: taper(0.479),
        })
      if (!simple) part(0.258, 0.444, 0.143, 0.056, { ...at(0.045, 0.111), ...amber, yaw: -0.579 })
      if (!simple) part(0.274, 0.439, 0.119, 0.048, { ...at(0.147, -0.049), ...blue })
      if (!simple) part(0.464, 0.589, 0.097, 0.049, { ...at(0.048, -0.046), ...sand })
      if (!simple) part(0.447, 0.719, 0.125, 0.092, { ...at(-0.157, 0.092), ...metal })
      if (!simple) part(0.876, 0.931, 0.211, 0.276, { ...at(-0.189, -0.033), ...clear })
      return
    }

    case 'PUK': {
      part(0, 1, 0.215, 0.222, { ...at(-0.006, -0.076), ...red })
      for (const n of signs)
        part(0, 0.783, 0.167, 0.351, {
          ...at(0.176 * n, 0.015),
          ...clear,
          round: true,
          yaw: -0.386 * n,
          profile: taper(0.791),
        })
      part(0.349, 0.431, 0.521, 0.073, { ...at(-0.004, 0.023), ...metal })
      part(0, 0.221, 0.318, 0.186, { ...at(0.009, 0.165), ...ivory })
      if (!simple)
        for (const n of signs)
          part(0.639, 0.679, 0.174, 0.073, { ...at(0.136 * n, 0.033), ...glass })
      if (!simple) part(0.186, 0.259, 0.368, 0.14, { ...at(0.01, 0.211), ...red })
      if (!simple)
        part(0.814, 0.872, 0.226, 0.238, {
          ...at(-0.005, -0.079),
          ...metal,
          round: true,
          ring: true,
        })
      if (!simple) part(0.237, 0.672, 0.096, 0.095, { ...at(-0.057, 0.015), ...glass })
      return
    }

    case 'KHC': {
      part(0, 0.177, 0.624, 0.371, { ...at(-0.008, 0.041), ...planted })
      part(0.14, 0.813, 0.193, 0.197, {
        ...at(-0.175, -0.082),
        ...red,
        round: true,
        profile: flare(0.793),
      })
      part(0.143, 0.674, 0.237, 0.239, {
        ...at(0.134, -0.081),
        ...red,
        round: true,
        profile: flare(0.775),
      })
      part(0.786, 1, 0.129, 0.134, { ...at(-0.175, -0.082), ...ivory, round: true })
      part(0.618, 0.773, 0.162, 0.16, { ...at(0.135, -0.082), ...ivory, round: true })
      if (!simple)
        part(0.373, 0.548, 0.192, 0.193, { ...at(-0.175, -0.082), ...ivory, round: true })
      if (!simple) part(0.347, 0.494, 0.23, 0.228, { ...at(0.135, -0.082), ...ivory, round: true })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.136, 0.261, 0.129, 0.126, { ...at(0.169 * k, 0.129), ...sand })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.25, 0.347, 0.092, 0.086, { ...at(0.173 * k, 0.132), ...red, round: true })
      if (!simple)
        part(0.679, 0.711, 0.21, 0.207, { ...at(0.138, -0.083), ...metal, round: true, ring: true })
      return
    }

    case 'ARES': {
      part(0, 0.219, 0.579, 0.392, { ...at(0, 0.008), ...stone, yaw: -0.093 })
      part(0.174, 1, 0.107, 0.128, { ...at(0.041, -0.054), ...amber })
      part(0.19, 0.401, 0.479, 0.285, { ...at(-0.051, 0.021), ...clear, yaw: -0.137 })
      part(0.441, 0.656, 0.424, 0.243, { ...at(0.052, -0.012), ...glass, yaw: 0.164 })
      part(0.684, 0.906, 0.341, 0.279, { ...at(0.01, 0.01), ...clear, yaw: -0.29 })
      if (!simple)
        part(0.884, 0.952, 0.232, 0.188, { ...at(-0.021, -0.015), ...planted, yaw: -0.16 })
      if (!simple) part(0.39, 0.43, 0.497, 0.291, { ...at(-0.04, 0.018), ...metal, yaw: -0.137 })
      if (!simple) part(0.648, 0.674, 0.439, 0.264, { ...at(0.051, -0.013), ...ivory, yaw: 0.164 })
      if (!simple) part(0.894, 0.927, 0.375, 0.282, { ...at(0.019, 0.021), ...rail, yaw: -0.29 })
      if (!simple) part(0, 0.199, 0.223, 0.171, { ...at(0.017, 0.145), ...sand })
      return
    }

    case 'EME': {
      part(0, 1, 0.264, 0.257, { ...at(-0.136, -0.067), ...{ ...metal, skin: s.truss } })
      part(0, 0.868, 0.244, 0.231, { ...at(0.121, -0.042), ...lattice })
      part(0.233, 0.596, 0.261, 0.143, { ...at(0.01, 0.121), ...{ ...blue, skin: s.cooler } })
      part(0.557, 0.689, 0.459, 0.125, { ...at(0.01, 0.074), ...metal })
      part(0, 0.727, 0.067, 0.176, { ...at(0.289, -0.013), ...{ ...metal, skin: s.truss } })
      if (!simple) part(0.361, 0.799, 0.08, 0.099, { ...at(-0.195, 0.082), ...blue })
      if (!simple) part(0.316, 0.713, 0.082, 0.116, { ...at(0.151, 0.057), ...stone })
      if (!simple) part(0.731, 0.802, 0.221, 0.083, { ...at(-0.103, 0.089), ...blue })
      if (!simple) part(0.652, 0.709, 0.201, 0.081, { ...at(0.082, 0.09), ...stone })
      if (!simple) part(0.174, 0.26, 0.286, 0.161, { ...at(0.01, 0.128), ...sand })
      return
    }

    case 'FWONK': {
      part(0, 1, 0.127, 0.184, { ...at(-0.243, -0.07), ...lattice })
      part(0, 0.429, 0.427, 0.118, { ...at(0.021, -0.146), ...metal })
      part(0.358, 0.481, 0.499, 0.276, { ...at(0.022, 0.004), ...red })
      part(0, 0.068, 0.568, 0.147, { ...at(0.013, 0.181), ...stone })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.396, 0.041, 0.201, { ...at(0.027 + 0.151 * k, 0.03), ...ivory })
      if (!simple) part(0.677, 0.914, 0.181, 0.239, { ...at(-0.247, -0.062), ...clear })
      if (!simple) part(0.721, 0.865, 0.118, 0.046, { ...at(-0.245, 0.061), ...amber })
      if (!simple)
        for (const n of signs) part(0.059, 0.137, 0.062, 0.146, { ...at(0.117 * n, 0.159), ...red })
      if (!simple) part(0.434, 0.47, 0.336, 0.069, { ...at(0.067, 0.119), ...ivory })
      return
    }

    case 'CCJ': {
      part(0, 1, 0.288, 0.212, { ...at(-0.101, -0.064), ...lattice, profile: taper(0.531) })
      part(0.103, 0.827, 0.06, 0.089, { ...at(-0.101, 0.042), ...pool })
      part(0, 0.239, 0.317, 0.308, { ...at(-0.101, 0.052), ...stone, round: true, ring: true })
      part(0, 0.419, 0.233, 0.192, { ...at(0.143, 0.015), ...metal })
      if (!simple) part(0.812, 0.949, 0.233, 0.232, { ...at(-0.105, -0.051), ...clear })
      if (!simple) part(0.549, 0.617, 0.317, 0.067, { ...at(0.03, 0.074), ...metal })
      if (!simple) part(0.264, 0.571, 0.065, 0.067, { ...at(0.152, 0.078), ...stone })
      if (!simple)
        part(0.143, 0.316, 0.166, 0.167, {
          ...at(-0.101, 0.066),
          ...metal,
          round: true,
          ring: true,
        })
      if (!simple)
        part(0, 0.208, 0.24, 0.166, { ...at(0.146, 0.172), ...{ ...blue, skin: s.cooler } })
      return
    }

    case 'CPAY': {
      part(0, 1, 0.411, 0.09, { ...at(-0.039, -0.062), ...clear, yaw: 0.296 })
      part(0, 0.766, 0.426, 0.094, { ...at(0.027, 0.049), ...blue, yaw: -0.317 })
      part(0.282, 0.524, 0.128, 0.091, { ...at(0.029, 0.083), ...amber, yaw: -0.317 })
      part(0, 0.125, 0.499, 0.247, { ...at(-0.019, 0.008), ...metal })
      if (!simple) part(0.824, 0.919, 0.405, 0.044, { ...at(-0.03, -0.01), ...stone, yaw: 0.296 })
      if (!simple)
        for (const n of signs)
          part(0.401 + 0.069 * n, 0.427 + 0.069 * n, 0.102, 0.036, {
            ...at(0.036, 0.141),
            ...sand,
            yaw: -0.316,
          })
      if (!simple) part(0.296, 0.513, 0.026, 0.041, { ...at(0.038, 0.141), ...metal })
      if (!simple) part(0, 0.265, 0.129, 0.239, { ...at(-0.197, 0.024), ...planted })
      return
    }

    case 'ATO': {
      part(0, 1, 0.141, 0.179, { ...at(-0.198, -0.119), ...{ ...blue, skin: s.cooler } })
      part(0, 0.434, 0.382, 0.122, { ...at(0.054, -0.157), ...stone })
      part(0.189, 0.257, 0.071, 0.39, { ...at(-0.077, 0.052), ...red })
      part(0.178, 0.255, 0.059, 0.304, { ...at(0.094, 0.034), ...amber })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.201, 0.149, 0.111, { ...at(0.182 * k, 0.171), ...ivory })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.197, 0.29, 0.167, 0.138, {
            ...at(0.182 * k, 0.171),
            ...sand,
            profile: taper(0.514),
          })
      if (!simple) part(0.251, 0.318, 0.339, 0.11, { ...at(-0.043, -0.114), ...metal })
      if (!simple) part(0.793, 0.939, 0.184, 0.199, { ...at(-0.164, -0.096), ...lattice })
      if (!simple)
        part(0, 0.147, 0.141, 0.145, { ...at(0.221, 0.008), ...metal, round: true, ring: true })
      return
    }

    case 'VLTO': {
      part(0, 1, 0.351, 0.198, { ...at(0.016, -0.113), ...ivory })
      part(0, 0.297, 0.5, 0.205, { ...at(-0.002, 0.091), ...stone })
      part(0.428, 0.836, 0.039, 0.055, { ...at(0.036, -0.003), ...blue })
      if (!simple) part(0.278, 0.547, 0.113, 0.112, { ...at(-0.139, 0.116), ...pool, round: true })
      if (!simple) part(0.256, 0.561, 0.111, 0.113, { ...at(0, 0.115), ...clear, round: true })
      if (!simple) part(0.271, 0.594, 0.11, 0.116, { ...at(0.136, 0.114), ...blue, round: true })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.486, 0.525, 0.117, 0.119, {
            ...at(0.137 * k, 0.115),
            ...metal,
            round: true,
            ring: true,
          })
      if (!simple) part(0.627, 0.792, 0.089, 0.076, { ...at(0.118, 0.013), ...glass })
      if (!simple) part(0.901, 0.961, 0.372, 0.201, { ...at(0.02, -0.119), ...metal })
      return
    }

    case 'DTE': {
      part(0, 1, 0.371, 0.181, { ...at(-0.074, -0.134), ...glass })
      for (const n of signs)
        part(0, 0.39, 0.159, 0.242, { ...at(0.178 * n, 0.057), ...{ ...blue, skin: s.cooler } })
      part(0.617, 0.684, 0.558, 0.09, { ...at(0.001, -0.011), ...{ ...metal, skin: s.truss } })
      part(0, 0.104, 0.178, 0.113, { ...at(-0.015, 0.147), ...planted })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0.348, 0.553, 0.042, 0.057, {
              ...at(0.178 * n, 0.052 + 0.081 * k),
              ...ivory,
              round: true,
            })
      if (!simple)
        for (const n of signs) part(0, 0.847, 0.059, 0.065, { ...at(0.174 * n, -0.063), ...metal })
      if (!simple) part(0.79, 0.857, 0.513, 0.079, { ...at(0.012, -0.081), ...lattice })
      if (!simple) part(0, 0.248, 0.123, 0.206, { ...at(-0.062, -0.006), ...ivory })
      return
    }

    case 'FLEX': {
      part(0, 1, 0.221, 0.142, { ...at(-0.144, -0.151), ...{ ...stone, skin: s.rack } })
      part(0, 0.774, 0.213, 0.191, { ...at(0.151, -0.089), ...{ ...blue, skin: s.cooler } })
      part(0, 0.178, 0.477, 0.228, { ...at(0.02, 0.093), ...{ ...glass, skin: 6 } })
      part(0.569, 0.678, 0.489, 0.179, { ...at(0.012, -0.027), ...metal })
      if (!simple)
        for (const n of signs)
          part(0.128, 0.339, 0.134, 0.137, {
            ...at(0.16 * n, 0.169),
            ...metal,
            round: true,
            ring: true,
          })
      if (!simple)
        for (const n of signs)
          part(0.429, 0.501, 0.357, 0.041, {
            ...at(-0.004, 0.044 + 0.077 * n),
            ...{ ...metal, skin: s.truss },
          })
      if (!simple)
        part(0.267, 0.662, 0.117, 0.087, { ...at(-0.023, 0.072), ...ivory, profile: flare(0.42) })
      if (!simple) part(0.762, 0.815, 0.237, 0.198, { ...at(-0.129, -0.106), ...sand })
      return
    }

    case 'ATI': {
      for (const n of signs)
        part(0, 0.921, 0.087, 0.208, { ...at(0.201 * n, -0.01), ...{ ...metal, skin: s.truss } })
      part(0.116, 0.321, 0.491, 0.282, { ...at(0.004, -0.012), ...stone })
      part(0.523, 0.787, 0.498, 0.265, { ...at(0.005, -0.017), ...metal })
      part(0.732, 1, 0.167, 0.166, { ...at(0.006, -0.017), ...metal, round: true })
      part(0.294, 0.554, 0.186, 0.171, { ...at(0.018, 0.013), ...red })
      if (!simple) part(0.487, 0.562, 0.254, 0.158, { ...at(0.007, 0.03), ...amber })
      if (!simple) part(0.271, 0.346, 0.293, 0.168, { ...at(0.017, 0.046), ...sand })
      if (!simple)
        part(0.868, 0.951, 0.202, 0.197, {
          ...at(0.002, -0.016),
          ...metal,
          round: true,
          ring: true,
        })
      if (!simple) part(0, 0.159, 0.512, 0.362, { ...at(0.004, 0.021), ...metal })
      return
    }

    case 'ECHO': {
      part(0, 0.877, 0.138, 0.173, { ...at(-0.136, -0.046), ...{ ...metal, skin: s.truss } })
      part(0, 0.616, 0.125, 0.174, { ...at(0.157, 0.057), ...lattice })
      part(0.679, 0.889, 0.318, 0.31, {
        ...at(-0.135, -0.042),
        ...ivory,
        round: true,
        profile: flare(0.226),
      })
      part(0.457, 0.685, 0.262, 0.258, {
        ...at(0.158, 0.06),
        ...metal,
        round: true,
        profile: flare(0.285),
      })
      part(0.782, 1, 0.033, 0.037, { ...at(-0.14, -0.036), ...metal })
      part(0, 0.31, 0.298, 0.247, { ...at(0.011, 0.093), ...blue })
      if (!simple)
        part(0.573, 0.832, 0.041, 0.038, { ...at(0.155, 0.064), ...{ ...metal, skin: s.truss } })
      if (!simple)
        part(0.854, 0.915, 0.334, 0.333, {
          ...at(-0.134, -0.044),
          ...metal,
          round: true,
          ring: true,
        })
      if (!simple)
        part(0.66, 0.715, 0.279, 0.277, { ...at(0.156, 0.058), ...ivory, round: true, ring: true })
      if (!simple)
        part(0.089, 0.21, 0.205, 0.191, { ...at(0.017, 0.144), ...{ ...glass, skin: 6 } })
      return
    }

    case 'TWLO': {
      part(0, 0.813, 0.111, 0.107, { ...at(-0.136, -0.06), ...{ ...glass, skin: 6 } })
      part(0, 0.694, 0.114, 0.123, { ...at(0.149, -0.037), ...{ ...metal, skin: s.truss } })
      part(0.613, 1, 0.336, 0.184, { ...at(-0.127, -0.041), ...red })
      part(0.267, 0.599, 0.341, 0.173, { ...at(0.118, 0.039), ...ivory })
      part(0.145, 0.218, 0.369, 0.091, { ...at(0.004, -0.064), ...clear })
      if (!simple)
        part(0.498, 0.649, 0.082, 0.12, { ...at(-0.061, -0.027), ...red, profile: flare(0.243) })
      if (!simple)
        part(0.208, 0.344, 0.095, 0.135, { ...at(0.023, 0.038), ...ivory, profile: flare(0.498) })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.757, 0.849, 0.057, 0.05, { ...at(-0.134 + 0.091 * k, 0.065), ...ivory })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.385, 0.456, 0.062, 0.046, { ...at(0.119 + 0.093 * k, 0.137), ...red })
      return
    }

    case 'BAP': {
      part(0, 0.277, 0.59, 0.377, { ...at(-0.018, 0.019), ...sand, profile: taper(0.771) })
      part(0.252, 0.536, 0.498, 0.309, { ...at(-0.028, -0.047), ...stone, profile: taper(0.819) })
      part(0.469, 0.734, 0.344, 0.263, { ...at(-0.051, -0.057), ...sand, profile: taper(0.751) })
      part(0.651, 1, 0.121, 0.123, { ...at(0.022, -0.043), ...clear })
      if (!simple) part(0.068, 0.239, 0.189, 0.144, { ...at(0.078, 0.129), ...metal })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.193 + 0.062 * k, 0.226, 0.144, { ...at(-0.081, 0.148 - 0.062 * k), ...ivory })
      if (!simple) part(0.412, 0.589, 0.119, 0.121, { ...at(-0.181, -0.107), ...planted })
      if (!simple) part(0.649, 0.744, 0.197, 0.152, { ...at(-0.072, -0.038), ...stone })
      return
    }

    case 'PHG': {
      part(0, 0.916, 0.185, 0.172, { ...at(0.01, -0.014), ...glass, round: true })
      part(0.666, 1, 0.483, 0.472, { ...at(-0.009, -0.015), ...ivory, round: true, ring: true })
      part(0, 0.842, 0.138, 0.164, { ...at(-0.142, -0.052), ...metal })
      part(0, 0.196, 0.199, 0.347, { ...at(0.023, 0.129), ...ivory })
      if (!simple) part(0.22, 0.291, 0.223, 0.391, { ...at(0.046, 0.091), ...metal })
      if (!simple)
        for (const n of signs) part(0.141, 0.24, 0.039, 0.285, { ...at(0.123 * n, 0.162), ...blue })
      if (!simple)
        part(0.647, 0.718, 0.493, 0.491, { ...at(0.001, -0.01), ...blue, round: true, ring: true })
      if (!simple) part(0, 0.361, 0.171, 0.152, { ...at(0.103, 0.058), ...ivory })
      return
    }

    case 'QSR': {
      part(0, 0.856, 0.273, 0.206, { ...at(0.128, -0.094), ...sand })
      part(0.789, 1, 0.366, 0.321, {
        ...at(0.039, -0.032),
        ...ivory,
        round: true,
        profile: taper(0.706),
      })
      part(0, 0.451, 0.343, 0.228, { ...at(0.01, 0.057), ...clear })
      part(0, 0.243, 0.111, 0.295, { ...at(-0.22, 0.073), ...sand })
      part(0, 0.24, 0.342, 0.083, { ...at(-0.106, 0.182), ...stone })
      if (!simple) part(0, 0.161, 0.122, 0.117, { ...at(0.194, 0.19), ...metal, round: true })
      if (!simple) part(0, 0.129, 0.135, 0.141, { ...at(0.036, 0.213), ...metal, round: true })
      if (!simple)
        part(0.772, 0.831, 0.417, 0.363, {
          ...at(0.076, -0.034),
          ...metal,
          round: true,
          ring: true,
        })
      if (!simple)
        part(0.917, 0.951, 0.373, 0.331, {
          ...at(0.041, -0.066),
          ...metal,
          round: true,
          ring: true,
        })
      if (!simple) part(0.952, 0.968, 0.296, 0.266, { ...at(0.062, -0.062), ...planted })
      return
    }

    case 'SHG': {
      part(0, 1, 0.243, 0.236, { ...at(0, -0.069), ...blue, round: true })
      part(0, 0.533, 0.255, 0.147, { ...at(-0.162, 0.039), ...ivory, yaw: -0.326 })
      part(0, 0.415, 0.241, 0.178, { ...at(0.161, 0.047), ...glass, yaw: 0.374 })
      part(0.683, 0.746, 0.324, 0.304, { ...at(0.011, -0.047), ...metal, round: true, ring: true })
      if (!simple)
        part(0.482, 0.535, 0.379, 0.355, {
          ...at(0.014, -0.047),
          ...ivory,
          round: true,
          ring: true,
        })
      if (!simple) part(0.44, 0.489, 0.237, 0.114, { ...at(-0.173, 0.1), ...sand, yaw: -0.343 })
      if (!simple) part(0.255, 0.328, 0.234, 0.099, { ...at(0.172, 0.121), ...metal, yaw: 0.364 })
      if (!simple) part(0, 0.192, 0.194, 0.219, { ...at(-0.012, 0.116), ...clear })
      if (!simple) part(0.92, 0.962, 0.257, 0.246, { ...at(0.012, -0.06), ...metal })
      return
    }

    case 'EXPE': {
      part(0, 1, 0.236, 0.184, {
        ...at(0.041, -0.093),
        ...clear,
        yaw: -0.184,
        profile: taper(0.744),
      })
      part(0, 0.337, 0.56, 0.177, { ...at(-0.021, 0.065), ...glass, yaw: 0.21 })
      part(0, 0.092, 0.574, 0.122, { ...at(-0.014, 0.214), ...pool })
      part(0, 0.636, 0.225, 0.207, { ...at(-0.128, -0.106), ...stone })
      if (!simple)
        part(0.304, 0.377, 0.581, 0.183, { ...at(-0.004, 0.063), ...planted, yaw: 0.206 })
      if (!simple) part(0.597, 0.666, 0.252, 0.216, { ...at(-0.132, -0.106), ...planted })
      if (!simple) part(0.234, 0.527, 0.165, 0.199, { ...at(0.147, 0.03), ...clear, yaw: 0.097 })
      if (!simple) part(0.81, 0.879, 0.227, 0.221, { ...at(0.057, -0.097), ...rail, yaw: -0.139 })
      if (!simple) part(0, 0.161, 0.135, 0.186, { ...at(-0.119, 0.181), ...sand })
      return
    }

    case 'NTRS': {
      part(0, 1, 0.391, 0.145, { ...at(-0.013, -0.123), ...glass })
      part(0, 0.426, 0.514, 0.131, { ...at(0.011, 0.021), ...sand })
      part(0.372, 0.506, 0.556, 0.208, { ...at(0.006, 0.073), ...ivory })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.407, 0.061, 0.079, { ...at(0.178 * k, 0.173), ...ivory, round: true })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.339, 0.404, 0.083, 0.083, { ...at(0.178 * k, 0.173), ...metal, round: true })
      if (!simple) part(0.504, 0.569, 0.517, 0.173, { ...at(0.008, 0.067), ...metal })
      if (!simple) part(0.912, 0.953, 0.406, 0.185, { ...at(-0.02, -0.121), ...ivory })
      if (!simple) part(0.632, 0.789, 0.143, 0.225, { ...at(0.167, -0.097), ...stone })
      return
    }

    case 'WRB': {
      part(0, 1, 0.179, 0.177, { ...at(-0.17, -0.115), ...sand })
      part(0, 0.687, 0.184, 0.21, { ...at(0.149, -0.115), ...clear })
      part(0, 0.513, 0.151, 0.133, { ...at(-0.17, 0.146), ...clear })
      part(0, 0.478, 0.152, 0.137, { ...at(0.152, 0.146), ...ivory })
      part(0, 0.135, 0.319, 0.319, { ...at(0.003, 0.014), ...metal })
      if (!simple) part(0.089, 0.381, 0.108, 0.108, { ...at(0, 0.011), ...planted, round: true })
      if (!simple) part(0.124, 0.202, 0.28, 0.221, { ...at(0, 0.021), ...planted })
      if (!simple)
        for (const n of signs)
          part(0.11, 0.242, 0.076, 0.274, { ...at(0.196 * n, 0.003), ...ivory })
      if (!simple)
        for (const n of signs)
          part(0.101, 0.217, 0.326, 0.054, { ...at(0.001, 0.124 * n), ...stone })
      if (!simple) part(0.835, 0.931, 0.227, 0.203, { ...at(-0.154, -0.108), ...clear })
      return
    }

    case 'TCOM': {
      part(0, 1, 0.194, 0.445, {
        ...at(-0.144, -0.013),
        ...clear,
        yaw: -0.251,
        profile: taper(0.784),
      })
      part(0, 0.713, 0.214, 0.422, {
        ...at(0.117, -0.056),
        ...glass,
        yaw: 0.131,
        profile: taper(0.841),
      })
      part(0.391, 0.469, 0.36, 0.074, { ...at(0.024, 0.087), ...ivory, yaw: -0.418 })
      part(0.574, 0.639, 0.33, 0.089, { ...at(0.037, -0.113), ...ivory, yaw: 0.477 })
      if (!simple)
        part(0.736, 0.807, 0.226, 0.446, { ...at(-0.138, -0.008), ...metal, yaw: -0.244 })
      if (!simple) part(0.55, 0.592, 0.248, 0.432, { ...at(0.115, -0.059), ...rail, yaw: 0.141 })
      if (!simple)
        part(0.852, 0.889, 0.186, 0.408, { ...at(-0.153, -0.023), ...ivory, yaw: -0.179 })
      if (!simple) part(0, 0.201, 0.237, 0.275, { ...at(0.133, 0.05), ...ivory })
      if (!simple) part(0, 0.123, 0.247, 0.179, { ...at(-0.085, 0.162), ...planted })
      return
    }

    case 'CINF': {
      part(0, 0.719, 0.234, 0.277, { ...at(-0.136, -0.074), ...stone })
      part(0, 0.51, 0.236, 0.341, { ...at(0.115, -0.025), ...sand })
      part(0.692, 1, 0.292, 0.321, { ...at(-0.131, -0.076), ...blue, profile: taper(0.089, 0.849) })
      part(0.482, 0.771, 0.276, 0.368, {
        ...at(0.118, -0.025),
        ...metal,
        profile: taper(0.168, 0.818),
      })
      part(0, 0.651, 0.082, 0.133, { ...at(-0.015, 0.08), ...clear })
      if (!simple) part(0, 0.238, 0.369, 0.182, { ...at(-0.013, 0.15), ...ivory })
      if (!simple) part(0.163, 0.269, 0.411, 0.117, { ...at(-0.011, 0.223), ...sand })
      if (!simple) part(0.38, 0.51, 0.199, 0.333, { ...at(0.179, -0.041), ...clear })
      if (!simple) part(0.655, 0.722, 0.286, 0.337, { ...at(-0.137, -0.074), ...metal })
      return
    }
    default:
      plan satisfies never
  }
}
