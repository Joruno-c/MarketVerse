import type { JadeStudiesPlan } from './jadeSites'
import type { SiteParts } from './siteParts'
export function jadeShape(plan: JadeStudiesPlan, model: SiteParts) {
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
    case '688169.SH': {
      part(0, 1, 0.477, 0.173, { ...at(0.013, -0.182), ...{ ...blue, skin: s.cooler } })
      for (const n of signs)
        part(0, 0.517, 0.087, 0.222, { ...at(0.011 + 0.198 * n, -0.039), ...ivory })
      part(0, 0.207, 0.362, 0.362, { ...at(0.016, 0.118), ...ivory, round: true })
      part(0.486, 0.63, 0.441, 0.217, { ...at(0.011, -0.057), ...ivory })
      if (!simple) part(0.191, 0.297, 0.123, 0.122, { ...at(0.018, 0.051), ...red, round: true })
      if (!simple)
        part(0.096, 0.174, 0.368, 0.37, { ...at(0.013, 0.121), ...metal, round: true, ring: true })
      if (!simple) part(0.761, 0.852, 0.272, 0.072, { ...at(0.019, -0.085), ...blue })
      return
    }

    case '300413.SZ': {
      part(0, 1, 0.384, 0.231, { ...at(-0.088, -0.133), ...lattice })
      part(0, 0.182, 0.517, 0.316, { ...at(-0.014, 0.159), ...red, round: true })
      for (const n of signs)
        part(0, 0.717, 0.06, 0.066, { ...at(0.251 * n, 0.063), ...{ ...metal, skin: s.truss } })
      part(0.678, 0.751, 0.539, 0.081, { ...at(0, 0.063), ...{ ...metal, skin: s.truss } })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.582, 0.691, 0.092, 0.131, {
            ...at(0.146 * k, 0.095),
            ...amber,
            round: true,
            yaw: 0.479 * k,
          })
      if (!simple) part(0.147, 0.224, 0.354, 0.203, { ...at(0.001, 0.132), ...sand, round: true })
      if (!simple) part(0, 0.447, 0.178, 0.167, { ...at(0.214, -0.134), ...stone })
      if (!simple) part(0.269, 0.528, 0.268, 0.091, { ...at(-0.032, -0.038), ...clear })
      return
    }

    case '300058.SZ': {
      part(0, 1, 0.194, 0.273, { ...at(-0.178, -0.118), ...ivory })
      part(0, 0.889, 0.098, 0.231, { ...at(0.185, -0.113), ...ivory })
      part(0.811, 0.914, 0.418, 0.248, { ...at(0.022, -0.082), ...ivory })
      part(0.35, 0.821, 0.273, 0.266, { ...at(0.024, -0.053), ...blue })
      for (const n of signs)
        part(0, 0.431, 0.251, 0.069, { ...at(0.022 + n * 0.159, 0.111), ...glass, yaw: -0.474 * n })
      if (!simple) part(0.417, 0.72, 0.193, 0.057, { ...at(0.039, 0.097), ...pool })
      if (!simple) part(0.311, 0.38, 0.326, 0.059, { ...at(0.039, 0.087), ...metal })
      if (!simple) part(0, 0.478, 0.251, 0.181, { ...at(-0.126, -0.19), ...stone })
      return
    }

    case '601377.SH': {
      part(0, 1, 0.46, 0.227, { ...at(-0.031, -0.147), ...glass })
      for (const n of signs)
        part(0.282, 0.571, 0.318, 0.098, { ...at(0.14 * n, 0.034), ...lattice, yaw: -0.312 * n })
      part(0, 0.472, 0.097, 0.117, { ...at(0.001, -0.031), ...metal })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.154 - 0.058 * k, 0.477, 0.105, { ...at(0.024, 0.175 + 0.079 * k), ...stone })
      if (!simple)
        for (const n of signs)
          part(0.452, 0.492, 0.274, 0.058, { ...at(0.141 * n, 0.076), ...amber, yaw: -0.312 * n })
      if (!simple) part(0.879, 0.964, 0.493, 0.266, { ...at(-0.025, -0.148), ...metal })
      if (!simple) part(0, 0.347, 0.194, 0.17, { ...at(-0.168, -0.025), ...blue })
      return
    }

    case '601021.SH': {
      part(0, 1, 0.493, 0.23, { ...at(-0.067, -0.173), ...glass, cap: s.edge })
      part(0, 0.211, 0.628, 0.144, { ...at(0.012, 0.169), ...ivory, round: true })
      for (const n of signs)
        part(0.144, 0.223, 0.069, 0.292, {
          ...at(0.006 + 0.129 * n, 0.049),
          ...ivory,
          yaw: 0.429 * n,
        })
      part(0.139, 0.514, 0.113, 0.076, {
        ...at(0.237, 0.173),
        ...planted,
        yaw: -0.132,
        profile: taper(0.49),
      })
      if (!simple) part(0.128, 0.167, 0.399, 0.091, { ...at(0.056, 0.198), ...lattice })
      if (!simple) part(0.069, 0.161, 0.159, 0.137, { ...at(-0.227, 0.18), ...clear, round: true })
      if (!simple) part(0.421, 0.517, 0.436, 0.146, { ...at(-0.014, -0.06), ...clear })
      if (!simple) part(0, 0.686, 0.184, 0.319, { ...at(0.207, -0.073), ...stone })
      return
    }

    case '601117.SH': {
      part(0, 1, 0.091, 0.148, { ...at(-0.249, -0.024), ...{ ...metal, skin: s.truss } })
      part(0, 0.678, 0.093, 0.125, { ...at(0.208, 0.029), ...{ ...metal, skin: s.truss } })
      part(0.861, 0.951, 0.335, 0.073, { ...at(-0.131, -0.021), ...amber })
      part(0.573, 0.641, 0.296, 0.083, { ...at(0.136, 0.023), ...amber })
      part(0, 0.743, 0.179, 0.183, { ...at(0.012, 0.015), ...metal, round: true })
      if (!simple) part(0.702, 0.898, 0.026, 0.028, { ...at(-0.037, -0.023), ...lattice })
      if (!simple)
        part(0.568, 0.683, 0.2, 0.2, { ...at(0.011, 0.017), ...rail, round: true, ring: true })
      if (!simple)
        for (const n of signs)
          part(0, 0.127, 0.194, 0.318, { ...at(-0.024 + 0.233 * n, 0.029), ...stone })
      if (!simple) part(0, 0.177, 0.223, 0.173, { ...at(0.017, 0.187), ...sand })
      return
    }

    case '002414.SZ': {
      part(0, 1, 0.392, 0.318, { ...at(-0.062, -0.064), ...lattice })
      part(0.112, 0.461, 0.315, 0.12, { ...at(-0.073, 0.109), ...blue })
      part(0.454, 0.779, 0.286, 0.121, { ...at(-0.081, 0.111), ...amber })
      part(0.766, 0.954, 0.195, 0.126, { ...at(-0.08, 0.109), ...red })
      part(0, 0.732, 0.172, 0.286, { ...at(0.196, 0.074), ...metal })
      if (!simple) part(0.721, 0.927, 0.178, 0.178, { ...at(0.19, 0.131), ...glass, round: true })
      if (!simple)
        part(0.832, 0.912, 0.219, 0.221, { ...at(0.192, 0.135), ...metal, round: true, ring: true })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.228, 0.323, 0.068, 0.037, { ...at(-0.073 + 0.101 * k, 0.177), ...pool })
      return
    }

    case '601238.SH': {
      part(0, 1, 0.346, 0.205, { ...at(-0.121, -0.148), ...clear })
      part(0, 0.197, 0.533, 0.463, { ...at(0.011, 0.114), ...metal, round: true })
      part(0.18, 0.357, 0.399, 0.203, {
        ...at(-0.013, 0.111),
        ...stone,
        profile: taper(0.587, 0.878),
      })
      part(0, 0.729, 0.096, 0.176, { ...at(0.189, -0.07), ...{ ...metal, skin: s.truss } })
      part(0.624, 0.722, 0.53, 0.148, { ...at(0.003, 0.019), ...metal })
      if (!simple)
        for (const n of signs)
          part(0.352, 0.679, 0.033, 0.048, { ...at(0.002 + 0.197 * n, 0.069), ...blue })
      if (!simple)
        part(0.343, 0.444, 0.207, 0.171, { ...at(-0.047, 0.109), ...glass, profile: taper(0.792) })
      if (!simple) part(0.767, 0.824, 0.286, 0.237, { ...at(-0.059, -0.134), ...ivory })
      return
    }

    case '001246.SZ': {
      part(0, 0.709, 0.193, 0.222, { ...at(-0.229, -0.151), ...sand, profile: flare(0.751) })
      part(0, 1, 0.243, 0.239, { ...at(0.172, -0.116), ...{ ...stone, skin: s.rack } })
      for (const k of [-1, 0, 1])
        part(0, 0.345 + 0.069 * k, 0.169, 0.168, { ...at(0.214 * k, 0.138), ...metal, round: true })
      part(0.207, 0.287, 0.616, 0.044, { ...at(0.016, 0.087), ...amber })
      if (!simple)
        for (const n of signs)
          part(0.234, 0.278, 0.053, 0.279, { ...at(0.221 * n, 0.01), ...metal })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.331 + 0.069 * k, 0.409 + 0.069 * k, 0.177, 0.178, {
            ...at(0.213 * k, 0.134),
            ...blue,
            round: true,
            profile: taper(0.668),
          })
      if (!simple) part(0.819, 0.894, 0.267, 0.263, { ...at(0.182, -0.118), ...stone })
      return
    }

    case '688519.SH': {
      part(0, 1, 0.216, 0.486, { ...at(-0.061, 0.016), ...ivory })
      for (const n of signs)
        part(0, 0.912, 0.066, 0.498, { ...at(-0.061 + 0.132 * n, 0.014), ...sand })
      part(0, 0.253, 0.32, 0.442, { ...at(0.138, -0.031), ...{ ...glass, skin: 6 } })
      if (!simple)
        for (const n of signs)
          part(0.237, 0.3, 0.04, 0.359, { ...at(0.217 + 0.063 * n, -0.016), ...amber })
      if (!simple)
        for (const n of signs)
          part(0.282, 0.344, 0.067, 0.074, {
            ...at(0.219 + 0.066 * n, 0.155),
            ...metal,
            round: true,
          })
      if (!simple) part(0.641, 0.696, 0.328, 0.114, { ...at(-0.052, 0.232), ...metal })
      return
    }

    case '300418.SZ': {
      part(0, 1, 0.203, 0.372, { ...at(-0.206, -0.068), ...glass })
      part(0, 0.619, 0.214, 0.337, { ...at(0.208, 0.038), ...{ ...stone, skin: s.rack } })
      part(0.291, 0.339, 0.376, 0.109, { ...at(0.006, 0.034), ...metal })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.333, 0.442, 0.071, 0.082, { ...at(-0.008 + 0.1 * k, 0.03), ...blue })
      if (!simple)
        for (const n of signs)
          part(0.312, 0.532, 0.075, 0.166, { ...at(0.121 * n, 0.029), ...ivory })
      if (!simple)
        part(0.56, 0.686, 0.134, 0.191, { ...at(0.207, 0.036), ...{ ...blue, skin: s.cooler } })
      if (!simple) part(0, 0.176, 0.321, 0.123, { ...at(-0.153, 0.17), ...lattice })
      return
    }

    case '300017.SZ': {
      part(0, 1, 0.267, 0.269, { ...at(-0.031, -0.031), ...{ ...blue, skin: s.cooler } })
      for (const n of signs)
        part(0, 0.492, 0.152, 0.179, {
          ...at(-0.001 + 0.262 * n, 0.011),
          ...{ ...stone, skin: s.rack },
        })
      part(0, 0.322, 0.181, 0.105, { ...at(-0.026, 0.228), ...{ ...stone, skin: s.rack } })
      part(0.301, 0.387, 0.501, 0.094, { ...at(-0.013, -0.026), ...glass })
      part(0.21, 0.282, 0.096, 0.276, { ...at(0.004, 0.091), ...clear })
      if (!simple) part(0.427, 0.549, 0.171, 0.194, { ...at(-0.249, 0.006), ...metal })
      if (!simple) part(0.422, 0.513, 0.167, 0.188, { ...at(0.26, 0.011), ...blue })
      if (!simple) part(0.804, 0.848, 0.31, 0.315, { ...at(-0.036, -0.019), ...metal })
      if (!simple) part(0.316, 0.39, 0.193, 0.154, { ...at(-0.025, 0.224), ...stone })
      return
    }

    case '002049.SZ': {
      part(0, 1, 0.153, 0.327, { ...at(-0.221, -0.102), ...blue })
      part(0, 0.643, 0.116, 0.154, { ...at(-0.091, -0.149), ...lattice })
      part(0, 0.149, 0.417, 0.316, { ...at(0.082, 0.094), ...{ ...glass, skin: 6 } })
      part(0, 0.227, 0.381, 0.099, { ...at(0.049, -0.116), ...metal })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0.141, 0.201, 0.092, 0.105, {
              ...at(0.085 + 0.122 * k, 0.092 + 0.077 * n),
              ...amber,
            })
      if (!simple) part(0.194, 0.261, 0.163, 0.063, { ...at(0.034, -0.116), ...clear })
      if (!simple) part(0.743, 0.821, 0.161, 0.242, { ...at(-0.222, -0.038), ...stone })
      return
    }

    case '600570.SH': {
      part(0, 1, 0.299, 0.208, { ...at(0.011, -0.141), ...lattice })
      for (const n of signs) part(0, 0.786, 0.088, 0.267, { ...at(0.235 * n, 0.029), ...glass })
      for (const n of signs) part(0.694, 0.811, 0.172, 0.274, { ...at(0.187 * n, 0.044), ...metal })
      part(0, 0.226, 0.214, 0.284, { ...at(-0.014, 0.181), ...ivory })
      if (!simple)
        for (const n of signs)
          part(0.078, 0.167, 0.185, 0.271, { ...at(0.184 * n, 0.031), ...metal })
      if (!simple) part(0.186, 0.284, 0.118, 0.194, { ...at(-0.017, 0.248), ...clear })
      if (!simple) part(0.56, 0.678, 0.174, 0.151, { ...at(-0.074, -0.059), ...amber })
      return
    }

    case '688617.SH': {
      part(0, 1, 0.331, 0.205, { ...at(-0.116, -0.123), ...ivory, cap: s.clinic })
      part(0, 0.214, 0.376, 0.376, { ...at(-0.016, 0.14), ...clear, round: true, ring: true })
      part(0.134, 0.827, 0.051, 0.142, { ...at(-0.112, 0.014), ...pool })
      part(0, 0.66, 0.11, 0.118, { ...at(0.216, -0.093), ...metal })
      part(0.599, 0.806, 0.166, 0.167, { ...at(0.178, -0.084), ...blue, round: true })
      if (!simple) part(0.797, 0.858, 0.116, 0.124, { ...at(-0.107, 0.024), ...metal })
      if (!simple) part(0, 0.158, 0.216, 0.221, { ...at(0.02, 0.147), ...stone, round: true })
      if (!simple)
        for (const n of signs)
          part(0.15 + 0.062 * n, 0.187 + 0.062 * n, 0.403, 0.406, {
            ...at(-0.011, 0.143),
            ...metal,
            round: true,
            ring: true,
          })
      if (!simple) part(0.467, 0.542, 0.352, 0.188, { ...at(-0.147, -0.181), ...glass })
      return
    }

    case '603175.SH': {
      part(0, 1, 0.232, 0.414, { ...at(-0.184, 0.018), ...{ ...glass, skin: 6 } })
      part(0, 0.741, 0.173, 0.273, { ...at(0.211, -0.071), ...{ ...stone, skin: s.rack } })
      part(0.327, 0.4, 0.212, 0.063, { ...at(-0.049, 0.123), ...amber })
      part(0.316, 0.394, 0.064, 0.243, { ...at(0.03, 0.009), ...amber })
      part(0.334, 0.404, 0.189, 0.068, { ...at(0.104, -0.083), ...amber })
      if (!simple) part(0.81, 0.889, 0.269, 0.456, { ...at(-0.178, 0.012), ...metal })
      if (!simple) part(0.693, 0.791, 0.215, 0.267, { ...at(0.203, -0.041), ...blue })
      if (!simple) part(0, 0.213, 0.316, 0.218, { ...at(0.118, 0.16), ...stone })
      if (!simple)
        for (const n of signs)
          part(0.301, 0.437, 0.084, 0.089, {
            ...at(0.039, 0.037 + 0.102 * n),
            ...metal,
            round: true,
          })
      return
    }

    case '601058.SH': {
      part(0, 1, 0.402, 0.157, { ...at(-0.071, -0.189), ...lattice })
      part(0, 0.112, 0.488, 0.488, { ...at(0.027, 0.091), ...metal, round: true })
      part(0.091, 0.441, 0.432, 0.432, { ...at(0.028, 0.091), ...lattice, round: true, ring: true })
      part(0.423, 0.473, 0.436, 0.436, { ...at(0.027, 0.091), ...metal, round: true, ring: true })
      if (!simple)
        for (const n of signs)
          part(0.147, 0.394, 0.06, 0.131, { ...at(0.027 + 0.215 * n, 0.09), ...stone })
      if (!simple)
        for (const n of signs)
          part(0.18, 0.414, 0.133, 0.05, { ...at(0.027, 0.09 + 0.211 * n), ...stone })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0.202, 0.331, 0.111, 0.084, {
              ...at(0.029 + 0.139 * n, 0.089 + 0.148 * k),
              ...metal,
              yaw: 0.687 * n * k,
            })
      if (!simple) part(0.834, 0.911, 0.449, 0.185, { ...at(-0.062, -0.189), ...blue })
      return
    }

    case '600895.SH': {
      part(0, 1, 0.289, 0.209, { ...at(-0.16, -0.169), ...clear })
      part(0, 0.712, 0.161, 0.346, { ...at(0.186, -0.001), ...ivory })
      for (const k of [-1, 0, 1])
        part(0, 0.113, 0.146, 0.129, { ...at(-0.022 + 0.203 * k, 0.158), ...planted })
      part(0.343, 0.397, 0.411, 0.08, { ...at(0.009, -0.055), ...metal })
      if (!simple) part(0.251, 0.289, 0.067, 0.316, { ...at(-0.126, 0.044), ...amber })
      if (!simple) part(0.244, 0.292, 0.307, 0.059, { ...at(0.004, 0.132), ...amber })
      if (!simple)
        for (const n of signs)
          part(0, 0.279, 0.069, 0.061, { ...at(0.003 + 0.125 * n, 0.117), ...stone })
      if (!simple) part(0.253, 0.297, 0.059, 0.218, { ...at(0.141, 0.022), ...amber })
      if (!simple) part(0.74, 0.831, 0.339, 0.21, { ...at(-0.146, -0.126), ...glass })
      return
    }

    case '301550.SZ': {
      part(0, 1, 0.289, 0.17, { ...at(-0.105, -0.173), ...lattice })
      part(0, 0.132, 0.538, 0.53, { ...at(0.027, 0.078), ...metal })
      part(0.098, 0.294, 0.509, 0.503, { ...at(0.027, 0.078), ...stone, round: true, ring: true })
      part(0.094, 0.418, 0.191, 0.185, { ...at(0.027, 0.078), ...metal, round: true })
      if (!simple)
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3
          part(0.123, 0.385, 0.086, 0.085, {
            ...at(0.027 + 0.152 * Math.sin(a), 0.078 + 0.152 * Math.cos(a)),
            ...ivory,
            round: true,
            profile: taper(0.74),
          })
        }
      if (!simple)
        part(0.266, 0.308, 0.533, 0.525, { ...at(0.026, 0.083), ...metal, round: true, ring: true })
      if (!simple) part(0.726, 0.799, 0.311, 0.221, { ...at(-0.099, -0.171), ...blue })
      return
    }

    case '688313.SH': {
      part(0, 1, 0.367, 0.224, { ...at(0, -0.047), ...glass })
      for (const k of [-1, 0, 1])
        part(0, 0.387 + 0.117 * k, 0.083, 0.268, { ...at(0.172 * k, 0.173), ...blue })
      part(0, 0.441, 0.144, 0.192, { ...at(-0.004, -0.201), ...{ ...glass, skin: 6 } })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.372 + 0.117 * k, 0.455 + 0.117 * k, 0.101, 0.147, {
            ...at(0.172 * k, 0.202),
            ...clear,
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.286 + 0.117 * k, 0.319 + 0.117 * k, 0.046, 0.267, {
            ...at(0.17 * k, 0.061),
            ...amber,
          })
      if (!simple) part(0.789, 0.878, 0.384, 0.26, { ...at(0, -0.044), ...metal })
      if (!simple)
        part(0, 0.711, 0.12, 0.167, { ...at(0.233, -0.148), ...{ ...blue, skin: s.cooler } })
      return
    }

    case '002966.SZ': {
      part(0, 1, 0.331, 0.171, { ...at(-0.088, -0.142), ...ivory })
      part(0.922, 0.998, 0.404, 0.254, { ...at(-0.088, -0.143), ...lattice, profile: taper(0.736) })
      part(0.625, 0.72, 0.432, 0.264, { ...at(-0.088, -0.142), ...stone, profile: taper(0.791) })
      for (const n of signs)
        part(0, 0.244, 0.109, 0.393, { ...at(0.014 + n * 0.218, 0.018), ...ivory })
      part(0, 0.051, 0.335, 0.307, { ...at(-0.009, 0.072), ...pool, exposedTop: true })
      if (!simple)
        for (const n of signs)
          part(0.228, 0.292, 0.15, 0.421, {
            ...at(0.015 + n * 0.22, 0.019),
            ...lattice,
            profile: taper(0.479, 0.902),
          })
      if (!simple) part(0, 0.092, 0.421, 0.079, { ...at(0.006, 0.227), ...metal })
      if (!simple) part(0, 0.083, 0.121, 0.121, { ...at(0.029, 0.119), ...planted, round: true })
      if (!simple) part(0, 0.466, 0.196, 0.19, { ...at(0.184, -0.122), ...glass })
      return
    }

    case '000963.SZ': {
      part(0, 1, 0.24, 0.206, { ...at(-0.176, -0.153), ...ivory, cap: s.clinic })
      part(0, 0.129, 0.544, 0.311, { ...at(0.034, 0.132), ...metal })
      part(0, 0.562, 0.444, 0.074, { ...at(0.057, -0.052), ...clear })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0.114, 0.231, 0.107, 0.109, {
              ...at(0.035 + 0.164 * k, 0.134 + 0.069 * n),
              ...ivory,
              round: true,
              profile: taper(0.613),
            })
      if (!simple) part(0.52, 0.593, 0.502, 0.151, { ...at(0.063, -0.027), ...blue })
      if (!simple) part(0.711, 0.784, 0.266, 0.235, { ...at(-0.173, -0.144), ...stone })
      return
    }

    case '600863.SH': {
      part(0, 1, 0.09, 0.09, { ...at(0.019, -0.178), ...stone, round: true })
      for (const n of signs)
        part(0, 0.596, 0.211, 0.232, {
          ...at(0.014 + n * 0.172, -0.091),
          ...{ ...stone, skin: s.rack },
        })
      for (const n of signs)
        part(0, 0.394, 0.224, 0.214, {
          ...at(0.014 + n * 0.172, 0.173),
          ...stone,
          round: true,
          profile: taper(0.575),
        })
      part(0.381, 0.448, 0.46, 0.084, { ...at(0.013, 0.051), ...{ ...metal, skin: s.truss } })
      if (!simple)
        for (const n of signs)
          part(0.375, 0.477, 0.158, 0.164, {
            ...at(0.015 + n * 0.172, 0.173),
            ...metal,
            round: true,
            profile: flare(0.761),
          })
      if (!simple)
        for (const n of signs)
          part(0.528, 0.674, 0.216, 0.187, {
            ...at(0.014 + n * 0.17, -0.091),
            ...{ ...blue, skin: s.cooler },
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.814 + 0.072 * k, 0.842 + 0.072 * k, 0.099, 0.099, {
            ...at(0.019, -0.18),
            ...red,
            round: true,
          })
      if (!simple) part(0.297, 0.364, 0.116, 0.239, { ...at(0.004, 0.136), ...metal })
      return
    }

    case '002472.SZ': {
      part(0, 1, 0.108, 0.115, { ...at(-0.099, -0.024), ...metal, round: true })
      part(0, 0.413, 0.397, 0.39, { ...at(-0.098, -0.029), ...metal, round: true })
      part(0, 0.307, 0.225, 0.221, { ...at(0.211, 0.045), ...stone, round: true })
      part(0.732, 0.858, 0.455, 0.257, { ...at(-0.069, -0.04), ...lattice })
      if (!simple)
        for (const n of signs)
          part(0.289, 0.407, 0.084, 0.105, { ...at(-0.091 + 0.19 * n, -0.028), ...stone })
      if (!simple)
        for (const n of signs)
          part(0.289, 0.407, 0.101, 0.084, { ...at(-0.098, -0.03 + n * 0.183), ...stone })
      if (!simple)
        for (const n of signs)
          part(0.223, 0.312, 0.062, 0.051, { ...at(0.21, 0.038 + n * 0.11), ...amber })
      if (!simple)
        for (const n of signs)
          part(0.223, 0.312, 0.068, 0.063, { ...at(0.21 + 0.101 * n, 0.042), ...amber })
      if (!simple) part(0.29, 0.491, 0.071, 0.076, { ...at(0.214, 0.045), ...metal, round: true })
      if (!simple) part(0.801, 0.901, 0.475, 0.274, { ...at(-0.063, -0.037), ...clear })
      return
    }

    case '601665.SH': {
      for (const n of signs)
        part(0, 0.823 + 0.177 * n, 0.185, 0.307, {
          ...at(0.191 * n, -0.054),
          ...sand,
          yaw: -0.27 * n,
        })
      part(0, 0.211, 0.431, 0.235, { ...at(-0.018, 0.132), ...ivory })
      for (const n of signs)
        part(0.188, 0.277, 0.277, 0.2, { ...at(0.138 * n, 0.17), ...clear, yaw: -0.391 * n })
      if (!simple)
        for (const n of signs)
          part(0.238, 0.669 + 0.136 * n, 0.127, 0.211, { ...at(0.107 * n, -0.061), ...glass })
      if (!simple) part(0.391, 0.432, 0.36, 0.07, { ...at(0, -0.043), ...metal })
      if (!simple) part(0.17, 0.232, 0.521, 0.084, { ...at(-0.012, 0.211), ...stone })
      if (!simple)
        for (const n of signs)
          part(0.589 + 0.178 * n, 0.681 + 0.176 * n, 0.148, 0.297, {
            ...at(0.224 * n, -0.108),
            ...amber,
          })
      return
    }
    default:
      plan satisfies never
  }
}
