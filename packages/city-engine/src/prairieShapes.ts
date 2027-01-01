import type { PrairieStudiesPlan } from './prairieSites'
import type { SiteParts } from './siteParts'
export function prairieShape(plan: PrairieStudiesPlan, model: SiteParts) {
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
    case '6802.HK': {
      part(0, 0.601, 0.273, 0.266, { ...at(-0.082, -0.077), ...{ ...glass, skin: 6 } })
      part(0.563, 0.933, 0.266, 0.264, { ...at(-0.076, -0.071), ...metal, round: true })
      part(0.871, 1, 0.237, 0.234, {
        ...at(-0.076, -0.071),
        ...ivory,
        round: true,
        profile: taper(0.681),
      })
      part(0.697, 0.813, 0.275, 0.273, { ...at(-0.078, -0.069), ...blue, round: true })
      part(0, 0.361, 0.183, 0.196, { ...at(0.155, 0.093), ...sand })
      if (!simple) part(0, 0.511, 0.084, 0.113, { ...at(0.205, 0.141), ...stone })
      if (!simple)
        part(0.654, 0.692, 0.289, 0.291, {
          ...at(-0.071, -0.064),
          ...metal,
          round: true,
          ring: true,
        })
      if (!simple) part(0.704, 0.804, 0.076, 0.049, { ...at(-0.078, 0.058), ...pool })
      if (!simple) part(0, 0.179, 0.263, 0.181, { ...at(0.155, -0.022), ...metal })
      return
    }

    case '2610.HK': {
      part(0, 1, 0.211, 0.224, { ...at(-0.038, -0.059), ...ivory, round: true })
      part(0, 0.689, 0.173, 0.179, { ...at(0.176, -0.111), ...red })
      part(0.581, 0.659, 0.246, 0.099, { ...at(0.081, -0.068), ...{ ...metal, skin: s.truss } })
      for (const n of signs)
        part(0, 0.207, 0.173, 0.159, { ...at(-0.141 + 0.114 * n, 0.137), ...stone, round: true })
      if (!simple)
        for (const n of signs)
          part(0.185, 0.237, 0.192, 0.183, {
            ...at(-0.141 + 0.114 * n, 0.135),
            ...metal,
            round: true,
            ring: true,
          })
      if (!simple) part(0.147, 0.273, 0.071, 0.227, { ...at(-0.23, 0.041), ...metal })
      if (!simple)
        part(0.722, 0.786, 0.237, 0.235, {
          ...at(-0.046, -0.044),
          ...metal,
          round: true,
          ring: true,
        })
      if (!simple) part(0, 0.261, 0.17, 0.196, { ...at(0.161, 0.003), ...sand })
      if (!simple)
        part(0.217, 0.342, 0.242, 0.074, { ...at(0.097, -0.019), ...{ ...metal, skin: s.truss } })
      return
    }

    case '2627.HK': {
      part(0, 1, 0.189, 0.212, { ...at(-0.057, -0.103), ...ivory })
      part(0, 0.704, 0.217, 0.177, { ...at(0.121, -0.076), ...{ ...blue, skin: s.cooler } })
      part(0, 0.334, 0.161, 0.164, { ...at(-0.099, 0.043), ...blue })
      part(0, 0.235, 0.177, 0.191, { ...at(0.083, 0.114), ...metal })
      part(0.471, 0.657, 0.367, 0.153, { ...at(-0.046, 0.042), ...clear })
      if (!simple) part(0.21, 0.379, 0.149, 0.161, { ...at(0.067, 0.154), ...ivory })
      if (!simple) part(0, 0.174, 0.186, 0.182, { ...at(-0.141, 0.158), ...ivory })
      if (!simple) part(0.167, 0.263, 0.147, 0.151, { ...at(-0.118, 0.138), ...pool })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.772 + 0.077 * k, 0.809 + 0.077 * k, 0.054, 0.088, { ...at(-0.06, 0.006), ...blue })
      if (!simple) part(0.497, 0.638, 0.128, 0.212, { ...at(0.141, 0.006), ...glass })
      return
    }

    case '1578.HK': {
      part(0, 1, 0.303, 0.158, { ...at(-0.111, -0.086), ...glass, yaw: 0.152 })
      part(0, 0.818, 0.138, 0.32, { ...at(0.13, 0.029), ...blue, yaw: -0.205 })
      part(0, 0.325, 0.387, 0.167, { ...at(-0.021, 0.09), ...clear })
      part(0.327, 0.449, 0.204, 0.169, { ...at(0.107, 0.095), ...ivory, yaw: -0.221 })
      if (!simple) part(0.44, 0.713, 0.123, 0.169, { ...at(0.092, -0.012), ...ivory })
      if (!simple) part(0.639, 0.749, 0.361, 0.12, { ...at(0.033, -0.018), ...ivory, yaw: 0.183 })
      if (!simple) part(0.67, 0.968, 0.075, 0.141, { ...at(-0.164, -0.043), ...metal })
      if (!simple) part(0.883, 0.963, 0.291, 0.177, { ...at(-0.117, -0.092), ...ivory, yaw: 0.149 })
      if (!simple) part(0.237, 0.304, 0.308, 0.231, { ...at(-0.098, 0.124), ...metal })
      return
    }

    case '0805.HK': {
      part(0, 1, 0.228, 0.178, { ...at(-0.064, -0.096), ...{ ...metal, skin: s.truss } })
      part(0.193, 0.594, 0.517, 0.226, { ...at(0.002, 0.066), ...ivory })
      part(0.52, 0.748, 0.339, 0.236, { ...at(-0.099, 0.052), ...clear })
      for (const n of signs)
        part(0, 0.259, 0.117, 0.122, { ...at(0.148 * n, 0.134), ...blue, round: true })
      part(0.481, 0.562, 0.453, 0.146, { ...at(0.028, 0.146), ...sand })
      if (!simple)
        for (const n of signs)
          part(0.299, 0.429, 0.119, 0.047, { ...at(0.119 * n, 0.18), ...glass })
      if (!simple) part(0.574, 0.601, 0.189, 0.229, { ...at(0.093, 0.056), ...metal })
      if (!simple) part(0.692, 0.81, 0.24, 0.16, { ...at(-0.054, -0.057), ...ivory })
      if (!simple) part(0.16, 0.239, 0.203, 0.203, { ...at(0.177, 0.105), ...metal })
      return
    }

    case '6855.HK': {
      part(0, 1, 0.302, 0.201, { ...at(-0.084, -0.102), ...clear })
      part(0, 0.769, 0.143, 0.224, { ...at(0.14, -0.023), ...glass })
      part(0, 0.236, 0.493, 0.233, { ...at(-0.014, 0.081), ...metal })
      part(0.853, 0.984, 0.331, 0.214, { ...at(-0.066, -0.077), ...{ ...blue, skin: s.cooler } })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.219, 0.549 + 0.091 * k, 0.089, 0.09, {
            ...at(0.142 * k - 0.011, 0.113),
            ...ivory,
            round: true,
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.478 + 0.091 * k, 0.57 + 0.091 * k, 0.102, 0.104, {
            ...at(0.142 * k - 0.012, 0.113),
            ...blue,
            round: true,
            ring: true,
          })
      if (!simple) part(0.551, 0.669, 0.289, 0.048, { ...at(-0.036, 0.013), ...metal })
      if (!simple) part(0.179, 0.267, 0.284, 0.196, { ...at(0.092, 0.078), ...pool })
      return
    }

    case '3306.HK': {
      part(0, 0.811, 0.174, 0.197, {
        ...at(-0.19, -0.021),
        ...sand,
        yaw: -0.311,
        profile: taper(0.54),
      })
      part(0, 1, 0.19, 0.238, {
        ...at(-0.058, -0.064),
        ...clear,
        yaw: 0.323,
        profile: taper(0.659),
      })
      part(0, 0.914, 0.165, 0.23, {
        ...at(0.094, -0.022),
        ...stone,
        yaw: -0.358,
        profile: taper(0.569),
      })
      part(0, 0.719, 0.144, 0.248, {
        ...at(0.208, 0.028),
        ...ivory,
        yaw: 0.287,
        profile: taper(0.432),
      })
      part(0.471, 0.546, 0.482, 0.168, { ...at(0.026, 0.064), ...blue, yaw: -0.123 })
      part(0, 0.239, 0.323, 0.116, { ...at(-0.006, 0.139), ...glass })
      if (!simple) part(0.492, 0.56, 0.077, 0.224, { ...at(0.127, 0.076), ...amber })
      if (!simple) part(0.205, 0.292, 0.371, 0.138, { ...at(-0.006, 0.163), ...sand })
      if (!simple) part(0.568, 0.694, 0.144, 0.093, { ...at(-0.146, 0.062), ...metal })
      return
    }

    case '2637.HK': {
      part(0, 0.923, 0.319, 0.128, { ...at(-0.083, -0.128), ...ivory })
      part(0, 1, 0.105, 0.178, { ...at(0.102, -0.088), ...clear, yaw: -0.146 })
      part(0, 0.183, 0.417, 0.269, { ...at(0.002, 0.068), ...metal })
      part(0.774, 0.998, 0.163, 0.081, { ...at(-0.185, -0.143), ...sand, yaw: 0.228 })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0.166, 0.273, 0.099, 0.101, {
              ...at(0.126 * k, 0.071 + 0.063 * n),
              ...ivory,
              round: true,
              profile: taper(0.649),
            })
      if (!simple) part(0.861, 0.999, 0.184, 0.086, { ...at(0.016, -0.146), ...metal, yaw: -0.422 })
      if (!simple) part(0.672, 0.798, 0.141, 0.139, { ...at(0.119, -0.022), ...blue })
      if (!simple) part(0.461, 0.563, 0.247, 0.111, { ...at(-0.054, -0.041), ...pool })
      return
    }

    case '6682.HK': {
      part(0, 0.213, 0.469, 0.239, { ...at(-0.013, -0.061), ...{ ...stone, skin: s.rack } })
      for (const k of [-1, 0, 1])
        part(0.101, 0.544, 0.113, 0.143, { ...at(0.163 * k, 0.028), ...glass })
      part(0.467, 0.65, 0.418, 0.121, { ...at(-0.007, -0.052), ...{ ...metal, skin: s.truss } })
      part(0.546, 1, 0.151, 0.178, { ...at(-0.012, -0.018), ...{ ...glass, skin: 6 } })
      if (!simple)
        for (const n of signs)
          part(0.582, 0.855, 0.138, 0.132, { ...at(0.142 * n, -0.046), ...clear })
      if (!simple)
        for (const n of signs)
          part(0.791, 0.852, 0.238, 0.079, { ...at(0.066 * n, -0.005), ...metal, yaw: 0.461 * n })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.297, 0.398, 0.161, 0.17, { ...at(0.154 * k, 0.022), ...blue })
      if (!simple) part(0.178, 0.248, 0.324, 0.137, { ...at(-0.101, 0.067), ...stone })
      return
    }

    case '9911.HK': {
      part(0, 1, 0.146, 0.17, { ...at(0, -0.067), ...lattice })
      part(0.441, 0.718, 0.209, 0.217, { ...at(-0.182, -0.012), ...clear, round: true })
      part(0.271, 0.496, 0.192, 0.208, { ...at(0.189, 0.058), ...glass, round: true })
      part(0.514, 0.58, 0.261, 0.087, { ...at(-0.091, -0.032), ...metal, yaw: -0.289 })
      part(0.33, 0.406, 0.273, 0.094, { ...at(0.105, 0.011), ...metal, yaw: -0.437 })
      part(0.757, 0.959, 0.227, 0.222, { ...at(0.019, 0.035), ...amber, round: true })
      if (!simple)
        part(0.638, 0.691, 0.217, 0.229, {
          ...at(-0.184, -0.015),
          ...metal,
          round: true,
          ring: true,
        })
      if (!simple)
        part(0.412, 0.48, 0.201, 0.209, { ...at(0.189, 0.059), ...ivory, round: true, ring: true })
      if (!simple) part(0, 0.171, 0.28, 0.269, { ...at(0.003, -0.053), ...stone })
      return
    }

    case '1060.HK': {
      for (const n of signs)
        part(0, 1, 0.086, 0.123, { ...at(0.213 * n, -0.127), ...{ ...metal, skin: s.truss } })
      part(0.794, 0.889, 0.537, 0.139, { ...at(0.006, -0.118), ...metal })
      part(0.087, 0.733, 0.384, 0.111, { ...at(0.006, -0.106), ...blue })
      part(0, 0.145, 0.567, 0.189, { ...at(0, 0.001), ...sand })
      if (!simple)
        for (const n of signs) part(0.126, 0.805, 0.079, 0.146, { ...at(0.179 * n, -0.06), ...red })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.191 + 0.064 * k, 0.448 + 0.041 * k, 0.085, {
            ...at(0.001, 0.172 + 0.064 * k),
            ...stone,
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.702, 0.84, 0.067, 0.069, { ...at(0.138 * k, -0.039), ...amber })
      if (!simple) part(0.207, 0.597, 0.231, 0.085, { ...at(0, -0.036), ...glass })
      return
    }

    case '2866.HK': {
      part(0, 1, 0.088, 0.15, { ...at(-0.189, -0.106), ...{ ...metal, skin: s.truss } })
      part(0.789, 0.904, 0.506, 0.104, { ...at(-0.029, -0.061), ...metal, yaw: -0.179 })
      part(0.554, 0.821, 0.052, 0.063, { ...at(0.165, -0.026), ...metal })
      part(0.455, 0.616, 0.211, 0.121, { ...at(0.146, 0.026), ...blue })
      part(0, 0.277, 0.391, 0.174, { ...at(-0.037, 0.116), ...red })
      if (!simple) part(0.257, 0.409, 0.391, 0.153, { ...at(0.012, 0.092), ...stone })
      if (!simple)
        part(0.39, 0.52, 0.251, 0.177, { ...at(-0.07, 0.076), ...{ ...stone, skin: s.rack } })
      if (!simple) part(0.618, 0.803, 0.248, 0.129, { ...at(-0.063, -0.107), ...clear })
      if (!simple) part(0, 0.214, 0.211, 0.168, { ...at(-0.059, -0.092), ...blue })
      if (!simple) part(0, 0.135, 0.216, 0.121, { ...at(0.147, 0.214), ...sand })
      return
    }

    case '0565.HK': {
      part(0, 0.457, 0.159, 0.383, { ...at(-0.167, -0.06), ...{ ...stone, skin: s.rack } })
      part(0, 0.347, 0.15, 0.388, { ...at(0.171, -0.06), ...sand })
      part(0.363, 0.778, 0.21, 0.374, { ...at(-0.111, -0.039), ...clear, yaw: -0.076 })
      part(0.287, 0.995, 0.211, 0.326, { ...at(0.124, 0.013), ...glass, yaw: 0.086 })
      part(0.727, 0.826, 0.324, 0.089, { ...at(-0.002, -0.05), ...metal })
      part(0.917, 1, 0.242, 0.311, { ...at(0.128, 0.018), ...metal, yaw: 0.082 })
      if (!simple) part(0.606, 0.707, 0.244, 0.091, { ...at(-0.105, 0.114), ...amber })
      if (!simple) part(0.706, 0.769, 0.057, 0.241, { ...at(0.026, 0.055), ...amber })
      if (!simple)
        part(0.674, 0.793, 0.229, 0.391, {
          ...at(-0.109, -0.037),
          ...{ ...metal, skin: s.truss },
          yaw: -0.075,
        })
      if (!simple) part(0, 0.097, 0.467, 0.136, { ...at(-0.011, 0.171), ...stone })
      return
    }

    case '0506.HK': {
      part(0, 1, 0.131, 0.163, { ...at(-0.187, -0.095), ...lattice })
      part(0.734, 0.852, 0.454, 0.124, { ...at(-0.009, -0.057), ...metal })
      part(0, 0.221, 0.456, 0.186, { ...at(0.011, 0.051), ...{ ...blue, skin: s.cooler } })
      for (const n of signs)
        part(0.177, 0.566, 0.139, 0.138, { ...at(0.011 + 0.115 * n, 0.057), ...clear, round: true })
      if (!simple)
        for (const n of signs)
          part(0.49, 0.636, 0.148, 0.147, {
            ...at(0.011 + 0.115 * n, 0.057),
            ...clear,
            round: true,
            profile: taper(0.423),
          })
      if (!simple)
        for (const n of signs)
          part(0.606, 0.686, 0.077, 0.076, { ...at(0.011 + 0.115 * n, 0.056), ...red, round: true })
      if (!simple)
        for (const n of signs)
          part(0.649, 0.789, 0.082, 0.135, { ...at(0.012 + 0.115 * n, 0.031), ...metal })
      if (!simple) part(0, 0.139, 0.233, 0.169, { ...at(0.162, 0.146), ...sand })
      if (!simple) part(0.667, 0.751, 0.24, 0.186, { ...at(-0.074, -0.079), ...clear })
      return
    }

    case '0123.HK': {
      part(0, 1, 0.174, 0.263, { ...at(-0.171, -0.046), ...glass, yaw: 0.241 })
      part(0, 0.784, 0.227, 0.261, { ...at(0.14, -0.059), ...ivory, yaw: -0.187 })
      part(0, 0.262, 0.494, 0.131, { ...at(-0.004, 0.089), ...clear })
      part(0.228, 0.317, 0.493, 0.16, { ...at(0.014, 0.091), ...planted })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.56 + 0.142 * k, 0.606 + 0.143 * k, 0.16, 0.184, { ...at(-0.111, 0.028), ...metal })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.53 + 0.108 * k, 0.586 + 0.108 * k, 0.179, 0.128, { ...at(0.112, 0.057), ...clear })
      if (!simple) part(0, 0.095, 0.281, 0.141, { ...at(-0.067, 0.16), ...planted })
      if (!simple) part(0, 0.067, 0.437, 0.053, { ...at(0.063, 0.23), ...pool })
      return
    }

    case '2669.HK': {
      part(0, 1, 0.171, 0.262, { ...at(-0.178, -0.052), ...stone })
      part(0, 0.79, 0.176, 0.255, { ...at(0.16, -0.062), ...clear })
      part(0, 0.444, 0.149, 0.147, { ...at(0.009, 0.066), ...ivory })
      part(0.521, 0.592, 0.297, 0.073, { ...at(0.003, -0.073), ...glass })
      part(0, 0.093, 0.409, 0.157, { ...at(-0.001, 0.144), ...planted })
      if (!simple)
        for (const n of signs)
          part(0.307, 0.402, 0.218, 0.064, { ...at(0.093 * n, 0.025), ...metal, yaw: 0.481 * n })
      if (!simple) part(0.213, 0.293, 0.072, 0.144, { ...at(-0.003, 0.154), ...sand })
      if (!simple) part(0, 0.262, 0.133, 0.087, { ...at(0.001, 0.202), ...metal })
      if (!simple) part(0.641, 0.702, 0.198, 0.216, { ...at(-0.167, -0.011), ...clear })
      if (!simple) part(0.616, 0.673, 0.192, 0.248, { ...at(0.157, -0.036), ...rail })
      return
    }

    case '1083.HK': {
      part(0, 1, 0.211, 0.208, {
        ...at(0.146, -0.061),
        ...metal,
        round: true,
        profile: taper(0.734),
      })
      part(0, 0.481, 0.244, 0.166, { ...at(-0.123, -0.107), ...lattice })
      part(0, 0.303, 0.323, 0.168, { ...at(-0.109, 0.119), ...stone })
      part(0.443, 0.547, 0.289, 0.221, { ...at(-0.128, -0.099), ...glass, yaw: 0.113 })
      part(0.244, 0.369, 0.354, 0.209, { ...at(-0.096, 0.131), ...blue, yaw: -0.162 })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.544 + 0.175 * k, 0.603 + 0.175 * k, 0.218 - 0.019 * k, 0.212 - 0.017 * k, {
            ...at(0.146, -0.059),
            ...ivory,
            round: true,
            ring: true,
          })
      if (!simple) part(0.122, 0.201, 0.306, 0.054, { ...at(0.111, 0.131), ...metal })
      if (!simple) part(0.121, 0.196, 0.065, 0.183, { ...at(0.164, 0.078), ...metal })
      if (!simple) part(0.274, 0.364, 0.068, 0.171, { ...at(-0.104, 0.124), ...glass })
      return
    }

    case '3339.HK': {
      part(0, 0.219, 0.467, 0.21, { ...at(-0.058, 0.019), ...blue })
      part(0.166, 0.533, 0.185, 0.24, { ...at(-0.152, 0.017), ...clear })
      part(0.396, 1, 0.106, 0.143, { ...at(-0.057, -0.023), ...amber })
      part(0.821, 0.917, 0.321, 0.104, { ...at(0.086, -0.026), ...amber })
      part(0.354, 0.865, 0.091, 0.115, { ...at(0.178, 0.036), ...sand })
      part(0.219, 0.443, 0.137, 0.181, { ...at(0.21, 0.113), ...stone })
      if (!simple) part(0.168, 0.438, 0.187, 0.193, { ...at(-0.014, 0.003), ...amber })
      if (!simple) part(0.497, 0.554, 0.183, 0.181, { ...at(-0.197, -0.074), ...metal })
      if (!simple)
        for (const n of signs)
          part(0.053, 0.177, 0.451, 0.096, {
            ...at(-0.037, 0.098 * n),
            ...{ ...blue, skin: s.cooler },
          })
      if (!simple) part(0.182, 0.243, 0.217, 0.093, { ...at(0.153, 0.19), ...metal })
      return
    }

    case '1033.HK': {
      part(0, 1, 0.147, 0.151, { ...at(0.077, -0.085), ...{ ...metal, skin: s.truss } })
      part(0, 0.61, 0.206, 0.206, { ...at(-0.132, 0.052), ...metal, round: true })
      part(0.819, 0.907, 0.358, 0.107, { ...at(0.063, -0.049), ...lattice })
      part(0.363, 0.836, 0.026, 0.035, { ...at(0.212, -0.01), ...metal })
      part(0.159, 0.441, 0.069, 0.077, { ...at(0.214, 0.022), ...blue })
      part(0, 0.201, 0.324, 0.245, { ...at(-0.037, 0.069), ...stone })
      if (!simple)
        part(0.486, 0.553, 0.247, 0.247, { ...at(-0.13, 0.055), ...metal, round: true, ring: true })
      if (!simple)
        part(0.166, 0.234, 0.226, 0.23, { ...at(-0.126, 0.05), ...sand, round: true, ring: true })
      if (!simple) part(0.128, 0.246, 0.362, 0.073, { ...at(0.013, 0.119), ...stone })
      if (!simple) part(0.506, 0.857, 0.035, 0.18, { ...at(-0.076, -0.016), ...metal })
      return
    }

    case '0590.HK': {
      part(0, 0.227, 0.407, 0.331, { ...at(-0.024, 0.039), ...blue })
      part(0.197, 0.469, 0.302, 0.297, { ...at(-0.091, 0.024), ...amber, round: true, ring: true })
      part(0.407, 0.689, 0.298, 0.299, { ...at(0.04, -0.016), ...amber, round: true, ring: true })
      part(0.641, 0.856, 0.241, 0.235, { ...at(0.031, -0.02), ...clear, profile: flare(0.411) })
      part(0.842, 1, 0.242, 0.237, { ...at(0.032, -0.019), ...clear, profile: taper(0.583) })
      if (!simple)
        for (const n of signs)
          part(0.596, 0.872, 0.038, 0.099, { ...at(0.038 + 0.113 * n, -0.018), ...amber })
      if (!simple)
        for (const n of signs)
          part(0.557, 0.853, 0.067, 0.047, { ...at(0.021, -0.015 + 0.113 * n), ...amber })
      if (!simple) part(0.156, 0.211, 0.428, 0.382, { ...at(-0.025, 0.04), ...metal })
      return
    }

    case '0697.HK': {
      part(0, 1, 0.123, 0.174, { ...at(-0.199, -0.038), ...lattice })
      part(0, 0.633, 0.13, 0.131, { ...at(0.116, -0.121), ...metal })
      for (const k of [-1, 0, 1])
        part(0.349 + 0.194 * k, 0.414 + 0.196 * k, 0.458, 0.303, {
          ...at(-0.016, 0.012),
          ...stone,
          yaw: 0.112 * k,
        })
      part(0.716, 0.918, 0.196, 0.093, { ...at(-0.193, -0.027), ...blue })
      if (!simple)
        for (const n of signs)
          part(0.084, 0.603, 0.043, 0.078, { ...at(0.139 * n, 0.073), ...metal })
      if (!simple) part(0, 0.188, 0.143, 0.159, { ...at(0.046, 0.134), ...clear })
      if (!simple) part(0.133, 0.201, 0.159, 0.149, { ...at(0.051, 0.153), ...ivory })
      if (!simple) part(0.351, 0.414, 0.321, 0.129, { ...at(0.12, -0.013), ...metal, yaw: 0.177 })
      if (!simple) part(0.516, 0.591, 0.236, 0.124, { ...at(-0.117, 0.032), ...metal, yaw: -0.198 })
      if (!simple) part(0, 0.061, 0.491, 0.119, { ...at(0.014, 0.143), ...stone })
      return
    }

    case '2038.HK': {
      part(0, 1, 0.326, 0.101, { ...at(-0.051, -0.119), ...clear })
      part(0, 0.826, 0.321, 0.089, { panel: 'frontFin', ...at(0.046, 0.058), ...stone })
      part(0, 0.523, 0.17, 0.149, { ...at(-0.034, -0.016), ...blue })
      part(0.713, 0.917, 0.25, 0.169, { ...at(-0.068, -0.071), ...ivory })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.791, 0.919, 0.062, 0.069, {
            ...at(-0.042 + 0.083 * k, 0.027),
            ...glass,
            round: true,
          })
      if (!simple)
        part(0.061, 0.507, 0.274, 0.128, { ...at(-0.046, -0.049), ...{ ...glass, skin: 6 } })
      if (!simple) part(0.81, 0.859, 0.345, 0.106, { ...at(0.039, 0.054), ...metal })
      if (!simple) part(0.079, 0.664, 0.051, 0.091, { ...at(-0.129, 0.085), ...metal })
      return
    }

    case '8279.HK': {
      part(0, 1, 0.344, 0.076, { ...at(-0.044, -0.112), ...blue, yaw: -0.176 })
      for (const n of signs) part(0, 0.351, 0.127, 0.253, { ...at(0.177 * n, 0.081), ...metal })
      for (const n of signs) part(0.174, 0.275, 0.107, 0.082, { ...at(0.121 * n, 0.094), ...clear })
      part(0.303, 0.458, 0.139, 0.142, { ...at(0.149, 0.011), ...pool })
      if (!simple)
        part(0.614, 0.839, 0.129, 0.112, { ...at(-0.089, -0.084), ...amber, yaw: -0.175 })
      if (!simple) part(0.347, 0.432, 0.327, 0.118, { ...at(-0.014, -0.088), ...red, yaw: -0.174 })
      if (!simple) part(0.371, 0.429, 0.079, 0.159, { ...at(0.141, 0.069), ...planted })
      if (!simple)
        part(0.234, 0.387, 0.133, 0.136, { ...at(-0.191, 0.016), ...{ ...blue, skin: s.cooler } })
      if (!simple) part(0, 0.067, 0.548, 0.197, { ...at(-0.01, 0.016), ...sand })
      return
    }

    case '0336.HK': {
      part(0, 1, 0.419, 0.104, { ...at(-0.042, -0.145), ...sand })
      part(0, 0.329, 0.153, 0.172, { ...at(-0.169, 0.092), ...clear, round: true })
      part(0, 0.413, 0.123, 0.144, { ...at(0.023, 0.134), ...blue, round: true })
      part(0, 0.566, 0.159, 0.158, { ...at(0.194, 0.068), ...glass, round: true })
      if (!simple) part(0.316, 0.517, 0.054, 0.063, { ...at(-0.166, 0.086), ...metal, round: true })
      if (!simple) part(0.361, 0.573, 0.068, 0.074, { ...at(0.021, 0.132), ...ivory, round: true })
      if (!simple) part(0.52, 0.64, 0.084, 0.074, { ...at(0.193, 0.068), ...amber, round: true })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.382, 0.784 + 0.09 * k, 0.045, 0.079, {
            ...at(-0.054 + 0.107 * k, -0.084),
            ...ivory,
            yaw: -0.077 * k,
          })
      if (!simple) part(0.448, 0.541, 0.364, 0.07, { ...at(-0.034, -0.061), ...metal })
      return
    }

    case '1117.HK': {
      part(0, 0.702, 0.178, 0.341, { ...at(-0.164, -0.029), ...sand })
      part(0.63, 1, 0.225, 0.394, { ...at(-0.164, -0.031), ...red, profile: taper(0.149, 0.939) })
      part(0, 0.572, 0.179, 0.271, { ...at(0.021, -0.092), ...ivory, profile: taper(0.297, 0.838) })
      part(0, 0.787, 0.141, 0.142, { ...at(0.193, -0.093), ...metal, round: true })
      part(0, 0.43, 0.17, 0.165, { ...at(0.127, 0.124), ...ivory, round: true })
      part(0, 0.097, 0.446, 0.182, { ...at(-0.054, 0.126), ...planted })
      if (!simple) part(0.326, 0.381, 0.063, 0.294, { ...at(0.181, 0.024), ...metal })
      if (!simple)
        part(0.667, 0.732, 0.153, 0.154, {
          ...at(0.195, -0.095),
          ...metal,
          round: true,
          ring: true,
        })
      if (!simple)
        part(0.339, 0.394, 0.184, 0.184, { ...at(0.122, 0.129), ...blue, round: true, ring: true })
      if (!simple)
        part(0.411, 0.597, 0.153, 0.254, {
          ...at(0.021, -0.092),
          ...red,
          profile: taper(0.168, 0.981),
        })
      if (!simple) part(0.066, 0.486, 0.137, 0.127, { ...at(-0.166, 0.122), ...blue })
      return
    }
    default:
      plan satisfies never
  }
}
