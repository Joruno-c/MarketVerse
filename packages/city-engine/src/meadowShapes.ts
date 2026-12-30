import type { MeadowStudiesPlan } from './meadowSites'
import type { SiteParts } from './siteParts'
export function meadowShape(plan: MeadowStudiesPlan, model: SiteParts) {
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
    case '600741.SH': {
      part(0, 0.97, 0.457, 0.204, { ...at(-0.027, -0.223), ...lattice, yaw: -0.11 })
      part(0.114, 0.327, 0.438, 0.355, { ...at(-0.042, 0.049), ...stone, round: true })
      part(0.912, 1, 0.299, 0.178, { ...at(-0.075, -0.174), ...stone })
      for (const n of signs) part(0, 0.493, 0.068, 0.344, { ...at(0.217 * n, 0.034), ...metal })
      if (!simple) part(0.304, 0.426, 0.103, 0.299, { ...at(0.212, 0.125), ...sand })
      if (!simple) part(0.216, 0.317, 0.42, 0.106, { ...at(-0.019, 0.278), ...glass })
      if (!simple) part(0.288, 0.455, 0.072, 0.254, { ...at(-0.213, 0.027), ...blue })
      if (!simple)
        part(0, 0.134, 0.367, 0.25, { ...at(-0.062, 0.053), ...{ ...metal, skin: s.truss } })
      return
    }

    case '688200.SH': {
      part(0, 1, 0.628, 0.268, { ...at(0, -0.169), ...{ ...stone, skin: s.rack }, cap: s.chip })
      part(0.452, 0.846, 0.191, 0.227, { ...at(-0.143, 0.058), ...metal })
      part(0.283, 0.473, 0.106, 0.105, { ...at(-0.137, 0.058), ...amber, round: true })
      part(0, 0.154, 0.59, 0.335, { ...at(0, 0.115), ...stone })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.142, 0.182, 0.162, 0.186, { ...at(0.184 * k, 0.141), ...lattice })
      if (!simple)
        for (const n of signs)
          part(0.054, 0.839, 0.058, 0.096, { ...at(0.216 * n, -0.04), ...amber })
      if (!simple) part(0.156, 0.532, 0.162, 0.105, { ...at(0.203, 0.207), ...clear })
      return
    }

    case '300765.SZ': {
      part(0, 0.873, 0.286, 0.359, { ...at(-0.207, -0.111), ...ivory })
      part(0, 1, 0.288, 0.346, { ...at(0.154, -0.167), ...lattice, cap: s.clinic })
      part(0, 0.182, 0.652, 0.313, { ...at(0, 0.091), ...stone })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.167, 0.517, 0.161, 0.151, { ...at(0.188 * k, 0.169), ...ivory, round: true })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.482, 0.596, 0.163, 0.159, {
            ...at(0.188 * k, 0.167),
            ...blue,
            round: true,
            profile: taper(0.689),
          })
      if (!simple) part(0.544, 0.71, 0.366, 0.139, { ...at(0.094, -0.018), ...glass })
      return
    }

    case '601958.SH': {
      part(0, 0.905, 0.146, 0.502, { ...at(0.19, -0.023), ...{ ...metal, skin: s.truss } })
      part(0, 0.311, 0.447, 0.527, { ...at(-0.087, -0.067), ...sand, profile: taper(0.814) })
      part(0.298, 0.499, 0.311, 0.397, { ...at(-0.094, -0.066), ...stone, profile: taper(0.724) })
      part(0.826, 1, 0.207, 0.318, { ...at(0.19, -0.046), ...metal })
      part(0.454, 0.553, 0.496, 0.078, { ...at(0.074, 0.156), ...lattice })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.144, 0.255, 0.087, 0.214, { ...at(-0.17 + 0.103 * k, 0.122), ...metal })
      if (!simple) part(0.437, 0.481, 0.126, 0.094, { ...at(-0.082, 0.156), ...amber })
      if (!simple)
        part(0, 0.717, 0.107, 0.129, { ...at(0.211, 0.232), ...{ ...stone, skin: s.rack } })
      if (!simple)
        part(0.682, 0.761, 0.213, 0.15, { ...at(0.167, 0.234), ...{ ...metal, skin: s.truss } })
      return
    }

    case '300620.SZ': {
      part(0, 1, 0.28, 0.321, { ...at(-0.164, -0.177), ...lattice })
      part(0, 0.682, 0.228, 0.228, { ...at(0.148, 0.132), ...metal, round: true })
      part(0.642, 0.772, 0.196, 0.196, { ...at(0.148, 0.132), ...pool, round: true })
      part(0.429, 0.588, 0.505, 0.079, { ...at(-0.071, -0.051), ...clear, yaw: -0.746 })
      if (!simple)
        for (const n of signs)
          part(0, 0.36, 0.082, 0.23, { ...at(-0.154 + 0.166 * n, 0.03), ...blue })
      if (!simple) part(0.627, 0.842, 0.204, 0.082, { ...at(-0.163, 0.011), ...amber })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.492, 0.546, 0.076, 0.169, { ...at(0.051 + 0.099 * k, 0.14), ...metal })
      if (!simple) part(0, 0.117, 0.631, 0.508, { ...at(0.032, -0.042), ...stone })
      return
    }

    case '600221.SH': {
      part(0, 0.447, 0.424, 0.278, { ...at(-0.138, -0.131), ...glass })
      part(0, 0.946, 0.126, 0.142, {
        ...at(0.153, -0.024),
        ...metal,
        round: true,
        profile: taper(0.541),
      })
      part(0.798, 1, 0.273, 0.285, {
        ...at(0.155, -0.026),
        ...glass,
        round: true,
        profile: flare(0.512),
      })
      part(0.369, 0.516, 0.6, 0.153, { ...at(-0.037, 0.073), ...ivory, yaw: -0.219 })
      if (!simple) part(0, 0.224, 0.697, 0.462, { ...at(-0.055, 0.119), ...stone })
      if (!simple) part(0.948, 0.985, 0.293, 0.295, { ...at(0.157, -0.027), ...metal, round: true })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.126, 0.367, 0.053, 0.115, { ...at(-0.187 + 0.087 * k, 0.015), ...amber })
      if (!simple)
        for (const n of signs) part(0.19, 0.246, 0.098, 0.266, { ...at(n * 0.118, 0.217), ...rail })
      return
    }

    case '600350.SH': {
      part(0, 0.286, 0.549, 0.737, { ...at(-0.049, 0.01), ...metal })
      for (const n of signs) part(0.263, 0.359, 0.171, 0.77, { ...at(n * 0.111, -0.008), ...stone })
      part(0, 1, 0.117, 0.319, { ...at(0.274, -0.084), ...lattice })
      part(0.652, 0.792, 0.6, 0.134, { ...at(-0.046, 0.064), ...{ ...metal, skin: s.truss } })
      part(0.212, 0.671, 0.075, 0.243, { ...at(-0.295, -0.067), ...amber })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.256, 0.47, 0.044, 0.318, { ...at(0.147 * k, 0.096), ...ivory })
      if (!simple) part(0.71, 0.76, 0.364, 0.044, { ...at(-0.11, 0.129), ...planted })
      if (!simple) part(0, 0.206, 0.224, 0.229, { ...at(0.241, 0.203), ...glass })
      return
    }

    case '600426.SH': {
      part(0, 1, 0.147, 0.167, {
        ...at(0.209, -0.065),
        ...metal,
        round: true,
        profile: taper(0.527),
      })
      part(0, 0.625, 0.288, 0.269, { ...at(-0.129, 0.137), ...glass, round: true })
      part(0, 0.804, 0.222, 0.235, { ...at(-0.164, -0.172), ...{ ...metal, skin: s.truss } })
      part(0.541, 0.612, 0.479, 0.091, { ...at(0.042, -0.014), ...metal, yaw: 0.132 })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.618 + 0.116 * k, 0.66 + 0.116 * k, 0.184, 0.189, {
            ...at(0.203, -0.062),
            ...metal,
            round: true,
            ring: true,
          })
      if (!simple)
        for (const n of signs)
          part(0.612, 0.729, 0.088, 0.097, {
            ...at(-0.133 + 0.078 * n, 0.137),
            ...amber,
            round: true,
          })
      if (!simple) part(0.773, 0.907, 0.142, 0.139, { ...at(-0.164, -0.191), ...stone })
      return
    }

    case '002709.SZ': {
      part(0, 0.784, 0.546, 0.269, { ...at(-0.059, -0.134), ...lattice })
      part(0, 0.468, 0.182, 0.186, { ...at(-0.221, 0.08), ...ivory, round: true })
      part(0, 0.581, 0.237, 0.257, { ...at(0.197, 0.138), ...clear, round: true })
      part(0.723, 1, 0.187, 0.174, { ...at(-0.008, -0.129), ...metal })
      if (!simple) part(0.544, 0.747, 0.138, 0.169, { ...at(0.208, 0.124), ...metal, round: true })
      if (!simple) part(0.213, 0.282, 0.441, 0.081, { ...at(0.015, 0.095), ...blue })
      if (!simple) part(0, 0.405, 0.033, 0.257, { ...at(0.116, -0.011), ...amber })
      if (!simple) part(0.227, 0.319, 0.03, 0.284, { ...at(-0.135, -0.036), ...metal })
      if (!simple) part(0.806, 0.953, 0.092, 0.111, { ...at(0.007, -0.051), ...pool })
      return
    }

    case '601091.SH': {
      part(0, 0.809, 0.163, 0.592, { ...at(-0.212, -0.033), ...{ ...metal, skin: s.truss } })
      part(0, 1, 0.112, 0.108, { ...at(0.077, 0.048), ...amber, round: true })
      part(0.236, 0.338, 0.361, 0.337, { ...at(0.077, 0.048), ...metal, round: true })
      part(0.697, 0.803, 0.339, 0.304, {
        ...at(0.077, 0.048),
        ...{ ...stone, skin: s.rack },
        round: true,
      })
      part(0, 0.276, 0.338, 0.363, { ...at(0.202, -0.148), ...stone })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.447 + 0.078 * k, 0.478 + 0.078 * k, 0.311, 0.323, {
            ...at(0.077, 0.048),
            ...metal,
            round: true,
          })
      if (!simple) part(0.092, 0.19, 0.334, 0.215, { ...at(0.066, -0.202), ...glass })
      if (!simple) part(0.498, 0.582, 0.349, 0.126, { ...at(-0.131, 0.053), ...lattice })
      if (!simple) part(0, 0.275, 0.343, 0.11, { ...at(0.096, 0.193), ...metal })
      return
    }

    case '600256.SH': {
      for (const n of signs)
        part(0, 0.678, 0.32, 0.32, { ...at(n * 0.187, 0.059), ...ivory, round: true })
      for (const n of signs)
        part(0.652, 0.77, 0.315, 0.315, {
          ...at(n * 0.187, 0.059),
          ...metal,
          round: true,
          profile: taper(0.42),
        })
      part(0, 1, 0.128, 0.142, { ...at(0.12, -0.259), ...{ ...metal, skin: s.truss } })
      if (!simple)
        for (const n of signs)
          part(0.483, 0.533, 0.334, 0.333, {
            ...at(0.182 * n, 0.059),
            ...blue,
            round: true,
            ring: true,
          })
      if (!simple) part(0.491, 0.548, 0.395, 0.114, { ...at(-0.013, -0.154), ...lattice })
      if (!simple)
        part(0, 0.051, 0.793, 0.621, { ...at(-0.009, -0.019), ...pool, exposedTop: true })
      if (!simple) part(0.04, 0.092, 0.545, 0.118, { ...at(0.03, 0.277), ...metal })
      return
    }

    case '600372.SH': {
      part(0, 1, 0.485, 0.263, { ...at(0, -0.139), ...glass, cap: s.vent })
      part(0, 0.442, 0.555, 0.234, { ...at(-0.002, 0.064), ...{ ...stone, skin: s.rack } })
      part(0.277, 0.513, 0.226, 0.113, { ...at(-0.122, 0.216), ...blue })
      part(0.304, 0.53, 0.214, 0.123, { ...at(0.137, 0.222), ...clear })
      if (!simple) part(0.199, 0.267, 0.495, 0.292, { ...at(0.004, 0.175), ...metal })
      if (!simple)
        for (const n of signs)
          part(0.445, 0.507, 0.13, 0.098, {
            ...at(-0.118 + (0.237 * (n + 1)) / 2, 0.234),
            ...amber,
          })
      if (!simple) part(0.641, 0.814, 0.426, 0.159, { ...at(-0.061, -0.073), ...lattice })
      return
    }

    case '300450.SZ': {
      for (const n of signs)
        part(0, 0.921 + 0.079 * n, 0.168, 0.201, {
          ...at(0.224 * n, -0.16),
          ...{ ...metal, skin: s.truss },
        })
      part(0.794, 0.934, 0.592, 0.163, { ...at(0, -0.151), ...glass })
      part(0, 0.684, 0.317, 0.317, { ...at(0.001, 0.136), ...amber, round: true })
      part(0, 0.163, 0.717, 0.544, { ...at(0.022, 0.0), ...stone })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.352 + 0.147 * k, 0.437 + 0.147 * k, 0.33, 0.334, {
            ...at(0.001, 0.136),
            ...ivory,
            round: true,
            ring: true,
          })
      if (!simple) part(0.16, 0.395, 0.127, 0.238, { ...at(-0.184, 0.167), ...ivory })
      if (!simple) part(0.576, 0.659, 0.191, 0.397, { ...at(0.138, 0.048), ...lattice })
      if (!simple) part(0.644, 0.739, 0.177, 0.153, { ...at(0.045, 0.111), ...metal })
      return
    }

    case '600096.SH': {
      part(0, 1, 0.189, 0.189, { ...at(0.157, -0.138), ...metal, round: true })
      part(0, 0.71, 0.126, 0.147, { ...at(-0.163, -0.161), ...{ ...metal, skin: s.truss } })
      part(0, 0.246, 0.447, 0.431, { ...at(-0.066, 0.147), ...stone })
      part(0.234, 0.266, 0.423, 0.411, { ...at(-0.066, 0.141), ...pool, exposedTop: true })
      part(0.247, 0.341, 0.435, 0.429, { ...at(-0.066, 0.144), ...metal, round: true, ring: true })
      if (!simple) part(0.461, 0.537, 0.418, 0.121, { ...at(-0.065, -0.105), ...glass })
      if (!simple)
        part(0, 0.407, 0.261, 0.188, { ...at(0.197, -0.065), ...{ ...stone, skin: s.rack } })
      if (!simple) part(0.791, 0.855, 0.203, 0.21, { ...at(0.153, -0.143), ...amber, round: true })
      if (!simple) part(0.289, 0.538, 0.048, 0.05, { ...at(0.112, 0.206), ...sand })
      return
    }

    case '002185.SZ': {
      part(0, 1, 0.447, 0.219, { ...at(0.015, -0.167), ...lattice })
      part(0, 0.158, 0.656, 0.424, { ...at(0, 0.059), ...stone })
      part(0.153, 0.369, 0.184, 0.198, { ...at(-0.111, 0.062), ...glass, cap: s.chip })
      part(0.15, 0.457, 0.172, 0.17, { ...at(0.133, 0.047), ...blue, cap: s.chip })
      part(0.774, 0.857, 0.533, 0.423, { ...at(0.03, 0.033), ...ivory })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0, 0.205, 0.056, 0.059, { ...at(0.341 * n, 0.081 + 0.113 * k), ...amber })
      if (!simple) part(0.698, 0.791, 0.596, 0.073, { ...at(-0.012, -0.042), ...metal })
      return
    }

    case '601877.SH': {
      for (const k of [-1, 0, 1]) part(0, 0.947, 0.188, 0.417, { ...at(0.202 * k, 0), ...ivory })
      part(0.271, 0.433, 0.613, 0.109, { ...at(-0.011, 0.219), ...stone })
      part(0.401, 0.676, 0.548, 0.212, { ...at(0, 0.151), ...{ ...stone, skin: s.rack } })
      part(0.882, 1, 0.646, 0.368, { ...at(0, -0.003), ...metal })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.976, 1, 0.133, 0.132, {
            ...at(0.202 * k, -0.039),
            ...stone,
            round: true,
            ring: true,
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.517, 0.569, 0.119, 0.057, { ...at(0.202 * k, 0.241), ...red })
      return
    }

    case '688521.SH': {
      part(0, 0.161, 0.691, 0.658, { ...at(0, 0.009), ...{ ...glass, skin: 6 } })
      part(0.14, 1, 0.207, 0.211, { ...at(-0.163, -0.132), ...glass, cap: s.chip })
      part(0.14, 0.671, 0.189, 0.247, { ...at(0.163, -0.132), ...{ ...stone, skin: s.rack } })
      part(0.144, 0.535, 0.259, 0.176, { ...at(-0.161, 0.164), ...metal })
      part(0.144, 0.372, 0.163, 0.171, { ...at(0.128, 0.149), ...lattice })
      if (!simple) part(0.141, 0.213, 0.601, 0.035, { ...at(0.019, 0.046), ...amber })
      if (!simple) part(0.134, 0.22, 0.037, 0.545, { ...at(0.006, 0.012), ...amber })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.266, 0.308, 0.047, 0.059, { ...at(-0.191 + k * 0.066, 0.256), ...pool })
      if (!simple) part(0.163, 0.443, 0.079, 0.119, { ...at(0.228, -0.084), ...clear })
      return
    }

    case '600642.SH': {
      part(0, 0.367, 0.361, 0.378, { ...at(-0.169, 0.104), ...{ ...metal, skin: s.truss } })
      part(0, 0.581, 0.277, 0.38, { ...at(0.158, 0.103), ...glass })
      part(0, 0.914, 0.139, 0.155, {
        ...at(0.161, -0.222),
        ...metal,
        round: true,
        profile: taper(0.553),
      })
      part(0.893, 1, 0.093, 0.093, { ...at(0.161, -0.222), ...red, round: true })
      if (!simple) part(0.845, 0.894, 0.104, 0.109, { ...at(0.161, -0.222), ...ivory, round: true })
      if (!simple)
        part(0, 0.471, 0.289, 0.203, { ...at(-0.144, -0.153), ...{ ...blue, skin: s.cooler } })
      if (!simple)
        for (const n of signs)
          part(0.551, 0.696, 0.065, 0.202, { ...at(0.161 + 0.048 * n, 0.031), ...lattice })
      if (!simple) part(0.352, 0.43, 0.286, 0.295, { ...at(-0.199, 0.054), ...stone })
      return
    }

    case '300661.SZ': {
      part(0, 1, 0.632, 0.311, { ...at(0, -0.079), ...glass })
      if (!simple)
        for (let i = -2; i <= 2; i++)
          part(0, 0.967 - i * i * 0.142, 0.073, 0.127, { ...at(i * 0.122, 0.093), ...ivory })
      part(0, 0.225, 0.657, 0.211, { ...at(0, 0.134), ...stone })
      part(0.194, 0.97, 0.057, 0.088, { ...at(0, 0.131), ...metal })
      if (!simple) part(0, 0.176, 0.287, 0.256, { ...at(0.077, 0.187), ...clear })
      if (!simple) part(0.856, 0.973, 0.63, 0.158, { ...at(-0.019, -0.166), ...blue })
      return
    }

    case '002236.SZ': {
      part(0, 1, 0.401, 0.269, { ...at(-0.109, -0.156), ...{ ...stone, skin: s.rack } })
      part(0, 0.716, 0.201, 0.188, { ...at(0.219, -0.132), ...glass })
      part(0, 0.476, 0.479, 0.46, { ...at(0.087, 0.134), ...stone, round: true })
      part(0.429, 0.617, 0.382, 0.381, { ...at(0.087, 0.134), ...metal, round: true, ring: true })
      part(0.445, 0.582, 0.265, 0.265, { ...at(0.087, 0.134), ...pool, round: true })
      if (!simple) part(0.483, 0.728, 0.165, 0.106, { ...at(-0.261, -0.014), ...clear })
      if (!simple) part(0.532, 0.604, 0.171, 0.173, { ...at(0.072, 0.135), ...blue, round: true })
      if (!simple)
        part(0.08, 0.276, 0.623, 0.391, { ...at(0.008, -0.017), ...{ ...metal, skin: s.truss } })
      return
    }

    case '002920.SZ': {
      part(0, 1, 0.414, 0.176, { ...at(-0.148, -0.065), ...glass, yaw: -0.18 })
      part(0, 0.726, 0.369, 0.182, { ...at(0.161, -0.004), ...clear, yaw: 0.248 })
      part(0, 0.236, 0.638, 0.302, { ...at(0.001, -0.021), ...stone })
      part(0, 0.384, 0.193, 0.194, {
        ...at(0.263, 0.198),
        ...{ ...stone, skin: s.rack },
        round: true,
      })
      if (!simple) part(0.356, 0.409, 0.167, 0.17, { ...at(0.263, 0.198), ...amber, round: true })
      if (!simple) part(0.114, 0.319, 0.266, 0.24, { ...at(-0.146, 0.131), ...ivory })
      if (!simple) part(0.232, 0.467, 0.136, 0.204, { ...at(0.108, 0.136), ...blue })
      if (!simple) part(0.396, 0.547, 0.302, 0.049, { ...at(-0.145, 0.021), ...metal, yaw: -0.18 })
      return
    }

    case '600292.SH': {
      part(0, 0.601, 0.713, 0.146, { ...at(0, 0.012), ...metal, profile: taper(0.901, 0.417) })
      part(0, 0.47, 0.682, 0.253, { ...at(-0.007, -0.139), ...pool, exposedTop: true })
      part(0, 0.101, 0.671, 0.289, { ...at(0.014, 0.228), ...pool, exposedTop: true })
      part(0, 1, 0.233, 0.304, { ...at(0.207, 0.078), ...glass, cap: s.solar })
      if (!simple)
        for (let i = -1; i < 3; i++)
          part(0.148, 0.659, 0.071, 0.06, { ...at(-0.176 + 0.102 * i, 0.072), ...stone })
      if (!simple)
        part(0.615, 0.726, 0.459, 0.179, { ...at(-0.077, 0.029), ...{ ...metal, skin: s.truss } })
      if (!simple) part(0, 0.803, 0.111, 0.224, { ...at(-0.312, 0.011), ...lattice })
      return
    }

    case '600219.SH': {
      part(0, 1, 0.176, 0.323, { ...at(-0.201, -0.155), ...{ ...metal, skin: s.truss } })
      part(0, 0.993, 0.176, 0.323, { ...at(0.204, -0.155), ...{ ...metal, skin: s.truss } })
      part(0.855, 0.978, 0.621, 0.285, { ...at(0, -0.155), ...stone })
      for (const n of signs)
        part(0, 0.655, 0.201, 0.2, { ...at(0.128 * n, 0.077), ...metal, round: true })
      part(0.337, 0.426, 0.161, 0.685, { ...at(0, 0.091), ...ivory })
      if (!simple)
        for (const n of signs)
          part(0.291, 0.465, 0.221, 0.232, {
            ...at(0.131 * n, 0.031),
            ...{ ...stone, skin: s.rack },
            round: true,
          })
      if (!simple) part(0.391, 0.547, 0.057, 0.109, { ...at(0, 0.298), ...metal })
      if (!simple) part(0, 0.097, 0.52, 0.206, { ...at(0, 0.149), ...lattice })
      return
    }

    case '601233.SH': {
      for (const k of [-1, 0, 1])
        part(0, 0.544 + 0.171 * k, 0.198, 0.184, { ...at(0.233 * k, 0.029), ...ivory, round: true })
      for (const k of [-1, 0, 1])
        part(0.518 + 0.17 * k, 1, 0.037, 0.03, { ...at(0.233 * k, 0.029), ...amber })
      if (!simple) part(0.903, 0.992, 0.582, 0.094, { ...at(0, 0.029), ...metal })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.426 + 0.171 * k, 0.481 + 0.171 * k, 0.227, 0.209, {
            ...at(0.233 * k, 0.029),
            ...blue,
            round: true,
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.072, 0.238, 0.219, { ...at(0.233 * k, 0.029), ...stone })
      if (!simple) part(0, 0.479, 0.198, 0.187, { ...at(0.046, -0.118), ...lattice })
      return
    }

    case '600845.SH': {
      for (const n of signs)
        part(0, 0.707, 0.179, 0.661, { ...at(0.137 * n, 0.023), ...{ ...stone, skin: s.rack } })
      part(0, 1, 0.6, 0.209, { ...at(0.007, -0.211), ...{ ...metal, skin: s.truss } })
      part(0.633, 0.799, 0.643, 0.129, { ...at(0, 0.191), ...{ ...metal, skin: s.truss } })
      part(0, 0.425, 0.467, 0.182, { ...at(-0.011, 0.263), ...{ ...blue, skin: s.cooler } })
      if (!simple) part(0.741, 0.856, 0.555, 0.11, { ...at(0.002, -0.023), ...metal })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.842, 0.973, 0.087, 0.168, { ...at(0.186 * k, -0.154), ...amber })
      if (!simple) part(0.395, 0.578, 0.294, 0.081, { ...at(0.027, 0.275), ...glass })
      return
    }
    default:
      plan satisfies never
  }
}
