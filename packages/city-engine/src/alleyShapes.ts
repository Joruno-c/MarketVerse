import type { AlleyStudiesPlan } from './alleySites'
import type { SiteParts } from './siteParts'
export function alleyShape(plan: AlleyStudiesPlan, model: SiteParts) {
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
    case 'IQV': {
      part(0, 1, 0.291, 0.312, { ...at(-0.163, -0.126), ...glass, cap: s.clinic })
      part(0, 0.645, 0.313, 0.247, { ...at(0.167, 0.139), ...clear })
      part(0.399, 0.499, 0.48, 0.089, { ...at(-0.008, -0.017), ...ivory, yaw: -0.694 })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.314, 0.079, 0.079, { ...at(-0.123 + 0.111 * k, 0.248), ...metal, round: true })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.296, 0.376, 0.091, 0.091, {
            ...at(-0.123 + 0.111 * k, 0.245),
            ...blue,
            round: true,
          })
      if (!simple) part(0, 0.086, 0.507, 0.357, { ...at(-0.037, 0.137), ...lattice })
      if (!simple) part(0.439, 0.631, 0.127, 0.229, { ...at(0.156, -0.038), ...metal })
      return
    }

    case 'NOK': {
      part(0, 0.729, 0.327, 0.323, { ...at(0.007, -0.066), ...lattice })
      part(0, 0.901, 0.133, 0.14, { ...at(-0.231, -0.056), ...metal })
      part(0, 1, 0.122, 0.132, { ...at(0.266, 0.047), ...{ ...metal, skin: s.truss } })
      part(0.51, 0.579, 0.559, 0.031, { ...at(0.027, 0.046), ...pool })
      if (!simple)
        part(0.736, 0.883, 0.178, 0.242, {
          ...at(-0.223, -0.073),
          ...ivory,
          round: true,
          yaw: -0.482,
        })
      if (!simple)
        part(0.793, 0.923, 0.151, 0.251, { ...at(0.265, 0.047), ...ivory, round: true, yaw: 0.483 })
      if (!simple) part(0, 0.181, 0.69, 0.234, { ...at(0, 0.168), ...glass })
      if (!simple) part(0.673, 0.831, 0.256, 0.231, { ...at(0, 0.002), ...blue })
      return
    }

    case 'HLN': {
      part(0, 0.83, 0.284, 0.471, { ...at(0.178, -0.069), ...clear })
      part(0, 1, 0.287, 0.533, { ...at(-0.151, 0.051), ...ivory })
      part(0.744, 0.814, 0.411, 0.583, { ...at(-0.113, 0.056), ...pool })
      part(0, 0.238, 0.679, 0.309, { ...at(0, 0.108), ...glass })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.216, 0.675, 0.047, 0.051, { ...at(-0.164 + 0.066 * k, 0.318), ...clear })
      if (!simple) part(0.804, 0.871, 0.221, 0.113, { ...at(0.203, 0.032), ...metal })
      if (!simple) part(0.187, 0.394, 0.203, 0.127, { ...at(0.157, 0.201), ...planted })
      return
    }

    case 'FMX': {
      part(0, 0.726, 0.642, 0.265, { ...at(-0.042, -0.139), ...sand })
      part(0, 1, 0.136, 0.241, { ...at(-0.252, 0.133), ...red })
      part(0, 0.514, 0.233, 0.343, { ...at(0.175, 0.026), ...glass })
      part(0, 0.361, 0.191, 0.153, { ...at(0.012, 0.152), ...metal })
      if (!simple)
        part(0.928, 0.994, 0.189, 0.259, { ...at(-0.25, 0.139), ...stone, profile: taper(0.437) })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0.262 + 0.208 * n, 0.391 + 0.194 * n, 0.072, 0.059, {
              ...at(0.071 + 0.11 * k, 0.006 + 0.031 * n),
              ...amber,
            })
      if (!simple) part(0.319, 0.538, 0.381, 0.176, { ...at(-0.042, 0.13), ...lattice })
      return
    }

    case 'VIK': {
      part(0, 0.329, 0.512, 0.741, {
        ...at(0, -0.021),
        ...ivory,
        round: true,
        profile: flare(0.494, 0.761),
      })
      part(0.313, 0.724, 0.461, 0.448, { ...at(0, -0.132), ...glass })
      part(0.688, 1, 0.243, 0.174, { ...at(0, -0.23), ...stone })
      part(0.318, 0.412, 0.463, 0.268, { ...at(0, 0.168), ...planted, round: true })
      if (!simple) part(0.65, 0.823, 0.386, 0.276, { ...at(0.002, 0.012), ...clear })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.408, 0.518, 0.083, 0.096, { ...at(k * 0.117, 0.167), ...metal })
      if (!simple)
        for (const n of signs) part(0.225, 0.53, 0.048, 0.452, { ...at(n * 0.251, -0.07), ...blue })
      if (!simple) part(0, 0.025, 0.722, 0.733, { ...at(0, 0.049), ...pool, exposedTop: true })
      return
    }

    case 'ABEV': {
      part(0, 0.819, 0.64, 0.247, { ...at(0, -0.173), ...{ ...metal, skin: s.truss } })
      for (const k of [-1, 0, 1])
        part(0, 0.609 + 0.091 * k, 0.191, 0.193, {
          ...at(0.216 * k, 0.076),
          ...amber,
          round: true,
          profile: flare(0.537),
        })
      part(0.753, 1, 0.114, 0.109, { ...at(0.176, -0.203), ...metal, round: true })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.569 + 0.091 * k, 0.688 + 0.091 * k, 0.197, 0.197, {
            ...at(k * 0.216, 0.076),
            ...ivory,
            round: true,
            profile: taper(0.384),
          })
      if (!simple) part(0.329, 0.37, 0.562, 0.073, { ...at(0, 0.148), ...metal })
      if (!simple) part(0, 0.115, 0.731, 0.178, { ...at(0.015, 0.184), ...glass })
      return
    }

    case 'ROK': {
      part(0, 0.741, 0.183, 0.196, { ...at(-0.082, 0.04), ...sand })
      part(0.732, 0.947, 0.356, 0.361, { ...at(-0.082, 0.04), ...{ ...ivory, skin: s.clock } })
      part(0.935, 1, 0.378, 0.372, { ...at(-0.082, 0.04), ...stone, profile: taper(0.621) })
      part(0, 0.45, 0.455, 0.296, { ...at(0.096, -0.165), ...red })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.101, 0.366, 0.069, 0.033, { ...at(0.127 + 0.113 * k, -0.01), ...metal })
      return
    }

    case 'STT': {
      part(0, 1, 0.513, 0.441, { ...at(0, -0.085), ...glass, round: true })
      part(0, 0.922, 0.284, 0.457, { ...at(-0.158, 0.017), ...clear, yaw: -0.29 })
      part(0, 0.968, 0.245, 0.409, { ...at(0.165, 0.061), ...lattice, yaw: 0.321 })
      if (!simple)
        for (let i = -2; i <= 2; i++)
          part(0.089, 0.93, 0.022, 0.128, { ...at(i * 0.092, 0.178 - i * i * 0.003), ...ivory })
      if (!simple) part(0, 0.122, 0.486, 0.206, { ...at(-0.101, 0.217), ...planted })
      if (!simple) part(0.909, 0.949, 0.323, 0.415, { ...at(0.122, -0.001), ...metal })
      return
    }

    case 'VALE': {
      part(0, 0.523, 0.343, 0.292, { ...at(-0.187, -0.141), ...sand, profile: taper(0.473, 0.548) })
      part(0, 0.742, 0.24, 0.192, { ...at(0.181, 0.146), ...lattice })
      part(0.673, 1, 0.141, 0.127, { ...at(0.152, 0.152), ...{ ...metal, skin: s.truss } })
      part(0.378, 0.462, 0.656, 0.095, { ...at(-0.005, 0.018), ...stone, yaw: -0.682 })
      if (!simple)
        part(0.442, 0.506, 0.431, 0.117, {
          ...at(0.036, 0.041),
          ...{ ...metal, skin: s.truss },
          yaw: -0.688,
        })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.416, 0.043, 0.038, { ...at(0.014 + 0.127 * k, 0.02 + 0.112 * k), ...metal })
      if (!simple) part(0, 0.213, 0.161, 0.22, { ...at(-0.233, 0.153), ...amber })
      if (!simple) part(0, 0.136, 0.361, 0.179, { ...at(-0.001, 0.216), ...stone })
      return
    }

    case 'FITB': {
      part(0, 1, 0.312, 0.347, { ...at(-0.117, -0.098), ...lattice })
      part(0, 0.198, 0.317, 0.404, { ...at(0.189, 0.029), ...clear })
      part(0, 0.124, 0.519, 0.311, { ...at(0.081, -0.079), ...stone })
      if (!simple) part(0, 0.028, 0.387, 0.322, { ...at(-0.087, 0.14), ...metal })
      if (!simple) part(0.006, 0.044, 0.146, 0.144, { ...at(-0.154, 0.213), ...pool, round: true })
      if (!simple) part(0.183, 0.217, 0.248, 0.277, { ...at(0.178, 0.045), ...planted })
      if (!simple)
        for (const n of signs)
          part(0.219, 0.876, 0.035, 0.238, { ...at(-0.123 + 0.161 * n, -0.024), ...ivory })
      return
    }

    case 'CHT': {
      part(0, 0.659, 0.618, 0.375, { ...at(-0.037, -0.103), ...glass })
      part(0.532, 1, 0.118, 0.119, { ...at(0.077, -0.111), ...{ ...metal, skin: s.truss } })
      part(0, 0.371, 0.396, 0.183, { ...at(0.105, 0.143), ...sand })
      if (!simple)
        part(0.694, 0.754, 0.264, 0.267, {
          ...at(0.077, -0.111),
          ...metal,
          round: true,
          ring: true,
        })
      if (!simple) part(0.823, 0.861, 0.189, 0.186, { ...at(0.077, -0.111), ...amber, round: true })
      if (!simple) part(0.109, 0.258, 0.369, 0.067, { ...at(0.092, 0.248), ...clear })
      if (!simple)
        for (const n of signs)
          part(0.607, 0.745, 0.142, 0.235, { ...at(n * 0.218, -0.11), ...lattice })
      if (!simple) part(0, 0.241, 0.333, 0.1, { ...at(-0.066, 0.183), ...blue })
      return
    }

    case 'CARR': {
      part(0, 0.798, 0.303, 0.473, { ...at(-0.172, -0.061), ...clear })
      part(0, 1, 0.276, 0.456, { ...at(0.16, 0.024), ...glass, cap: s.vent })
      part(0, 0.611, 0.135, 0.524, { ...at(0.011, -0.017), ...{ ...blue, skin: s.cooler } })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.28 + 0.185 * k, 0.331 + 0.185 * k, 0.379, 0.521, {
            ...at(-0.172, -0.031),
            ...ivory,
          })
      if (!simple) part(0, 0.106, 0.614, 0.216, { ...at(-0.031, 0.22), ...planted })
      if (!simple) part(0.44, 0.667, 0.278, 0.122, { ...at(0.158, 0.24), ...blue })
      if (!simple) part(0.737, 0.836, 0.303, 0.501, { ...at(0.16, 0.017), ...metal })
      return
    }

    case 'AMP': {
      part(0, 1, 0.471, 0.298, { ...at(-0.047, -0.076), ...blue, cap: s.edge })
      part(0, 0.806, 0.161, 0.315, { ...at(0.231, 0.011), ...glass })
      part(0, 0.147, 0.437, 0.296, { ...at(-0.109, 0.146), ...clear })
      part(0.119, 0.992, 0.042, 0.067, { ...at(-0.219, 0.082), ...ivory })
      part(0.102, 0.804, 0.041, 0.087, { ...at(0.138, 0.094), ...ivory })
      if (!simple) part(0.144, 0.163, 0.548, 0.308, { ...at(-0.033, 0.141), ...metal })
      if (!simple)
        for (const n of signs)
          part(0, 0.142, 0.028, 0.043, { ...at(0.024 + n * 0.224, 0.268), ...stone })
      if (!simple) part(0.281, 0.886, 0.356, 0.074, { ...at(0.033, -0.215), ...lattice })
      return
    }

    case 'FOXA': {
      part(0, 0.866, 0.326, 0.337, { ...at(-0.071, -0.129), ...stone })
      part(0, 0.618, 0.256, 0.343, { ...at(0.231, -0.115), ...lattice })
      part(0, 0.396, 0.373, 0.197, { ...at(-0.21, 0.219), ...stone })
      part(0, 1, 0.075, 0.115, { ...at(-0.297, -0.068), ...{ ...metal, skin: s.truss } })
      if (!simple) part(0.899, 0.954, 0.169, 0.187, { ...at(-0.286, -0.043), ...amber })
      if (!simple) part(0, 0.343, 0.166, 0.039, { ...at(-0.079, 0.04), ...metal })
      if (!simple) part(0, 0.261, 0.191, 0.042, { ...at(0.217, 0.062), ...metal })
      if (!simple) part(0, 0.273, 0.234, 0.036, { ...at(-0.222, 0.12), ...metal })
      if (!simple) part(0, 0.189, 0.247, 0.22, { ...at(0.21, 0.219), ...red })
      if (!simple)
        part(0.845, 0.93, 0.363, 0.341, {
          ...at(-0.071, -0.127),
          ...metal,
          profile: taper(0.692, 0.42),
        })
      return
    }

    case 'CBOE': {
      part(0, 1, 0.555, 0.214, { ...at(0, -0.193), ...clear, cap: s.garden })
      part(0, 0.833, 0.151, 0.182, { ...at(-0.219, -0.106), ...metal })
      part(0, 0.182, 0.617, 0.574, { ...at(0.042, 0.08), ...stone, round: true, ring: true })
      part(0.13, 0.289, 0.474, 0.44, { ...at(0.042, 0.08), ...ivory, round: true, ring: true })
      if (!simple) part(0, 0.141, 0.261, 0.24, { ...at(0.039, 0.074), ...blue, round: true })
      if (!simple) part(0.127, 0.18, 0.163, 0.146, { ...at(0.039, 0.074), ...amber })
      if (!simple)
        for (const n of signs)
          part(0, 0.451, 0.072, 0.286, { ...at(0.042 + 0.337 * n, 0.065), ...stone })
      if (!simple) part(0.614, 0.684, 0.569, 0.262, { ...at(0, -0.215), ...blue })
      return
    }

    case 'TTWO': {
      part(0, 1, 0.298, 0.364, { ...at(-0.139, -0.094), ...glass })
      part(0, 0.66, 0.206, 0.266, { ...at(0.098, -0.077), ...lattice })
      part(0.654, 0.793, 0.214, 0.214, { ...at(0.194, -0.077), ...blue })
      part(0, 0.281, 0.416, 0.231, { ...at(-0.084, 0.17), ...blue })
      part(0.274, 0.408, 0.194, 0.196, { ...at(0.094, 0.17), ...clear })
      part(0.4, 0.535, 0.194, 0.195, { ...at(0.275, 0.17), ...amber })
      if (!simple)
        for (const n of signs)
          part(0.887, 0.999, 0.123, 0.409, { ...at(-0.101 + 0.113 * n, -0.094), ...metal })
      if (!simple) part(0.773, 0.807, 0.253, 0.232, { ...at(0.289, -0.059), ...ivory })
      if (!simple) part(0.266, 0.384, 0.172, 0.172, { ...at(-0.202, 0.19), ...red })
      if (!simple) part(0.51, 0.583, 0.137, 0.134, { ...at(0.233, 0.118), ...ivory })
      return
    }

    case 'MLM': {
      part(0, 1, 0.204, 0.379, { ...at(-0.223, 0.082), ...{ ...stone, skin: s.rack }, cap: s.vent })
      for (const n of signs)
        part(0, 0.781, 0.231, 0.234, { ...at(0.021, 0.051 + n * 0.159), ...ivory, round: true })
      part(0, 0.388, 0.191, 0.196, { ...at(0.292, -0.145), ...stone, round: true })
      if (!simple)
        part(0.514, 0.579, 0.472, 0.066, { ...at(0.127, -0.119), ...{ ...metal, skin: s.truss } })
      if (!simple)
        part(0.364, 0.556, 0.034, 0.036, { ...at(0.295, -0.132), ...{ ...metal, skin: s.truss } })
      if (!simple)
        for (const n of signs)
          part(0.773, 0.851, 0.233, 0.235, {
            ...at(0.021, 0.051 + n * 0.159),
            ...metal,
            round: true,
            profile: taper(0.414),
          })
      if (!simple) part(0.755, 0.795, 0.486, 0.045, { ...at(0.016, -0.091), ...metal })
      if (!simple) part(0, 0.531, 0.169, 0.162, { ...at(-0.247, -0.116), ...sand })
      return
    }

    case 'FIX': {
      part(0, 1, 0.409, 0.456, { ...at(-0.043, 0.018), ...lattice })
      part(0, 0.652, 0.217, 0.275, { ...at(0.187, -0.109), ...{ ...blue, skin: s.cooler } })
      part(0, 0.916, 0.087, 0.084, { ...at(-0.127, 0.262), ...metal })
      part(0, 0.813, 0.092, 0.079, { ...at(0.083, 0.268), ...metal })
      if (!simple) part(0.904, 0.952, 0.087, 0.297, { ...at(-0.127, 0.149), ...metal })
      if (!simple) part(0.788, 0.838, 0.091, 0.271, { ...at(0.083, 0.161), ...metal })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.449 + 0.23 * k, 0.478 + 0.23 * k, 0.289, 0.16, { ...at(0.162, 0.232), ...rail })
      if (!simple) part(0.096, 0.792, 0.153, 0.183, { ...at(-0.242, -0.101), ...blue })
      if (!simple)
        part(0.13, 0.703, 0.048, 0.237, { ...at(0.271, -0.104), ...{ ...stone, skin: s.rack } })
      return
    }

    case 'KR': {
      part(0, 1, 0.537, 0.33, { ...at(-0.044, -0.09), ...red, cap: s.solar })
      part(0, 0.398, 0.667, 0.316, { ...at(-0.019, 0.136), ...ivory })
      part(0.392, 0.611, 0.679, 0.367, { ...at(-0.019, 0.181), ...glass })
      part(0.331, 0.805, 0.201, 0.347, { ...at(0.185, -0.012), ...clear })
      if (!simple) part(0.432, 0.57, 0.11, 0.116, { ...at(-0.19, 0.314), ...blue })
      if (!simple) part(0.432, 0.57, 0.123, 0.116, { ...at(0, 0.314), ...amber })
      if (!simple) part(0.432, 0.57, 0.11, 0.116, { ...at(0.184, 0.314), ...red })
      if (!simple) part(0.605, 0.632, 0.726, 0.389, { ...at(-0.02, 0.187), ...stone })
      if (!simple) part(0, 0.153, 0.152, 0.061, { ...at(0.189, 0.297), ...clear })
      return
    }

    case 'RKLB': {
      for (const n of signs)
        part(0, 0.137, 0.392, 0.394, { ...at(0.182 * n, 0.028), ...metal, round: true })
      part(0.066, 0.871, 0.094, 0.098, { ...at(-0.327, 0.007), ...{ ...metal, skin: s.truss } })
      part(0.11, 0.863, 0.115, 0.114, { ...at(-0.132, 0.042), ...lattice, round: true })
      part(0.847, 1, 0.116, 0.115, {
        ...at(-0.132, 0.042),
        ...ivory,
        round: true,
        profile: taper(0.156),
      })
      if (!simple) part(0.674, 0.713, 0.217, 0.035, { ...at(-0.224, 0.022), ...sand, yaw: -0.179 })
      if (!simple)
        part(0.098, 0.237, 0.163, 0.162, {
          ...at(-0.132, 0.041),
          ...stone,
          round: true,
          profile: taper(0.646),
        })
      if (!simple) part(0.561, 0.607, 0.12, 0.12, { ...at(-0.132, 0.042), ...metal, round: true })
      if (!simple) part(0.819, 0.854, 0.122, 0.119, { ...at(-0.133, 0.042), ...red, round: true })
      if (!simple)
        part(0.079, 0.514, 0.072, 0.072, { ...at(0.264, -0.118), ...{ ...metal, skin: s.truss } })
      if (!simple) part(0.11, 0.164, 0.198, 0.198, { ...at(0.187, 0.015), ...red, round: true })
      if (!simple)
        for (const n of signs)
          part(0.118, 0.158, 0.362, 0.366, {
            ...at(0.181 * n, 0.033),
            ...rail,
            round: true,
            ring: true,
          })
      return
    }

    case 'WDAY': {
      part(0, 0.948, 0.592, 0.264, { ...at(0, -0.126), ...clear })
      part(0.937, 1, 0.668, 0.316, { ...at(0, -0.131), ...ivory })
      part(0, 0.684, 0.179, 0.349, { ...at(-0.243, 0.104), ...glass, cap: s.solar })
      part(0, 0.578, 0.148, 0.319, { ...at(0.25, 0.074), ...ivory })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.168 - 0.048 * k, 0.338, 0.093, { ...at(0.011, 0.173 + 0.08 * k), ...sand })
      if (!simple) part(0, 0.042, 0.407, 0.075, { ...at(0.009, 0.319), ...planted })
      if (!simple) part(0.99, 0.999, 0.566, 0.078, { ...at(0, -0.219), ...blue })
      if (!simple) part(0.366, 0.467, 0.198, 0.156, { ...at(0.121, 0.035), ...blue })
      return
    }

    case 'ESLT': {
      part(0, 0.894, 0.229, 0.318, { ...at(-0.184, -0.079), ...lattice })
      part(0, 1, 0.26, 0.317, { ...at(0.183, 0.087), ...glass })
      part(0.431, 0.555, 0.512, 0.11, { ...at(0.012, 0), ...stone, yaw: -0.421 })
      if (!simple)
        for (const n of signs)
          part(0.535, 0.63, 0.051, 0.052, { ...at(0.084 * n, 0.044 * n), ...metal })
      if (!simple)
        for (const n of signs)
          part(0.611, 0.718, 0.116, 0.197, {
            ...at(0.084 * n, 0.044 * n),
            ...clear,
            round: true,
            yaw: 0.714 * n,
          })
      if (!simple) part(0.801, 0.862, 0.292, 0.361, { ...at(-0.198, -0.061), ...metal })
      if (!simple) part(0, 0.156, 0.268, 0.27, { ...at(0.024, -0.127), ...blue })
      return
    }

    case 'EL': {
      part(0, 1, 0.62, 0.244, { ...at(0, -0.149), ...ivory, cap: s.clinic })
      part(0, 0.254, 0.624, 0.336, { ...at(0.008, 0.13), ...clear })
      part(0.249, 0.442, 0.247, 0.244, { ...at(-0.137, 0.151), ...ivory, round: true })
      part(0.437, 0.519, 0.261, 0.261, { ...at(-0.137, 0.151), ...amber, round: true })
      part(0.244, 0.644, 0.147, 0.182, {
        ...at(0.157, 0.114),
        ...clear,
        round: true,
        profile: taper(0.699),
      })
      if (!simple) part(0.638, 0.711, 0.074, 0.076, { ...at(0.157, 0.114), ...metal, round: true })
      if (!simple) part(0.698, 0.751, 0.106, 0.102, { ...at(0.157, 0.114), ...amber, round: true })
      if (!simple) part(0.823, 0.893, 0.645, 0.267, { ...at(0, -0.151), ...glass })
      if (!simple) part(0.235, 0.254, 0.632, 0.339, { ...at(0.002, 0.147), ...metal })
      return
    }

    case 'WDS': {
      part(0, 1, 0.246, 0.255, { ...at(0.209, -0.031), ...metal, round: true })
      part(0, 0.284, 0.552, 0.149, { ...at(-0.123, 0.058), ...{ ...metal, skin: s.truss } })
      part(0, 0.56, 0.216, 0.188, { ...at(0.03, -0.169), ...{ ...stone, skin: s.rack } })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.242, 0.584 - 0.121 * k, 0.052, 0.054, {
            ...at(-0.106 + 0.15 * k, 0.055),
            ...ivory,
            round: true,
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.566 - 0.121 * k, 0.599 - 0.121 * k, 0.278 - 0.139 * k, 0.035, {
            ...at(-0.035 + 0.081 * k, 0.05),
            ...metal,
          })
      if (!simple) part(0.745, 0.793, 0.285, 0.29, { ...at(0.209, -0.031), ...amber, round: true })
      if (!simple) part(0.927, 0.974, 0.278, 0.282, { ...at(0.209, -0.031), ...rail })
      if (!simple) part(0, 0.206, 0.203, 0.19, { ...at(-0.267, -0.142), ...stone, round: true })
      return
    }

    case 'CCL': {
      part(0, 0.815, 0.35, 0.542, { ...at(-0.148, -0.067), ...clear })
      part(0, 1, 0.221, 0.291, { ...at(0.194, -0.127), ...lattice })
      for (const n of signs)
        part(0.26, 0.413, 0.378, 0.084, { ...at(0.198, 0.065 + 0.148 * n), ...glass })
      if (!simple)
        for (const n of signs)
          part(0.81, 0.9, 0.412, 0.263, {
            ...at(-0.117, -0.041 + 0.14 * n),
            ...ivory,
            yaw: 0.016 * n,
            profile: flare(0.528),
          })
      if (!simple)
        for (const n of signs)
          part(0, 0.281, 0.054, 0.061, { ...at(0.252, 0.066 + 0.148 * n), ...metal })
      if (!simple) part(0, 0.046, 0.331, 0.353, { ...at(0.233, 0.112), ...pool, exposedTop: true })
      if (!simple) part(0, 0.208, 0.271, 0.173, { ...at(-0.204, 0.214), ...stone })
      if (!simple) part(0.713, 0.756, 0.251, 0.071, { ...at(0.011, -0.141), ...metal })
      return
    }
    default:
      plan satisfies never
  }
}
