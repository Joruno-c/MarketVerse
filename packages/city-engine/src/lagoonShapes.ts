import type { LagoonStudiesPlan } from './lagoonSites'
import type { SiteParts } from './siteParts'
export function lagoonShape(plan: LagoonStudiesPlan, model: SiteParts) {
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
    case '2245.HK': {
      part(0, 1, 0.213, 0.247, {
        ...at(-0.206, -0.154),
        ...sand,
        round: true,
        profile: taper(0.754),
      })
      for (const k of [-1, 0, 1])
        part(0, 0.547 + k * 0.123, 0.188, 0.197, { ...at(k * 0.217, 0.089), ...metal, round: true })
      part(0.264, 0.349, 0.601, 0.093, { ...at(0, -0.004), ...amber })
      part(0, 0.028, 0.748, 0.17, { ...at(0, 0.294), ...pool })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.524 + k * 0.123, 0.572 + k * 0.123, 0.196, 0.193, {
            ...at(k * 0.217, 0.089),
            ...ivory,
            round: true,
            ring: true,
          })
      if (!simple)
        for (const n of signs) part(0, 0.628, 0.143, 0.202, { ...at(n * 0.16, -0.24), ...lattice })
      if (!simple) part(0.399, 0.501, 0.353, 0.094, { ...at(0.076, -0.152), ...glass })
      return
    }

    case '3866.HK': {
      part(0, 0.893, 0.355, 0.316, {
        ...at(-0.067, -0.064),
        ...ivory,
        yaw: -0.247,
        profile: taper(0.335, 0.872),
      })
      part(0, 0.646, 0.231, 0.397, { ...at(0.171, -0.066), ...glass, yaw: 0.121 })
      part(0, 1, 0.061, 0.066, { ...at(-0.249, -0.022), ...metal, round: true })
      part(0, 0.187, 0.653, 0.327, { ...at(0.018, 0.099), ...clear })
      part(0.165, 0.561, 0.114, 0.261, { ...at(-0.215, 0.134), ...blue, yaw: -0.192 })
      if (!simple) part(0.593, 0.675, 0.192, 0.341, { ...at(-0.186, -0.054), ...metal })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.187, 0.042, 0.066, { ...at(0.135 * k, 0.282), ...sand })
      if (!simple) part(0, 0.052, 0.384, 0.245, { ...at(0.149, 0.23), ...pool })
      return
    }

    case '1908.HK': {
      for (const n of signs)
        part(0, 0.87 + 0.13 * n, 0.198, 0.412, { ...at(n * 0.225, -0.129), ...sand })
      for (const n of signs)
        part(0.701 + 0.13 * n, 0.881 + 0.117 * n, 0.275, 0.459, {
          ...at(n * 0.225, -0.116),
          ...stone,
          profile: taper(0.568, 0.638),
        })
      part(0, 0.043, 0.305, 0.281, { ...at(0, 0.068), ...pool })
      part(0, 0.253, 0.348, 0.122, { ...at(0, 0.298), ...glass })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0.371 + 0.117 * k, 0.433 + 0.117 * k, 0.236, 0.465, {
              ...at(n * 0.225, -0.122),
              ...stone,
            })
      if (!simple)
        for (const n of signs) part(0, 0.292, 0.043, 0.129, { ...at(n * 0.116, 0.291), ...red })
      if (!simple)
        part(0.233, 0.318, 0.418, 0.217, {
          ...at(0, 0.286),
          ...stone,
          profile: taper(0.732, 0.523),
        })
      return
    }

    case '1963.HK': {
      part(0, 1, 0.429, 0.386, { ...at(-0.043, -0.086), ...glass, yaw: 0.374, cap: s.edge })
      part(0, 0.789, 0.392, 0.331, { ...at(0.086, 0.042), ...clear, yaw: -0.143 })
      part(0, 0.264, 0.628, 0.531, { ...at(-0.061, -0.024), ...metal })
      for (const n of signs)
        part(0, 0.048, 0.087, 0.407, { ...at(n * 0.238, 0.208), ...pool, yaw: -0.449 * n })
      part(0, 0.107, 0.343, 0.173, { ...at(0, 0.288), ...sand })
      if (!simple)
        for (const n of signs)
          part(0, 0.23, 0.261, 0.182, { ...at(n * 0.197, 0.169), ...stone, yaw: 0.162 * n })
      if (!simple) part(0.132, 0.857, 0.09, 0.193, { ...at(-0.25, -0.078), ...lattice, yaw: 0.38 })
      if (!simple) part(0.891, 0.952, 0.242, 0.316, { ...at(-0.172, -0.134), ...blue, yaw: 0.372 })
      return
    }

    case '3320.HK': {
      part(0, 1, 0.486, 0.463, { ...at(-0.041, -0.03), ...glass })
      part(0, 0.811, 0.106, 0.381, { panel: 'sideFrame', ...at(0.215, -0.113), ...blue })
      part(0, 0.178, 0.485, 0.263, { ...at(-0.081, 0.167), ...sand })
      if (!simple)
        for (const n of signs)
          for (let i = 0; i < 5; i++)
            part(0.263 + 0.128 * i, 0.337 + 0.128 * i, 0.189, 0.09, {
              ...at(0.118 * n - 0.035, 0.211 + 0.029 * n * (i % 2)),
              ...ivory,
            })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.649, 0.087, 0.129, { ...at(0.197 * k, -0.224), ...metal })
      return
    }

    case '1585.HK': {
      for (const n of signs)
        part(0, 0.356 + 0.13 * n, 0.401, 0.408, {
          ...at(n * 0.19, n * 0.124),
          ...glass,
          round: true,
          ring: true,
        })
      part(0.12, 0.221, 0.689, 0.074, { ...at(0.016, 0.025), ...red, yaw: -0.581 })
      part(0, 1, 0.085, 0.172, { ...at(-0.082, -0.13), ...lattice })
      part(0, 0.638, 0.094, 0.159, { ...at(0.123, 0.055), ...ivory })
      if (!simple)
        for (const n of signs)
          part(0.337 + 0.13 * n, 0.388 + 0.13 * n, 0.422, 0.421, {
            ...at(n * 0.19, n * 0.124),
            ...metal,
            round: true,
            ring: true,
          })
      if (!simple) part(0.345, 0.427, 0.442, 0.083, { ...at(0.016, 0.025), ...clear, yaw: -0.65 })
      if (!simple) part(0.692, 0.779, 0.211, 0.143, { ...at(-0.036, -0.173), ...amber })
      return
    }

    case '1797.HK': {
      part(0, 1, 0.412, 0.218, { ...at(0, -0.12), ...lattice })
      part(0, 0.186, 0.637, 0.396, { ...at(0, 0.063), ...clear })
      for (const n of signs)
        part(0.603 + 0.199 * n, 0.687 + 0.199 * n, 0.549, 0.362, {
          ...at(n * 0.059, 0.042),
          ...sand,
        })
      part(0.13, 0.929, 0.081, 0.321, { ...at(0.156, 0.037), ...ivory })
      part(0.109, 0.712, 0.076, 0.319, { ...at(-0.19, 0.011), ...ivory })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.461, 0.558, 0.089, 0.113, { ...at(0.109 * k, 0.114), ...amber })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.864, 0.965, 0.112, 0.131, { ...at(0.142 * k, 0.079), ...planted })
      if (!simple) part(0.16, 0.203, 0.689, 0.081, { ...at(0, 0.274), ...blue })
      return
    }

    case '1256.HK': {
      part(0, 1, 0.223, 0.217, { ...at(0, 0), ...blue, round: true })
      for (const n of signs)
        part(0, 0.477 + n * 0.113, 0.277, 0.215, { ...at(n * 0.204, 0.129), ...glass })
      for (const n of signs)
        part(0, 0.711 - n * 0.161, 0.236, 0.191, { ...at(n * 0.185, -0.133), ...lattice })
      part(0, 0.175, 0.649, 0.387, { ...at(0, 0.062), ...metal })
      if (!simple)
        for (const n of signs)
          for (let i = -2; i <= 2; i++)
            part(0, 0.114, 0.039, 0.141, { ...at(i * 0.117, n * 0.267 + 0.021), ...amber })
      if (!simple)
        part(0.883, 0.922, 0.252, 0.251, { ...at(0, 0), ...ivory, round: true, ring: true })
      return
    }

    case '0268.HK': {
      part(0, 0.485, 0.282, 0.295, { ...at(-0.04, -0.052), ...clear })
      part(0.453, 0.631, 0.381, 0.341, { ...at(-0.017, -0.036), ...glass })
      part(0.62, 0.758, 0.462, 0.432, { ...at(0.012, 0.009), ...glass })
      part(0.741, 1, 0.539, 0.499, { ...at(0.058, 0.049), ...glass })
      part(0.22, 0.302, 0.728, 0.562, { ...at(0, -0.006), ...planted })
      if (!simple)
        for (const n of signs) part(0, 0.275, 0.081, 0.172, { ...at(n * 0.212, -0.092), ...ivory })
      if (!simple)
        for (const n of signs)
          part(0.721, 0.984, 0.041, 0.114, { ...at(0.133 * n + 0.028, 0.255), ...clear })
      if (!simple) part(0.213, 0.254, 0.754, 0.57, { ...at(0, -0.011), ...metal })
      if (!simple) part(0.276, 0.336, 0.115, 0.37, { ...at(-0.271, -0.044), ...planted })
      return
    }

    case '1882.HK': {
      part(0, 0.606, 0.605, 0.277, { ...at(-0.057, -0.2), ...lattice, cap: s.vent })
      for (const n of signs)
        part(0, 0.926 + 0.074 * n, 0.116, 0.283, { ...at(n * 0.174, 0.078), ...glass })
      part(0.609, 0.697, 0.522, 0.068, { ...at(0, 0.109), ...amber })
      part(0.189, 0.248, 0.536, 0.064, { ...at(0, 0.009), ...metal })
      part(0, 0.624, 0.422, 0.123, { ...at(0.162, 0.046), ...blue })
      if (!simple)
        for (const n of signs)
          part(0.29, 0.615, 0.064, 0.179, { ...at(n * 0.076, 0.063), ...ivory })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.227, 0.271, 0.115, 0.085, { ...at(0.072 * k, 0.177), ...stone })
      if (!simple) part(0, 0.773, 0.117, 0.143, { ...at(0.221, -0.221), ...metal, round: true })
      return
    }

    case '2442.HK': {
      part(0, 0.538, 0.72, 0.423, { ...at(0, 0), ...clear })
      for (const n of signs) part(0, 0.791, 0.062, 0.519, { ...at(n * 0.157, 0.001), ...red })
      part(0.531, 0.716, 0.739, 0.262, { ...at(0, -0.103), ...metal })
      part(0.531, 1, 0.187, 0.293, { ...at(0.262, 0.051), ...lattice, cap: s.vent })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.399, 0.175, 0.082, { ...at(k * 0.231, 0.197), ...glass })
      if (!simple) part(0.503, 0.901, 0.067, 0.343, { ...at(-0.233, 0.09), ...ivory })
      if (!simple)
        for (const n of signs)
          part(0.718, 0.824, 0.087, 0.283, { ...at(n * 0.154, -0.074), ...stone })
      if (!simple) part(0.342, 0.404, 0.699, 0.122, { ...at(0, 0.268), ...sand })
      return
    }

    case '1788.HK': {
      part(0, 1, 0.553, 0.264, { ...at(0.013, -0.133), ...glass })
      part(0, 0.771, 0.427, 0.241, { ...at(0.069, 0.012), ...stone })
      for (const n of signs) part(0, 0.647, 0.095, 0.121, { ...at(n * 0.199, 0.209), ...sand })
      part(0.504, 0.644, 0.53, 0.224, { ...at(0, 0.184), ...glass })
      part(0, 0.258, 0.256, 0.164, { ...at(-0.007, 0.112), ...clear })
      if (!simple)
        for (let i = 0; i < 5; i++)
          part(0.137 + i * 0.158, 0.207 + i * 0.158, 0.359 + i * 0.052, 0.154, {
            ...at(0.059, 0.096),
            ...ivory,
          })
      if (!simple) part(0, 0.084, 0.522, 0.369, { ...at(0, 0.201), ...metal })
      if (!simple) part(0.289, 0.924, 0.124, 0.261, { ...at(-0.24, -0.022), ...lattice })
      return
    }

    case '3888.HK': {
      for (let i = -2; i <= 2; i++) {
        part(0, 1 - 0.139 * Math.abs(i), 0.129, 0.379, {
          ...at(Math.sin(0.475 * i) * 0.36, Math.cos(0.475 * i) * 0.34 - 0.211),
          ...glass,
          yaw: 0.475 * i,
        })
        if (!simple)
          part(0.885 - 0.139 * Math.abs(i), 0.965 - 0.139 * Math.abs(i), 0.157, 0.313, {
            ...at(Math.sin(0.475 * i) * 0.42, Math.cos(0.475 * i) * 0.391 - 0.21),
            ...ivory,
            yaw: 0.475 * i,
          })
      }
      part(0, 0.038, 0.571, 0.169, { ...at(0, 0.292), ...pool })
      if (!simple) part(0, 0.155, 0.647, 0.281, { ...at(0, -0.192), ...planted })
      if (!simple)
        for (const n of signs)
          part(0.292, 0.389, 0.263, 0.102, { ...at(n * 0.109, -0.041), ...clear, yaw: 0.15 * n })
      return
    }

    case '2208.HK': {
      part(0, 1, 0.213, 0.215, {
        ...at(-0.223, -0.076),
        ...ivory,
        round: true,
        ring: true,
        profile: taper(0.79),
      })
      part(0, 0.622, 0.271, 0.282, { ...at(0.053, -0.183), ...ivory, round: true })
      part(0, 0.346, 0.29, 0.281, { ...at(0.197, 0.112), ...glass, round: true, ring: true })
      part(0, 0.142, 0.64, 0.283, { ...at(0, 0.097), ...planted })
      part(0.123, 0.192, 0.556, 0.105, { ...at(-0.045, 0.269), ...ivory, yaw: -0.109 })
      part(0, 0.132, 0.218, 0.059, { ...at(-0.034, 0.293), ...metal })
      if (!simple)
        part(0.754, 0.789, 0.205, 0.207, {
          ...at(-0.228, -0.077),
          ...blue,
          round: true,
          ring: true,
        })
      if (!simple) part(0, 0.34, 0.146, 0.128, { ...at(0.039, -0.057), ...clear })
      if (!simple)
        for (const n of signs) part(0, 0.156, 0.068, 0.109, { ...at(n * 0.163, 0.232), ...sand })
      return
    }

    case '0384.HK': {
      part(0, 1, 0.401, 0.363, { ...at(-0.121, -0.105), ...glass, cap: s.edge })
      part(0, 0.511, 0.295, 0.289, { ...at(0.221, 0.13), ...metal, round: true })
      for (const n of signs)
        part(0.392, 0.456, 0.415, 0.045, { ...at(0.078, 0.12 + 0.084 * n), ...amber })
      for (const n of signs)
        part(0, 0.713, 0.052, 0.059, { ...at(-0.11, 0.106 + 0.085 * n), ...amber, round: true })
      if (!simple)
        for (const n of signs)
          part(0.605, 0.666, 0.223, 0.042, {
            ...at(-0.021, 0.084 + 0.086 * n),
            ...blue,
            yaw: 0.269,
          })
      if (!simple)
        part(0.484, 0.583, 0.292, 0.297, { ...at(0.221, 0.131), ...ivory, round: true, ring: true })
      if (!simple) part(0.473, 0.65, 0.107, 0.109, { ...at(0.221, 0.131), ...stone, round: true })
      if (!simple) part(0, 0.331, 0.231, 0.221, { ...at(0.141, -0.138), ...sand })
      return
    }

    case '2696.HK': {
      part(0, 0.812, 0.611, 0.181, { ...at(-0.066, -0.132), ...ivory })
      part(0, 1, 0.178, 0.348, { ...at(-0.252, 0.038), ...ivory })
      for (const k of [-1, 0, 1])
        part(0, 0.618 + 0.106 * k, 0.14, 0.147, {
          ...at(0.027 + 0.157 * k, 0.113),
          ...metal,
          round: true,
        })
      part(0.337, 0.396, 0.493, 0.102, { ...at(0.019, 0.205), ...lattice })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.564 + 0.106 * k, 0.671 + 0.106 * k, 0.102, 0.104, {
            ...at(0.027 + 0.157 * k, 0.113),
            ...blue,
            round: true,
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.24, 0.268, 0.156, 0.158, {
            ...at(0.027 + 0.157 * k, 0.113),
            ...ivory,
            round: true,
            ring: true,
          })
      if (!simple) part(0, 0.747, 0.119, 0.266, { ...at(0.27, -0.004), ...clear })
      if (!simple) part(0.709, 0.824, 0.528, 0.171, { ...at(0.042, -0.017), ...glass })
      return
    }

    case '6186.HK': {
      part(0.392, 1, 0.312, 0.328, { ...at(-0.173, -0.057), ...ivory, round: true })
      part(0.157, 0.431, 0.312, 0.328, {
        ...at(-0.173, -0.057),
        ...metal,
        round: true,
        profile: flare(0.347),
      })
      part(0, 0.181, 0.125, 0.131, { ...at(-0.181, -0.061), ...stone })
      part(0, 0.364, 0.337, 0.477, { ...at(0.168, 0.006), ...glass })
      part(0.16, 0.287, 0.324, 0.158, { ...at(0.016, 0.009), ...blue })
      part(0.796, 0.831, 0.342, 0.352, { ...at(-0.164, -0.049), ...amber, round: true, ring: true })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0.352, 0.491, 0.113, 0.11, {
              ...at(0.174 + n * 0.064, 0.074 + k * 0.121),
              ...ivory,
              round: true,
            })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.473, 0.522, 0.106, 0.101, { ...at(0.102, 0.074 + k * 0.121), ...red, round: true })
      if (!simple) part(0, 0.591, 0.093, 0.139, { ...at(0.234, -0.121), ...metal })
      return
    }

    case '2096.HK': {
      for (let n = 0; n < 3; n++) {
        part(0, 1 - n * 0.211, 0.284, 0.292, {
          ...at(Math.sin(2.0944 * n) * 0.251, Math.cos(2.0944 * n) * 0.267),
          ...glass,
          round: true,
        })
        part(0.378, 0.492, 0.091, 0.353, {
          ...at(Math.sin(2.0944 * n) * 0.124, Math.cos(2.0944 * n) * 0.139),
          ...clear,
          yaw: n * 2.0944,
        })
        if (!simple)
          part(0.89 - n * 0.211, 0.934 - n * 0.211, 0.3, 0.299, {
            ...at(Math.sin(2.0944 * n) * 0.251, Math.cos(2.0944 * n) * 0.267),
            ...ivory,
            round: true,
            ring: true,
          })
      }
      if (!simple)
        part(0, 0.721, 0.175, 0.179, { ...at(0, 0), ...ivory, round: true, cap: s.clinic })
      if (!simple)
        for (const n of signs) part(0, 0.125, 0.094, 0.256, { ...at(0.296 * n, 0.069), ...planted })
      return
    }

    case '3757.HK': {
      part(0, 1, 0.194, 0.357, { ...at(-0.183, -0.081), ...lattice })
      part(0, 0.767, 0.142, 0.374, { ...at(0.218, 0.051), ...ivory })
      part(0.729, 0.854, 0.389, 0.144, { ...at(0.097, 0.061), ...metal })
      part(0.211, 0.279, 0.685, 0.161, { ...at(0.035, 0.091), ...stone })
      part(0, 0.235, 0.512, 0.133, { ...at(0, 0.084), ...clear })
      part(0.619, 0.712, 0.239, 0.064, { ...at(-0.019, -0.028), ...amber, yaw: -0.264 })
      if (!simple)
        for (let i = -2; i <= 2; i++)
          part(0.264, 0.317, 0.119, 0.106, { ...at(0.142 * i, 0.103), ...blue })
      if (!simple) part(0.493, 0.795, 0.056, 0.068, { ...at(0.013, 0.049), ...metal })
      if (!simple) part(0, 0.491, 0.239, 0.195, { ...at(-0.177, 0.142), ...glass })
      return
    }

    case '0425.HK': {
      part(0, 1, 0.209, 0.307, { ...at(-0.253, -0.171), ...stone })
      part(0, 0.667, 0.192, 0.319, { ...at(-0.034, -0.105), ...stone })
      part(0, 0.415, 0.21, 0.327, { ...at(0.186, -0.041), ...stone })
      part(0, 0.449, 0.316, 0.221, { ...at(-0.111, 0.082), ...clear, yaw: 0.174 })
      part(0, 0.04, 0.613, 0.197, { ...at(0, 0.267), ...pool, exposedTop: true })
      part(0, 0.058, 0.735, 0.065, { ...at(-0.014, 0.169), ...planted })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.157 + 0.042 * k, 0.064, 0.11, {
            ...at(k * 0.19, 0.13),
            ...planted,
            round: true,
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.291, 0.375, 0.215, 0.305, {
            ...at(k * 0.208 - 0.03, -0.162 + 0.076 * k),
            ...glass,
          })
      return
    }

    case '0696.HK': {
      part(0, 0.588, 0.277, 0.496, { ...at(-0.178, -0.092), ...ivory, yaw: -0.329 })
      part(0, 0.404, 0.247, 0.552, { ...at(0.207, 0.004), ...metal, yaw: 0.368 })
      part(0, 1, 0.137, 0.25, { ...at(0.05, -0.123), ...lattice })
      part(0.643, 0.908, 0.658, 0.124, { ...at(0.024, 0.038), ...stone })
      part(0.657, 0.878, 0.704, 0.091, { ...at(0.013, 0.046), ...ivory })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.713 + 0.064 * k, 0.741 + 0.064 * k, 0.537, 0.031, { ...at(0, 0.106), ...blue })
      if (!simple)
        for (const n of signs)
          part(0.46, 0.927, 0.055, 0.038, { ...at(n * 0.192, 0.083), ...amber })
      if (!simple) part(0, 0.117, 0.513, 0.223, { ...at(0, 0.181), ...glass })
      return
    }

    case '0151.HK': {
      part(0, 1, 0.232, 0.219, { ...at(0, 0), ...ivory, round: true })
      part(0, 0.286, 0.689, 0.705, { ...at(0, 0), ...red, round: true, ring: true })
      part(0, 0.646, 0.327, 0.325, { ...at(-0.16, -0.193), ...glass })
      part(0, 0.571, 0.167, 0.385, { ...at(0.214, -0.092), ...ivory })
      part(0.129, 0.395, 0.491, 0.163, { ...at(0.006, 0.233), ...red })
      if (!simple)
        for (let i = -3; i <= 3; i++)
          part(0.261, 0.462, 0.096, 0.1, {
            ...at(0.27 * Math.sin(i * 0.415), 0.27 * Math.cos(i * 0.415)),
            ...ivory,
            round: true,
          })
      if (!simple)
        part(0.751, 0.818, 0.269, 0.257, { ...at(0, 0), ...red, round: true, ring: true })
      if (!simple) part(0.136, 0.271, 0.417, 0.167, { ...at(0.006, 0.283), ...glass })
      return
    }

    case '1318.HK': {
      part(0, 0.913, 0.523, 0.132, { ...at(-0.083, -0.101), ...metal, yaw: 0.26 })
      part(0.895, 1, 0.564, 0.166, { ...at(-0.083, -0.101), ...sand, yaw: 0.26 })
      part(0.216, 0.87, 0.476, 0.095, { ...at(-0.081, -0.047), ...clear, yaw: 0.26 })
      for (const k of [-1, 0, 1])
        part(0, 0.199 - 0.073 * k, 0.228, 0.223, { ...at(0.241 * k, 0.165), ...sand, round: true })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.18 - 0.073 * k, 0.223 - 0.073 * k, 0.231, 0.228, {
            ...at(0.241 * k, 0.165),
            ...amber,
            round: true,
            ring: true,
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.194 - 0.073 * k, 0.239 - 0.073 * k, 0.163, 0.154, {
            ...at(0.241 * k, 0.165),
            ...(k === 0 ? red : k === -1 ? ivory : sand),
          })
      if (!simple)
        for (const n of signs) part(0, 0.98, 0.081, 0.158, { ...at(n * 0.104, -0.161), ...ivory })
      return
    }

    case '0921.HK': {
      for (const k of [-1, 0, 1])
        part(0, 0.829 - 0.171 * k, 0.187, 0.325, { ...at(0.224 * k, 0.091 * k), ...ivory })
      part(0.093, 0.187, 0.739, 0.134, { ...at(0.043, 0.184), ...blue })
      part(0, 0.124, 0.615, 0.213, { ...at(0, 0.133), ...glass })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.477 - 0.135 * k, 0.522 - 0.135 * k, 0.166, 0.056, {
            ...at(0.224 * k, 0.16 + 0.091 * k),
            ...stone,
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.171, 0.442, 0.029, 0.045, {
            ...at(0.224 * k + 0.051, 0.167 + 0.091 * k),
            ...metal,
          })
      if (!simple) part(0, 0.479, 0.341, 0.213, { ...at(0.143, -0.193), ...lattice })
      return
    }

    case '2788.HK': {
      part(0, 0.873, 0.713, 0.28, { ...at(0, -0.188), ...lattice })
      part(0.843, 1, 0.61, 0.134, { ...at(0, -0.201), ...clear })
      for (const k of [-1, 0, 1])
        part(0, 0.269, 0.204, 0.287, { ...at(0.228 * k, 0.109), ...metal })
      part(0.241, 0.33, 0.724, 0.057, { ...at(0, 0.059), ...amber })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.239, 0.302, 0.221, 0.276, { ...at(0.228 * k, 0.115), ...stone })
      if (!simple)
        for (const n of signs) part(0, 0.538, 0.071, 0.141, { ...at(n * 0.189, -0.042), ...amber })
      if (!simple)
        for (const n of signs) part(0.7, 0.901, 0.059, 0.213, { ...at(n * 0.289, -0.231), ...sand })
      return
    }
    default:
      plan satisfies never
  }
}
