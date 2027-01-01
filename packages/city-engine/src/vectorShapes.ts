import type { VectorStudiesPlan } from './vectorSites'
import type { SiteParts } from './siteParts'
export function vectorShape(plan: VectorStudiesPlan, model: SiteParts) {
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
    case '600703.SH': {
      part(0, 0.629, 0.239, 0.223, { ...at(-0.178, 0.019), ...blue, round: true })
      part(0, 0.483, 0.255, 0.244, { ...at(0.161, 0.046), ...blue, round: true })
      part(0, 1, 0.105, 0.133, { ...at(-0.213, -0.127), ...{ ...metal, skin: s.truss } })
      part(0, 0.871, 0.103, 0.121, { ...at(0.21, -0.142), ...{ ...metal, skin: s.truss } })
      part(0.822, 0.921, 0.529, 0.197, { ...at(0, -0.076), ...metal })
      if (!simple)
        part(0.56, 0.643, 0.271, 0.249, { ...at(-0.178, 0.018), ...metal, round: true, ring: true })
      if (!simple)
        part(0.419, 0.51, 0.288, 0.276, { ...at(0.16, 0.047), ...metal, round: true, ring: true })
      if (!simple)
        part(0.627, 0.88, 0.071, 0.066, { ...at(-0.159, 0.01), ...{ ...metal, skin: s.truss } })
      if (!simple)
        part(0.481, 0.85, 0.073, 0.065, { ...at(0.164, 0.011), ...{ ...metal, skin: s.truss } })
      if (!simple) part(0, 0.358, 0.363, 0.145, { ...at(0.003, -0.161), ...{ ...glass, skin: 6 } })
      if (!simple) part(0, 0.119, 0.135, 0.19, { ...at(0.001, 0.076), ...ivory })
      return
    }

    case '000559.SZ': {
      part(0, 0.233, 0.319, 0.293, { ...at(0, 0), ...metal, round: true })
      for (const n of signs) part(0.181, 0.514, 0.117, 0.136, { ...at(0.139 * n, 0), ...stone })
      part(0.448, 0.591, 0.362, 0.124, { ...at(0, 0), ...metal })
      part(0.47, 0.87, 0.115, 0.122, { ...at(0, 0.015), ...{ ...metal, skin: s.truss } })
      if (!simple) part(0.462, 0.564, 0.11, 0.406, { ...at(0, 0.015), ...amber })
      part(0.806, 1, 0.263, 0.306, { ...at(0, 0.006), ...metal, round: true })
      if (!simple)
        for (const n of signs)
          part(0.501, 0.859, 0.096, 0.115, { ...at(0, 0.151 * n), ...{ ...metal, skin: s.truss } })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.89, 0.958, 0.069, 0.337, { ...at(0.115 * k, 0), ...rail })
      if (!simple) part(0.895, 0.961, 0.369, 0.068, { ...at(0, 0.005), ...metal })
      if (!simple)
        part(0.096, 0.158, 0.376, 0.346, { ...at(0, 0.011), ...amber, round: true, ring: true })
      return
    }

    case '300136.SZ': {
      part(0, 1, 0.13, 0.145, { ...at(0, -0.093), ...lattice })
      part(0.433, 0.861, 0.146, 0.104, { ...at(-0.149, 0.015), ...ivory, yaw: -0.48 })
      part(0.349, 0.803, 0.144, 0.102, { ...at(0.153, 0.017), ...ivory, yaw: 0.463 })
      part(0, 0.26, 0.439, 0.327, { ...at(0, 0.027), ...{ ...glass, skin: 6 } })
      part(0.583, 0.644, 0.39, 0.171, { ...at(0, -0.05), ...metal })
      if (!simple) part(0.164, 0.84, 0.047, 0.063, { ...at(0.05, -0.166), ...amber })
      if (!simple) part(0.216, 0.277, 0.155, 0.055, { ...at(0.126, -0.158), ...metal })
      if (!simple) part(0.187, 0.243, 0.057, 0.156, { ...at(0.18, -0.086), ...metal })
      if (!simple) part(0.522, 0.912, 0.096, 0.075, { ...at(0.001, 0.021), ...clear })
      if (!simple) part(0.132, 0.298, 0.152, 0.216, { ...at(-0.105, 0.088), ...ivory })
      return
    }

    case '688234.SH': {
      part(0.134, 0.764, 0.326, 0.321, { ...at(-0.073, -0.062), ...blue, round: true })
      part(0.724, 1, 0.322, 0.316, {
        ...at(-0.073, -0.062),
        ...metal,
        round: true,
        profile: taper(0.34),
      })
      part(0, 0.329, 0.371, 0.354, { ...at(0.018, 0.027), ...metal, round: true })
      part(0, 0.196, 0.339, 0.327, { ...at(0.103, 0.121), ...blue, round: true })
      part(0, 0.095, 0.282, 0.28, { ...at(0.179, 0.192), ...{ ...glass, skin: 6 }, round: true })
      if (!simple)
        part(0.182, 0.212, 0.343, 0.341, { ...at(0.101, 0.126), ...pool, round: true, ring: true })
      if (!simple)
        part(0.067, 0.094, 0.301, 0.302, { ...at(0.18, 0.19), ...metal, round: true, ring: true })
      if (!simple)
        part(0.314, 0.351, 0.389, 0.377, { ...at(0.017, 0.027), ...amber, round: true, ring: true })
      if (!simple)
        part(0.674, 0.706, 0.341, 0.336, {
          ...at(-0.073, -0.06),
          ...metal,
          round: true,
          ring: true,
        })
      return
    }

    case '300803.SZ': {
      part(0, 0.153, 0.556, 0.537, { ...at(-0.009, 0.043), ...stone, round: true, ring: true })
      part(0.021, 0.136, 0.476, 0.485, { ...at(-0.011, 0.044), ...pool, round: true })
      part(0, 1, 0.105, 0.095, { ...at(-0.177, -0.145), ...lattice })
      part(0, 0.822, 0.096, 0.113, { ...at(0.167, -0.145), ...sand })
      part(0.689, 0.887, 0.423, 0.233, { ...at(-0.047, -0.116), ...glass })
      if (!simple) part(0.132, 0.193, 0.222, 0.068, { ...at(0.072, -0.023), ...red, yaw: 0.682 })
      if (!simple) part(0.132, 0.192, 0.235, 0.069, { ...at(-0.092, 0.111), ...ivory, yaw: 0.682 })
      if (!simple) part(0.101, 0.227, 0.068, 0.067, { ...at(-0.012, 0.045), ...metal, round: true })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.122, 0.174, 0.029, 0.064, { ...at(-0.003 + 0.073 * k, 0.283), ...metal })
      if (!simple) part(0.814, 0.88, 0.413, 0.245, { ...at(-0.015, -0.123), ...metal })
      return
    }

    case '603179.SH': {
      part(0.283, 0.815, 0.281, 0.156, { ...at(-0.135, -0.089), ...clear, yaw: 0.168 })
      part(0.284, 0.677, 0.277, 0.137, { ...at(0.145, -0.092), ...blue, yaw: -0.176 })
      part(0, 1, 0.172, 0.182, { ...at(-0.057, -0.133), ...{ ...metal, skin: s.truss } })
      part(0, 0.342, 0.563, 0.232, { ...at(0, 0.016), ...sand })
      part(0.279, 0.393, 0.229, 0.23, { ...at(-0.139, 0.151), ...metal, round: true, ring: true })
      if (!simple) part(0.31, 0.355, 0.187, 0.051, { ...at(-0.139, 0.17), ...metal })
      if (!simple) part(0.807, 0.861, 0.302, 0.199, { ...at(-0.141, -0.065), ...metal, yaw: 0.161 })
      if (!simple) part(0.657, 0.718, 0.293, 0.174, { ...at(0.151, -0.078), ...ivory, yaw: -0.171 })
      if (!simple)
        part(0.181, 0.249, 0.303, 0.061, { ...at(0.103, 0.143), ...{ ...blue, skin: s.cooler } })
      if (!simple) part(0.233, 0.367, 0.063, 0.139, { ...at(-0.139, 0.11), ...metal })
      return
    }

    case '688409.SH': {
      part(0, 1, 0.137, 0.142, { ...at(-0.198, -0.11), ...{ ...metal, skin: s.truss } })
      part(0.72, 0.859, 0.402, 0.172, { ...at(-0.026, -0.077), ...metal })
      part(0.502, 0.769, 0.085, 0.107, { ...at(0.109, -0.023), ...blue, profile: taper(0.75) })
      part(0, 0.201, 0.616, 0.245, { ...at(-0.007, 0.103), ...stone })
      if (!simple)
        part(0.189, 0.251, 0.151, 0.157, {
          ...at(-0.203, 0.117),
          ...metal,
          round: true,
          ring: true,
        })
      if (!simple)
        part(0.185, 0.312, 0.207, 0.206, {
          ...at(-0.014, 0.101),
          ...amber,
          round: true,
          ring: true,
        })
      if (!simple)
        part(0.196, 0.268, 0.12, 0.121, { ...at(0.198, 0.12), ...metal, round: true, ring: true })
      if (!simple) part(0.369, 0.612, 0.073, 0.154, { ...at(0.104, 0.031), ...metal, round: true })
      if (!simple)
        part(0.097, 0.557, 0.181, 0.209, { ...at(-0.187, -0.117), ...{ ...blue, skin: s.cooler } })
      if (!simple)
        part(0.623, 0.775, 0.193, 0.146, { ...at(0.059, -0.012), ...{ ...metal, skin: s.truss } })
      return
    }

    case '002948.SZ': {
      part(0, 1, 0.285, 0.183, {
        ...at(-0.103, -0.075),
        ...glass,
        yaw: -0.292,
        profile: taper(0.325, 0.617),
      })
      part(0, 0.767, 0.238, 0.204, {
        ...at(0.108, 0.009),
        ...clear,
        yaw: 0.363,
        profile: taper(0.461, 0.631),
      })
      part(0, 0.859, 0.053, 0.059, { ...at(-0.018, 0.088), ...metal })
      part(0, 0.211, 0.473, 0.191, { ...at(0.026, 0.131), ...pool })
      part(0.202, 0.267, 0.524, 0.206, { ...at(0.026, 0.147), ...ivory })
      if (!simple) part(0.671, 0.711, 0.181, 0.078, { ...at(-0.094, 0.08), ...metal, yaw: -0.22 })
      if (!simple) part(0.315, 0.588, 0.164, 0.062, { ...at(0.106, 0.097), ...ivory, yaw: 0.304 })
      if (!simple) part(0, 0.066, 0.297, 0.09, { ...at(-0.073, 0.246), ...stone })
      if (!simple) part(0, 0.129, 0.143, 0.175, { ...at(-0.181, 0.092), ...planted })
      return
    }

    case '301689.SZ': {
      part(0, 0.871, 0.447, 0.317, { ...at(-0.043, -0.044), ...ivory })
      part(0.131, 0.716, 0.342, 0.079, { ...at(-0.077, 0.118), ...blue })
      part(0, 1, 0.132, 0.254, { ...at(0.207, 0.007), ...lattice })
      if (!simple) part(0.201, 0.525, 0.031, 0.047, { ...at(-0.207, 0.167), ...pool })
      if (!simple) part(0.492, 0.545, 0.17, 0.044, { ...at(-0.133, 0.168), ...pool })
      if (!simple) part(0.284, 0.531, 0.032, 0.045, { ...at(-0.057, 0.166), ...pool })
      if (!simple) part(0.268, 0.313, 0.139, 0.046, { ...at(0.002, 0.168), ...pool })
      if (!simple) part(0.278, 0.602, 0.033, 0.049, { ...at(0.052, 0.166), ...pool })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.385 + 0.148 * k, 0.479 + 0.148 * k, 0.069, 0.085, {
            ...at(0.192, 0.143),
            ...amber,
          })
      if (!simple) part(0.867, 0.897, 0.288, 0.151, { ...at(-0.071, -0.028), ...metal })
      return
    }

    case '601699.SH': {
      part(0, 1, 0.131, 0.15, { ...at(-0.24, -0.091), ...{ ...metal, skin: s.truss } })
      for (const n of signs)
        part(0.457, 0.772, 0.203, 0.217, { ...at(0.084 + 0.127 * n, 0.042), ...stone, round: true })
      for (const n of signs)
        part(0.251, 0.485, 0.205, 0.216, {
          ...at(0.084 + 0.127 * n, 0.042),
          ...sand,
          round: true,
          profile: flare(0.274),
        })
      part(0.741, 0.829, 0.583, 0.137, {
        ...at(0.006, -0.026),
        ...{ ...metal, skin: s.truss },
        yaw: -0.2,
      })
      if (!simple) part(0, 0.218, 0.451, 0.209, { ...at(0.091, -0.063), ...stone })
      if (!simple)
        for (const n of signs)
          part(0, 0.547, 0.084, 0.097, { ...at(0.086 + 0.119 * n, -0.022), ...metal })
      if (!simple) part(0.747, 0.941, 0.164, 0.179, { ...at(-0.229, -0.093), ...red })
      if (!simple)
        part(0, 0.211, 0.137, 0.193, { ...at(-0.151, 0.088), ...{ ...blue, skin: s.cooler } })
      if (!simple) part(0.136, 0.221, 0.449, 0.163, { ...at(0.091, 0.015), ...metal })
      return
    }

    case '600985.SH': {
      part(0, 0.681, 0.108, 0.229, {
        ...at(-0.207, -0.064),
        ...{ ...metal, skin: s.truss },
        profile: taper(0.526),
      })
      part(0, 1, 0.122, 0.235, { ...at(0.01, -0.049), ...lattice, profile: taper(0.606) })
      part(0, 0.827, 0.103, 0.215, {
        ...at(0.214, -0.021),
        ...{ ...metal, skin: s.truss },
        profile: taper(0.489),
      })
      part(0.478, 0.572, 0.538, 0.139, { ...at(-0.005, -0.009), ...metal, yaw: -0.083 })
      part(0.526, 0.74, 0.202, 0.185, { ...at(0.01, 0.023), ...red })
      if (!simple) part(0.584, 0.662, 0.164, 0.202, { ...at(-0.207, -0.044), ...metal })
      if (!simple) part(0.862, 0.936, 0.136, 0.193, { ...at(0.01, -0.048), ...sand })
      if (!simple) part(0.719, 0.791, 0.169, 0.204, { ...at(0.21, -0.009), ...metal })
      if (!simple)
        for (const n of signs) part(0, 0.35, 0.113, 0.204, { ...at(0.106 * n, 0.124), ...stone })
      if (!simple) part(0.314, 0.393, 0.338, 0.211, { ...at(0.007, 0.14), ...stone })
      return
    }

    case '002945.SZ': {
      part(0, 0.777, 0.208, 0.211, { ...at(-0.19, -0.069), ...clear, yaw: -0.343 })
      part(0, 1, 0.192, 0.204, { ...at(0.003, -0.087), ...glass, yaw: 0.163 })
      part(0, 0.861, 0.186, 0.181, { ...at(0.188, 0.017), ...clear, yaw: 0.528 })
      part(0.156, 0.798, 0.059, 0.089, { ...at(0.202, 0.098), ...amber, yaw: 0.503 })
      part(0, 0.209, 0.357, 0.226, { ...at(0.001, 0.085), ...stone })
      if (!simple) part(0.621, 0.711, 0.212, 0.061, { ...at(-0.188, 0.033), ...metal, yaw: -0.341 })
      if (!simple) part(0.879, 0.982, 0.169, 0.071, { ...at(-0.024, 0.014), ...metal, yaw: 0.126 })
      if (!simple) part(0.729, 0.802, 0.195, 0.053, { ...at(0.117, 0.052), ...metal, yaw: 0.528 })
      if (!simple) part(0.186, 0.243, 0.339, 0.21, { ...at(-0.008, 0.148), ...ivory })
      return
    }

    case '300037.SZ': {
      part(0, 1, 0.293, 0.29, {
        ...at(0.101, -0.095),
        ...metal,
        round: true,
        profile: taper(0.805),
      })
      part(0, 0.612, 0.162, 0.158, { ...at(-0.198, -0.079), ...blue, round: true })
      part(0, 0.456, 0.171, 0.174, { ...at(-0.087, 0.164), ...pool, round: true })
      part(0.487, 0.556, 0.309, 0.055, { ...at(-0.061, -0.087), ...metal })
      part(0.369, 0.422, 0.071, 0.311, { ...at(-0.004, 0.065), ...metal, yaw: 0.597 })
      if (!simple) part(0.103, 0.697, 0.062, 0.078, { ...at(-0.016, 0.025), ...clear })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.361 + 0.144 * k, 0.406 + 0.144 * k, 0.079, 0.044, {
            ...at(-0.013, 0.065),
            ...amber,
          })
      if (!simple)
        part(0.884, 0.977, 0.269, 0.28, { ...at(0.098, -0.095), ...metal, round: true, ring: true })
      if (!simple) part(0.496, 0.547, 0.078, 0.24, { ...at(-0.071, 0.01), ...rail, yaw: 0.32 })
      return
    }

    case '603659.SH': {
      part(0, 1, 0.137, 0.203, { ...at(0.209, -0.104), ...{ ...blue, skin: s.cooler } })
      part(0.292, 0.733, 0.341, 0.275, { ...at(0.009, -0.073), ...sand })
      part(0, 0.39, 0.157, 0.168, { ...at(-0.21, 0.137), ...metal, round: true })
      part(0, 0.479, 0.134, 0.141, { ...at(0.236, 0.156), ...metal, round: true })
      part(0.264, 0.342, 0.448, 0.178, { ...at(0.005, 0.111), ...blue })
      if (!simple)
        for (const n of signs)
          part(0, 0.376, 0.066, 0.109, { ...at(0.123 * n, -0.104), ...{ ...metal, skin: s.truss } })
      if (!simple) part(0, 0.477, 0.127, 0.134, { ...at(-0.148, 0.014), ...metal, round: true })
      if (!simple) part(0, 0.391, 0.106, 0.104, { ...at(0.148, 0.009), ...metal, round: true })
      if (!simple) part(0.316, 0.373, 0.298, 0.208, { ...at(0.024, 0.091), ...ivory })
      if (!simple) part(0.698, 0.771, 0.25, 0.204, { ...at(0.019, -0.074), ...metal })
      return
    }

    case '600060.SH': {
      part(0, 1, 0.451, 0.094, { panel: 'frontFin', ...at(-0.074, -0.147), ...metal })
      part(0.106, 0.919, 0.382, 0.047, { ...at(-0.082, -0.096), ...glass })
      part(0, 0.746, 0.389, 0.118, { ...at(0.112, 0.005), ...clear })
      part(0, 0.449, 0.328, 0.115, { ...at(-0.131, 0.104), ...blue })
      part(0, 0.138, 0.59, 0.152, { ...at(-0.012, 0.171), ...lattice })
      if (!simple) part(0.02, 0.691, 0.069, 0.18, { ...at(-0.079, -0.045), ...stone })
      if (!simple) part(0.68, 0.746, 0.391, 0.041, { ...at(0.106, 0.062), ...metal })
      if (!simple) part(0.413, 0.462, 0.348, 0.035, { ...at(-0.122, 0.162), ...ivory })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.112, 0.173, 0.087, 0.071, {
            ...at(0.146 * k, 0.202),
            ...{ ...metal, skin: s.truss },
          })
      return
    }

    case '688018.SH': {
      part(0, 0.159, 0.525, 0.449, { ...at(-0.012, 0.001), ...{ ...glass, skin: 6 } })
      part(0.141, 1, 0.288, 0.251, { ...at(-0.097, -0.064), ...metal, profile: taper(0.822) })
      part(0.127, 0.729, 0.149, 0.139, { ...at(0.159, -0.105), ...{ ...glass, skin: 6 } })
      part(0.151, 0.529, 0.396, 0.075, { ...at(0.014, 0.081), ...{ ...blue, skin: s.cooler } })
      if (!simple) part(0.152, 0.221, 0.219, 0.042, { ...at(-0.112, 0.138), ...amber })
      if (!simple) part(0.157, 0.216, 0.034, 0.089, { ...at(-0.019, 0.171), ...amber })
      if (!simple) part(0.151, 0.219, 0.202, 0.041, { ...at(0.068, 0.193), ...amber })
      if (!simple) part(0.155, 0.218, 0.035, 0.114, { ...at(0.153, 0.155), ...amber })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0.089, 0.198, 0.087, 0.049, { ...at(0.241 * n, 0.121 * k), ...amber })
      return
    }

    case '688223.SH': {
      part(0, 0.569, 0.139, 0.172, { ...at(-0.206, -0.134), ...{ ...metal, skin: s.truss } })
      part(0, 1, 0.144, 0.172, { ...at(0.002, -0.142), ...{ ...glass, skin: 6 } })
      part(0, 0.758, 0.116, 0.135, { ...at(0.21, -0.119), ...lattice })
      for (const n of signs) part(0, 0.161, 0.196, 0.401, { ...at(0.162 * n, 0.075), ...planted })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0.141, 0.252, 0.177, 0.101, {
              ...at(0.161 * n, 0.075 + 0.114 * k),
              ...glass,
              yaw: -0.091 * n,
            })
      if (!simple) part(0.481, 0.604, 0.246, 0.261, { ...at(-0.183, -0.128), ...glass, yaw: 0.132 })
      if (!simple) part(0.879, 0.989, 0.163, 0.205, { ...at(0.005, -0.159), ...glass })
      if (!simple) part(0.727, 0.792, 0.187, 0.236, { ...at(0.208, -0.116), ...glass, yaw: -0.16 })
      return
    }

    case '603087.SH': {
      part(0, 0.75, 0.232, 0.239, { ...at(-0.14, -0.039), ...clear, round: true })
      part(0.703, 1, 0.193, 0.196, { ...at(-0.139, -0.038), ...ivory, round: true })
      part(0.055, 0.85, 0.084, 0.087, { ...at(-0.139, -0.039), ...metal, round: true })
      part(0, 0.436, 0.289, 0.224, { ...at(0.131, -0.078), ...ivory })
      if (!simple)
        part(0.717, 0.785, 0.246, 0.242, { ...at(-0.14, -0.038), ...blue, round: true, ring: true })
      if (!simple)
        part(0.838, 0.883, 0.233, 0.233, { ...at(-0.14, -0.039), ...blue, round: true, ring: true })
      if (!simple)
        part(0.042, 0.112, 0.253, 0.253, {
          ...at(-0.143, -0.042),
          ...metal,
          round: true,
          ring: true,
        })
      if (!simple) part(0.088, 0.321, 0.202, 0.092, { ...at(0.116, 0.054), ...glass })
      if (!simple)
        part(0, 0.213, 0.131, 0.212, { ...at(0.197, 0.132), ...{ ...blue, skin: s.cooler } })
      if (!simple) part(0.398, 0.464, 0.093, 0.161, { ...at(0.199, -0.098), ...metal })
      return
    }

    case '002851.SZ': {
      part(0, 1, 0.312, 0.247, { ...at(-0.117, -0.094), ...{ ...blue, skin: s.cooler } })
      part(0, 0.73, 0.147, 0.182, { ...at(0.203, -0.039), ...{ ...glass, skin: 6 } })
      part(0, 0.237, 0.434, 0.236, { ...at(0.066, 0.108), ...stone })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.162, 0.936, 0.047, 0.119, { ...at(-0.124 + 0.086 * k, 0.029), ...metal })
      if (!simple)
        for (const n of signs)
          part(0.19, 0.343, 0.173, 0.168, {
            ...at(0.072 + 0.107 * n, 0.137),
            ...amber,
            round: true,
            ring: true,
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.174, 0.28, 0.052, 0.058, {
            ...at(0.071 + 0.105 * k, 0.228),
            ...metal,
            round: true,
          })
      if (!simple)
        part(0.399, 0.475, 0.161, 0.056, { ...at(0.082, -0.059), ...{ ...metal, skin: s.truss } })
      if (!simple) part(0.611, 0.694, 0.188, 0.211, { ...at(0.196, -0.04), ...metal })
      return
    }

    case '300285.SZ': {
      part(0.032, 0.993, 0.349, 0.208, { ...at(-0.009, -0.019), ...ivory, yaw: 0.117 })
      for (const n of signs)
        part(0, 1, 0.089, 0.266, {
          ...at(-0.01 + 0.202 * n, -0.018 - 0.022 * n),
          ...metal,
          yaw: 0.117,
        })
      part(0, 0.191, 0.471, 0.277, { ...at(-0.012, 0.017), ...sand, yaw: 0.117 })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.557 + 0.185 * k, 0.629 + 0.185 * k, 0.39, 0.271, {
            ...at(-0.002, -0.011),
            ...metal,
            yaw: 0.117,
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.498 + 0.186 * k, 0.551 + 0.186 * k, 0.369, 0.289, {
            ...at(0.013, -0.009),
            ...ivory,
            yaw: 0.117,
          })
      if (!simple) part(0.23, 0.442, 0.101, 0.126, { ...at(-0.176, 0.099), ...amber, yaw: 0.117 })
      if (!simple) part(0.723, 0.931, 0.128, 0.119, { ...at(0.17, 0.066), ...amber, yaw: 0.117 })
      return
    }

    case '600460.SH': {
      part(0, 1, 0.406, 0.134, { ...at(-0.025, -0.158), ...glass })
      for (const n of signs)
        part(0, 0.831, 0.063, 0.089, { ...at(0.151 * n, 0.066), ...{ ...metal, skin: s.truss } })
      part(0, 0.211, 0.386, 0.253, { ...at(0.042, 0.082), ...clear })
      part(0.567, 0.635, 0.314, 0.305, { ...at(0.003, 0.067), ...metal, round: true })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.468 + 0.188 * k, 0.52 + 0.188 * k, 0.326, 0.321, {
            ...at(-0.001, 0.076),
            ...blue,
            round: true,
          })
      if (!simple)
        part(0.773, 0.803, 0.321, 0.322, { ...at(0.014, 0.079), ...ivory, round: true, ring: true })
      if (!simple)
        part(0, 0.166, 0.167, 0.162, { ...at(0.158, 0.189), ...{ ...stone, skin: s.rack } })
      if (!simple) part(0.105, 0.199, 0.448, 0.197, { ...at(-0.024, 0.032), ...ivory })
      return
    }

    case '600378.SH': {
      part(0, 1, 0.216, 0.238, { ...at(-0.102, -0.058), ...stone, round: true })
      part(0, 0.313, 0.204, 0.198, { ...at(0.178, 0.087), ...metal, round: true })
      part(0.693, 0.751, 0.292, 0.072, { ...at(0.082, -0.089), ...metal })
      part(0.224, 0.712, 0.063, 0.144, { ...at(0.195, -0.047), ...{ ...blue, skin: s.cooler } })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.495 + 0.202 * k, 0.556 + 0.202 * k, 0.314, 0.325, {
            ...at(-0.147, -0.037),
            ...metal,
            round: true,
            ring: true,
          })
      if (!simple) part(0.437, 0.497, 0.244, 0.075, { ...at(0.076, -0.117), ...blue })
      if (!simple) part(0.235, 0.284, 0.071, 0.181, { ...at(0.185, 0.009), ...metal })
      if (!simple)
        part(0.871, 0.931, 0.224, 0.227, {
          ...at(-0.098, -0.058),
          ...amber,
          round: true,
          ring: true,
        })
      if (!simple) part(0, 0.185, 0.297, 0.16, { ...at(-0.003, 0.091), ...sand })
      return
    }

    case '688303.SH': {
      part(0, 1, 0.431, 0.121, { ...at(0, -0.119), ...metal, round: true })
      part(0, 0.211, 0.542, 0.377, { ...at(0, 0.031), ...metal, round: true })
      part(0.178, 0.38, 0.392, 0.095, { ...at(0.018, -0.018), ...{ ...blue, skin: s.cooler } })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.185, 0.703 + 0.134 * k, 0.036, 0.038, {
            ...at(-0.048 + 0.145 * k, 0.079),
            ...ivory,
            round: true,
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.19, 0.703 + 0.134 * k, 0.037, 0.039, {
            ...at(0.041 + 0.145 * k, 0.105),
            ...ivory,
            round: true,
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.675 + 0.134 * k, 0.731 + 0.134 * k, 0.128, 0.041, {
            ...at(-0.005 + 0.145 * k, 0.093),
            ...ivory,
            yaw: -0.267,
          })
      if (!simple)
        part(0.149, 0.218, 0.561, 0.387, { ...at(0, 0.028), ...blue, round: true, ring: true })
      return
    }

    case '601963.SH': {
      part(0, 1, 0.218, 0.187, { ...at(-0.111, -0.142), ...glass })
      part(0, 0.679, 0.165, 0.205, { ...at(0.174, -0.078), ...sand })
      part(0, 0.454, 0.363, 0.181, { ...at(-0.026, 0.069), ...stone })
      part(0, 0.251, 0.418, 0.149, { ...at(0.015, 0.181), ...clear })
      part(0.542, 0.632, 0.366, 0.131, { ...at(0.025, -0.089), ...{ ...metal, skin: s.truss } })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.42 + 0.152 * k, 0.142, 0.142, {
            ...at(-0.197 + 0.056 * k, 0.118 - 0.082 * k),
            ...sand,
          })
      if (!simple) part(0.219, 0.294, 0.441, 0.174, { ...at(-0.023, 0.173), ...ivory })
      if (!simple) part(0, 0.209, 0.134, 0.221, { ...at(0.179, 0.089), ...planted })
      if (!simple) part(0, 0.112, 0.158, 0.13, { ...at(0.097, 0.219), ...stone })
      return
    }

    case '000426.SZ': {
      part(0, 1, 0.185, 0.195, {
        ...at(-0.023, -0.087),
        ...{ ...metal, skin: s.truss },
        profile: taper(0.537),
      })
      part(0, 0.416, 0.246, 0.128, { ...at(0.159, -0.169), ...metal })
      part(0, 0.309, 0.18, 0.159, { ...at(-0.188, -0.159), ...sand })
      for (const n of signs)
        part(0, 0.176, 0.266, 0.251, { ...at(0.158 * n, 0.13), ...stone, round: true })
      if (!simple)
        for (const n of signs)
          part(0.157, 0.213, 0.25, 0.243, {
            ...at(0.158 * n, 0.131),
            ...blue,
            round: true,
            ring: true,
          })
      if (!simple)
        for (const n of signs)
          part(0.16, 0.248, 0.047, 0.051, { ...at(0.158 * n, 0.126), ...metal, round: true })
      if (!simple)
        for (const n of signs)
          part(0.228, 0.261, 0.237, 0.026, { ...at(0.159 * n, 0.128), ...metal, yaw: 0.356 * n })
      if (!simple) part(0.743, 0.877, 0.202, 0.196, { ...at(-0.024, -0.101), ...metal })
      if (!simple)
        part(0.232, 0.271, 0.237, 0.089, { ...at(-0.164, -0.039), ...{ ...metal, skin: s.truss } })
      return
    }
    default:
      plan satisfies never
  }
}
