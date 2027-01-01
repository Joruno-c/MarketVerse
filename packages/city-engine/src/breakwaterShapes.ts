import type { BreakwaterStudiesPlan } from './breakwaterSites'
import type { SiteParts } from './siteParts'
export function breakwaterShape(plan: BreakwaterStudiesPlan, model: SiteParts) {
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
    case '1133.HK': {
      part(0, 0.646, 0.537, 0.537, {
        ...at(-0.079, 0.076),
        ...{ ...stone, skin: s.rack },
        round: true,
        ring: true,
      })
      part(0, 0.856, 0.174, 0.174, { ...at(-0.079, 0.076), ...metal, round: true })
      part(0, 1, 0.103, 0.338, { ...at(0.274, -0.083), ...{ ...metal, skin: s.truss } })
      part(0.832, 0.945, 0.341, 0.112, { ...at(0.124, -0.052), ...stone })
      if (!simple) part(0.471, 0.637, 0.353, 0.351, { ...at(-0.079, 0.076), ...amber, round: true })
      if (!simple)
        part(0.625, 0.687, 0.481, 0.479, {
          ...at(-0.079, 0.076),
          ...metal,
          round: true,
          ring: true,
        })
      if (!simple) part(0.757, 0.791, 0.211, 0.209, { ...at(-0.079, 0.076), ...ivory, round: true })
      if (!simple) part(0, 0.172, 0.668, 0.459, { ...at(0.012, -0.086), ...lattice })
      return
    }

    case '2577.HK': {
      part(0, 0.73, 0.528, 0.349, { ...at(-0.079, -0.127), ...stone, cap: s.chip })
      part(0, 1, 0.162, 0.441, { ...at(0.249, 0.024), ...{ ...blue, skin: s.cooler } })
      for (const k of [-1, 0, 1])
        part(0.305, 0.411, 0.084, 0.301, { ...at(-0.093 + 0.161 * k, 0.097), ...amber })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.388, 0.084, 0.053, { ...at(-0.093 + 0.161 * k, 0.225), ...amber })
      if (!simple) part(0.551, 0.633, 0.585, 0.361, { ...at(-0.054, -0.052), ...lattice })
      if (!simple) part(0, 0.149, 0.187, 0.569, { ...at(0.112, 0.021), ...glass })
      return
    }

    case '2357.HK': {
      part(0.238, 0.576, 0.319, 0.601, { ...at(0, 0.027), ...glass, round: true })
      part(0.548, 1, 0.101, 0.102, { ...at(0, 0.003), ...metal, round: true })
      for (const n of signs) part(0, 0.297, 0.049, 0.593, { ...at(n * 0.102, 0.048), ...stone })
      part(0.908, 0.972, 0.733, 0.097, { ...at(0, 0.021), ...ivory, yaw: 0.363 })
      part(0.908, 0.971, 0.096, 0.729, { ...at(0, 0.021), ...ivory, yaw: 0.363 })
      if (!simple) part(0.316, 0.405, 0.09, 0.247, { ...at(0.015, -0.282), ...metal })
      if (!simple)
        part(0.334, 0.748, 0.047, 0.133, { ...at(0.026, -0.334), ...blue, profile: taper(0.551) })
      if (!simple) part(0.417, 0.612, 0.225, 0.324, { ...at(0, 0.171), ...clear, round: true })
      if (!simple)
        part(0.708, 0.796, 0.179, 0.178, {
          ...at(0, 0.024),
          ...{ ...metal, skin: s.truss },
          round: true,
        })
      return
    }

    case '2252.HK': {
      part(0, 1, 0.147, 0.241, { ...at(-0.218, 0.012), ...lattice })
      part(0.802, 0.925, 0.473, 0.112, { ...at(-0.068, 0.034), ...ivory })
      part(0.567, 0.922, 0.124, 0.24, { ...at(0.102, 0.082), ...clear })
      part(0.522, 0.619, 0.187, 0.197, { ...at(0.141, 0.199), ...metal })
      part(0, 0.257, 0.431, 0.297, { ...at(0.147, 0.163), ...glass })
      part(0.316, 0.579, 0.043, 0.036, { ...at(0.151, 0.202), ...amber })
      if (!simple) part(0.79, 0.973, 0.206, 0.205, { ...at(-0.212, 0.013), ...blue, round: true })
      if (!simple) part(0.791, 0.97, 0.173, 0.174, { ...at(0.102, 0.065), ...metal, round: true })
      if (!simple) part(0.502, 0.647, 0.166, 0.178, { ...at(0.143, 0.21), ...blue, round: true })
      if (!simple) part(0.198, 0.275, 0.311, 0.189, { ...at(0.124, 0.191), ...ivory })
      return
    }

    case '2419.HK': {
      part(0, 0.855, 0.541, 0.396, { ...at(-0.039, -0.114), ...glass })
      part(0, 1, 0.187, 0.188, {
        ...at(0.282, 0.172),
        ...metal,
        round: true,
        profile: flare(0.613),
      })
      part(0, 0.658, 0.072, 0.059, { ...at(0.062, 0.108), ...amber })
      if (!simple)
        for (let i = 0; i < 4; i++)
          part(0.158 + 0.21 * i, 0.204 + 0.21 * i, 0.62, 0.5, {
            ...at(-0.059, -0.102),
            ...{ ...metal, skin: s.truss },
          })
      if (!simple) part(0.545, 0.588, 0.473, 0.104, { ...at(0.048, 0.094), ...metal })
      if (!simple)
        part(0.768, 0.83, 0.249, 0.238, { ...at(0.268, 0.172), ...ivory, round: true, ring: true })
      if (!simple) part(0, 0.109, 0.433, 0.281, { ...at(-0.016, 0.196), ...planted })
      return
    }

    case '0622.HK': {
      part(0, 0.233, 0.667, 0.635, { ...at(-0.003, -0.019), ...metal })
      part(0.201, 1, 0.198, 0.41, { ...at(-0.175, -0.061), ...clear })
      part(0.203, 0.68, 0.156, 0.397, { ...at(0.156, -0.023), ...lattice })
      part(0.803, 0.891, 0.287, 0.282, { ...at(-0.128, 0.14), ...glass })
      if (!simple) part(0.481, 0.56, 0.263, 0.085, { ...at(0.152, 0.197), ...metal })
      if (!simple) part(0.174, 0.259, 0.522, 0.167, { ...at(-0.052, 0.186), ...planted })
      if (!simple) part(0.219, 0.954, 0.066, 0.059, { ...at(-0.196, -0.274), ...stone })
      return
    }

    case '1989.HK': {
      part(0, 0.873, 0.571, 0.064, { ...at(-0.037, -0.171), ...{ ...stone, skin: s.rack } })
      part(0, 1, 0.516, 0.094, { ...at(0.065, -0.067), ...{ ...glass, skin: 6 } })
      part(0, 0.159, 0.668, 0.318, { ...at(0, 0.122), ...planted })
      for (const k of [-1, 0, 1])
        part(0.122, 0.498 + 0.085 * k, 0.084, 0.19, { ...at(0.21 * k, 0.106), ...lattice })
      if (!simple)
        for (let i = -2; i <= 2; i++)
          part(0.038, 0.171, 0.067, 0.068, { ...at(0.114 * i, 0.277), ...amber })
      if (!simple)
        for (const n of signs)
          part(0.127, 0.386, 0.044, 0.319, { ...at(0.156 * n, 0.137), ...blue })
      if (!simple) part(0.671, 0.739, 0.131, 0.286, { ...at(-0.078, -0.09), ...metal })
      return
    }

    case '2518.HK': {
      part(0, 1, 0.435, 0.28, { ...at(-0.016, -0.109), ...lattice, cap: s.solar })
      part(0, 0.398, 0.656, 0.319, { ...at(0.005, 0.138), ...clear, profile: taper(0.768, 0.503) })
      part(0, 0.103, 0.671, 0.687, { ...at(0.028, 0.024), ...stone })
      if (!simple)
        for (const n of signs)
          part(0.09, 0.202, 0.131, 0.059, { ...at(0.223 * n, 0.273), ...amber })
      if (!simple) part(0.072, 0.121, 0.359, 0.04, { ...at(0, 0.313), ...metal })
      if (!simple)
        part(0.321, 0.859, 0.164, 0.174, { ...at(0.207, -0.134), ...{ ...stone, skin: s.rack } })
      if (!simple) part(0.726, 0.813, 0.532, 0.357, { ...at(-0.035, -0.132), ...glass })
      return
    }

    case '3200.HK': {
      for (const n of signs)
        part(0, 0.867, 0.088, 0.32, { ...at(n * 0.26, -0.051), ...{ ...metal, skin: s.truss } })
      part(0.752, 1, 0.587, 0.237, { ...at(0, -0.041), ...glass })
      for (const n of signs)
        part(0.459, 0.804, 0.101, 0.106, {
          ...at(n * 0.106, -0.021),
          ...metal,
          round: true,
          profile: flare(0.247),
        })
      part(0, 0.187, 0.68, 0.48, { ...at(0, 0.076), ...planted })
      if (!simple)
        for (const n of signs)
          part(0.312, 0.542, 0.039, 0.045, { ...at(0.109 * n, -0.023), ...amber, round: true })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0.171, 0.214, 0.058, 0.074, { ...at(n * 0.111, 0.081 + 0.091 * k), ...metal })
      if (!simple) part(0.912, 0.979, 0.453, 0.341, { ...at(-0.039, -0.063), ...stone })
      return
    }

    case '9677.HK': {
      part(0, 1, 0.422, 0.257, { ...at(0, -0.183), ...lattice })
      part(0, 0.411, 0.715, 0.317, { ...at(0, 0.019), ...clear })
      part(0, 0.131, 0.737, 0.374, { ...at(0, 0.032), ...stone })
      for (const k of [-1, 0, 1])
        part(0.126, 0.668 + 0.127 * k, 0.084, 0.186, {
          ...at(0.203 * k, 0.193),
          ...ivory,
          yaw: -0.174,
          profile: taper(0.211, 0.847),
        })
      if (!simple) part(0.128, 0.263, 0.666, 0.115, { ...at(0, 0.219), ...glass })
      if (!simple) part(0, 0.045, 0.501, 0.116, { ...at(0.017, 0.307), ...pool, exposedTop: true })
      if (!simple) part(0, 0.862, 0.131, 0.209, { ...at(0.208, -0.193), ...metal })
      return
    }

    case '2602.HK': {
      part(0, 1, 0.578, 0.213, { ...at(0, -0.194), ...glass, cap: s.garden })
      part(0, 0.615, 0.148, 0.367, { ...at(0.225, 0.067), ...lattice, yaw: 0.306 })
      part(0, 0.469, 0.152, 0.261, { ...at(-0.233, 0.059), ...clear, yaw: -0.162 })
      part(0, 0.079, 0.403, 0.323, { ...at(-0.062, 0.024), ...planted })
      part(0, 0.186, 0.217, 0.094, { ...at(0.011, 0.283), ...ivory })
      if (!simple) part(0.166, 0.225, 0.254, 0.128, { ...at(0.015, 0.282), ...amber })
      if (!simple)
        part(0.023, 0.139, 0.194, 0.149, { ...at(0.026, 0.057), ...planted, round: true })
      if (!simple) part(0, 0.096, 0.372, 0.063, { ...at(-0.031, 0.033), ...stone })
      return
    }

    case '6887.HK': {
      part(0, 1, 0.588, 0.174, { ...at(-0.081, -0.234), ...ivory, cap: s.clinic })
      part(0, 0.738, 0.501, 0.17, { ...at(0.046, 0.243), ...lattice })
      part(0.432, 0.583, 0.132, 0.443, { ...at(-0.127, 0.005), ...clear, round: true })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.917, 0.989, 0.096, 0.286, {
            ...at(-0.049 + 0.177 * k, -0.241),
            ...{ ...blue, skin: s.cooler },
          })
      if (!simple) part(0.251, 0.437, 0.628, 0.095, { ...at(-0.069, -0.148), ...clear })
      if (!simple) part(0, 0.232, 0.212, 0.202, { ...at(0.24, 0.134), ...blue })
      if (!simple) part(0.486, 0.554, 0.184, 0.186, { ...at(-0.121, 0.01), ...amber, round: true })
      return
    }

    case '9856.HK': {
      for (const n of signs)
        part(0, 0.853 + 0.147 * n, 0.182, 0.405, { ...at(n * 0.259, -0.086), ...glass })
      for (const n of signs)
        part(0.341, 0.567, 0.234, 0.308, { ...at(n * 0.158, 0.014), ...{ ...stone, skin: s.rack } })
      part(0.411, 0.46, 0.46, 0.081, { ...at(0, 0.107), ...pool })
      if (!simple)
        for (const n of signs)
          part(0.171, 0.657, 0.068, 0.174, { ...at(0.284 * n, 0.084), ...ivory })
      if (!simple)
        for (const n of signs)
          part(0.424, 0.479, 0.064, 0.156, { ...at(-0.059 * n, 0.032), ...metal })
      if (!simple) part(0, 0.051, 0.571, 0.221, { ...at(0.02, 0.186), ...blue })
      return
    }

    case '2400.HK': {
      part(0, 1, 0.229, 0.23, { ...at(-0.178, -0.123), ...lattice })
      part(0, 0.803, 0.314, 0.264, { ...at(0.122, -0.156), ...{ ...glass, skin: 6 } })
      part(0, 0.602, 0.326, 0.203, { ...at(-0.119, 0.137), ...metal })
      part(0, 0.344, 0.224, 0.281, { ...at(0.134, 0.088), ...clear })
      if (!simple)
        for (const n of signs)
          part(0.406, 0.509, 0.086, 0.055, { ...at(-0.118 + n * 0.061, 0.244), ...red })
      if (!simple) part(0.323, 0.431, 0.151, 0.059, { ...at(-0.119, 0.247), ...red })
      if (!simple) part(0.267, 0.327, 0.067, 0.056, { ...at(-0.12, 0.248), ...red })
      if (!simple) part(0, 0.322, 0.289, 0.243, { ...at(-0.18, -0.008), ...ivory })
      if (!simple) part(0.274, 0.39, 0.171, 0.241, { ...at(0.192, 0.139), ...clear })
      return
    }

    case '3330.HK': {
      part(0, 0.724, 0.458, 0.239, { ...at(-0.093, -0.167), ...{ ...metal, skin: s.truss } })
      part(0, 1, 0.117, 0.133, {
        ...at(0.207, -0.126),
        ...stone,
        round: true,
        profile: taper(0.617),
      })
      for (const n of signs)
        part(0, 0.249, 0.301, 0.275, {
          ...at(n * 0.168, 0.133),
          ...amber,
          profile: taper(0.781, 0.667),
        })
      part(0.226, 0.473, 0.302, 0.221, {
        ...at(-0.052, 0.129),
        ...amber,
        profile: taper(0.781, 0.671),
      })
      if (!simple) part(0.764, 0.819, 0.126, 0.138, { ...at(0.209, -0.126), ...red, round: true })
      if (!simple) part(0.425, 0.593, 0.136, 0.193, { ...at(-0.126, -0.114), ...metal })
      if (!simple)
        part(0.446, 0.611, 0.271, 0.174, {
          ...at(0.072, 0.161),
          ...amber,
          profile: taper(0.764, 0.606),
        })
      return
    }

    case '0772.HK': {
      part(0, 0.881, 0.137, 0.413, { ...at(-0.246, 0.061), ...lattice })
      part(0, 1, 0.11, 0.497, { ...at(-0.097, -0.003), ...amber })
      part(0, 0.749, 0.174, 0.469, { ...at(0.056, 0.026), ...glass })
      part(0, 0.616, 0.139, 0.461, { ...at(0.23, -0.061), ...stone })
      part(0.056, 0.561, 0.035, 0.389, { ...at(0.306, -0.067), ...ivory })
      if (!simple)
        for (const n of signs)
          part(0.519 + 0.332 * n, 0.579 + 0.332 * n, 0.124, 0.542, {
            ...at(-0.098, -0.008),
            ...stone,
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.315 + 0.124 * k, 0.358 + 0.124 * k, 0.118, 0.072, {
            ...at(0.223, 0.162),
            ...metal,
          })
      if (!simple) part(0, 0.074, 0.672, 0.636, { ...at(0.036, -0.021), ...sand })
      return
    }

    case '0551.HK': {
      part(0, 0.246, 0.536, 0.719, { ...at(-0.047, 0.014), ...ivory, round: true })
      part(0.19, 0.786, 0.424, 0.642, {
        ...at(-0.034, 0.003),
        ...glass,
        round: true,
        profile: taper(0.704, 0.567),
      })
      part(0.653, 1, 0.264, 0.261, { ...at(0.009, -0.158), ...metal, round: true })
      for (const n of signs)
        part(0.519, 0.726, 0.451, 0.059, { ...at(-0.027, 0.021 + 0.089 * n), ...amber })
      if (!simple)
        part(0.029, 0.066, 0.541, 0.731, { ...at(-0.028, -0.029), ...stone, round: true })
      if (!simple) part(0.211, 0.358, 0.247, 0.293, { ...at(-0.001, 0.217), ...pool, round: true })
      if (!simple) part(0.089, 0.417, 0.221, 0.281, { ...at(0.231, -0.09), ...lattice })
      return
    }

    case '0053.HK': {
      part(0, 1, 0.296, 0.384, { ...at(0.054, -0.127), ...lattice })
      part(0, 0.277, 0.406, 0.439, { ...at(-0.141, 0.061), ...glass })
      part(0.191, 0.367, 0.563, 0.284, { ...at(0.074, 0.177), ...clear })
      part(0.354, 0.387, 0.511, 0.198, { ...at(0.021, 0.157), ...planted })
      if (!simple)
        for (const n of signs) part(0, 0.257, 0.061, 0.189, { ...at(0.238 * n, 0.239), ...ivory })
      if (!simple) part(0, 0.731, 0.115, 0.201, { ...at(0.218, -0.042), ...glass })
      if (!simple) part(0.643, 0.937, 0.238, 0.355, { ...at(-0.056, -0.108), ...metal })
      if (!simple)
        part(0.028, 0.162, 0.078, 0.253, { ...at(-0.069, 0.166), ...planted, round: true })
      return
    }

    case '2228.HK': {
      for (const k of [-1, 0, 1])
        part(0, 0.808 + 0.192 * k, 0.172, 0.213, {
          ...at(0.214 * k, -0.165),
          ...clear,
          yaw: 0.746,
          profile: taper(0.582),
        })
      part(0, 0.204, 0.418, 0.399, { ...at(0.058, 0.172), ...metal, round: true })
      part(0, 0.777, 0.088, 0.427, { ...at(-0.266, 0.09), ...{ ...metal, skin: s.truss } })
      part(0.526, 0.634, 0.398, 0.078, { ...at(-0.081, 0.191), ...metal })
      if (!simple) part(0.192, 0.263, 0.316, 0.318, { ...at(0.058, 0.178), ...blue, round: true })
      if (!simple) part(0.364, 0.579, 0.055, 0.053, { ...at(0.074, 0.19), ...amber })
      if (!simple)
        for (const n of signs)
          part(0.117, 0.313, 0.036, 0.05, { ...at(0.026 + 0.109 * n, 0.01), ...ivory })
      return
    }

    case '9889.HK': {
      part(0, 1, 0.303, 0.392, { ...at(-0.095, -0.062), ...lattice, cap: s.solar })
      part(0, 0.284, 0.189, 0.307, { ...at(0.201, -0.026), ...glass })
      part(0, 0.107, 0.721, 0.589, { ...at(0.021, 0.011), ...clear })
      if (!simple) part(0, 0.116, 0.348, 0.196, { ...at(0.001, 0.273), ...metal })
      if (!simple) part(0.793, 0.911, 0.338, 0.426, { ...at(-0.092, -0.053), ...glass })
      if (!simple)
        for (const n of signs)
          part(0.093, 0.862, 0.029, 0.361, {
            panel: 'sideBand',
            ...at(0.144 * n - 0.093, -0.055),
            ...ivory,
          })
      if (!simple) part(0.061, 0.127, 0.235, 0.206, { ...at(0.179, 0.172), ...planted })
      return
    }

    case '9899.HK': {
      part(0, 0.839, 0.084, 0.081, { ...at(-0.069, 0.034), ...red, round: true })
      for (const k of [-1, 0, 1])
        part(0.427 + 0.221 * k, 0.493 + 0.221 * k, 0.511, 0.516, {
          ...at(-0.068, 0.036),
          ...stone,
          round: true,
        })
      part(0, 1, 0.121, 0.137, { ...at(0.251, -0.087), ...lattice })
      part(0.71, 0.792, 0.31, 0.066, { ...at(0.116, -0.024), ...metal, yaw: -0.393 })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.483 + 0.221 * k, 0.518 + 0.221 * k, 0.176, 0.172, {
            ...at(-0.069, 0.033),
            ...red,
            round: true,
          })
      if (!simple) part(0.589, 0.735, 0.044, 0.054, { ...at(0.002, 0.032), ...metal })
      if (!simple)
        part(0, 0.178, 0.365, 0.291, { ...at(-0.026, -0.117), ...{ ...stone, skin: s.rack } })
      return
    }

    case '1513.HK': {
      part(0, 1, 0.555, 0.274, { ...at(0.008, -0.163), ...glass, cap: s.clinic })
      part(0, 0.172, 0.601, 0.383, { ...at(-0.031, 0.063), ...metal })
      for (const k of [-1, 0, 1])
        part(0.14, 0.699, 0.123, 0.125, { ...at(0.182 * k, 0.121), ...clear, round: true })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.664, 0.804, 0.135, 0.135, { ...at(0.182 * k, 0.122), ...blue, round: true })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.74, 0.807, 0.146, 0.145, { ...at(0.182 * k, 0.122), ...ivory, round: true })
      if (!simple) part(0.136, 0.283, 0.612, 0.064, { ...at(0.026, 0.23), ...clear })
      return
    }

    case '0874.HK': {
      part(0, 1, 0.552, 0.237, { ...at(0.01, -0.148), ...sand })
      part(0, 0.79, 0.602, 0.253, { ...at(0, 0.096), ...{ ...stone, skin: s.rack } })
      part(0.737, 0.859, 0.732, 0.492, { ...at(0, 0.043), ...stone, profile: taper(0.739, 0.679) })
      if (!simple)
        for (const k of [-1, 0, 1])
          for (let j = 0; j < 3; j++)
            part(0.081 + 0.204 * j, 0.148 + 0.204 * j, 0.094, 0.056, {
              ...at(k * 0.176, 0.241),
              ...amber,
            })
      if (!simple) part(0.689, 0.741, 0.59, 0.092, { ...at(0.008, 0.216), ...red })
      return
    }

    case '1879.HK': {
      for (const n of signs)
        part(0, 0.918 + 0.082 * n, 0.219, 0.509, { ...at(n * 0.224, -0.024 * n), ...glass })
      part(0.284, 0.336, 0.424, 0.063, { ...at(0, 0.068), ...amber })
      part(0.619, 0.681, 0.433, 0.058, { ...at(0, -0.105), ...pool })
      if (!simple) part(0.211, 0.417, 0.162, 0.093, { ...at(0.192, 0.196), ...clear })
      if (!simple)
        part(0.553, 0.765, 0.169, 0.089, { ...at(-0.227, 0.214), ...{ ...blue, skin: s.cooler } })
      if (!simple) part(0, 0.072, 0.297, 0.288, { ...at(-0.035, 0.144), ...metal })
      if (!simple) part(0.78, 0.872, 0.47, 0.126, { ...at(0.014, 0.023), ...lattice })
      return
    }
    default:
      plan satisfies never
  }
}
