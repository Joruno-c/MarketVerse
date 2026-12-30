import type { GlasslineStudiesPlan } from './glasslineSites'
import type { SiteParts } from './siteParts'
export function glasslineShape(plan: GlasslineStudiesPlan, model: SiteParts) {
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
    case 'STE': {
      part(0, 0.787, 0.184, 0.336, { ...at(-0.179, -0.034), ...ivory })
      part(0, 0.612, 0.216, 0.266, { ...at(-0.014, -0.055), ...{ ...blue, skin: s.cooler } })
      part(0, 1, 0.182, 0.367, { ...at(0.168, -0.046), ...ivory })
      part(0, 0.321, 0.227, 0.208, { ...at(-0.007, 0.122), ...metal, round: true, ring: true })
      if (!simple)
        part(0.263, 0.331, 0.213, 0.193, { ...at(-0.006, 0.127), ...blue, round: true, ring: true })
      if (!simple) part(0.482, 0.577, 0.213, 0.182, { ...at(-0.174, 0.071), ...clear })
      if (!simple) part(0.692, 0.774, 0.194, 0.118, { ...at(0.145, 0.104), ...glass })
      if (!simple) part(0.826, 0.912, 0.217, 0.219, { ...at(0.168, 0.076), ...metal })
      if (!simple) part(0.356, 0.46, 0.175, 0.245, { ...at(-0.018, 0.003), ...pool })
      return
    }

    case 'BRO': {
      part(0, 0.865, 0.215, 0.251, { ...at(-0.158, -0.043), ...glass, yaw: -0.361 })
      part(0, 1, 0.254, 0.223, { ...at(0.036, 0.008), ...glass, yaw: -0.073 })
      part(0, 0.691, 0.176, 0.241, { ...at(0.186, -0.022), ...glass, yaw: 0.304 })
      part(0, 0.934, 0.293, 0.194, { ...at(0.015, -0.098), ...stone })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.036, 0.172, 0.194, 0.101, {
            ...at(0.029 + 0.168 * k, 0.12 - 0.026 * k * k),
            ...clear,
            yaw: 0.309 * k - 0.031,
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.292, 0.646 - 0.061 * k, 0.047, 0.056, {
            ...at(0.016 + 0.156 * k, 0.126 - 0.036 * k * k),
            ...metal,
            yaw: 0.299 * k,
          })
      if (!simple) part(0.918, 0.969, 0.285, 0.249, { ...at(0.04, 0.01), ...clear, yaw: -0.067 })
      if (!simple) part(0.651, 0.71, 0.217, 0.28, { ...at(-0.176, -0.067), ...blue, yaw: -0.353 })
      return
    }

    case 'INCY': {
      part(0, 0.244, 0.494, 0.356, { ...at(0.019, -0.036), ...{ ...stone, skin: s.rack } })
      part(0.19, 0.277, 0.539, 0.408, { ...at(-0.004, -0.028), ...planted })
      part(0.253, 0.785, 0.162, 0.252, { ...at(-0.193, -0.073), ...glass, yaw: 0.108 })
      part(0.203, 1, 0.195, 0.279, { ...at(0.144, -0.045), ...lattice, yaw: -0.173 })
      if (!simple) part(0.264, 0.316, 0.344, 0.083, { ...at(0.002, 0.002), ...ivory, yaw: 0.237 })
      if (!simple) part(0, 0.271, 0.112, 0.175, { ...at(-0.019, 0.12), ...stone })
      if (!simple) part(0.228, 0.382, 0.172, 0.156, { ...at(-0.129, 0.095), ...planted })
      if (!simple) part(0.253, 0.614, 0.208, 0.173, { ...at(0.131, 0.077), ...clear, yaw: -0.159 })
      if (!simple)
        part(0.259, 0.432, 0.078, 0.081, { ...at(0.048, -0.104), ...planted, round: true })
      if (!simple) part(0.839, 0.895, 0.219, 0.304, { ...at(0.144, -0.045), ...ivory, yaw: -0.173 })
      return
    }

    case 'OMC': {
      part(0, 1, 0.366, 0.239, { ...at(-0.039, -0.069), ...stone })
      part(0.112, 0.421, 0.262, 0.141, { ...at(-0.148, 0.046), ...pool, yaw: -0.279 })
      part(0.389, 0.741, 0.338, 0.161, { ...at(-0.033, 0.078), ...ivory, yaw: 0.143 })
      part(0.667, 0.938, 0.323, 0.133, { ...at(0.072, 0.065), ...red, yaw: 0.364 })
      if (!simple) part(0.176, 0.345, 0.202, 0.061, { ...at(-0.171, 0.111), ...clear, yaw: -0.277 })
      if (!simple) part(0.504, 0.675, 0.251, 0.063, { ...at(-0.053, 0.157), ...blue, yaw: 0.146 })
      if (!simple) part(0.729, 0.881, 0.243, 0.093, { ...at(0.101, 0.101), ...amber, yaw: 0.367 })
      if (!simple) part(0, 0.524, 0.177, 0.24, { ...at(0.172, -0.007), ...glass })
      if (!simple) part(0, 0.161, 0.226, 0.26, { ...at(-0.044, 0.031), ...lattice })
      return
    }

    case 'COIN': {
      part(0, 1, 0.25, 0.307, { ...at(0.019, -0.062), ...blue })
      part(0.141, 0.396, 0.31, 0.304, { ...at(-0.094, 0.003), ...clear, yaw: -0.047 })
      part(0.361, 0.626, 0.351, 0.312, { ...at(0.102, 0.015), ...glass, yaw: 0.168 })
      part(0.598, 0.847, 0.319, 0.277, { ...at(-0.109, -0.009), ...clear, yaw: -0.182 })
      if (!simple) part(0.582, 0.667, 0.263, 0.079, { ...at(-0.119, 0.121), ...metal, yaw: -0.177 })
      if (!simple) part(0.385, 0.452, 0.307, 0.068, { ...at(0.089, 0.144), ...ivory, yaw: 0.153 })
      if (!simple) part(0.146, 0.212, 0.278, 0.134, { ...at(-0.113, 0.116), ...metal, yaw: -0.046 })
      if (!simple) part(0.792, 0.957, 0.219, 0.224, { ...at(0.015, 0.036), ...lattice })
      if (!simple) part(0, 0.143, 0.395, 0.334, { ...at(-0.005, 0.006), ...stone })
      if (!simple) part(0.508, 0.66, 0.159, 0.178, { ...at(0.172, 0.061), ...pool })
      return
    }

    case 'STZ': {
      part(0, 0.639, 0.246, 0.246, { ...at(-0.143, -0.047), ...sand })
      part(0, 0.918, 0.193, 0.197, { ...at(0.002, -0.104), ...amber, round: true })
      part(0.903, 1, 0.187, 0.186, {
        ...at(0.003, -0.103),
        ...amber,
        round: true,
        profile: taper(0.25),
      })
      part(0, 0.543, 0.19, 0.251, { ...at(0.166, -0.033), ...red })
      part(0.176, 0.354, 0.478, 0.104, { ...at(0.008, 0.108), ...sand })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.269, 0.054, 0.113, { ...at(0.173 * k, 0.117), ...metal, profile: flare(0.62) })
      if (!simple) part(0, 0.071, 0.496, 0.138, { ...at(0.008, 0.141), ...pool })
      if (!simple) part(0.276, 0.539, 0.181, 0.163, { ...at(-0.073, 0.037), ...clear, yaw: 0.198 })
      if (!simple)
        part(0.673, 0.723, 0.234, 0.217, {
          ...at(0.001, -0.101),
          ...metal,
          round: true,
          ring: true,
        })
      if (!simple) part(0.472, 0.521, 0.212, 0.279, { ...at(-0.183, -0.038), ...ivory })
      return
    }

    case 'NMR': {
      part(0, 1, 0.352, 0.199, { ...at(0.056, -0.088), ...glass, yaw: -0.177 })
      part(0, 0.243, 0.379, 0.211, { ...at(-0.084, 0.079), ...sand })
      part(0.211, 0.331, 0.403, 0.237, {
        ...at(-0.087, 0.079),
        ...ivory,
        profile: taper(0.833, 0.796),
      })
      part(0, 0.757, 0.172, 0.281, { ...at(-0.166, -0.038), ...lattice, yaw: -0.181 })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.05, 0.249, 0.043, 0.069, { ...at(-0.082 + 0.129 * k, 0.181), ...ivory })
      if (!simple) part(0, 0.064, 0.419, 0.201, { ...at(-0.078, 0.128), ...ivory })
      if (!simple) part(0.059, 0.222, 0.204, 0.04, { ...at(-0.062, 0.174), ...stone })
      if (!simple) part(0.329, 0.862, 0.121, 0.122, { ...at(0.161, 0.011), ...clear, yaw: -0.171 })
      if (!simple) part(0.674, 0.745, 0.254, 0.091, { ...at(0.003, -0.006), ...metal, yaw: -0.174 })
      if (!simple)
        part(0.861, 0.964, 0.24, 0.266, {
          ...at(0.115, -0.101),
          ...{ ...glass, skin: 6 },
          yaw: -0.178,
        })
      return
    }

    case 'ON': {
      part(0, 0.534, 0.494, 0.228, { ...at(0.031, -0.083), ...blue })
      part(0.457, 1, 0.19, 0.241, { ...at(0.145, -0.063), ...metal })
      part(0, 0.681, 0.323, 0.333, { ...at(-0.108, 0.045), ...stone, round: true })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.416 + 0.104 * k, 0.467 + 0.104 * k, 0.372, 0.34, {
            ...at(-0.093, 0.067),
            ...metal,
            round: true,
          })
      if (!simple)
        for (const n of signs)
          part(0.137, 0.871, 0.053, 0.084, {
            ...at(0.159 + 0.048 * n, 0.078),
            ...metal,
            round: true,
          })
      if (!simple)
        part(0, 0.283, 0.261, 0.162, { ...at(0.137, 0.118), ...{ ...blue, skin: s.cooler } })
      if (!simple) part(0.622, 0.709, 0.328, 0.344, { ...at(-0.11, 0.044), ...pool, round: true })
      if (!simple) part(0.774, 0.839, 0.247, 0.256, { ...at(0.14, -0.064), ...blue })
      return
    }

    case 'KOF': {
      part(0, 0.631, 0.293, 0.299, { ...at(-0.073, -0.071), ...red, round: true })
      part(0.599, 0.768, 0.291, 0.298, {
        ...at(-0.073, -0.07),
        ...red,
        round: true,
        profile: taper(0.477),
      })
      part(0.714, 0.946, 0.14, 0.153, { ...at(-0.073, -0.07), ...red, round: true })
      part(0.909, 1, 0.173, 0.169, { ...at(-0.073, -0.07), ...ivory, round: true })
      part(0, 0.308, 0.191, 0.266, { ...at(0.164, 0.062), ...glass })
      if (!simple) part(0.114, 0.166, 0.453, 0.117, { ...at(-0.028, 0.122), ...stone })
      if (!simple) part(0, 0.145, 0.06, 0.096, { ...at(-0.239, 0.116), ...metal })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.147, 0.283, 0.071, 0.077, {
            ...at(-0.049 + 0.113 * k, 0.123),
            ...red,
            round: true,
            profile: taper(0.481),
          })
      if (!simple)
        part(0.366, 0.493, 0.312, 0.318, {
          ...at(-0.072, -0.071),
          ...ivory,
          round: true,
          ring: true,
        })
      if (!simple) part(0.26, 0.345, 0.226, 0.278, { ...at(0.164, 0.078), ...metal })
      return
    }

    case 'USFD': {
      part(0, 1, 0.227, 0.208, { ...at(0.068, -0.106), ...{ ...metal, skin: s.truss } })
      part(0, 0.716, 0.257, 0.196, { ...at(-0.118, -0.038), ...metal })
      part(0.38, 0.583, 0.521, 0.291, {
        ...at(-0.016, 0.048),
        ...metal,
        profile: taper(0.477, 0.576),
      })
      part(0, 0.285, 0.276, 0.224, { ...at(-0.098, 0.118), ...sand })
      part(0, 0.403, 0.104, 0.118, {
        ...at(0.187, 0.118),
        ...{ ...stone, skin: s.rack },
        round: true,
      })
      if (!simple) part(0.183, 0.443, 0.085, 0.114, { ...at(-0.184, 0.064), ...stone })
      if (!simple) part(0.264, 0.322, 0.316, 0.165, { ...at(-0.112, 0.154), ...ivory })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.297, 0.358, 0.068, 0.068, {
            ...at(-0.119 + 0.089 * k, 0.136),
            ...stone,
            round: true,
          })
      if (!simple) part(0.848, 0.917, 0.256, 0.236, { ...at(0.07, -0.105), ...ivory })
      if (!simple) part(0.367, 0.465, 0.383, 0.097, { ...at(0.02, 0.141), ...amber })
      return
    }

    case 'UTHR': {
      part(0, 0.708, 0.179, 0.297, { ...at(-0.16, -0.021), ...glass, yaw: 0.1 })
      part(0, 0.602, 0.232, 0.233, { ...at(0.021, -0.06), ...clear })
      part(0, 0.912, 0.167, 0.328, { ...at(0.172, -0.018), ...glass, yaw: -0.108 })
      part(0.896, 1, 0.246, 0.391, {
        ...at(0.17, -0.015),
        ...{ ...blue, skin: s.cooler },
        yaw: -0.104,
      })
      if (!simple) part(0.661, 0.735, 0.227, 0.364, { ...at(-0.167, -0.021), ...blue, yaw: 0.101 })
      if (!simple) part(0, 0.286, 0.278, 0.207, { ...at(-0.056, 0.093), ...planted })
      if (!simple) part(0.248, 0.388, 0.171, 0.181, { ...at(0.043, 0.053), ...ivory })
      if (!simple) part(0.547, 0.835, 0.092, 0.196, { ...at(0.209, 0.021), ...metal, yaw: -0.112 })
      if (!simple) part(0.439, 0.526, 0.254, 0.152, { ...at(-0.074, 0.057), ...clear, yaw: 0.098 })
      return
    }

    case 'FFIV': {
      part(0, 0.433, 0.302, 0.269, {
        ...at(-0.097, -0.043),
        ...blue,
        yaw: 0.102,
        profile: flare(0.741, 0.828),
      })
      part(0.37, 0.682, 0.26, 0.335, {
        ...at(-0.079, -0.058),
        ...glass,
        yaw: -0.248,
        profile: flare(0.965, 0.711),
      })
      part(0.624, 1, 0.288, 0.294, {
        ...at(-0.101, -0.029),
        ...lattice,
        yaw: 0.251,
        profile: taper(0.593, 0.799),
      })
      part(0, 0.299, 0.186, 0.296, { ...at(0.172, 0.026), ...sand })
      part(0.26, 0.451, 0.206, 0.287, {
        ...at(0.173, 0.026),
        ...stone,
        profile: taper(0.123, 0.837),
      })
      if (!simple) part(0.068, 0.199, 0.243, 0.109, { ...at(0.018, 0.111), ...clear })
      if (!simple) part(0, 0.213, 0.083, 0.115, { ...at(0.169, 0.134), ...metal })
      if (!simple) part(0.27, 0.521, 0.155, 0.152, { ...at(-0.04, 0.041), ...clear, yaw: -0.223 })
      if (!simple) part(0.592, 0.781, 0.237, 0.193, { ...at(-0.111, 0.013), ...blue, yaw: 0.157 })
      if (!simple) part(0.64, 0.908, 0.034, 0.128, { ...at(-0.134, 0.063), ...metal, yaw: 0.182 })
      return
    }
    default:
      plan satisfies never
  }
}
