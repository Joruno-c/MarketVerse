import type { StrandStudiesPlan } from './strandSites'
import type { SiteParts } from './siteParts'
export function strandShape(plan: StrandStudiesPlan, model: SiteParts) {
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
    case '301526.SZ': {
      part(0, 0.246, 0.548, 0.38, { ...at(0, 0.114), ...sand })
      part(0.225, 0.274, 0.49, 0.319, { ...at(0, 0.119), ...amber, round: true, exposedTop: true })
      for (const k of [-1, 0, 1])
        part(0.021, 1 - 0.085 * Math.abs(k), 0.122, 0.121, {
          ...at(k * 0.151, -0.098),
          ...clear,
          round: true,
          profile: taper(0.487),
        })
      if (!simple)
        for (let i = -2; i <= 2; i++)
          part(0, 0.839 + i * 0.059, 0.061, 0.068, {
            ...at(i * 0.079, -0.193),
            ...ivory,
            round: true,
            profile: taper(0.752),
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.242, 0.361, 0.075, 0.218, { ...at(k * 0.121, 0.168), ...ivory, round: true })
      if (!simple) part(0.617, 0.687, 0.534, 0.18, { ...at(0, -0.065), ...metal })
      return
    }

    case '600482.SH': {
      part(0, 0.361, 0.715, 0.359, { ...at(0.002, -0.022), ...stone })
      for (const k of [-1, 0, 1])
        part(0.32, 0.927 - k * 0.073, 0.161, 0.212, {
          ...at(k * 0.213, -0.057),
          ...lattice,
          round: true,
        })
      part(0.535, 0.604, 0.746, 0.231, { ...at(-0.021, 0.136), ...red })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.81 - k * 0.073, 0.862 - k * 0.073, 0.187, 0.232, {
            ...at(k * 0.213, -0.057),
            ...metal,
          })
      if (!simple)
        for (const n of signs) part(0, 0.54, 0.045, 0.046, { ...at(n * 0.309, 0.189), ...ivory })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.311, 0.766, 0.05, 0.051, { ...at(0.209 * k, 0.081), ...amber, round: true })
      if (!simple) part(0.576, 0.619, 0.658, 0.033, { ...at(0, 0.229), ...metal })
      return
    }

    case '002156.SZ': {
      part(0.16, 0.851, 0.439, 0.437, { ...at(0, -0.06), ...stone })
      part(0.744, 1, 0.346, 0.378, { ...at(0, -0.051), ...lattice, profile: taper(0.773) })
      for (const n of signs) part(0.465, 0.551, 0.216, 0.447, { ...at(n * 0.231, -0.06), ...ivory })
      for (const n of signs) part(0, 0.535, 0.081, 0.438, { ...at(n * 0.31, -0.054), ...amber })
      if (!simple)
        for (const n of signs)
          for (let i = -2; i <= 2; i++)
            part(0, 0.211, 0.148, 0.049, { ...at(n * 0.348, -0.057 + i * 0.086), ...metal })
      if (!simple) part(0.673, 0.747, 0.415, 0.064, { ...at(0, 0.143), ...ivory })
      if (!simple) part(0, 0.195, 0.551, 0.463, { ...at(0, -0.084), ...metal })
      return
    }

    case '688525.SH': {
      part(0, 0.261, 0.551, 0.471, { ...at(-0.04, -0.068), ...stone })
      for (const n of signs)
        part(0.246, 0.904 - n * 0.096, 0.449, 0.104, {
          ...at(n * 0.06, -0.072 + n * 0.125),
          ...planted,
        })
      for (const n of signs)
        part(0.359, 0.759 - n * 0.095, 0.388, 0.052, {
          ...at(n * 0.06, -0.012 + n * 0.125),
          ...lattice,
        })
      if (!simple)
        for (let i = 0; i < 7; i++)
          part(0.249, 0.385, 0.039, 0.038, { ...at(-0.133 + i * 0.066, 0.127), ...amber })
      if (!simple)
        for (const n of signs)
          part(0.104, 0.367, 0.101, 0.427, { ...at(n * 0.282, -0.067), ...metal })
      if (!simple)
        for (const n of signs)
          part(0.481, 0.694, 0.079, 0.041, { ...at(0.049 + 0.122 * n, 0.113), ...clear })
      return
    }

    case '600415.SH': {
      for (const n of signs)
        part(0, 0.557 + 0.121 * n, 0.155, 0.483, {
          ...at(n * 0.288, 0.007),
          ...lattice,
          cap: s.garden,
        })
      part(0, 1, 0.554, 0.153, { ...at(0, -0.22), ...glass })
      part(0, 0.442, 0.589, 0.122, { ...at(0, 0.256), ...sand })
      part(0.143, 0.188, 0.433, 0.373, { ...at(0, 0.012), ...pool, exposedTop: true })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0.271 + 0.043 * k, 0.324 + 0.043 * k, 0.113, 0.14, {
              ...at(k * 0.168, 0.315 * n),
              ...red,
            })
      if (!simple)
        for (const n of signs)
          part(0.294, 0.366, 0.144, 0.284, { ...at(n * 0.367, -0.007), ...amber })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.395, 0.577, 0.12, 0.069, { ...at(k * 0.143, -0.126), ...ivory })
      return
    }

    case '301200.SZ': {
      part(0, 1, 0.337, 0.187, { ...at(0.031, -0.19), ...lattice })
      part(0.824, 0.957, 0.377, 0.514, { ...at(0.03, -0.027), ...metal })
      part(0.375, 0.852, 0.092, 0.095, {
        ...at(0.031, 0.146),
        ...stone,
        round: true,
        profile: flare(0.31),
      })
      part(0, 0.183, 0.488, 0.461, { ...at(0.031, 0.13), ...clear, round: true })
      if (!simple)
        part(0.181, 0.217, 0.321, 0.321, { ...at(0.031, 0.132), ...amber, round: true, ring: true })
      if (!simple)
        for (const n of signs)
          part(0.922, 0.984, 0.047, 0.482, { ...at(n * 0.121 + 0.031, -0.02), ...red })
      if (!simple)
        for (const n of signs) part(0, 0.312, 0.094, 0.382, { ...at(n * 0.271, 0.016), ...stone })
      if (!simple) part(0.596, 0.698, 0.189, 0.186, { ...at(0.03, 0.14), ...amber, round: true })
      return
    }

    case '001872.SZ': {
      for (const n of signs)
        part(0, 1, 0.096, 0.167, { ...at(n * 0.196, -0.019), ...blue, profile: taper(0.779) })
      for (const n of signs) part(0.786, 0.859, 0.112, 0.629, { ...at(n * 0.179, 0.043), ...blue })
      part(0.731, 0.818, 0.487, 0.105, { ...at(0, 0.211), ...metal })
      if (simple) part(0.475, 0.741, 0.183, 0.159, { ...at(0, 0.201), ...red })
      else part(0.33, 0.452, 0.235, 0.159, { ...at(0, 0.201), ...red })
      if (!simple)
        for (const n of signs)
          part(0.44, 0.754, 0.016, 0.021, { ...at(n * 0.083, 0.205), ...stone })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.184 + 0.066 * k, 0.164, 0.183, { ...at(k * 0.18, -0.224), ...sand })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.09, 0.127, 0.103, { ...at(k * 0.166, 0.131), ...pool })
      if (!simple) part(0.723, 0.818, 0.48, 0.135, { ...at(0, -0.135), ...metal })
      return
    }

    case '002653.SZ': {
      part(0, 1, 0.349, 0.291, {
        ...at(-0.209, -0.061),
        ...ivory,
        round: true,
        yaw: -0.41,
        profile: taper(0.784, 0.906),
      })
      part(0, 0.677, 0.394, 0.278, {
        ...at(0.181, 0.075),
        ...red,
        round: true,
        yaw: -0.36,
        profile: taper(0.737, 0.81),
      })
      part(0.21, 0.468, 0.485, 0.194, { ...at(-0.011, 0.009), ...clear, yaw: -0.31 })
      if (!simple)
        part(0.751, 0.856, 0.32, 0.295, {
          ...at(-0.21, -0.061),
          ...glass,
          round: true,
          ring: true,
          yaw: -0.41,
        })
      if (!simple)
        part(0.495, 0.547, 0.365, 0.281, {
          ...at(0.18, 0.075),
          ...ivory,
          round: true,
          ring: true,
          yaw: -0.36,
        })
      if (!simple)
        for (const n of signs)
          part(0.156, 0.486, 0.044, 0.237, { ...at(n * 0.059, 0.021), ...metal, yaw: -0.31 })
      if (!simple) part(0, 0.191, 0.423, 0.199, { ...at(0.032, -0.149), ...glass, yaw: -0.31 })
      return
    }

    case '600803.SH': {
      for (const n of signs)
        part(0, 0.569, 0.216, 0.214, { ...at(n * 0.215, -0.177), ...ivory, round: true })
      for (const n of signs)
        part(0, 0.463, 0.21, 0.214, { ...at(n * 0.215, 0.09), ...ivory, round: true })
      part(0, 1, 0.171, 0.209, { ...at(0, -0.101), ...lattice, cap: s.vent })
      part(0.341, 0.396, 0.09, 0.519, { ...at(0, 0.117), ...pool })
      if (!simple)
        for (const n of signs)
          part(0.374, 0.401, 0.231, 0.233, { ...at(n * 0.211, -0.177), ...metal, round: true })
      if (!simple)
        for (const n of signs)
          part(0.259, 0.282, 0.224, 0.23, { ...at(n * 0.215, 0.09), ...metal, round: true })
      if (!simple)
        for (const n of signs)
          part(0.351, 0.401, 0.351, 0.063, { ...at(n * 0.163, 0.116), ...amber })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.368, 0.063, 0.053, { ...at(0, k * 0.127 + 0.156), ...stone })
      return
    }

    case '600233.SH': {
      part(0, 1, 0.416, 0.198, { ...at(0, -0.229), ...lattice, cap: s.solar })
      part(0, 0.482, 0.604, 0.535, { ...at(0, 0.019), ...stone, round: true, ring: true })
      part(0.444, 0.543, 0.613, 0.541, { ...at(0, 0.023), ...amber, round: true, ring: true })
      part(0.503, 0.609, 0.107, 0.692, { ...at(0.08, 0.036), ...red, yaw: 0.417 })
      if (!simple)
        for (const n of signs)
          part(0.167, 0.386, 0.121, 0.18, { ...at(n * 0.198, 0.246), ...metal, yaw: -0.373 * n })
      if (!simple)
        for (const n of signs)
          part(0.29, 0.372, 0.252, 0.076, { ...at(n * 0.248, -0.063), ...sand })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.736, 0.834, 0.09, 0.035, { ...at(0.14 * k, -0.121), ...ivory })
      return
    }

    case '603256.SH': {
      part(0, 1, 0.38, 0.319, { ...at(-0.042, -0.096), ...glass })
      part(0, 0.779, 0.323, 0.25, { ...at(0.113, 0.097), ...lattice })
      part(0, 0.71, 0.325, 0.121, { ...at(-0.066, 0.176), ...sand })
      if (!simple)
        for (let i = -3; i <= 3; i++)
          part(0.038, 0.846 - 0.061 * Math.abs(i), 0.042, 0.041, {
            ...at(i * 0.067, 0.238 + (i % 2) * 0.013),
            ...metal,
          })
      if (!simple)
        for (let i = 0; i < 5; i++)
          part(0.164 + i * 0.127, 0.203 + i * 0.127, 0.535, 0.022, {
            ...at(0.016, 0.235 + (i % 2) * 0.014),
            ...ivory,
          })
      if (!simple) part(0.701, 0.741, 0.518, 0.201, { ...at(0.019, 0.143), ...stone })
      return
    }

    case '603799.SH': {
      part(0, 0.895, 0.332, 0.326, { ...at(-0.047, -0.004), ...glass, profile: taper(0.854) })
      part(0, 1, 0.132, 0.265, { ...at(0.122, -0.011), ...blue, profile: taper(0.753) })
      part(0.116, 0.942, 0.091, 0.171, { ...at(-0.198, -0.069), ...blue })
      part(0, 0.182, 0.577, 0.377, { ...at(0, 0.066), ...lattice, cap: s.garden })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.131, 0.894 + 0.053 * k, 0.027, 0.055, {
            ...at(-0.078 + k * 0.068, 0.137),
            ...metal,
          })
      if (!simple)
        for (const n of signs)
          part(0.835, 0.904 + 0.063 * n, 0.138, 0.271, { ...at(n * 0.109, -0.081), ...stone })
      if (!simple) part(0.882, 0.981, 0.175, 0.171, { ...at(-0.056, -0.003), ...clear })
      return
    }

    case '688037.SH': {
      part(0, 1, 0.282, 0.247, { ...at(-0.198, -0.126), ...glass })
      part(0, 0.645, 0.359, 0.23, { ...at(0.137, -0.193), ...ivory })
      part(0, 0.315, 0.42, 0.405, { ...at(0.077, 0.121), ...stone, round: true })
      part(0.312, 0.383, 0.366, 0.366, { ...at(0.077, 0.121), ...clear, round: true })
      part(0.489, 0.554, 0.366, 0.06, { ...at(-0.119, 0.082), ...amber, yaw: -0.191 })
      part(0.237, 0.61, 0.087, 0.101, { ...at(-0.249, 0.036), ...metal })
      if (!simple) part(0.389, 0.519, 0.048, 0.063, { ...at(0.05, 0.111), ...blue })
      if (!simple)
        part(0.374, 0.408, 0.258, 0.256, { ...at(0.072, 0.121), ...metal, round: true, ring: true })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.578, 0.661, 0.063, 0.257, { ...at(k * 0.081 + 0.134, -0.193), ...lattice })
      return
    }

    case '300857.SZ': {
      part(0, 1, 0.433, 0.331, { ...at(0, -0.055), ...stone })
      part(0.052, 0.762, 0.108, 0.236, { ...at(-0.162, 0.084), ...lattice })
      part(0.126, 0.927, 0.119, 0.262, { ...at(0.187, 0.042), ...glass })
      part(0.682, 0.761, 0.416, 0.268, { ...at(0, 0.094), ...sand })
      if (!simple)
        for (let i = 0; i < 5; i++)
          part(0.187 + i * 0.146, 0.244 + i * 0.146, 0.304, 0.224, {
            ...at(0.009, 0.16 + (i % 3) * 0.034),
            ...ivory,
          })
      if (!simple)
        for (let i = 0; i < 5; i++)
          part(0.203 + i * 0.146, 0.229 + i * 0.146, 0.157, 0.033, {
            ...at(-0.044, 0.272 + (i % 3) * 0.034),
            ...blue,
          })
      return
    }

    case '000625.SZ': {
      part(0, 1, 0.238, 0.411, {
        ...at(-0.217, -0.127),
        ...glass,
        yaw: -0.272,
        profile: taper(0.55, 0.731),
      })
      part(0, 0.871, 0.251, 0.454, {
        ...at(0.213, 0.027),
        ...lattice,
        yaw: 0.235,
        profile: taper(0.841, 0.362),
      })
      part(0.155, 0.642, 0.352, 0.356, { ...at(0, 0.076), ...stone, round: true, ring: true })
      part(0.623, 0.671, 0.351, 0.351, { ...at(0, 0.083), ...ivory, round: true, ring: true })
      part(0.397, 0.482, 0.453, 0.112, { ...at(0, -0.154), ...clear })
      if (!simple)
        part(0.37, 0.407, 0.303, 0.311, { ...at(0, 0.08), ...blue, round: true, ring: true })
      if (!simple)
        for (const n of signs) part(0, 0.237, 0.202, 0.313, { ...at(n * 0.272, 0.138), ...ivory })
      if (!simple)
        for (const n of signs) part(0, 0.198, 0.097, 0.119, { ...at(0.051 * n, 0.104), ...metal })
      return
    }

    case '688818.SH': {
      part(0, 1, 0.208, 0.274, { ...at(0, -0.018), ...ivory, profile: taper(0.731) })
      for (const n of signs)
        part(0.61 + 0.129 * n, 0.683 + 0.129 * n, 0.321, 0.226, {
          ...at(n * 0.244, -0.049),
          ...blue,
          yaw: 0.16 * n,
        })
      for (const n of signs)
        part(0.595 + 0.129 * n, 0.657 + 0.129 * n, 0.188, 0.081, {
          ...at(n * 0.123, -0.054),
          ...amber,
        })
      part(0, 0.363, 0.271, 0.17, { ...at(0, 0.164), ...lattice })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0.673 + 0.129 * n, 0.704 + 0.129 * n, 0.012, 0.237, {
              ...at(n * (0.241 + k * 0.088), -0.047),
              ...metal,
              yaw: 0.16 * n,
            })
      if (!simple) part(0.742, 0.831, 0.225, 0.279, { ...at(0, -0.018), ...clear, round: true })
      if (!simple) part(0.33, 0.411, 0.192, 0.179, { ...at(0, 0.158), ...pool, exposedTop: true })
      return
    }

    case '688396.SH': {
      part(0, 1, 0.254, 0.308, { ...at(-0.143, -0.115), ...lattice })
      part(0, 0.698, 0.177, 0.211, { ...at(0.131, -0.064), ...glass })
      part(0, 0.548, 0.508, 0.497, { ...at(0.023, 0.048), ...metal, round: true })
      if (!simple)
        for (let i = 0; i < 5; i++)
          part(0.133 + 0.151 * i, 0.176 + 0.151 * i, 0.461, 0.438, {
            ...at(0.033 + 0.052 * (i % 2), 0.076),
            ...ivory,
            round: true,
          })
      if (!simple)
        for (let i = 0; i < 5; i++)
          part(0.131 + 0.151 * i, 0.178 + 0.151 * i, 0.047, 0.04, {
            ...at(0.039 + 0.052 * (i % 2), 0.295),
            ...stone,
          })
      if (!simple) part(0, 0.52, 0.179, 0.22, { ...at(0.222, 0.105), ...stone })
      return
    }

    case '000708.SZ': {
      part(0, 1, 0.464, 0.229, { ...at(0, -0.224), ...stone, cap: s.vent })
      for (const n of signs)
        part(0, 0.743, 0.203, 0.18, { ...at(n * 0.238, 0.041), ...metal, round: true })
      for (const n of signs)
        part(0, 0.527, 0.184, 0.185, { ...at(n * 0.293, 0.217), ...amber, round: true })
      part(0.191, 0.459, 0.19, 0.066, { ...at(0, -0.105), ...red })
      if (!simple)
        for (const n of signs)
          part(0.32, 0.931, 0.067, 0.076, { ...at(n * 0.163, -0.12), ...metal, round: true })
      if (!simple)
        for (const n of signs)
          part(0.5, 0.565, 0.205, 0.185, { ...at(n * 0.25, 0.041), ...stone, round: true })
      if (!simple)
        for (const n of signs) part(0, 0.106, 0.061, 0.565, { ...at(n * 0.09, 0.078), ...amber })
      if (!simple) part(0.211, 0.324, 0.156, 0.071, { ...at(0, -0.119), ...amber })
      return
    }

    case '688187.SH': {
      part(0, 0.498, 0.511, 0.352, { ...at(0, -0.068), ...blue })
      for (const n of signs) part(0.464, 0.545, 0.063, 0.677, { ...at(n * 0.116, 0.017), ...metal })
      part(0.331, 1, 0.105, 0.155, { ...at(-0.227, -0.046), ...lattice })
      part(0.428, 0.816, 0.126, 0.137, { ...at(0.224, -0.093), ...ivory })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.222, 0.673 - 0.052 * k, 0.051, 0.087, { ...at(k * 0.177, 0.135), ...amber })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.576 - 0.052 * k, 0.659 - 0.052 * k, 0.053, 0.197, {
            ...at(k * 0.177, 0.207),
            ...metal,
          })
      if (!simple) part(0, 0.171, 0.633, 0.429, { ...at(0, -0.078), ...stone })
      return
    }

    case '600673.SH': {
      part(0, 1, 0.433, 0.4, { ...at(-0.143, 0.077), ...metal, round: true, ring: true })
      part(0.898, 0.987, 0.392, 0.359, { ...at(-0.143, 0.077), ...ivory, round: true, ring: true })
      part(0, 0.76, 0.518, 0.048, { ...at(0.093, 0.211), ...ivory })
      part(0, 0.503, 0.287, 0.393, { ...at(0.193, -0.068), ...glass, cap: s.vent })
      if (!simple)
        part(0.838, 0.941, 0.273, 0.246, {
          ...at(-0.143, 0.077),
          ...amber,
          round: true,
          ring: true,
        })
      if (!simple)
        for (const n of signs)
          part(0.027, 0.724, 0.035, 0.065, { ...at(n * 0.052 + 0.187, 0.218), ...metal })
      if (!simple) part(0, 0.417, 0.163, 0.229, { ...at(0.284, 0.123), ...sand })
      return
    }

    case '300666.SZ': {
      part(0, 0.589, 0.478, 0.478, { ...at(0.012, 0.071), ...stone, round: true })
      part(0.559, 0.677, 0.501, 0.502, { ...at(0.012, 0.071), ...amber, round: true, ring: true })
      part(0.53, 0.626, 0.31, 0.31, { ...at(0.014, 0.071), ...blue, round: true })
      part(0, 1, 0.271, 0.212, { ...at(0, -0.188), ...lattice, cap: s.vent })
      for (const n of signs) part(0, 0.719, 0.102, 0.146, { ...at(n * 0.249, 0.057), ...metal })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0.242 + k * 0.127, 0.27 + k * 0.127, 0.094, 0.06, {
              ...at(n * 0.247, 0.133),
              ...ivory,
            })
      if (!simple) part(0.812, 0.871, 0.288, 0.221, { ...at(0, -0.181), ...amber })
      return
    }

    case '688183.SH': {
      for (const n of signs) part(0, 1, 0.114, 0.163, { ...at(n * 0.217, -0.107), ...stone })
      part(0.811, 0.943, 0.531, 0.288, { ...at(0, -0.072), ...glass })
      part(0, 0.237, 0.531, 0.432, { ...at(0, 0.067), ...sand })
      part(0.187, 0.847, 0.312, 0.267, { ...at(0, 0.047), ...planted })
      if (!simple)
        for (let i = 0; i < 5; i++)
          part(0.273 + i * 0.106, 0.321 + i * 0.106, 0.431, 0.412 + i * 0.021, {
            ...at(0.066 * (i % 2), 0.072),
            ...planted,
          })
      if (!simple)
        for (let i = 0; i < 5; i++)
          part(0.321 + i * 0.106, 0.342 + i * 0.106, 0.447, 0.43 + i * 0.021, {
            ...at(0.066 * (i % 2), 0.072),
            ...amber,
          })
      return
    }
    default:
      plan satisfies never
  }
}
