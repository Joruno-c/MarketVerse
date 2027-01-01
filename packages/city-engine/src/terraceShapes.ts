import type { TerraceStudiesPlan } from './terraceSites'
import type { SiteParts } from './siteParts'
export function terraceShape(plan: TerraceStudiesPlan, model: SiteParts) {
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
    case 'YUM': {
      part(0, 0.864, 0.365, 0.369, {
        ...at(-0.199, 0.094),
        ...ivory,
        round: true,
        profile: flare(0.718),
      })
      part(0, 0.735, 0.42, 0.438, { ...at(0.136, -0.058), ...glass })
      part(0.712, 1, 0.512, 0.527, { ...at(0.136, -0.058), ...red, profile: taper(0.517, 0.354) })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.427 + 0.225 * k, 0.514 + 0.225 * k, 0.373 + 0.031 * k, 0.375 + 0.031 * k, {
            ...at(-0.199, 0.094),
            ...red,
            round: true,
          })
      if (!simple) part(0.131, 0.674, 0.297, 0.042, { ...at(0.141, 0.169), ...clear })
      if (!simple) part(0.449, 0.512, 0.409, 0.173, { ...at(0.114, 0.224), ...ivory })
      if (!simple)
        for (const n of signs)
          part(0, 0.481, 0.032, 0.026, { ...at(0.113 + 0.15 * n, 0.271), ...metal })
      return
    }

    case 'VYLR': {
      part(0, 1, 0.325, 0.38, { ...at(-0.181, -0.17), ...glass, cap: s.garden })
      part(0, 0.571, 0.222, 0.217, { ...at(0.065, -0.206), ...lattice })
      for (const k of [-1, 0, 1])
        part(0, 0.486 + 0.139 * k, 0.21, 0.144, {
          ...at(0.241 + 0.024 * k, -0.073 + 0.229 * k),
          ...clear,
          round: true,
          yaw: 0.232,
          profile: taper(0.31, 0.69),
        })
      if (!simple)
        for (const n of signs)
          for (const j of signs)
            part(0, 0.071, 0.215, 0.151, {
              ...at(-0.093 + 0.116 * n, 0.207 + 0.091 * j),
              ...planted,
            })
      if (!simple) part(0.052, 0.217, 0.038, 0.043, { ...at(-0.134, 0.08), ...amber, round: true })
      if (!simple) part(0, 0.152, 0.226, 0.113, { ...at(0.05, -0.058), ...sand })
      return
    }

    case 'ADSK': {
      part(0, 0.638, 0.679, 0.331, { ...at(0, -0.138), ...metal })
      part(0, 1, 0.215, 0.313, { ...at(0.215, -0.154), ...{ ...metal, skin: s.truss } })
      part(0, 0.23, 0.337, 0.26, { ...at(-0.159, 0.136), ...stone })
      part(0.181, 0.293, 0.479, 0.282, { ...at(-0.145, 0.24), ...ivory })
      if (!simple)
        for (let i = -4; i <= 4; i++)
          part(0.615, 0.718, 0.039, 0.386, {
            ...at(0.076 * i, -0.137),
            ...{ ...metal, skin: s.truss },
          })
      if (!simple) part(0, 0.04, 0.417, 0.328, { ...at(0.143, 0.182), ...pool, exposedTop: true })
      if (!simple) part(0.269, 0.538, 0.263, 0.115, { ...at(-0.057, 0.045), ...glass })
      return
    }

    case 'DVN': {
      part(0, 1, 0.511, 0.198, { ...at(0.006, -0.137), ...glass, profile: taper(0.773, 0.971) })
      for (const n of signs)
        part(0, 1, 0.523, 0.135, {
          ...at(0.123 * n, 0.002),
          ...clear,
          yaw: 1.046 * n,
          profile: taper(0.802, 0.742),
        })
      part(0, 0.33, 0.364, 0.353, { ...at(0.008, 0.216), ...glass, round: true })
      if (!simple) part(0.889, 0.974, 0.22, 0.25, { ...at(0.004, -0.013), ...glass })
      if (!simple)
        part(0.321, 0.363, 0.366, 0.356, { ...at(0.008, 0.216), ...metal, round: true, ring: true })
      if (!simple)
        for (const n of signs)
          part(0, 0.922, 0.041, 0.187, { ...at(0.207 * n, -0.171), ...lattice })
      if (!simple) part(0, 0.132, 0.692, 0.367, { ...at(0.017, -0.039), ...sand })
      return
    }

    case 'MSCI': {
      part(0, 1, 0.615, 0.312, { ...at(-0.023, -0.116), ...glass, yaw: 0.054 })
      part(0, 0.846, 0.393, 0.182, { ...at(-0.062, 0.037), ...stone })
      for (const k of [-1, 0, 1])
        part(0, 0.509 + 0.172 * k, 0.087, 0.123, { ...at(-0.069 + 0.169 * k, 0.133), ...metal })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.492 + 0.172 * k, 0.562 + 0.172 * k, 0.095, 0.128, {
            ...at(-0.069 + 0.169 * k, 0.143),
            ...amber,
          })
      if (!simple) part(0, 0.134, 0.26, 0.272, { ...at(0.263, 0.116), ...clear })
      if (!simple) part(0.067, 0.978, 0.067, 0.25, { ...at(-0.264, -0.026), ...ivory })
      return
    }

    case 'SE': {
      part(0, 1, 0.21, 0.602, { ...at(-0.241, -0.036), ...lattice, cap: s.solar })
      part(0, 0.712, 0.206, 0.493, { ...at(0.231, 0.095), ...clear })
      part(0.42, 0.521, 0.433, 0.112, { ...at(-0.016, 0.175), ...amber })
      part(0.413, 0.515, 0.11, 0.331, { ...at(-0.14, 0.072), ...amber })
      part(0, 0.061, 0.385, 0.356, { ...at(0, 0.043), ...planted })
      if (!simple) part(0.11, 0.413, 0.115, 0.341, { ...at(-0.302, -0.091), ...metal })
      if (!simple) part(0.706, 0.789, 0.238, 0.227, { ...at(0.231, 0.009), ...blue })
      if (!simple) part(0, 0.099, 0.191, 0.169, { ...at(-0.012, 0.026), ...pool, exposedTop: true })
      return
    }

    case 'EXC': {
      part(0, 0.164, 0.419, 0.684, { ...at(0, -0.009), ...stone })
      part(0.141, 0.859, 0.494, 0.178, { ...at(0.001, -0.212), ...glass })
      part(0.158, 1, 0.116, 0.126, { ...at(-0.107, 0.012), ...metal, round: true })
      part(0.154, 0.644, 0.135, 0.131, { ...at(0.114, 0.119), ...lattice, round: true })
      part(0, 0.039, 0.752, 0.434, { ...at(0, 0.167), ...pool, exposedTop: true })
      if (!simple) part(0.828, 0.881, 0.163, 0.163, { ...at(-0.108, 0.012), ...amber, round: true })
      if (!simple) part(0.549, 0.589, 0.183, 0.182, { ...at(0.114, 0.119), ...amber, round: true })
      if (!simple)
        part(0.42, 0.47, 0.261, 0.238, { ...at(0.001, 0.051), ...{ ...metal, skin: s.truss } })
      if (!simple) part(0.137, 0.238, 0.465, 0.058, { ...at(0.001, 0.262), ...sand })
      return
    }

    case 'ROP': {
      part(0, 0.949, 0.369, 0.336, { ...at(0.002, 0.014), ...amber })
      part(0, 0.373, 0.419, 0.46, { ...at(-0.146, -0.094), ...glass })
      part(0.341, 0.695, 0.497, 0.421, { ...at(0.079, 0.113), ...lattice })
      part(0.678, 1, 0.413, 0.428, { ...at(-0.074, -0.035), ...clear })
      if (!simple) part(0.07, 0.344, 0.193, 0.234, { ...at(0.225, -0.111), ...stone })
      if (!simple) part(0.451, 0.698, 0.191, 0.181, { ...at(-0.248, 0.014), ...blue })
      if (!simple) part(0.66, 0.881, 0.153, 0.299, { ...at(0.207, 0.048), ...ivory })
      if (!simple) part(0.984, 1, 0.19, 0.206, { ...at(-0.1, 0.012), ...blue })
      return
    }

    case 'HMC': {
      part(0, 1, 0.594, 0.459, { ...at(-0.015, -0.027), ...glass })
      part(0, 0.949, 0.225, 0.548, { ...at(0.223, -0.077), ...clear })
      if (!simple)
        for (let i = 0; i <= 8; i++)
          part(0.116 + i * 0.106, 0.15 + i * 0.106, 0.663, 0.559, {
            ...at(-0.026, -0.029),
            ...ivory,
          })
      if (!simple)
        part(0.098, 0.944, 0.096, 0.177, { ...at(0.253, 0.176), ...{ ...metal, skin: s.truss } })
      if (!simple) part(0, 0.192, 0.434, 0.317, { ...at(-0.147, 0.219), ...clear })
      if (!simple) part(0.161, 0.207, 0.161, 0.133, { ...at(0.071, 0.254), ...red })
      return
    }

    case 'PYPL': {
      part(0, 1, 0.434, 0.216, { ...at(-0.163, -0.211), ...lattice, yaw: 0.133 })
      part(0, 0.768, 0.204, 0.49, { ...at(0.227, 0.009), ...glass, yaw: -0.182 })
      part(0, 0.026, 0.489, 0.349, { ...at(-0.087, 0.169), ...planted })
      if (!simple)
        part(0.143, 0.306, 0.232, 0.204, {
          ...at(-0.102, 0.113),
          ...planted,
          round: true,
          profile: taper(0.683),
        })
      if (!simple) part(0.018, 0.177, 0.036, 0.041, { ...at(-0.107, 0.112), ...sand, round: true })
      if (!simple) part(0.019, 0.143, 0.046, 0.042, { ...at(-0.21, 0.094), ...sand, round: true })
      if (!simple)
        part(0.115, 0.227, 0.116, 0.136, { ...at(-0.225, 0.092), ...planted, round: true })
      if (!simple) part(0.023, 0.051, 0.338, 0.069, { ...at(-0.185, 0.298), ...sand })
      if (!simple) part(0.02, 0.058, 0.064, 0.151, { ...at(-0.316, 0.224), ...sand })
      if (!simple) part(0, 0.245, 0.449, 0.209, { ...at(0.171, -0.083), ...blue })
      return
    }

    case 'EBAY': {
      part(0, 1, 0.289, 0.452, { ...at(0.183, -0.082), ...glass })
      part(0, 0.457, 0.393, 0.264, { ...at(-0.149, 0.009), ...clear })
      part(0.221, 0.445, 0.701, 0.075, { ...at(0.009, 0.143), ...{ ...glass, skin: 6 } })
      if (!simple) part(0, 0.257, 0.103, 0.124, { ...at(-0.212, 0.24), ...amber })
      if (!simple) part(0, 0.198, 0.15, 0.128, { ...at(-0.029, 0.25), ...blue })
      if (!simple) part(0, 0.294, 0.182, 0.109, { ...at(0.185, 0.236), ...red })
      if (!simple) part(0.766, 0.986, 0.244, 0.268, { ...at(0.171, 0.04), ...clear })
      if (!simple)
        part(0.071, 0.759, 0.203, 0.29, { panel: 'sidePier', ...at(0.266, -0.121), ...metal })
      return
    }

    case 'VST': {
      for (const k of [-1, 0, 1])
        part(0, 0.787 + 0.213 * k, 0.187, 0.446, {
          ...at(0.211 * k, -0.067 * k),
          ...{ ...stone, skin: s.rack },
        })
      part(0, 0.208, 0.699, 0.674, { ...at(0.031, -0.042), ...stone })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.69 + 0.213 * k, 0.776 + 0.213 * k, 0.198, 0.472, {
            ...at(k * 0.211, -0.067 * k),
            ...{ ...blue, skin: s.cooler },
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.239, 0.468 + 0.116 * k, 0.16, 0.05, {
            ...at(k * 0.211, 0.241 - 0.067 * k),
            ...{ ...metal, skin: s.truss },
          })
      if (!simple) part(0, 0.288, 0.318, 0.125, { ...at(0.167, 0.113), ...clear })
      return
    }

    case 'FER': {
      part(0, 1, 0.329, 0.305, { ...at(0, 0.007), ...clear, round: true })
      part(0, 0.764, 0.32, 0.479, {
        ...at(-0.181, -0.035),
        ...ivory,
        round: true,
        yaw: -0.506,
        profile: flare(0.474, 0.93),
      })
      part(0, 0.85, 0.487, 0.247, {
        ...at(0.107, -0.152),
        ...metal,
        round: true,
        yaw: 0.468,
        profile: flare(0.864, 0.47),
      })
      part(0, 0.646, 0.237, 0.416, {
        ...at(0.206, 0.104),
        ...ivory,
        round: true,
        yaw: -0.219,
        profile: flare(0.697, 0.351),
      })
      part(0, 0.451, 0.436, 0.219, { ...at(-0.064, 0.238), ...metal, round: true, yaw: 0.111 })
      if (!simple)
        part(0.268, 0.69, 0.114, 0.516, {
          ...at(-0.163, 0.119),
          ...glass,
          yaw: -0.68,
          profile: flare(0.731, 0.814),
        })
      if (!simple)
        part(0.434, 0.542, 0.338, 0.22, {
          ...at(-0.077, 0.228),
          ...clear,
          round: true,
          yaw: -0.112,
        })
      if (!simple) part(0.577, 0.816, 0.243, 0.223, { ...at(0.121, 0.085), ...metal, round: true })
      return
    }

    case 'UI': {
      part(0, 0.594, 0.486, 0.497, { ...at(-0.092, -0.078), ...{ ...stone, skin: s.rack } })
      part(0.479, 0.977, 0.149, 0.116, { ...at(0.194, -0.038), ...metal })
      part(0.716, 0.787, 0.514, 0.105, { ...at(0.099, -0.051), ...stone })
      part(0.706, 0.873, 0.264, 0.141, {
        ...at(-0.086, 0.008),
        ...ivory,
        round: true,
        yaw: -0.56,
        profile: flare(0.601, 0.81),
      })
      part(0.889, 1, 0.296, 0.144, {
        ...at(0.188, -0.047),
        ...ivory,
        round: true,
        yaw: 0.221,
        profile: flare(0.691, 0.46),
      })
      if (!simple) part(0, 0.408, 0.196, 0.24, { ...at(-0.213, 0.154), ...lattice })
      if (!simple) part(0.341, 0.717, 0.025, 0.024, { ...at(0.071, 0.175), ...amber })
      if (!simple) part(0.838, 0.89, 0.103, 0.108, { ...at(-0.074, 0.017), ...blue, round: true })
      return
    }

    case 'XYZ': {
      part(0, 1, 0.487, 0.388, { ...at(0.063, -0.121), ...lattice })
      part(0, 0.887, 0.465, 0.234, { ...at(-0.085, 0.102), ...ivory })
      part(0, 0.531, 0.161, 0.188, { ...at(0.226, 0.164), ...amber })
      if (!simple)
        for (const k of [-1, 0, 1])
          for (const j of [-1, 0, 1])
            part(0.403 + 0.23 * j, 0.593 + 0.23 * j, 0.11, 0.097, {
              ...at(-0.087 + 0.131 * k, 0.221 + 0.013 * ((k + j) % 2)),
              ...stone,
            })
      if (!simple) part(0.074, 0.483, 0.137, 0.038, { ...at(0.225, 0.258), ...blue })
      return
    }

    case 'RKT': {
      part(0, 0.79, 0.237, 0.244, { ...at(-0.082, 0.041), ...ivory, round: true })
      part(0.762, 1, 0.237, 0.244, {
        ...at(-0.082, 0.041),
        ...ivory,
        round: true,
        profile: taper(0.142),
      })
      part(0, 0.612, 0.177, 0.241, { ...at(0.221, -0.142), ...{ ...metal, skin: s.truss } })
      for (const n of signs)
        part(0, 0.285, 0.127, 0.179, {
          ...at(-0.085 + n * 0.123, 0.044),
          ...red,
          profile: taper(0.164, 0.778),
        })
      part(0, 0.146, 0.645, 0.611, { ...at(0.019, 0.024), ...metal })
      if (!simple)
        for (const n of signs)
          part(0.393 + 0.148 * n, 0.431 + 0.148 * n, 0.393, 0.131, {
            ...at(0.073, -0.068),
            ...amber,
          })
      if (!simple) part(0.633, 0.731, 0.247, 0.249, { ...at(-0.08, 0.043), ...glass, round: true })
      return
    }

    case 'BIIB': {
      part(0, 1, 0.353, 0.351, {
        ...at(-0.179, 0.044),
        ...clear,
        round: true,
        profile: taper(0.827),
      })
      part(0, 0.498, 0.573, 0.291, { ...at(0, -0.182), ...ivory })
      for (const n of signs)
        part(0, 0.791 + 0.084 * n, 0.123, 0.129, {
          ...at(0.201, 0.091 + 0.102 * n),
          ...metal,
          round: true,
        })
      part(0.467, 0.543, 0.526, 0.103, { ...at(-0.038, -0.111), ...amber })
      if (!simple)
        for (const n of signs)
          part(0.53, 0.601, 0.139, 0.141, { ...at(0.199, 0.081 + 0.103 * n), ...blue, round: true })
      if (!simple)
        part(0.721, 0.813, 0.321, 0.325, {
          ...at(-0.171, 0.062),
          ...metal,
          round: true,
          ring: true,
        })
      if (!simple) part(0.391, 0.478, 0.222, 0.376, { ...at(0.106, 0.002), ...glass })
      return
    }

    case 'BKR': {
      part(0, 1, 0.119, 0.13, { ...at(-0.127, -0.047), ...metal, round: true })
      part(0.174, 0.315, 0.525, 0.525, {
        ...at(-0.125, -0.048),
        ...{ ...metal, skin: s.truss },
        round: true,
      })
      part(0.47, 0.578, 0.421, 0.42, { ...at(-0.123, -0.044), ...lattice, round: true })
      part(0.697, 0.802, 0.311, 0.309, { ...at(-0.123, -0.042), ...metal, round: true })
      part(0, 0.417, 0.175, 0.57, { ...at(0.25, 0.037), ...glass })
      if (!simple)
        part(0.193, 0.295, 0.421, 0.417, { ...at(-0.122, -0.041), ...stone, round: true })
      if (!simple)
        part(0.489, 0.521, 0.433, 0.433, {
          ...at(-0.125, -0.045),
          ...amber,
          round: true,
          ring: true,
        })
      if (!simple) part(0.351, 0.438, 0.189, 0.385, { ...at(0.212, 0.136), ...metal })
      if (!simple) part(0, 0.109, 0.486, 0.241, { ...at(0.103, -0.031), ...stone })
      return
    }

    case 'TRI': {
      part(0, 1, 0.457, 0.411, { ...at(-0.055, -0.097), ...glass })
      part(0, 0.746, 0.338, 0.256, { ...at(0.129, 0.134), ...stone })
      part(0.378, 0.511, 0.564, 0.145, { ...at(-0.049, 0.116), ...amber })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.338 + 0.131 * k, 0.389 + 0.131 * k, 0.351, 0.064, {
            ...at(0.162 + 0.031 * k, 0.259),
            ...amber,
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.671 + 0.113 * k, 0.728 + 0.113 * k, 0.359, 0.103, {
            ...at(-0.092 - 0.019 * k, 0.082),
            ...amber,
          })
      if (!simple) part(0, 0.819, 0.096, 0.167, { ...at(-0.251, 0.044), ...clear })
      return
    }

    case 'NTRA': {
      part(0, 0.742, 0.283, 0.521, { ...at(-0.201, 0.006), ...ivory })
      part(0, 1, 0.27, 0.479, { ...at(0.189, -0.104), ...glass, cap: s.clinic })
      part(0, 0.335, 0.237, 0.296, { ...at(0, -0.139), ...clear })
      if (!simple) part(0.109, 0.327, 0.087, 0.079, { ...at(-0.192, 0.257), ...pool })
      if (!simple) part(0.103, 0.328, 0.084, 0.099, { ...at(-0.067, 0.245), ...red })
      if (!simple) part(0, 0.325, 0.084, 0.179, { ...at(0.057, 0.209), ...planted })
      if (!simple) part(0, 0.326, 0.099, 0.117, { ...at(0.186, 0.18), ...amber })
      if (!simple) part(0, 0.108, 0.504, 0.367, { ...at(0.072, 0.082), ...metal })
      if (!simple)
        part(0.721, 0.883, 0.239, 0.187, { ...at(-0.199, -0.089), ...{ ...blue, skin: s.cooler } })
      return
    }

    case 'VEEV': {
      part(0, 0.986, 0.286, 0.238, { ...at(0.014, -0.001), ...lattice })
      for (const k of [-1, 0, 1])
        part(0.441 + 0.257 * k, 0.671 + 0.257 * k, 0.451, 0.409, {
          ...at(0.083 * k, 0.023),
          ...clear,
          yaw: 0.289 * k,
        })
      part(0, 1, 0.049, 0.268, { ...at(-0.127, 0.146), ...amber })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.527 + 0.257 * k, 0.577 + 0.257 * k, 0.211, 0.11, {
            ...at(0.017 + 0.08 * k, 0.214),
            ...stone,
            yaw: 0.284 * k,
          })
      if (!simple) part(0, 0.214, 0.201, 0.271, { ...at(-0.143, 0.193), ...glass })
      return
    }

    case 'MT': {
      part(0, 1, 0.131, 0.137, { ...at(0.077, 0.014), ...{ ...metal, skin: s.truss } })
      for (const k of [-1, 0, 1])
        part(0.362 + 0.201 * k, 0.505 + 0.201 * k, 0.509, 0.449, {
          ...at(0.118 * k, -0.036 * k),
          ...red,
          round: true,
          ring: true,
          yaw: -0.782 * k,
        })
      part(0.843, 0.922, 0.307, 0.326, { ...at(0.087, 0.009), ...clear, round: true })
      if (!simple)
        for (const n of signs)
          part(0.114, 0.809, 0.048, 0.071, {
            ...at(-0.118 + 0.061 * n, 0.131 * n),
            ...red,
            yaw: 0.445 * n,
          })
      if (!simple)
        part(0.896, 0.949, 0.338, 0.335, { ...at(0.085, 0.013), ...stone, round: true, ring: true })
      if (!simple) part(0, 0.278, 0.302, 0.358, { ...at(0.034, 0.051), ...lattice })
      return
    }

    case 'ED': {
      part(0, 0.483, 0.649, 0.497, { ...at(0, -0.042), ...sand })
      part(0.451, 0.745, 0.401, 0.347, { ...at(0, -0.042), ...glass })
      part(0.702, 0.894, 0.237, 0.232, { ...at(0, -0.042), ...sand, profile: taper(0.713) })
      part(0.861, 0.953, 0.187, 0.183, { ...at(0, -0.042), ...clear })
      part(0.917, 1, 0.216, 0.211, { ...at(0, -0.042), ...stone, profile: taper(0.413) })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0.135, 0.419, 0.096, 0.081, { ...at(k * 0.203, -0.042 + 0.255 * n), ...lattice })
      if (!simple)
        for (const n of signs)
          part(0.834, 0.961, 0.019, 0.188, { ...at(0.089 * n, -0.042), ...amber })
      if (!simple)
        for (const n of signs)
          part(0.834, 0.961, 0.167, 0.022, { ...at(0, -0.042 + 0.091 * n), ...amber })
      if (!simple) part(0, 0.117, 0.43, 0.159, { ...at(0.053, 0.234), ...clear })
      return
    }

    case 'WCN': {
      for (const n of signs)
        part(0, 0.281 + 0.083 * n, 0.217, 0.612, { ...at(0.192 * n, 0.034), ...stone })
      for (const n of signs)
        part(0, 0.93, 0.073, 0.121, { ...at(0.247 * n, -0.066), ...{ ...metal, skin: s.truss } })
      part(0.877, 1, 0.669, 0.161, { ...at(0.011, -0.063), ...glass })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.152, 0.309, 0.084, 0.119, { ...at(-0.219 + 0.089 * k, 0.263), ...metal })
      if (!simple) part(0.306, 0.389, 0.145, 0.114, { ...at(-0.229, 0.247), ...amber })
      if (!simple) part(0.343, 0.404, 0.159, 0.244, { ...at(0.176, 0.167), ...planted })
      if (!simple)
        part(0, 0.179, 0.563, 0.323, { ...at(-0.039, -0.172), ...{ ...blue, skin: s.cooler } })
      return
    }

    case 'ZS': {
      part(0, 1, 0.276, 0.343, { ...at(0, -0.077), ...clear, cap: s.vent })
      for (const n of signs)
        part(0, 0.872, 0.273, 0.139, {
          ...at(n * 0.17, 0.073),
          ...blue,
          yaw: 0.523 * n,
          profile: flare(0.581, 0.711),
        })
      part(0, 0.247, 0.236, 0.187, { ...at(-0.046, 0.153), ...glass })
      if (!simple)
        for (const n of signs) part(0, 0.313, 0.059, 0.154, { ...at(n * 0.094, 0.22), ...metal })
      if (!simple) part(0.269, 0.346, 0.299, 0.102, { ...at(-0.006, 0.216), ...ivory })
      if (!simple) part(0.51, 0.809, 0.321, 0.164, { ...at(0.002, -0.173), ...lattice })
      return
    }
    default:
      plan satisfies never
  }
}
