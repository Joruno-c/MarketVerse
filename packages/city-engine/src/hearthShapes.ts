import type { HearthStudiesPlan } from './hearthSites'
import type { SiteParts } from './siteParts'
export function hearthShape(plan: HearthStudiesPlan, model: SiteParts) {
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
    case 'SRE': {
      part(0, 0.874, 0.51, 0.464, { ...at(-0.065, -0.036), ...clear })
      part(0.136, 1, 0.387, 0.568, {
        ...at(-0.183, -0.075),
        ...glass,
        yaw: -0.214,
        profile: taper(0.973),
      })
      part(0.158, 0.863, 0.219, 0.434, { ...at(0.173, 0.094), ...lattice, yaw: -0.156 })
      part(0.076, 0.99, 0.043, 0.095, { ...at(-0.075, 0.227), ...amber })
      part(0, 0.119, 0.493, 0.343, { ...at(0, 0.14), ...clear })
      if (!simple) part(0.116, 0.141, 0.524, 0.23, { ...at(0.089, 0.264), ...metal })
      if (!simple) part(0.982, 0.993, 0.217, 0.226, { ...at(-0.156, -0.148), ...planted })
      if (!simple)
        for (const n of signs) part(0, 0.132, 0.024, 0.021, { ...at(n * 0.24, 0.292), ...metal })
      return
    }

    case 'HUM': {
      part(0, 0.745, 0.534, 0.45, { ...at(0, -0.065), ...sand })
      part(0.737, 0.854, 0.626, 0.509, { ...at(0, -0.064), ...sand, profile: taper(0.69) })
      part(0.845, 1, 0.351, 0.331, { ...at(0, -0.064), ...stone, profile: taper(0.64) })
      part(0.163, 0.227, 0.777, 0.584, { ...at(0, 0.059), ...sand })
      part(0, 0.167, 0.568, 0.218, { ...at(0, 0.115), ...glass })
      if (!simple)
        for (let i = -2; i <= 2; i++)
          part(0, 0.187, 0.053, 0.066, { ...at(0.172 * i, 0.309), ...sand })
      if (!simple)
        for (const n of signs)
          part(0.217, 0.756, 0.067, 0.047, { ...at(0.228 * n, 0.163), ...ivory })
      if (!simple) part(0.621, 0.661, 0.45, 0.115, { ...at(0, 0.193), ...amber })
      if (!simple) part(0.23, 0.631, 0.347, 0.052, { ...at(0, 0.161), ...glass })
      if (!simple) part(0.18, 0.724, 0.385, 0.069, { ...at(0, -0.285), ...lattice })
      return
    }

    case 'HEI': {
      part(0, 0.493, 0.47, 0.47, {
        ...at(-0.137, 0.082),
        ...{ ...metal, skin: s.truss },
        round: true,
      })
      part(0, 0.38, 0.258, 0.258, {
        ...at(0.244, 0.164),
        ...{ ...stone, skin: s.rack },
        round: true,
      })
      for (const n of signs) part(0, 0.955, 0.088, 0.178, { ...at(0.3 * n, -0.216), ...glass })
      part(0.9, 1, 0.764, 0.198, { ...at(0, -0.212), ...metal })
      if (!simple)
        part(0.489, 0.566, 0.428, 0.428, {
          ...at(-0.137, 0.082),
          ...stone,
          round: true,
          ring: true,
        })
      if (!simple)
        part(0.372, 0.423, 0.239, 0.239, { ...at(0.244, 0.164), ...amber, round: true, ring: true })
      if (!simple) part(0.478, 0.55, 0.206, 0.206, { ...at(-0.137, 0.082), ...amber, round: true })
      if (!simple) part(0.739, 0.958, 0.038, 0.04, { ...at(-0.193, -0.21), ...amber })
      if (!simple) part(0.684, 0.759, 0.144, 0.118, { ...at(-0.193, -0.21), ...stone })
      if (!simple) part(0, 0.061, 0.753, 0.692, { ...at(0, 0.016), ...lattice })
      return
    }

    case 'ONC': {
      part(0, 1, 0.289, 0.578, { ...at(-0.212, -0.068), ...glass, cap: s.solar })
      part(0, 0.654, 0.326, 0.635, { ...at(0.208, 0.029), ...ivory })
      part(0.235, 0.314, 0.365, 0.133, { ...at(0, 0.168), ...blue })
      part(0.467, 0.558, 0.355, 0.149, { ...at(0, -0.172), ...blue })
      if (!simple)
        for (const n of signs)
          part(0.634, 0.737, 0.179, 0.086, { ...at(0.224, 0.097 + 0.153 * n), ...metal })
      if (!simple) part(0.071, 0.482, 0.286, 0.039, { ...at(0.207, 0.349), ...lattice })
      if (!simple) part(0, 0.897, 0.092, 0.049, { ...at(-0.218, 0.236), ...clear })
      if (!simple) part(0, 0.017, 0.237, 0.193, { ...at(0.008, -0.001), ...planted })
      return
    }

    case 'XEL': {
      part(0, 1, 0.25, 0.627, { ...at(-0.269, -0.079), ...lattice, cap: s.garden })
      part(0, 0.771, 0.249, 0.474, { ...at(0.251, 0.061), ...glass, cap: s.vent })
      part(0.225, 0.352, 0.518, 0.102, { ...at(0.006, 0.134), ...amber })
      part(0, 0.034, 0.309, 0.521, { ...at(0, -0.048), ...planted })
      if (!simple) part(0.337, 0.374, 0.393, 0.126, { ...at(0.009, 0.131), ...clear })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.229, 0.341, 0.021, 0.018, { ...at(k * 0.093, 0.187), ...metal })
      if (!simple) part(0.189, 0.575, 0.149, 0.299, { ...at(0.329, 0.081), ...blue })
      if (!simple) part(0.699, 0.937, 0.201, 0.353, { ...at(-0.323, -0.086), ...metal })
      return
    }

    case 'A': {
      part(0, 1, 0.697, 0.263, { ...at(-0.035, -0.158), ...ivory })
      part(0, 0.192, 0.68, 0.373, { ...at(0.048, 0.143), ...ivory })
      part(0.328, 0.947, 0.401, 0.3, { ...at(0.138, -0.154), ...glass })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0.179, 0.381 + 0.042 * n, 0.139, 0.139, {
              ...at(0.054 + 0.207 * k, 0.142 + 0.092 * n),
              ...(n < 0 ? { ...blue, round: true } : { ...pool, round: true }),
            })
      if (!simple) part(0, 0.721, 0.136, 0.212, { ...at(0.352, -0.134), ...lattice })
      if (!simple) part(0.153, 0.907, 0.04, 0.046, { ...at(-0.206, -0.018), ...stone })
      if (!simple) part(0.996, 1, 0.12, 0.173, { ...at(-0.226, -0.183), ...metal })
      return
    }

    case 'COHR': {
      part(0, 0.759, 0.563, 0.366, { ...at(-0.074, -0.161), ...ivory })
      part(0.698, 1, 0.221, 0.318, { ...at(-0.168, -0.119), ...glass, cap: s.chip })
      part(0.319, 0.444, 0.53, 0.53, { ...at(0.109, 0.133), ...stone, round: true })
      part(0.414, 0.477, 0.505, 0.505, { ...at(0.109, 0.133), ...metal, round: true, ring: true })
      part(0.426, 0.485, 0.379, 0.379, { ...at(0.109, 0.133), ...blue, round: true })
      if (!simple) part(0, 0.345, 0.167, 0.167, { ...at(0.109, 0.133), ...metal, round: true })
      if (!simple)
        for (const n of signs)
          part(0.744, 0.844, 0.096, 0.273, { ...at(0.09 + 0.067 * n, -0.161), ...lattice })
      if (!simple) part(0.112, 0.427, 0.112, 0.251, { ...at(-0.275, 0.022), ...amber })
      return
    }

    case 'LHX': {
      for (const n of signs) part(0, 0.946, 0.101, 0.615, { ...at(n * 0.27, -0.028), ...lattice })
      part(0.841, 1, 0.675, 0.108, { ...at(0, -0.284), ...amber })
      part(0, 0.223, 0.48, 0.625, { ...at(0, 0.038), ...stone })
      part(0.214, 0.237, 0.401, 0.576, { ...at(0, 0.045), ...pool, exposedTop: true })
      if (!simple) part(0.712, 0.844, 0.081, 0.109, { ...at(0, -0.282), ...metal })
      if (!simple)
        for (const n of signs)
          part(0.227, 0.247, 0.027, 0.507, { ...at(0.172 * n, 0.052), ...ivory })
      if (!simple)
        part(0.228, 0.301, 0.109, 0.243, { ...at(0.056, 0.033), ...stone, round: true, yaw: 0.145 })
      if (!simple) part(0.28, 0.391, 0.04, 0.063, { ...at(0.055, 0.026), ...stone })
      return
    }

    case 'FNV': {
      part(0, 1, 0.419, 0.315, { ...at(-0.173, -0.203), ...sand })
      part(0, 0.682, 0.436, 0.461, { ...at(0.125, -0.12), ...sand })
      part(0, 0.426, 0.321, 0.311, { ...at(0.21, 0.153), ...sand })
      part(0, 0.16, 0.256, 0.299, { ...at(-0.066, 0.178), ...amber })
      part(0, 0.331, 0.229, 0.412, { ...at(-0.247, 0.133), ...stone })
      if (!simple) part(0.976, 0.993, 0.312, 0.145, { ...at(-0.19, -0.226), ...lattice })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.761, 0.84, 0.072, 0.053, { ...at(-0.148 + 0.117 * k, -0.055), ...glass })
      if (!simple)
        part(0.521, 0.602, 0.317, 0.063, { ...at(0.181, 0.111), ...{ ...metal, skin: s.truss } })
      if (!simple) part(0.378, 0.423, 0.433, 0.341, { ...at(-0.172, -0.202), ...metal })
      if (!simple) part(0.593, 0.624, 0.41, 0.31, { ...at(-0.14, -0.195), ...amber })
      if (!simple) part(0.13, 0.259, 0.098, 0.207, { ...at(-0.115, 0.112), ...metal, yaw: 0.3 })
      if (!simple) part(0.137, 0.199, 0.141, 0.193, { ...at(-0.065, 0.216), ...red, yaw: 0.305 })
      if (!simple) part(0.658, 0.682, 0.114, 0.284, { ...at(0.25, -0.116), ...stone })
      return
    }

    case 'TFC': {
      part(0, 0.346, 0.726, 0.632, { ...at(0, -0.036), ...stone })
      part(0.323, 0.973, 0.56, 0.477, { ...at(0, -0.069), ...glass, profile: flare(0.618, 0.71) })
      part(0.963, 1, 0.598, 0.509, { ...at(0, -0.069), ...metal })
      if (!simple) part(0.055, 0.315, 0.507, 0.064, { ...at(0.047, 0.274), ...clear })
      if (!simple) part(0.294, 0.357, 0.587, 0.354, { ...at(0.075, 0.093), ...planted })
      if (!simple)
        for (const n of signs) part(0, 0.324, 0.053, 0.107, { ...at(n * 0.293, 0.294), ...metal })
      if (!simple) part(0.967, 0.998, 0.408, 0.297, { ...at(0, -0.065), ...ivory })
      return
    }

    case 'OXY': {
      part(0, 0.783, 0.439, 0.558, { ...at(-0.095, 0.05), ...lattice })
      part(0, 0.962, 0.226, 0.257, { ...at(0.26, -0.147), ...metal, profile: taper(0.209) })
      part(0.894, 1, 0.05, 0.061, { ...at(0.26, -0.147), ...stone })
      part(0.771, 0.857, 0.535, 0.597, { ...at(-0.081, 0.008), ...glass })
      if (!simple)
        for (let i = 0; i < 5; i++)
          part(0.121 + i * 0.14, 0.148 + i * 0.14, 0.554, 0.613, {
            ...at(-0.098 + (i % 2) * 0.05, 0.051),
            ...ivory,
          })
      if (!simple) part(0, 0.161, 0.262, 0.164, { ...at(0.184, 0.146), ...amber })
      if (!simple) part(0.564, 0.593, 0.161, 0.176, { ...at(0.26, -0.147), ...stone })
      return
    }

    case 'ETR': {
      part(0, 0.649, 0.753, 0.242, { ...at(0, -0.177), ...lattice })
      part(0.631, 1, 0.156, 0.157, { ...at(-0.277, -0.182), ...metal })
      part(0.306, 0.424, 0.743, 0.159, { ...at(0, 0.074), ...amber })
      part(0, 0.322, 0.69, 0.159, { ...at(0, -0.031), ...stone })
      if (!simple)
        for (let i = -3; i <= 3; i++)
          part(0, 0.357, 0.083, 0.261, { ...at(0.102 * i, 0.237), ...ivory })
      if (!simple)
        for (const n of signs)
          part(0.632, 0.771, 0.137, 0.153, { ...at(0.117 * n + 0.125, -0.176), ...blue })
      return
    }

    case 'AZO': {
      part(0, 1, 0.642, 0.379, { ...at(0, -0.109), ...sand, cap: s.vent })
      part(0, 0.653, 0.642, 0.231, { ...at(0, 0.142), ...glass })
      part(0.631, 0.683, 0.632, 0.231, { ...at(0, 0.237), ...planted })
      part(0.864, 0.897, 0.689, 0.325, { ...at(0, 0.193), ...stone })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.666, 0.873, 0.021, 0.024, { ...at(0.256 * k, 0.325), ...metal })
      if (!simple) part(0.681, 0.707, 0.18, 0.115, { ...at(0.152, 0.194), ...ivory })
      if (!simple) part(0.627, 0.852, 0.139, 0.201, { ...at(-0.242, 0.096), ...clear })
      if (!simple) part(0.811, 0.86, 0.57, 0.059, { ...at(0, -0.289), ...amber })
      return
    }

    case 'CMG': {
      part(0, 0.548, 0.55, 0.491, { ...at(-0.056, -0.012), ...sand })
      part(0, 1, 0.105, 0.119, { ...at(0.256, 0.114), ...red })
      part(0.732, 0.944, 0.28, 0.115, { ...at(0.185, 0.152), ...red })
      part(0.161, 0.398, 0.476, 0.045, { ...at(-0.07, 0.231), ...glass })
      part(0.382, 0.42, 0.586, 0.185, { ...at(-0.04, 0.256), ...ivory })
      if (!simple) part(0.116, 0.166, 0.521, 0.107, { ...at(-0.075, 0.262), ...amber })
      if (!simple) part(0.752, 0.908, 0.133, 0.027, { ...at(0.187, 0.212), ...ivory })
      if (!simple) part(0.535, 0.587, 0.228, 0.167, { ...at(-0.112, -0.051), ...metal })
      if (!simple)
        for (const n of signs)
          part(0, 0.407, 0.031, 0.027, { ...at(-0.071 + n * 0.212, 0.292), ...amber })
      return
    }

    case 'VTR': {
      part(0, 0.451, 0.613, 0.469, { ...at(-0.062, -0.066), ...sand })
      for (const n of signs)
        part(0.403, 1, 0.115, 0.115, {
          ...at(-0.063 + n * 0.182, -0.109),
          ...sand,
          round: true,
          profile: taper(0.713),
        })
      part(0, 0.314, 0.557, 0.222, { ...at(0.071, 0.206), ...clear })
      part(0, 0.364, 0.125, 0.42, { ...at(0.297, 0.06), ...stone })
      if (!simple)
        for (const n of signs)
          part(0.91, 0.959, 0.121, 0.121, {
            ...at(-0.063 + n * 0.182, -0.109),
            ...ivory,
            round: true,
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.288, 0.394, 0.073, 0.049, { ...at(-0.133 + k * 0.141, 0.171), ...amber })
      if (!simple) part(0.291, 0.327, 0.542, 0.061, { ...at(0.087, 0.321), ...metal })
      return
    }

    case 'WAB': {
      part(0, 0.742, 0.553, 0.543, { ...at(0, -0.095), ...lattice })
      part(0.699, 1, 0.167, 0.223, { ...at(0.197, -0.185), ...stone })
      part(0, 0.579, 0.373, 0.053, { ...at(0.021, 0.181), ...stone })
      part(0.065, 0.226, 0.223, 0.338, { ...at(0.004, 0.214), ...amber })
      if (!simple)
        for (const n of signs) part(0, 0.073, 0.027, 0.339, { ...at(n * 0.094, 0.257), ...rail })
      if (!simple) part(0.188, 0.371, 0.203, 0.139, { ...at(0.007, 0.282), ...stone })
      if (!simple) part(0.271, 0.334, 0.164, 0.017, { ...at(0.008, 0.356), ...clear })
      if (!simple) part(0.046, 0.117, 0.234, 0.051, { ...at(0.006, 0.372), ...metal })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.717, 0.816, 0.109, 0.445, { ...at(0.146 * k, -0.076), ...ivory })
      return
    }

    case 'KDP': {
      part(0, 0.825, 0.596, 0.458, { ...at(0, 0.006), ...sand })
      part(0, 1, 0.217, 0.526, { ...at(-0.284, -0.012), ...clear })
      part(0, 0.944, 0.189, 0.512, { ...at(0.267, 0.012), ...glass })
      if (!simple)
        for (let i = 1; i <= 6; i++)
          part(0.124 * i, 0.124 * i + 0.062, 0.389, 0.479, { ...at(0, 0.011), ...ivory })
      if (!simple)
        for (const n of signs)
          part(0.117, 0.926, 0.069, 0.035, { ...at(0.283 * n, 0.263), ...amber })
      if (!simple) part(0.814, 0.846, 0.289, 0.321, { ...at(-0.047, 0.01), ...planted })
      return
    }

    case 'FERG': {
      part(0, 1, 0.552, 0.431, { ...at(-0.042, -0.08), ...lattice })
      part(0, 0.934, 0.146, 0.407, { ...at(0.268, -0.085), ...clear })
      part(0, 0.113, 0.51, 0.254, { ...at(-0.067, 0.198), ...amber })
      if (!simple)
        for (let i = 0; i < 8; i++)
          part(0.111 + i * 0.112, 0.137 + i * 0.112, 0.572, 0.126, {
            ...at(-0.052, 0.108),
            ...metal,
          })
      if (!simple) part(0.112, 0.137, 0.337, 0.072, { ...at(-0.119, 0.255), ...planted })
      if (!simple)
        for (const n of signs)
          part(0.106, 0.194, 0.086, 0.086, {
            ...at(-0.095 + 0.119 * n, 0.21),
            ...ivory,
            round: true,
          })
      return
    }

    case 'LYV': {
      part(0, 1, 0.462, 0.324, { ...at(0.046, -0.16), ...red })
      part(0, 0.583, 0.654, 0.264, { ...at(0, 0.076), ...sand })
      part(0.314, 0.423, 0.703, 0.232, { ...at(0, 0.255), ...amber })
      part(0, 0.773, 0.143, 0.283, { ...at(-0.252, 0.089), ...stone })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.349, 0.139, 0.067, { ...at(k * 0.191, 0.215), ...glass })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.343, 0.401, 0.129, 0.021, { ...at(k * 0.189, 0.374), ...ivory })
      if (!simple) part(0.48, 0.745, 0.156, 0.214, { ...at(0.232, 0.083), ...sand })
      if (!simple) part(0.563, 0.633, 0.461, 0.169, { ...at(0, 0.135), ...metal })
      return
    }

    case 'TEVA': {
      part(0, 1, 0.187, 0.432, { ...at(-0.28, -0.011), ...lattice })
      part(0.204, 0.341, 0.641, 0.641, { ...at(0.04, 0.021), ...ivory, round: true })
      part(0.692, 0.827, 0.641, 0.641, { ...at(0.04, 0.021), ...ivory, round: true })
      part(0, 0.247, 0.336, 0.336, { ...at(0.04, 0.021), ...metal, round: true })
      part(0.799, 0.974, 0.297, 0.297, { ...at(0.04, 0.021), ...metal, round: true })
      if (!simple) part(0.33, 0.41, 0.463, 0.463, { ...at(0.04, 0.021), ...blue, round: true })
      if (!simple) part(0.641, 0.711, 0.46, 0.46, { ...at(0.04, 0.021), ...clear, round: true })
      if (!simple) part(0.165, 0.88, 0.06, 0.048, { ...at(-0.331, 0.209), ...amber })
      return
    }

    case 'FANG': {
      part(0, 0.677, 0.432, 0.421, { ...at(-0.022, 0.017), ...{ ...stone, skin: s.rack } })
      part(0.632, 0.832, 0.463, 0.463, { ...at(-0.022, 0.017), ...glass, yaw: 0.196 })
      part(0.808, 0.907, 0.536, 0.536, { ...at(-0.022, 0.017), ...amber, yaw: 0.48 })
      part(0.891, 1, 0.416, 0.416, { ...at(-0.022, 0.017), ...lattice, yaw: 0.747 })
      if (!simple)
        for (const n of signs)
          part(0, 0.658, 0.048, 0.419, { ...at(-0.022 + 0.208 * n, 0.017), ...metal })
      if (!simple) part(0.972, 0.998, 0.276, 0.276, { ...at(-0.022, 0.017), ...metal, yaw: 0.747 })
      if (!simple) part(0, 0.111, 0.308, 0.179, { ...at(0.183, 0.311), ...clear })
      return
    }

    case 'CVE': {
      part(0, 1, 0.214, 0.333, { ...at(-0.245, -0.024), ...metal, profile: taper(0.714) })
      part(0, 0.585, 0.092, 0.455, { ...at(-0.193, 0.035), ...stone })
      part(0.412, 0.489, 0.627, 0.072, { ...at(0.045, 0.222), ...amber })
      part(0.159, 0.223, 0.627, 0.081, { ...at(0.045, 0.222), ...lattice })
      part(0, 0.475, 0.116, 0.116, { ...at(0.297, -0.104), ...metal, round: true })
      if (!simple)
        for (const n of signs) part(0, 0.184, 0.073, 0.111, { ...at(0.108 * n, 0.223), ...stone })
      if (!simple) part(0, 0.237, 0.211, 0.204, { ...at(0.257, -0.157), ...sand })
      if (!simple) part(0.768, 0.816, 0.251, 0.371, { ...at(-0.241, -0.026), ...blue })
      return
    }

    case 'WAT': {
      part(0, 1, 0.309, 0.583, { ...at(-0.199, 0.039), ...lattice })
      part(0, 0.764, 0.146, 0.289, { ...at(0.277, -0.125), ...ivory })
      part(0.475, 0.582, 0.523, 0.109, { ...at(0.037, -0.103), ...metal })
      if (!simple) part(0.487, 0.57, 0.099, 0.016, { ...at(0.279, 0.014), ...amber })
      if (!simple) part(0.126, 0.758, 0.198, 0.04, { ...at(-0.193, 0.326), ...glass })
      if (!simple) part(0.983, 0.993, 0.173, 0.29, { ...at(-0.203, -0.036), ...metal })
      if (!simple) part(0.577, 0.592, 0.091, 0.122, { ...at(0.123, -0.096), ...blue })
      return
    }
    default:
      plan satisfies never
  }
}
