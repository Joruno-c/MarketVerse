import type { CircuitparkStudiesPlan } from './circuitparkSites'
import type { SiteParts } from './siteParts'
export function circuitparkShape(plan: CircuitparkStudiesPlan, model: SiteParts) {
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
    case '600909.SH': {
      part(0, 0.783, 0.196, 0.27, { ...at(-0.156, -0.061), ...blue })
      part(0, 1, 0.221, 0.298, { ...at(0.132, -0.018), ...glass })
      part(0.312, 0.666, 0.265, 0.246, { ...at(-0.041, 0.052), ...amber })
      part(0, 0.417, 0.206, 0.199, { ...at(0.013, 0.021), ...stone })
      if (!simple) part(0.582, 0.68, 0.299, 0.259, { ...at(-0.043, 0.059), ...sand })
      if (!simple) part(0.439, 0.621, 0.066, 0.089, { ...at(-0.054, 0.159), ...metal })
      if (!simple) part(0.159, 0.236, 0.363, 0.071, { ...at(0.014, 0.102), ...ivory })
      if (!simple) part(0.717, 0.891, 0.145, 0.148, { ...at(0.18, 0.084), ...lattice })
      if (!simple) part(0.144, 0.309, 0.211, 0.147, { ...at(-0.164, 0.054), ...clear })
      return
    }

    case '600312.SH': {
      part(0, 0.433, 0.456, 0.174, { ...at(-0.019, -0.111), ...metal })
      for (const n of signs)
        part(0, 0.761 + 0.068 * n, 0.097, 0.095, { ...at(0.152 * n, 0.054), ...stone, round: true })
      part(0.752, 1, 0.12, 0.115, { ...at(0.151, 0.058), ...metal, round: true })
      part(0.611, 0.86, 0.119, 0.121, { ...at(-0.148, 0.056), ...metal, round: true })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0.436 + 0.146 * k + 0.049 * n, 0.527 + 0.146 * k + 0.049 * n, 0.146, 0.157, {
              ...at(0.152 * n, 0.054),
              ...ivory,
              round: true,
              profile: taper(0.471),
            })
      if (!simple) part(0.861, 0.943, 0.189, 0.074, { ...at(0.075, 0.066), ...amber })
      if (!simple) part(0.744, 0.822, 0.228, 0.068, { ...at(-0.083, 0.066), ...metal })
      if (!simple) part(0, 0.18, 0.475, 0.236, { ...at(-0.014, 0.028), ...blue })
      if (!simple) part(0.382, 0.497, 0.182, 0.218, { ...at(0.033, -0.112), ...clear })
      return
    }

    case '603650.SH': {
      part(0, 0.316, 0.322, 0.267, { ...at(-0.014, -0.011), ...glass, yaw: -0.338 })
      part(0.254, 0.542, 0.316, 0.249, { ...at(0.011, -0.016), ...lattice, yaw: -0.058 })
      part(0.481, 0.797, 0.285, 0.224, { ...at(0.019, -0.011), ...glass, yaw: 0.26 })
      part(0.734, 1, 0.258, 0.219, {
        ...at(0.021, -0.006),
        ...clear,
        yaw: 0.477,
        profile: taper(0.71, 0.85),
      })
      part(0, 0.161, 0.503, 0.461, { ...at(-0.006, -0.011), ...metal, round: true, ring: true })
      if (!simple)
        part(0.104, 0.19, 0.417, 0.421, { ...at(-0.011, -0.017), ...blue, round: true, ring: true })
      if (!simple) part(0.233, 0.294, 0.355, 0.272, { ...at(-0.014, 0.009), ...blue, yaw: -0.329 })
      if (!simple) part(0.475, 0.522, 0.352, 0.263, { ...at(0.013, -0.014), ...blue, yaw: -0.062 })
      if (!simple) part(0.72, 0.755, 0.319, 0.241, { ...at(0.022, -0.005), ...blue, yaw: 0.263 })
      if (!simple) part(0.86, 0.929, 0.193, 0.268, { ...at(0.011, 0.013), ...metal, yaw: 0.464 })
      return
    }

    case '601212.SH': {
      part(0, 0.651, 0.458, 0.201, { ...at(-0.029, -0.123), ...stone })
      part(0, 0.825, 0.106, 0.209, { ...at(-0.184, 0.036), ...{ ...metal, skin: s.truss } })
      part(0.797, 1, 0.127, 0.147, { ...at(-0.18, 0.038), ...sand })
      part(0, 0.241, 0.374, 0.232, { ...at(0.042, 0.067), ...metal })
      part(0.751, 0.829, 0.463, 0.086, { ...at(0.009, 0.048), ...{ ...metal, skin: s.truss } })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.216, 0.548 + 0.04 * k, 0.058, 0.199, {
            ...at(0.046 + 0.107 * k, 0.064),
            ...amber,
            yaw: 0.106,
          })
      if (!simple) part(0.213, 0.287, 0.359, 0.198, { ...at(0.048, 0.096), ...pool })
      if (!simple) part(0.51, 0.813, 0.036, 0.049, { ...at(0.174, 0.029), ...stone })
      if (!simple) part(0.446, 0.594, 0.259, 0.203, { ...at(0.099, -0.107), ...lattice })
      if (!simple)
        part(0, 0.378, 0.083, 0.212, { ...at(0.235, -0.043), ...{ ...stone, skin: s.rack } })
      return
    }

    case '600428.SH': {
      part(0, 0.266, 0.529, 0.315, {
        ...at(-0.016, -0.007),
        ...blue,
        yaw: 0.092,
        profile: flare(0.735, 0.915),
      })
      part(0.194, 0.711, 0.166, 0.292, { ...at(-0.167, -0.023), ...metal, yaw: 0.092 })
      part(0.183, 0.927, 0.147, 0.277, { ...at(0.172, -0.012), ...ivory, yaw: 0.093 })
      part(0.815, 1, 0.186, 0.22, { ...at(0.182, -0.016), ...glass, yaw: 0.086 })
      part(0.217, 0.426, 0.214, 0.224, {
        ...at(0.004, 0.027),
        ...{ ...metal, skin: s.truss },
        yaw: 0.091,
      })
      if (!simple) part(0.618, 0.782, 0.208, 0.252, { ...at(-0.16, 0.013), ...clear, yaw: 0.095 })
      if (!simple)
        part(0, 0.19, 0.155, 0.158, {
          ...at(0.017, 0.153),
          ...sand,
          yaw: 0.092,
          profile: taper(0.819, 0.491),
        })
      if (!simple) part(0.141, 0.202, 0.509, 0.203, { ...at(0.017, 0.083), ...red, yaw: 0.089 })
      if (!simple) part(0.402, 0.566, 0.115, 0.149, { ...at(0.039, -0.002), ...amber, yaw: -0.237 })
      return
    }

    case '300972.SZ': {
      part(0, 0.426, 0.45, 0.18, { ...at(-0.038, -0.089), ...sand })
      for (const k of [-1, 0, 1])
        part(0.298, 0.702 + 0.111 * k, 0.089, 0.103, {
          ...at(0.143 * k, -0.024),
          ...ivory,
          round: true,
        })
      part(0.755, 1, 0.163, 0.182, {
        ...at(0.141, -0.025),
        ...sand,
        round: true,
        profile: taper(0.298),
      })
      part(0, 0.295, 0.397, 0.169, { ...at(0.033, 0.117), ...glass })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.664 + 0.111 * k, 0.777 + 0.111 * k, 0.167, 0.185, {
            ...at(0.142 * k, -0.026),
            ...sand,
            round: true,
            profile: taper(0.62),
          })
      if (!simple) part(0.218, 0.324, 0.463, 0.178, { ...at(0.009, 0.133), ...red })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.056, 0.221, 0.069, 0.081, { ...at(0.105 * k, 0.178), ...amber })
      if (!simple)
        part(0.576, 0.615, 0.148, 0.146, {
          ...at(-0.142, -0.031),
          ...metal,
          round: true,
          ring: true,
        })
      return
    }

    case '601108.SH': {
      part(0, 0.854, 0.247, 0.274, { ...at(-0.118, -0.044), ...lattice })
      part(0.812, 1, 0.265, 0.275, {
        ...at(-0.118, -0.044),
        ...ivory,
        yaw: -0.091,
        profile: flare(0.709, 0.78),
      })
      part(0, 0.624, 0.139, 0.256, { ...at(0.161, 0.014), ...sand })
      part(0.592, 0.822, 0.188, 0.261, {
        ...at(0.161, 0.014),
        ...amber,
        yaw: 0.146,
        profile: flare(0.628, 0.911),
      })
      part(0.347, 0.448, 0.324, 0.097, { ...at(0.012, -0.071), ...clear })
      if (!simple)
        part(0.895, 0.948, 0.282, 0.292, { ...at(-0.118, -0.044), ...metal, yaw: -0.091 })
      if (!simple) part(0.713, 0.768, 0.213, 0.268, { ...at(0.163, 0.014), ...ivory, yaw: 0.146 })
      if (!simple) part(0, 0.176, 0.368, 0.182, { ...at(0.049, 0.081), ...glass })
      if (!simple) part(0.139, 0.202, 0.277, 0.194, { ...at(0.123, 0.078), ...planted })
      if (!simple) part(0.333, 0.651, 0.154, 0.074, { ...at(-0.147, 0.087), ...blue })
      return
    }

    case '000987.SZ': {
      part(0, 1, 0.273, 0.226, { ...at(0, -0.109), ...lattice, round: true, profile: taper(0.619) })
      for (const n of signs)
        part(0, 0.98, 0.227, 0.259, {
          ...at(0.113 * n, 0.073),
          ...lattice,
          round: true,
          profile: taper(0.645),
        })
      part(0, 0.941, 0.252, 0.271, {
        ...at(-0.012, 0.013),
        ...glass,
        yaw: -0.018,
        profile: taper(0.66),
      })
      if (!simple) part(0, 0.164, 0.51, 0.427, { ...at(0, -0.009), ...clear, round: true })
      if (!simple)
        part(0.902, 0.992, 0.197, 0.293, {
          ...at(0.002, 0.018),
          ...metal,
          round: true,
          profile: taper(0.677),
        })
      if (!simple)
        for (const n of signs)
          part(0.119, 0.681, 0.067, 0.219, {
            ...at(0.157 * n, -0.019),
            ...metal,
            yaw: 0.358 * n,
            profile: taper(0.457, 0.612),
          })
      if (!simple)
        for (const n of signs)
          part(0.348, 0.62, 0.062, 0.117, { ...at(0.091 * n, 0.139), ...clear, yaw: -0.182 * n })
      if (!simple) part(0.035, 0.241, 0.16, 0.107, { ...at(-0.004, 0.184), ...metal })
      return
    }

    case '000158.SZ': {
      part(0, 1, 0.23, 0.249, { ...at(0.015, -0.03), ...{ ...blue, skin: s.cooler } })
      for (const k of [-1, 0, 1])
        part(0.48 + 0.244 * k, 0.628 + 0.244 * k, 0.413, 0.193, {
          ...at(-0.029, 0.012),
          ...lattice,
          yaw: 0.098,
        })
      part(0.59, 0.742, 0.205, 0.329, { ...at(-0.014, 0.04), ...metal })
      part(0.314, 0.491, 0.19, 0.386, { ...at(0.065, 0.012), ...stone })
      if (!simple)
        part(0.451, 0.608, 0.362, 0.124, {
          ...at(0.048, 0.055),
          ...amber,
          yaw: -0.297,
          profile: taper(0.362, 0.934),
        })
      if (!simple) part(0.274, 0.745, 0.102, 0.089, { ...at(-0.124, 0.014), ...blue })
      if (!simple) part(0, 0.167, 0.417, 0.377, { ...at(0, 0.029), ...glass })
      if (!simple) part(0.824, 0.94, 0.201, 0.17, { ...at(-0.025, 0.065), ...clear })
      if (!simple) part(0.106, 0.822, 0.034, 0.072, { ...at(0.119, 0.093), ...ivory })
      return
    }

    case '600726.SH': {
      part(0, 0.357, 0.242, 0.237, {
        ...at(-0.152, -0.05),
        ...metal,
        round: true,
        profile: taper(0.534),
      })
      part(0.312, 0.668, 0.219, 0.228, {
        ...at(-0.152, -0.05),
        ...metal,
        round: true,
        profile: flare(0.492),
      })
      part(0, 1, 0.113, 0.123, {
        ...at(0.118, -0.104),
        ...ivory,
        round: true,
        profile: taper(0.727),
      })
      part(0, 0.384, 0.317, 0.196, { ...at(0.073, 0.069), ...{ ...stone, skin: s.rack } })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.596 + 0.148 * k, 0.671 + 0.148 * k, 0.111 - 0.009 * k, 0.123 - 0.012 * k, {
            ...at(0.118, -0.104),
            ...red,
            round: true,
          })
      if (!simple)
        part(0.631, 0.717, 0.237, 0.251, {
          ...at(-0.152, -0.052),
          ...stone,
          round: true,
          ring: true,
        })
      if (!simple) part(0, 0.091, 0.355, 0.074, { ...at(0.067, 0.147), ...amber })
      if (!simple) part(0, 0.107, 0.052, 0.244, { ...at(-0.101, 0.128), ...amber })
      if (!simple) part(0.239, 0.34, 0.208, 0.163, { ...at(0.129, 0.122), ...glass })
      return
    }
    default:
      plan satisfies never
  }
}
