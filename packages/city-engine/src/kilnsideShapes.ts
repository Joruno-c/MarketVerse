import type { KilnsideStudiesPlan } from './kilnsideSites'
import type { SiteParts } from './siteParts'
export function kilnsideShape(plan: KilnsideStudiesPlan, model: SiteParts) {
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
    case '300115.SZ': {
      part(0, 1, 0.29, 0.145, { ...at(-0.031, -0.099), ...{ ...blue, skin: s.cooler } })
      for (const n of signs)
        part(0, 0.804, 0.069, 0.071, { ...at(-0.029 + 0.175 * n, 0.102), ...metal, round: true })
      part(0.677, 0.823, 0.443, 0.184, { ...at(-0.027, 0.068), ...metal })
      part(0, 0.219, 0.439, 0.225, { ...at(-0.026, 0.067), ...stone })
      part(0, 0.16, 0.203, 0.185, { ...at(0.219, 0.123), ...{ ...metal, skin: s.truss } })
      if (!simple) part(0.201, 0.27, 0.282, 0.169, { ...at(-0.018, 0.09), ...ivory })
      if (!simple) part(0.231, 0.474, 0.103, 0.071, { ...at(0.085, 0.156), ...ivory })
      if (!simple)
        part(0.496, 0.71, 0.157, 0.111, { ...at(0.018, 0.087), ...metal, profile: flare(0.634) })
      if (!simple)
        part(0.864, 0.933, 0.307, 0.206, { ...at(-0.031, -0.069), ...{ ...glass, skin: 6 } })
      return
    }

    case '301536.SZ': {
      part(0, 1, 0.372, 0.157, { ...at(0.009, -0.128), ...{ ...glass, skin: 6 } })
      part(0.612, 0.831, 0.415, 0.171, { ...at(0.017, 0.031), ...glass })
      part(0.321, 0.459, 0.436, 0.206, { ...at(-0.022, 0.033), ...clear })
      part(0, 0.157, 0.479, 0.248, { ...at(-0.005, 0.098), ...stone })
      if (!simple)
        part(0.127, 0.709, 0.081, 0.108, { ...at(-0.173, 0.018), ...{ ...metal, skin: s.truss } })
      if (!simple) part(0.647, 0.773, 0.12, 0.083, { ...at(-0.094, 0.129), ...blue })
      if (!simple) part(0.648, 0.761, 0.109, 0.086, { ...at(0.062, 0.135), ...red })
      if (!simple) part(0.331, 0.454, 0.117, 0.078, { ...at(-0.079, 0.139), ...planted })
      if (!simple) part(0.329, 0.447, 0.094, 0.068, { ...at(0.071, 0.132), ...pool })
      if (!simple)
        part(0.117, 0.195, 0.268, 0.13, { ...at(0.031, 0.171), ...{ ...glass, skin: 6 } })
      return
    }

    case '600061.SH': {
      part(0, 1, 0.384, 0.165, { ...at(-0.076, -0.092), ...glass })
      part(0, 0.817, 0.14, 0.341, { ...at(0.14, 0.022), ...blue })
      part(0.633, 0.751, 0.439, 0.077, { ...at(-0.041, 0.013), ...amber })
      part(0.611, 0.761, 0.142, 0.184, { ...at(0.169, 0.107), ...amber })
      part(0, 0.309, 0.431, 0.069, { ...at(0.012, 0.123), ...clear })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.329, 0.043, 0.09, { ...at(-0.028 + 0.161 * k, 0.191), ...stone })
      if (!simple) part(0.286, 0.364, 0.492, 0.149, { ...at(-0.019, 0.165), ...ivory })
      if (!simple) part(0.801, 0.864, 0.399, 0.184, { ...at(-0.065, -0.09), ...rail })
      if (!simple) part(0.11, 0.618, 0.176, 0.147, { ...at(0.113, -0.061), ...clear })
      return
    }

    case '601878.SH': {
      part(0, 1, 0.297, 0.216, {
        ...at(-0.139, -0.086),
        ...glass,
        round: true,
        yaw: -0.33,
        profile: taper(0.671),
      })
      part(0, 0.768, 0.308, 0.207, {
        ...at(0.061, -0.029),
        ...clear,
        round: true,
        yaw: 0.25,
        profile: taper(0.743),
      })
      part(0, 0.541, 0.282, 0.203, {
        ...at(0.149, 0.092),
        ...glass,
        round: true,
        yaw: 0.372,
        profile: taper(0.815),
      })
      part(0, 0.258, 0.38, 0.157, { ...at(-0.049, 0.14), ...clear, yaw: -0.077 })
      if (!simple)
        part(0.238, 0.291, 0.473, 0.169, {
          ...at(-0.026, 0.174),
          ...ivory,
          yaw: -0.133,
          profile: taper(0.681, 0.841),
        })
      if (!simple)
        part(0.449, 0.561, 0.271, 0.202, { ...at(0.113, 0.103), ...metal, round: true, ring: true })
      if (!simple) part(0.747, 0.823, 0.297, 0.11, { ...at(-0.144, 0.001), ...metal, yaw: -0.268 })
      if (!simple) part(0, 0.096, 0.503, 0.171, { ...at(-0.043, 0.174), ...pool })
      return
    }

    case '600879.SH': {
      part(0.34, 0.793, 0.24, 0.247, { ...at(-0.003, -0.011), ...{ ...glass, skin: 6 } })
      for (const n of signs)
        part(0.419, 0.679, 0.222, 0.102, { ...at(0.204 * n, -0.023), ...glass })
      part(0.708, 1, 0.039, 0.052, { ...at(0.004, -0.039), ...metal })
      part(0, 0.436, 0.121, 0.151, { ...at(0, -0.023), ...{ ...metal, skin: s.truss } })
      if (!simple)
        for (const n of signs) part(0, 0.379, 0.043, 0.04, { ...at(0.105 * n, 0.061), ...metal })
      if (!simple)
        for (const n of signs)
          part(0.512, 0.568, 0.211, 0.111, { ...at(0.211 * n, -0.031), ...glass })
      if (!simple) part(0.294, 0.361, 0.299, 0.284, { ...at(0, -0.011), ...metal })
      if (!simple) part(0.748, 0.834, 0.188, 0.183, { ...at(0.014, -0.008), ...ivory })
      if (!simple)
        part(0.914, 0.947, 0.122, 0.109, { ...at(0.01, -0.023), ...metal, round: true, ring: true })
      return
    }

    case '600352.SH': {
      part(0, 1, 0.387, 0.181, { ...at(-0.052, -0.12), ...{ ...blue, skin: s.cooler } })
      part(0, 0.497, 0.152, 0.153, { ...at(-0.191, 0.089), ...blue, round: true })
      part(0, 0.389, 0.19, 0.177, { ...at(0.013, 0.123), ...amber, round: true })
      part(0, 0.578, 0.165, 0.161, { ...at(0.199, 0.064), ...red, round: true })
      part(0.646, 0.731, 0.447, 0.084, { ...at(0.029, 0.008), ...metal })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.341, 0.706, 0.048, 0.159, { ...at(0.186 * k, 0.048), ...metal, round: true })
      if (!simple) part(0.869, 0.957, 0.102, 0.051, { ...at(-0.164, -0.011), ...ivory })
      if (!simple) part(0.869, 0.957, 0.11, 0.047, { ...at(-0.047, -0.011), ...sand })
      if (!simple) part(0.869, 0.957, 0.11, 0.047, { ...at(0.072, -0.011), ...stone })
      if (!simple)
        part(0.381, 0.436, 0.16, 0.158, { ...at(-0.189, 0.093), ...metal, round: true, ring: true })
      if (!simple)
        part(0.486, 0.517, 0.181, 0.175, { ...at(0.202, 0.065), ...metal, round: true, ring: true })
      return
    }

    case '001286.SZ': {
      part(0, 1, 0.163, 0.163, {
        ...at(-0.199, -0.063),
        ...stone,
        round: true,
        profile: taper(0.618),
      })
      part(0, 0.738, 0.173, 0.172, {
        ...at(0.16, -0.096),
        ...metal,
        round: true,
        profile: taper(0.734),
      })
      part(0.649, 0.713, 0.414, 0.089, { ...at(-0.001, -0.082), ...{ ...metal, skin: s.truss } })
      for (const n of signs)
        part(0, 0.46, 0.201, 0.231, {
          ...at(0.129 * n, 0.098),
          ...{ ...blue, skin: s.cooler },
          profile: taper(0.733, 0.921),
        })
      if (!simple)
        for (const n of signs)
          part(0.433, 0.509, 0.162, 0.262, {
            ...at(0.13 * n, 0.088),
            ...metal,
            profile: taper(0.352, 0.836),
          })
      if (!simple)
        part(0.913, 0.957, 0.124, 0.125, { ...at(-0.198, -0.063), ...red, round: true, ring: true })
      if (!simple)
        part(0.661, 0.701, 0.147, 0.139, {
          ...at(0.162, -0.095),
          ...ivory,
          round: true,
          ring: true,
        })
      if (!simple) part(0.133, 0.178, 0.319, 0.09, { ...at(0, 0.109), ...lattice })
      return
    }

    case '600580.SH': {
      part(0, 0.784, 0.389, 0.372, { ...at(-0.02, 0.005), ...metal, round: true })
      part(0.718, 1, 0.119, 0.124, { ...at(-0.019, 0.006), ...stone, round: true })
      part(0.679, 0.84, 0.308, 0.309, { ...at(-0.024, 0.006), ...blue, round: true, ring: true })
      part(0, 0.419, 0.147, 0.258, { ...at(0.19, 0.024), ...{ ...blue, skin: s.cooler } })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0.146, 0.697, 0.068, 0.052, { ...at(-0.023 + 0.166 * n, 0.091 * k), ...metal })
      if (!simple)
        part(0.072, 0.121, 0.434, 0.405, {
          ...at(-0.014, -0.003),
          ...metal,
          round: true,
          ring: true,
        })
      if (!simple)
        part(0.765, 0.895, 0.211, 0.213, { ...at(-0.02, 0.006), ...amber, round: true, ring: true })
      if (!simple)
        part(0.369, 0.452, 0.159, 0.148, { ...at(0.208, 0.008), ...{ ...glass, skin: 6 } })
      return
    }

    case '688099.SH': {
      part(0, 1, 0.431, 0.084, { ...at(-0.064, -0.092), ...glass, yaw: -0.181 })
      part(0, 0.759, 0.443, 0.08, { ...at(0.071, 0.001), ...blue, yaw: 0.208 })
      part(0, 0.619, 0.393, 0.083, { ...at(-0.081, 0.084), ...clear, yaw: -0.116 })
      part(0, 0.183, 0.4, 0.387, { ...at(0.005, 0.069), ...{ ...glass, skin: 6 } })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.135, 0.343, 0.056, 0.138, { ...at(0.112 * k, 0.094), ...metal })
      if (!simple)
        part(0.893, 0.927, 0.439, 0.099, { ...at(-0.075, -0.072), ...ivory, yaw: -0.181 })
      if (!simple) part(0.676, 0.709, 0.454, 0.119, { ...at(0.064, 0.002), ...metal, yaw: 0.208 })
      if (!simple) part(0.551, 0.62, 0.395, 0.067, { ...at(-0.084, 0.116), ...ivory, yaw: -0.112 })
      if (!simple) part(0.119, 0.21, 0.297, 0.163, { ...at(0.009, 0.185), ...amber })
      return
    }

    case '688387.SH': {
      part(0, 1, 0.127, 0.164, {
        ...at(0, -0.039),
        ...{ ...metal, skin: s.truss },
        profile: taper(0.64),
      })
      part(0.563, 0.934, 0.095, 0.118, { ...at(-0.115, -0.008), ...metal, yaw: -0.457 })
      part(0.596, 0.972, 0.116, 0.119, { ...at(0.104, 0.026), ...ivory, yaw: 0.617 })
      part(0.685, 0.993, 0.124, 0.071, { ...at(0.007, 0.069), ...clear })
      part(0.682, 0.741, 0.273, 0.118, { ...at(-0.004, 0.017), ...metal })
      part(0, 0.229, 0.38, 0.291, { ...at(0.083, -0.046), ...{ ...glass, skin: 6 } })
      if (!simple) part(0.387, 0.457, 0.432, 0.063, { ...at(0, 0.039), ...stone })
      if (!simple)
        for (const n of signs)
          part(0.419, 0.541, 0.147, 0.149, {
            ...at(0.182 * n, 0.039),
            ...ivory,
            round: true,
            profile: flare(0.422),
          })
      if (!simple)
        for (const n of signs)
          part(0.508, 0.556, 0.154, 0.15, {
            ...at(0.182 * n, 0.039),
            ...metal,
            round: true,
            ring: true,
          })
      if (!simple)
        part(0, 0.167, 0.167, 0.199, { ...at(0.167, 0.096), ...{ ...blue, skin: s.cooler } })
      return
    }

    case '600995.SH': {
      part(0, 0.974, 0.313, 0.251, { ...at(-0.139, -0.102), ...stone, profile: flare(0.66) })
      part(0.923, 1, 0.283, 0.224, { ...at(-0.14, -0.102), ...pool, round: true })
      part(0, 0.14, 0.398, 0.235, { ...at(0.095, 0.129), ...pool })
      part(0, 0.367, 0.153, 0.139, { ...at(0.2, -0.061), ...{ ...blue, skin: s.cooler } })
      part(0.125, 0.918, 0.102, 0.129, { ...at(-0.084, 0.012), ...blue })
      if (!simple) part(0.109, 0.839, 0.071, 0.128, { ...at(-0.196, 0.011), ...pool })
      if (!simple)
        for (const n of signs)
          part(0.085, 0.161, 0.054, 0.347, {
            ...at(-0.093 + 0.055 * n, 0.112),
            ...metal,
            yaw: 0.971,
          })
      if (!simple)
        part(0.11, 0.228, 0.132, 0.128, { ...at(0.194, 0.086), ...metal, round: true, ring: true })
      if (!simple) part(0.826, 0.88, 0.313, 0.256, { ...at(-0.131, -0.102), ...metal })
      if (!simple)
        part(0.198, 0.312, 0.219, 0.213, { ...at(0.151, 0.056), ...{ ...metal, skin: s.truss } })
      return
    }

    case '688027.SH': {
      part(0, 1, 0.422, 0.159, { ...at(-0.029, -0.133), ...{ ...stone, skin: s.rack } })
      part(0, 0.177, 0.537, 0.259, { ...at(0.01, 0.077), ...blue })
      part(0.134, 0.44, 0.087, 0.15, { ...at(-0.172, 0.089), ...clear, yaw: -0.451 })
      part(0.161, 0.541, 0.095, 0.139, { ...at(0.053, 0.004), ...metal, yaw: 0.409 })
      part(0.149, 0.399, 0.092, 0.161, { ...at(0.19, 0.137), ...clear, yaw: 0.119 })
      if (!simple) part(0.183, 0.223, 0.297, 0.056, { ...at(-0.059, 0.064), ...pool, yaw: 0.388 })
      if (!simple) part(0.17, 0.219, 0.203, 0.055, { ...at(0.119, 0.079), ...pool, yaw: -0.731 })
      if (!simple) part(0.451, 0.798, 0.109, 0.131, { ...at(-0.074, -0.023), ...metal })
      if (!simple)
        part(0.742, 0.825, 0.159, 0.127, { ...at(0.083, -0.081), ...{ ...glass, skin: 6 } })
      return
    }

    case '300548.SZ': {
      part(0, 1, 0.176, 0.297, { ...at(-0.166, -0.071), ...metal })
      part(0, 0.821, 0.161, 0.283, { ...at(0.164, -0.057), ...stone })
      for (const n of signs) part(0.462, 0.632, 0.153, 0.113, { ...at(0.073 * n, 0.014), ...blue })
      part(0, 0.147, 0.351, 0.312, { ...at(0.001, 0.131), ...blue, round: true, ring: true })
      if (!simple)
        for (const n of signs)
          part(0.448, 0.642, 0.056, 0.162, { ...at(0.052 * n, 0.011), ...metal })
      if (!simple)
        part(0.871, 0.923, 0.203, 0.323, { ...at(-0.157, -0.07), ...{ ...blue, skin: s.cooler } })
      if (!simple) part(0.657, 0.751, 0.194, 0.306, { ...at(0.166, -0.053), ...clear })
      if (!simple)
        part(0.092, 0.171, 0.37, 0.342, { ...at(0.002, 0.131), ...pool, round: true, ring: true })
      if (!simple) part(0.086, 0.311, 0.324, 0.048, { ...at(-0.004, 0.038), ...metal })
      return
    }

    case '301236.SZ': {
      part(0, 1, 0.145, 0.241, { ...at(-0.147, -0.022), ...blue })
      part(0.129, 0.248, 0.467, 0.285, { ...at(0.026, 0.011), ...glass })
      part(0.347, 0.464, 0.319, 0.297, { ...at(0.063, 0.003), ...metal })
      part(0.562, 0.683, 0.463, 0.217, { ...at(0.029, 0.026), ...clear })
      part(0.779, 0.897, 0.251, 0.301, { ...at(-0.043, -0.054), ...ivory })
      if (!simple) part(0.908, 0.957, 0.241, 0.137, { ...at(-0.039, -0.021), ...amber })
      if (!simple)
        part(0.449, 0.565, 0.097, 0.132, { ...at(0.122, 0.084), ...{ ...metal, skin: s.truss } })
      if (!simple) part(0, 0.146, 0.32, 0.236, { ...at(-0.124, 0.041), ...{ ...glass, skin: 6 } })
      if (!simple)
        part(0.124, 0.215, 0.416, 0.112, { ...at(0.034, 0.119), ...{ ...metal, skin: s.truss } })
      if (!simple) part(0.406, 0.597, 0.081, 0.134, { ...at(0.113, 0.026), ...stone })
      return
    }

    case '000783.SZ': {
      part(0, 1, 0.193, 0.291, {
        ...at(-0.142, -0.06),
        ...clear,
        yaw: -0.286,
        profile: taper(0.423, 0.931),
      })
      part(0, 0.769, 0.217, 0.271, {
        ...at(0.14, -0.102),
        ...glass,
        yaw: 0.387,
        profile: taper(0.531, 0.757),
      })
      part(0, 0.221, 0.414, 0.173, { ...at(0.013, 0.071), ...stone })
      part(0.452, 0.523, 0.318, 0.063, {
        ...at(0, -0.004),
        ...{ ...metal, skin: s.truss },
        yaw: 0.25,
      })
      if (!simple) part(0, 0.089, 0.357, 0.109, { ...at(-0.142, 0.141), ...blue, yaw: 0.407 })
      if (!simple) part(0, 0.083, 0.367, 0.093, { ...at(0.134, 0.138), ...pool, yaw: -0.414 })
      if (!simple) part(0, 0.076, 0.115, 0.234, { ...at(0.003, 0.212), ...blue })
      if (!simple) part(0.202, 0.267, 0.514, 0.173, { ...at(-0.015, 0.054), ...sand })
      if (!simple) part(0.614, 0.703, 0.196, 0.23, { ...at(0.088, -0.043), ...metal, yaw: 0.329 })
      return
    }

    case '600871.SH': {
      part(0.363, 0.482, 0.482, 0.364, { ...at(0.008, 0.012), ...stone })
      part(0.433, 1, 0.211, 0.195, { ...at(-0.036, -0.007), ...lattice, profile: taper(0.418) })
      part(0.106, 0.42, 0.104, 0.104, {
        ...at(0.012, 0.002),
        ...metal,
        round: true,
        profile: flare(0.284),
      })
      for (const n of signs) part(0, 0.421, 0.058, 0.065, { ...at(0.182 * n, -0.103), ...metal })
      if (!simple)
        for (const n of signs) part(0, 0.421, 0.069, 0.068, { ...at(0.182 * n, 0.136), ...metal })
      if (!simple) part(0.752, 0.859, 0.176, 0.18, { ...at(-0.036, -0.008), ...red })
      if (!simple) part(0.638, 0.691, 0.215, 0.223, { ...at(-0.036, -0.012), ...ivory })
      if (!simple) part(0.545, 0.612, 0.241, 0.245, { ...at(-0.036, -0.008), ...red })
      if (!simple) part(0.433, 0.602, 0.175, 0.165, { ...at(0.124, 0.041), ...clear })
      if (!simple)
        part(0.271, 0.398, 0.271, 0.094, { ...at(0.05, 0.211), ...{ ...metal, skin: s.truss } })
      return
    }

    case '688728.SH': {
      part(0, 1, 0.344, 0.159, { ...at(-0.042, -0.133), ...{ ...glass, skin: 6 } })
      part(0, 0.181, 0.479, 0.26, { ...at(-0.021, 0.077), ...stone })
      part(0.156, 0.233, 0.179, 0.099, { ...at(-0.089, 0.033), ...red })
      part(0.163, 0.249, 0.17, 0.091, { ...at(0.101, 0.119), ...blue })
      if (!simple) part(0.172, 0.245, 0.169, 0.076, { ...at(-0.102, 0.121), ...planted })
      if (!simple) part(0.161, 0.249, 0.173, 0.091, { ...at(0.102, 0.024), ...planted })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.947, 0.994, 0.088, 0.105, {
            ...at(-0.049 + 0.094 * k, -0.123),
            ...clear,
            round: true,
          })
      if (!simple) part(0.493, 0.663, 0.167, 0.082, { ...at(-0.031, -0.028), ...glass })
      if (!simple) part(0.616, 0.878, 0.084, 0.129, { ...at(0.147, -0.08), ...metal })
      return
    }

    case '603198.SH': {
      part(0, 1, 0.321, 0.221, { ...at(-0.121, -0.114), ...sand, profile: taper(0.653) })
      part(0, 0.709, 0.231, 0.264, { ...at(0.153, -0.092), ...stone, profile: taper(0.778) })
      part(0, 0.411, 0.144, 0.191, { ...at(-0.191, 0.016), ...sand })
      part(0, 0.418, 0.141, 0.208, { ...at(0.118, 0.014), ...sand })
      part(0.338, 0.513, 0.354, 0.213, { ...at(-0.038, 0.023), ...red })
      if (!simple) part(0.879, 0.969, 0.241, 0.197, { ...at(-0.129, -0.119), ...planted })
      if (!simple) part(0.634, 0.722, 0.211, 0.226, { ...at(0.173, -0.08), ...planted })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.137, 0.087, 0.079, {
            ...at(0.136 * k - 0.023, 0.203),
            ...sand,
            round: true,
            profile: taper(0.73),
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.119, 0.153, 0.068, 0.07, { ...at(0.136 * k - 0.023, 0.203), ...red })
      return
    }

    case '002636.SZ': {
      part(0.069, 0.918, 0.351, 0.167, { ...at(0.014, -0.036), ...blue, yaw: -0.117 })
      part(0.057, 0.986, 0.382, 0.065, { ...at(0.017, -0.104), ...sand, yaw: -0.117 })
      part(0.028, 0.957, 0.379, 0.071, { ...at(0.009, 0.054), ...sand, yaw: -0.117 })
      part(0, 0.131, 0.491, 0.321, { ...at(0.024, -0.024), ...{ ...glass, skin: 6 } })
      part(0.131, 1, 0.076, 0.187, { ...at(-0.171, 0.024), ...metal, yaw: -0.117 })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.522 + 0.262 * k, 0.571 + 0.262 * k, 0.109, 0.218, {
            ...at(0.176, 0.034),
            ...metal,
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.908, 0.993, 0.051, 0.056, {
            ...at(-0.013 + 0.109 * k, 0.064),
            ...metal,
            round: true,
            ring: true,
          })
      if (!simple) part(0.134, 0.215, 0.349, 0.103, { ...at(-0.001, 0.123), ...stone })
      return
    }

    case '600079.SH': {
      part(0, 1, 0.181, 0.162, { ...at(-0.159, -0.115), ...{ ...metal, skin: s.truss } })
      part(0.713, 0.832, 0.424, 0.141, { ...at(-0.018, -0.054), ...ivory })
      part(0.455, 0.771, 0.101, 0.154, { ...at(0.091, 0.024), ...metal, profile: flare(0.304) })
      part(0, 0.222, 0.324, 0.327, { ...at(0.038, 0.089), ...metal, round: true })
      if (!simple)
        for (const n of signs)
          part(0.199, 0.423, 0.087, 0.09, {
            ...at(0.046 + 0.091 * n, 0.096),
            ...clear,
            round: true,
          })
      if (!simple)
        for (const n of signs)
          part(0.395, 0.455, 0.07, 0.067, { ...at(0.046 + 0.091 * n, 0.096), ...blue })
      if (!simple) part(0.209, 0.277, 0.33, 0.081, { ...at(-0.135, 0.136), ...glass, yaw: 0.116 })
      if (!simple)
        part(0.149, 0.248, 0.216, 0.114, { ...at(0.164, 0.014), ...lattice, yaw: -0.317 })
      if (!simple) part(0.804, 0.968, 0.211, 0.214, { ...at(-0.149, -0.126), ...ivory })
      return
    }

    case '688578.SH': {
      part(0, 1, 0.182, 0.136, { ...at(-0.078, -0.144), ...clear })
      part(0, 0.511, 0.371, 0.352, { ...at(-0.009, 0.021), ...ivory, round: true })
      part(0.531, 0.76, 0.291, 0.211, { ...at(0.135, 0.008), ...glass })
      part(0.672, 0.833, 0.253, 0.22, { ...at(-0.037, -0.026), ...ivory })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.255 + 0.154 * k, 0.329 + 0.154 * k, 0.437, 0.436, {
            ...at(-0.009, 0.024),
            ...pool,
            round: true,
            ring: true,
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.473, 0.554, 0.071, 0.075, {
            ...at(-0.04 + 0.087 * k, 0.151),
            ...blue,
            round: true,
            ring: true,
          })
      if (!simple) part(0.831, 0.891, 0.198, 0.172, { ...at(-0.058, -0.138), ...metal })
      return
    }

    case '603766.SH': {
      part(0, 1, 0.125, 0.138, { ...at(-0.102, -0.033), ...metal, round: true })
      part(0.132, 0.316, 0.242, 0.229, { ...at(-0.147, -0.039), ...blue, round: true })
      part(0.375, 0.562, 0.221, 0.237, { ...at(-0.044, -0.023), ...metal, round: true })
      part(0.638, 0.786, 0.214, 0.201, { ...at(-0.164, -0.074), ...stone, round: true })
      part(0, 0.629, 0.201, 0.202, { ...at(0.141, 0.045), ...{ ...blue, skin: s.cooler } })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.341 + 0.136 * k, 0.389 + 0.136 * k, 0.263, 0.271, {
            ...at(0.159, 0.058),
            ...metal,
          })
      if (!simple)
        part(0.837, 0.96, 0.151, 0.162, {
          ...at(-0.118, -0.028),
          ...amber,
          round: true,
          ring: true,
        })
      if (!simple)
        part(0.271, 0.379, 0.178, 0.085, { ...at(0.064, 0.016), ...{ ...metal, skin: s.truss } })
      if (!simple) part(0, 0.118, 0.292, 0.214, { ...at(-0.1, 0.067), ...stone })
      return
    }

    case '300567.SZ': {
      part(0, 1, 0.122, 0.179, { ...at(-0.221, -0.033), ...lattice })
      part(0, 0.839, 0.199, 0.174, { ...at(0.158, -0.089), ...ivory })
      part(0.689, 0.817, 0.442, 0.131, { ...at(-0.027, -0.032), ...{ ...metal, skin: s.truss } })
      part(0.396, 0.719, 0.114, 0.111, { ...at(-0.014, 0.025), ...blue, profile: flare(0.634) })
      part(0, 0.199, 0.489, 0.238, { ...at(0.006, 0.068), ...pool })
      if (!simple) part(0.513, 0.711, 0.126, 0.061, { ...at(0.16, -0.013), ...clear })
      if (!simple) part(0.369, 0.447, 0.143, 0.134, { ...at(-0.017, 0.035), ...metal })
      if (!simple) part(0.173, 0.234, 0.273, 0.148, { ...at(0.021, 0.111), ...clear })
      if (!simple) part(0.818, 0.951, 0.165, 0.177, { ...at(-0.202, -0.038), ...metal })
      return
    }

    case '000983.SZ': {
      part(0, 1, 0.257, 0.208, { ...at(-0.117, -0.089), ...stone, yaw: -0.113 })
      part(0, 0.706, 0.231, 0.254, { ...at(0.083, -0.025), ...{ ...blue, skin: s.cooler } })
      part(0.548, 0.658, 0.367, 0.081, { ...at(0.105, -0.051), ...lattice, yaw: 0.136 })
      for (const k of [-1, 0, 1])
        part(0, 0.394, 0.143, 0.135, {
          ...at(-0.017 + 0.161 * k, 0.134),
          ...sand,
          profile: flare(0.712),
        })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.165, 0.086, 0.111, { ...at(-0.017 + 0.161 * k, 0.14), ...metal })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.384, 0.441, 0.138, 0.136, { ...at(-0.016 + 0.161 * k, 0.146), ...metal })
      if (!simple) part(0.732, 0.911, 0.141, 0.191, { ...at(-0.217, -0.067), ...clear })
      return
    }

    case '003031.SZ': {
      part(0, 0.212, 0.442, 0.337, { ...at(0, 0.017), ...amber })
      for (const n of signs) part(0.169, 0.791, 0.088, 0.317, { ...at(0.173 * n, 0.017), ...ivory })
      part(0.19, 1, 0.339, 0.096, { ...at(0, -0.104), ...ivory })
      part(0.162, 0.53, 0.377, 0.078, { ...at(-0.011, 0.151), ...ivory })
      part(0.187, 0.474, 0.209, 0.166, { ...at(0.003, 0.003), ...{ ...glass, skin: 6 } })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0.091, 0.174, 0.124, 0.044, { ...at(0.263 * n, 0.012 + 0.101 * k), ...metal })
      if (!simple) part(0.416, 0.496, 0.214, 0.111, { ...at(-0.026, 0.016), ...blue })
      if (!simple) part(0.762, 0.866, 0.317, 0.071, { ...at(-0.021, -0.062), ...stone })
      return
    }
    default:
      plan satisfies never
  }
}
