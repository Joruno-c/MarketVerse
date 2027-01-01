import type { CanopyStudiesPlan } from './canopySites'
import type { SiteParts } from './siteParts'
export function canopyShape(plan: CanopyStudiesPlan, model: SiteParts) {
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
    case '9880.HK': {
      part(0, 0.879, 0.273, 0.284, {
        ...at(-0.018, -0.055),
        ...lattice,
        profile: taper(0.822, 0.888),
      })
      for (const n of signs)
        part(0.492, 0.708, 0.154, 0.217, {
          ...at(n * 0.191 - 0.019, -0.036),
          ...ivory,
          yaw: -0.13 * n,
        })
      part(0.782, 1, 0.315, 0.288, { ...at(-0.017, -0.064), ...ivory, profile: taper(0.784) })
      part(0.814, 0.978, 0.32, 0.155, { ...at(-0.017, 0.071), ...stone })
      if (!simple)
        for (const n of signs)
          part(0.866, 0.918, 0.048, 0.039, { ...at(n * 0.071 - 0.016, 0.152), ...pool })
      if (!simple)
        for (const n of signs)
          part(0.319, 0.538, 0.093, 0.144, { ...at(n * 0.214 - 0.018, -0.058), ...glass })
      if (!simple) part(0, 0.173, 0.394, 0.381, { ...at(-0.022, 0.034), ...ivory })
      if (!simple) part(0.562, 0.693, 0.117, 0.089, { ...at(-0.02, 0.127), ...clear })
      return
    }

    case '9696.HK': {
      part(0, 1, 0.259, 0.322, {
        ...at(-0.185, -0.109),
        ...glass,
        yaw: 0.19,
        profile: taper(0.407, 0.837),
      })
      part(0, 0.864, 0.249, 0.291, {
        ...at(0.052, -0.159),
        ...clear,
        yaw: -0.1,
        profile: taper(0.767, 0.454),
      })
      part(0, 0.731, 0.214, 0.344, {
        ...at(0.227, 0.073),
        ...lattice,
        yaw: 0.33,
        profile: taper(0.55),
      })
      part(0, 0.46, 0.291, 0.174, { ...at(-0.084, 0.139), ...ivory, yaw: -0.18 })
      part(0.024, 0.654, 0.206, 0.166, { ...at(0.02, 0.011), ...clear, round: true })
      part(0, 0.049, 0.428, 0.145, { ...at(0, 0.278), ...pool, round: true, exposedTop: true })
      if (!simple)
        for (const n of signs)
          part(0.334, 0.408, 0.311, 0.091, { ...at(n * 0.13, -0.04), ...metal, yaw: -0.124 * n })
      if (!simple) part(0.457, 0.553, 0.11, 0.115, { ...at(-0.109, 0.095), ...planted })
      return
    }

    case '6880.HK': {
      part(0, 0.773, 0.382, 0.31, { ...at(0, -0.028), ...glass })
      part(0.721, 0.895, 0.435, 0.436, { ...at(0, -0.021), ...stone, round: true })
      part(0.853, 1, 0.266, 0.271, {
        ...at(0, -0.021),
        ...ivory,
        round: true,
        profile: taper(0.776),
      })
      for (const n of signs)
        part(0, 0.124, 0.115, 0.49, { ...at(0.141 * n, 0.175), ...stone, yaw: -0.31 * n })
      if (!simple)
        part(0.796, 0.823, 0.451, 0.452, { ...at(0, -0.021), ...pool, round: true, ring: true })
      if (!simple)
        for (const n of signs)
          part(0.122, 0.14, 0.018, 0.458, { ...at(0.146 * n, 0.182), ...ivory, yaw: -0.31 * n })
      if (!simple) part(0.557, 0.599, 0.492, 0.249, { ...at(0, 0.051), ...clear })
      if (!simple) part(0.959, 0.988, 0.216, 0.215, { ...at(0, -0.021), ...blue, round: true })
      return
    }

    case '1530.HK': {
      part(0, 0.662, 0.228, 0.244, {
        ...at(-0.231, -0.079),
        ...ivory,
        round: true,
        profile: taper(0.831),
      })
      part(0, 1, 0.141, 0.163, { ...at(-0.026, -0.116), ...lattice, round: true, cap: s.vent })
      part(0, 0.499, 0.304, 0.403, { ...at(0.182, 0.038), ...clear, cap: s.clinic })
      part(0.458, 0.507, 0.476, 0.08, { ...at(-0.072, -0.098), ...metal })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.62 + 0.135 * k, 0.675 + 0.135 * k, 0.179, 0.196, {
            ...at(-0.027, -0.112),
            ...blue,
            round: true,
            ring: true,
          })
      if (!simple)
        part(0.386, 0.422, 0.249, 0.263, {
          ...at(-0.235, -0.081),
          ...pool,
          round: true,
          ring: true,
        })
      if (!simple)
        for (const n of signs)
          part(0, 0.344, 0.137, 0.112, { ...at(0.175 + 0.083 * n, 0.211), ...ivory })
      if (!simple) part(0.445, 0.498, 0.291, 0.464, { ...at(0.163, 0.051), ...ivory })
      return
    }

    case '0522.HK': {
      for (const n of signs) part(0.062, 1, 0.104, 0.127, { ...at(n * 0.257, -0.007), ...stone })
      part(0.816, 0.944, 0.696, 0.162, { ...at(0, 0.02), ...ivory })
      part(0.416, 0.849, 0.119, 0.124, { ...at(0.093, 0.016), ...lattice })
      part(0, 0.196, 0.538, 0.511, { ...at(0, 0.06), ...metal })
      part(0.167, 0.234, 0.358, 0.354, { ...at(0.036, 0.054), ...planted })
      if (!simple)
        for (const n of signs)
          part(0.211, 0.271, 0.149, 0.491, { ...at(n * 0.251, 0.049), ...metal })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.223, 0.279, 0.069, 0.068, { ...at(k * 0.091, 0.167), ...amber })
      if (!simple) part(0.263, 0.459, 0.051, 0.056, { ...at(0.095, 0.016), ...blue })
      if (!simple) part(0.896, 0.948, 0.721, 0.033, { ...at(0, 0.029), ...red })
      return
    }

    case '2282.HK': {
      part(0, 0.509, 0.343, 0.34, { ...at(-0.171, -0.126), ...amber, yaw: -0.113 })
      part(0.49, 0.756, 0.431, 0.233, { ...at(-0.104, -0.18), ...glass, yaw: 0.218 })
      part(0.745, 1, 0.318, 0.305, { ...at(-0.132, -0.149), ...sand, yaw: -0.146 })
      part(0, 0.688, 0.272, 0.369, { ...at(0.178, -0.05), ...amber, yaw: 0.178 })
      part(0.04, 0.517, 0.585, 0.397, {
        ...at(-0.018, 0.114),
        ...clear,
        round: true,
        profile: taper(0.736, 0.616),
      })
      if (!simple)
        part(0.505, 0.56, 0.412, 0.247, { ...at(-0.017, 0.123), ...clear, round: true, ring: true })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.325, 0.51 - 0.065 * Math.abs(k), 0.022, 0.341, {
            ...at(k * 0.147, 0.116),
            ...metal,
          })
      if (!simple)
        for (const n of signs)
          part(0.746 + 0.111 * (n + 1), 0.77 + 0.111 * (n + 1), 0.357, 0.329, {
            ...at(n * 0.026 - 0.124, -0.169),
            ...amber,
            yaw: -0.146,
          })
      if (!simple) part(0.61, 0.69, 0.247, 0.265, { ...at(0.214, 0.04), ...glass, yaw: 0.324 })
      return
    }

    case '0656.HK': {
      part(0, 1, 0.447, 0.171, { ...at(-0.098, -0.181), ...glass, cap: s.edge })
      part(0, 0.627, 0.511, 0.419, { ...at(0, 0.048), ...clear })
      part(0.584, 0.686, 0.593, 0.486, { ...at(0, 0.056), ...sand })
      part(0.023, 0.09, 0.642, 0.514, { ...at(0, 0.042), ...stone })
      if (!simple)
        for (let i = 0; i < 10; i++)
          part(0.221 + 0.127 * Math.cos(i * 0.59), 0.623, 0.029, 0.036, {
            ...at(-0.255 + 0.048 * i, 0.291 - 0.012 * Math.cos(i * 1.1)),
            ...amber,
          })
      if (!simple)
        for (const n of signs)
          part(0.174, 0.653, 0.048, 0.152, { ...at(-0.288, 0.058 + 0.171 * n), ...amber })
      return
    }

    case '7618.HK': {
      part(0, 1, 0.369, 0.282, { ...at(0, -0.141), ...stone })
      for (const n of signs)
        part(0.098, 0.783 - 0.133 * n, 0.224, 0.36, { ...at(n * 0.199, 0.038), ...ivory })
      part(0, 0.423, 0.126, 0.569, { ...at(0, 0.036), ...red })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0.27 + 0.192 * k, 0.387 + 0.192 * k, 0.173, 0.163, {
              ...at(n * (0.224 + 0.04 * k), 0.196),
              ...glass,
            })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.857, 0.985, 0.096, 0.295, { ...at(0.125 * k, -0.128), ...metal })
      if (!simple) part(0.416, 0.519, 0.123, 0.114, { ...at(0, 0.276), ...amber })
      return
    }

    case '0598.HK': {
      for (const n of signs)
        part(0, 0.734 + 0.124 * n, 0.267, 0.451, { ...at(0.209 * n, -0.03), ...glass })
      part(0.777, 1, 0.606, 0.174, { ...at(0, -0.172), ...blue })
      for (const n of signs)
        part(0.457 - 0.06 * n, 0.535 - 0.06 * n, 0.316, 0.197, { ...at(n * 0.19, 0.19), ...ivory })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0, 0.298, 0.066, 0.143, { ...at(n * 0.208 + k * 0.079, 0.226), ...stone })
      if (!simple)
        for (const n of signs)
          part(0.667 + 0.122 * n, 0.747 + 0.122 * n, 0.298, 0.485, {
            ...at(n * 0.231, -0.048),
            ...ivory,
          })
      if (!simple)
        for (const n of signs) part(0, 0.856, 0.054, 0.442, { ...at(n * 0.076, 0.059), ...sand })
      if (!simple) part(0, 0.039, 0.155, 0.578, { ...at(0, 0.04), ...metal })
      return
    }

    case '2331.HK': {
      part(0, 1, 0.331, 0.24, { ...at(-0.146, -0.187), ...lattice, yaw: 0.031, cap: s.garden })
      part(0, 0.743, 0.272, 0.244, { ...at(0.169, -0.094), ...glass })
      part(0, 0.124, 0.487, 0.211, { ...at(0.054, 0.176), ...pool, exposedTop: true })
      part(0, 0.516, 0.175, 0.372, {
        ...at(-0.231, 0.071),
        ...red,
        yaw: -0.375,
        profile: flare(0.491),
      })
      part(0, 0.338, 0.155, 0.268, {
        ...at(0.263, 0.123),
        ...ivory,
        yaw: 0.145,
        profile: flare(0.665),
      })
      if (!simple)
        for (let i = 0; i < 6; i++)
          part(0.12, 0.143, 0.011, 0.188, { ...at(-0.101 + i * 0.056, 0.176), ...ivory })
      if (!simple) part(0.49, 0.569, 0.208, 0.42, { ...at(-0.229, 0.081), ...sand, yaw: -0.375 })
      if (!simple) part(0.457, 0.535, 0.341, 0.116, { ...at(0.011, -0.034), ...red, yaw: -0.21 })
      return
    }

    case '2681.HK': {
      part(0, 1, 0.406, 0.254, { panel: 'frontFin', ...at(0, -0.104), ...stone })
      part(0, 0.796, 0.341, 0.253, { ...at(-0.042, 0.053), ...lattice })
      for (const n of signs)
        part(0.431 + n * 0.2, 0.598 + n * 0.2, 0.452, 0.294, { ...at(n * 0.089, 0.088), ...ivory })
      if (!simple)
        for (let i = 0; i < 4; i++)
          part(0.286 + 0.163 * i, 0.341 + 0.163 * i, 0.223, 0.371, {
            ...at(-0.214 + 0.123 * (i % 2), -0.007),
            ...metal,
          })
      if (!simple)
        for (let i = 0; i < 6; i++)
          part(0.221 + i * 0.115, 0.287 + i * 0.115, 0.092, 0.096, {
            ...at(0.235, -0.065),
            ...amber,
          })
      return
    }

    case '0486.HK': {
      for (const n of signs)
        part(0, 0.58 + 0.062 * n, 0.304, 0.557, { ...at(0.172 * n, -0.032), ...stone })
      for (const n of signs)
        part(0.537 + 0.062 * n, 0.681 + 0.062 * n, 0.332, 0.596, {
          ...at(0.172 * n, -0.035),
          ...metal,
          yaw: 0,
          profile: taper(0.267, 0.972),
        })
      part(0, 1, 0.111, 0.124, { ...at(-0.065, -0.245), ...metal, round: true })
      part(0, 0.835, 0.121, 0.121, { ...at(0.19, -0.242), ...metal, round: true })
      if (!simple)
        for (const n of signs) part(0.114, 0.416, 0.189, 0.036, { ...at(0.174 * n, 0.251), ...red })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0.529 + 0.062 * n, 0.602 + 0.062 * n, 0.314, 0.04, {
              ...at(0.171 * n, k * 0.171),
              ...ivory,
            })
      if (!simple) part(0.516, 0.679, 0.061, 0.41, { ...at(0, -0.061), ...amber })
      return
    }

    case '2883.HK': {
      for (const n of signs) {
        if (simple) part(0, 0.46, 0.134, 0.386, { ...at(n * 0.196, 0.045), ...metal })
        else
          for (const k of signs)
            part(0.052, 0.394, 0.123, 0.128, {
              ...at(n * 0.196, 0.023 + k * 0.157),
              ...metal,
              round: true,
            })
      }
      part(0.361, 0.512, 0.677, 0.493, { ...at(0, 0.006), ...stone })
      part(0.457, 1, 0.212, 0.248, {
        ...at(-0.047, 0.012),
        ...lattice,
        profile: taper(0.273, 0.292),
      })
      part(0.48, 0.598, 0.274, 0.255, {
        ...at(0.179, 0.119),
        ...planted,
        round: true,
        exposedTop: true,
      })
      part(0.379, 0.708, 0.172, 0.147, { ...at(0.125, -0.106), ...ivory })
      if (!simple)
        for (const n of signs)
          part(0.097, 0.148, 0.143, 0.456, { ...at(0.197 * n, 0.023), ...pool })
      if (!simple)
        for (const n of signs)
          part(0, 0.128, 0.162, 0.556, { ...at(n * 0.202, 0.023), ...stone, round: true })
      if (!simple)
        for (const n of signs)
          part(0.391, 0.566, 0.085, 0.081, { ...at(0.031 + 0.086 * n, -0.069), ...red })
      if (!simple) part(0.69, 0.721, 0.157, 0.169, { ...at(-0.051, 0.012), ...red })
      if (!simple) part(0.911, 0.949, 0.091, 0.096, { ...at(-0.051, 0.012), ...red })
      if (!simple)
        part(0.591, 0.62, 0.187, 0.175, { ...at(0.179, 0.119), ...ivory, round: true, ring: true })
      return
    }

    case '2272.HK': {
      part(0, 1, 0.196, 0.226, { ...at(-0.079, -0.095), ...lattice })
      part(0, 0.804, 0.346, 0.321, { ...at(0.019, 0.033), ...stone })
      for (const k of [-1, 0, 1])
        part(0.391 + 0.24 * k, 0.472 + 0.24 * k, 0.57, 0.399, {
          ...at(0.024, 0.011),
          ...ivory,
          yaw: 0.326 * k,
        })
      if (!simple)
        for (const n of signs)
          part(0.034, 0.157 + 0.059 * n, 0.106, 0.108, { ...at(0.206 * n, 0.228), ...blue })
      if (!simple)
        for (const n of signs)
          part(0.512, 0.637, 0.073, 0.069, { ...at(0.17 * n, 0.218), ...stone })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.157, 0.204, 0.076, 0.061, { ...at(0.013 + k * 0.099, 0.173), ...amber })
      return
    }

    case '2380.HK': {
      part(0, 1, 0.257, 0.19, { ...at(0, -0.14), ...sand, profile: taper(0.699) })
      for (const n of signs)
        part(0, 0.737, 0.263, 0.203, {
          ...at(n * 0.211, -0.047),
          ...ivory,
          yaw: -0.35 * n,
          profile: taper(0.9, 0.627),
        })
      part(0, 0.14, 0.682, 0.294, { ...at(0, 0.234), ...pool, exposedTop: true })
      part(0.113, 0.339, 0.539, 0.052, { ...at(-0.051, 0.131), ...blue })
      if (!simple)
        for (let i = 0; i < 8; i++)
          part(0.274, 0.395, 0.068, 0.061, {
            ...at(-0.299 + 0.074 * i, 0.141),
            ...(i % 2 ? blue : amber),
          })
      if (!simple)
        for (const n of signs)
          part(0.643, 0.747, 0.259, 0.234, { ...at(n * 0.175, -0.062), ...metal, yaw: -0.35 * n })
      return
    }

    case '2727.HK': {
      for (const n of signs) part(0, 0.854, 0.171, 0.403, { ...at(0.239 * n, -0.073), ...glass })
      part(0.731, 1, 0.613, 0.264, { ...at(0, -0.152), ...metal })
      part(0.613, 0.716, 0.681, 0.11, { ...at(0.004, 0.121), ...red })
      part(0, 0.449, 0.304, 0.303, { ...at(-0.041, 0.016), ...ivory, round: true, ring: true })
      if (!simple)
        for (const n of signs)
          part(0.537, 0.621, 0.107, 0.354, { ...at(0.217 * n, 0.112), ...stone })
      if (!simple) part(0.429, 0.61, 0.037, 0.041, { ...at(0.001, 0.112), ...amber })
      if (!simple)
        part(0.274, 0.309, 0.336, 0.335, { ...at(-0.042, 0.02), ...metal, round: true, ring: true })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.94, 0.987, 0.083, 0.297, { ...at(k * 0.138, -0.167), ...ivory })
      return
    }

    case '0257.HK': {
      part(0, 0.437, 0.311, 0.454, { ...at(-0.19, -0.033), ...lattice, cap: s.garden })
      part(0, 0.648, 0.264, 0.405, { ...at(0.054, -0.075), ...glass, cap: s.garden })
      part(0, 1, 0.077, 0.083, {
        ...at(0.231, -0.146),
        ...ivory,
        round: true,
        profile: taper(0.66),
      })
      part(0, 0.832, 0.077, 0.082, {
        ...at(0.298, -0.067),
        ...ivory,
        round: true,
        profile: taper(0.667),
      })
      part(0, 0.246, 0.398, 0.237, { ...at(0.107, 0.156), ...planted })
      if (!simple)
        for (const n of signs)
          part(0.619 - 0.078 * n, 0.667 - 0.078 * n, 0.083, 0.087, {
            ...at(n * 0.048 + 0.265, -0.112),
            ...red,
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.203, 0.366, 0.079, 0.153, { ...at(-0.211 + k * 0.099, 0.154), ...ivory })
      if (!simple) part(0.38, 0.487, 0.234, 0.322, { ...at(-0.115, 0.088), ...planted })
      if (!simple) part(0.62, 0.68, 0.324, 0.304, { ...at(0.099, -0.021), ...planted })
      return
    }

    case '1359.HK': {
      for (const n of signs)
        part(0, 0.9 + n * 0.1, 0.21, 0.234, { ...at(n * 0.167, -0.161), ...sand })
      part(0.62, 0.741, 0.263, 0.117, { ...at(0, -0.131), ...clear })
      for (const n of signs) part(0, 0.443, 0.115, 0.374, { ...at(n * 0.251, 0.09), ...stone })
      part(0, 0.217, 0.529, 0.085, { ...at(-0.056, 0.256), ...ivory })
      if (!simple)
        for (const n of signs)
          part(0.409, 0.467, 0.161, 0.397, {
            ...at(n * 0.251, 0.09),
            ...sand,
            profile: taper(0.629, 0.856),
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.184, 0.268, 0.064, 0.122, { ...at(k * 0.086, 0.253), ...red })
      if (!simple)
        for (const n of signs)
          part(0.788 + n * 0.1, 0.874 + n * 0.1, 0.237, 0.255, {
            ...at(n * 0.167, -0.162),
            ...glass,
          })
      if (!simple) part(0, 0.075, 0.291, 0.233, { ...at(0, 0.045), ...planted })
      return
    }

    case '0868.HK': {
      for (const k of [-1, 0, 1])
        part(0, 0.826 + 0.174 * k, 0.398 + 0.038 * k, 0.102, {
          ...at(0.068 * k, -0.187 + k * 0.09),
          ...(k === 0 ? blue : glass),
          yaw: 0.192,
        })
      part(0, 0.167, 0.541, 0.341, { ...at(0.007, 0.081), ...stone })
      part(0.157, 0.229, 0.471, 0.315, { ...at(-0.004, 0.172), ...clear })
      if (!simple)
        for (const n of signs)
          part(0.211, 0.243, 0.031, 0.407, { ...at(n * 0.223, 0.167), ...pool })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.67 + 0.174 * k, 0.722 + 0.174 * k, 0.425 + 0.038 * k, 0.109, {
            ...at(0.068 * k, -0.181 + k * 0.09),
            ...metal,
            yaw: 0.192,
          })
      if (!simple) part(0.123, 0.341, 0.118, 0.109, { ...at(-0.189, 0.046), ...amber })
      return
    }

    case '0470.HK': {
      part(0, 1, 0.496, 0.163, { ...at(0, -0.196), ...stone })
      part(0, 0.727, 0.326, 0.331, { ...at(-0.153, 0.075), ...metal, round: true, ring: true })
      part(0, 0.448, 0.222, 0.233, { ...at(0.165, 0.122), ...amber, round: true, ring: true })
      part(0.354, 0.398, 0.609, 0.084, { ...at(-0.037, 0.115), ...ivory, yaw: -0.139 })
      if (!simple)
        for (const n of signs)
          part(0.553 + 0.221 * n, 0.611 + 0.221 * n, 0.072, 0.492, {
            ...at(0.165 * n, -0.005),
            ...blue,
          })
      if (!simple) part(0.364, 0.71, 0.135, 0.138, { ...at(-0.154, 0.075), ...blue, round: true })
      if (!simple) part(0.281, 0.43, 0.096, 0.097, { ...at(0.163, 0.119), ...metal, round: true })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.673, 0.97, 0.094, 0.18, { ...at(k * 0.142, -0.198), ...lattice })
      return
    }

    case '3969.HK': {
      part(0, 1, 0.282, 0.248, { ...at(-0.137, -0.108), ...lattice })
      part(0, 0.79, 0.125, 0.122, { ...at(0.179, 0.037), ...stone })
      part(0.652, 0.731, 0.559, 0.119, { ...at(-0.031, 0.023), ...metal })
      for (const n of signs) part(0, 0.068, 0.053, 0.615, { ...at(n * 0.084, 0.087), ...metal })
      if (!simple) part(0.548, 0.898, 0.131, 0.072, { ...at(0.173, 0.099), ...stone })
      if (!simple) part(0.762, 0.868, 0.079, 0.041, { ...at(0.176, 0.141), ...red })
      if (!simple) part(0.668, 0.744, 0.079, 0.041, { ...at(0.176, 0.14), ...amber })
      if (!simple) part(0.578, 0.646, 0.079, 0.041, { ...at(0.176, 0.14), ...planted })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.012, 0.046, 0.271, 0.039, { ...at(0.015, 0.154 + 0.108 * k), ...sand })
      if (!simple) part(0.881, 0.946, 0.318, 0.256, { ...at(-0.139, -0.112), ...ivory })
      return
    }

    case '9630.HK': {
      part(0, 1, 0.268, 0.187, { ...at(0, -0.181), ...stone, cap: s.chip })
      part(0.799, 0.951, 0.287, 0.398, { ...at(0, 0.024), ...lattice })
      part(0.584, 0.841, 0.213, 0.221, {
        ...at(0, 0.124),
        ...metal,
        round: true,
        profile: flare(0.66),
      })
      part(0.448, 0.61, 0.133, 0.136, {
        ...at(0, 0.123),
        ...ivory,
        round: true,
        profile: flare(0.536),
      })
      part(0.204, 0.477, 0.031, 0.043, { ...at(0, 0.123), ...pool })
      part(0, 0.196, 0.549, 0.433, { ...at(0, 0.091), ...metal })
      if (!simple) part(0.184, 0.236, 0.373, 0.316, { ...at(0, 0.132), ...clear })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.224, 0.25, 0.043, 0.253, { ...at(k * 0.088, 0.15), ...amber })
      if (!simple)
        for (const n of signs)
          part(0.132, 0.346, 0.081, 0.323, { ...at(n * 0.214, 0.116), ...ivory })
      return
    }
    default:
      plan satisfies never
  }
}
