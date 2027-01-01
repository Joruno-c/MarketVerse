import type { GalleryStudiesPlan } from './gallerySites'
import type { SiteParts } from './siteParts'
export function galleryShape(plan: GalleryStudiesPlan, model: SiteParts) {
  const {
    part,
    simple,
    s,
    metal,
    taper,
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
    case 'DEO': {
      part(0, 0.827, 0.462, 0.633, { ...at(-0.133, -0.04), ...sand })
      part(0, 1, 0.267, 0.425, { ...at(0.175, -0.136), ...stone })
      part(0.825, 0.93, 0.36, 0.373, { ...at(-0.085, -0.165), ...glass })
      part(0, 0.858, 0.126, 0.068, { ...at(-0.115, 0.275), ...amber })
      part(0.818, 0.841, 0.444, 0.292, { ...at(-0.114, 0.117), ...planted })
      part(0.526, 0.625, 0.226, 0.205, { ...at(0.217, 0.112), ...lattice })
      if (!simple) part(0.625, 0.638, 0.23, 0.211, { ...at(0.217, 0.112), ...planted })
      if (!simple)
        for (let i = 1; i <= 7; i++)
          part(0.095 * i, 0.095 * i + 0.021, 0.454, 0.04, { ...at(-0.132, 0.263), ...metal })
      return
    }

    case 'O': {
      for (const n of signs)
        part(0, 0.891 + 0.109 * n, 0.171, 0.637, { ...at(n * 0.269, 0), ...lattice })
      part(0, 0.667, 0.422, 0.157, { ...at(0, -0.271), ...ivory })
      part(0, 0.458, 0.493, 0.178, { ...at(0, 0.281), ...ivory })
      part(0, 0.046, 0.389, 0.391, { ...at(0, 0), ...planted })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0.232, 0.519, 0.053, 0.107, { ...at(0.344 * n, k * 0.176), ...amber })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0.148, 0.372, 0.076, 0.056, { ...at(k * 0.128, 0.342 * n), ...amber })
      return
    }

    case 'DB': {
      part(0, 1, 0.319, 0.46, {
        ...at(-0.188, 0.054),
        ...glass,
        yaw: -0.136,
        profile: taper(0.952),
      })
      part(0, 0.992, 0.326, 0.474, {
        ...at(0.19, -0.074),
        ...glass,
        yaw: -0.136,
        profile: taper(0.946),
      })
      part(0, 0.115, 0.784, 0.58, { ...at(0, -0.031), ...metal })
      part(0.102, 0.159, 0.354, 0.237, { ...at(0.132, 0.241), ...clear })
      if (!simple)
        for (const n of signs)
          part(0.806, 0.986, 0.283, 0.459, { ...at(n * 0.185, -0.063 * n), ...blue, yaw: -0.136 })
      if (!simple)
        for (const n of signs)
          part(0, 0.942, 0.354, 0.125, { ...at(n * 0.182, -0.061 * n), ...lattice, yaw: -0.136 })
      if (!simple) part(0.006, 0.017, 0.213, 0.17, { ...at(0.245, 0.283), ...pool })
      return
    }

    case 'BDX': {
      part(0, 0.644, 0.727, 0.213, { panel: 'frontBand', ...at(-0.054, -0.239), ...ivory })
      part(0, 1, 0.246, 0.206, { ...at(-0.119, -0.096), ...clear, cap: s.clinic })
      for (const k of [-1, 0, 1])
        part(0, 0.557 + k * 0.113, 0.126, 0.564, {
          ...at(0.256 * k, 0.075),
          ...glass,
          yaw: 0.072 * k,
        })
      if (!simple)
        for (const n of signs) part(0, 0.033, 0.089, 0.41, { ...at(n * 0.125, 0.096), ...planted })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.531 + k * 0.113, 0.559 + k * 0.113, 0.165, 0.553, {
            ...at(k * 0.253, 0.098),
            ...ivory,
            yaw: 0.072 * k,
          })
      if (!simple)
        part(0.577, 0.846, 0.281, 0.234, { ...at(-0.146, -0.283), ...ivory, round: true })
      return
    }

    case 'D': {
      part(0, 1, 0.416, 0.404, { ...at(-0.138, -0.047), ...glass, cap: s.edge })
      part(0, 0.379, 0.295, 0.439, { ...at(0.186, -0.108), ...stone })
      part(0, 0.12, 0.633, 0.106, { ...at(-0.013, 0.194), ...amber })
      part(0, 0.942, 0.145, 0.408, { ...at(-0.296, -0.152), ...clear })
      if (!simple)
        for (let i = 1; i <= 4; i++)
          part(0.087 * i, 0.087 * i + 0.026, 0.306, 0.463, { ...at(0.198, -0.101), ...metal })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.133, 0.044, 0.079, { ...at(k * 0.192, 0.261), ...ivory })
      if (!simple) part(0.122, 0.169, 0.764, 0.153, { ...at(-0.012, 0.254), ...glass })
      return
    }

    case 'CVNA': {
      part(0, 1, 0.406, 0.407, { ...at(0.043, -0.096), ...clear })
      part(0, 0.996, 0.121, 0.456, { panel: 'sideBand', ...at(-0.169, -0.082), ...blue })
      part(0, 0.21, 0.461, 0.261, { ...at(0.056, 0.191), ...ivory })
      part(0.012, 0.185, 0.318, 0.06, { ...at(0.031, 0.337), ...glass })
      if (!simple)
        for (const n of signs)
          part(0, 1, 0.047, 0.036, { ...at(n * 0.172 + 0.037, 0.107), ...metal })
      if (!simple)
        for (let i = 0; i < 5; i++) {
          part(0.246 + 0.144 * i, 0.317 + 0.144 * i, 0.234, 0.079, {
            ...at(0.066, 0.117),
            ...(i % 2 === 0 ? red : blue),
          })
          part(0.222 + 0.144 * i, 0.248 + 0.144 * i, 0.328, 0.144, {
            ...at(0.065, 0.121),
            ...metal,
          })
        }
      return
    }

    case 'B': {
      part(0, 0.127, 0.784, 0.623, { ...at(0.023, 0.084), ...sand, round: true, ring: true })
      part(0, 0.091, 0.532, 0.464, { ...at(0.023, 0.084), ...stone, round: true, ring: true })
      for (const n of signs)
        part(0, 0.913, 0.087, 0.178, {
          ...at(-0.268 + n * 0.099, -0.206),
          ...lattice,
          profile: taper(0.617, 0.866),
        })
      part(0.861, 1, 0.342, 0.241, { ...at(-0.268, -0.205), ...metal })
      part(0.102, 0.205, 0.112, 0.445, { ...at(-0.245, -0.001), ...amber })
      if (!simple)
        part(0, 0.044, 0.354, 0.305, { ...at(0.023, 0.084), ...amber, round: true, ring: true })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.224 + 0.201 * k + 0.224, 0.493 + 0.201 * k, 0.243, 0.184, {
            ...at(-0.272, -0.221),
            ...sand,
          })
      if (!simple) part(0.88, 0.978, 0.198, 0.276, { ...at(-0.24, -0.211), ...amber, round: true })
      return
    }

    case 'AFL': {
      part(0, 0.966, 0.42, 0.346, { ...at(0, -0.086), ...glass })
      part(0, 1, 0.129, 0.546, { ...at(-0.182, -0.041), ...ivory, yaw: -0.12 })
      part(0, 0.789, 0.154, 0.539, { ...at(0.19, 0.037), ...ivory, yaw: -0.175 })
      part(0, 0.513, 0.117, 0.478, { ...at(0.284, 0.111), ...ivory, yaw: -0.23 })
      part(0, 0.154, 0.421, 0.292, { ...at(-0.081, 0.12), ...lattice })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.122, 0.039, 0.052, { ...at(-0.141 + 0.121 * k, 0.269), ...amber })
      if (!simple) part(0.837, 0.974, 0.339, 0.232, { ...at(0.016, -0.104), ...clear })
      if (!simple) part(0, 0.924, 0.065, 0.214, { ...at(0.052, 0.054), ...lattice })
      return
    }

    case 'PCAR': {
      part(0, 0.043, 0.88, 0.618, { ...at(0, 0.028), ...stone, round: true, ring: true })
      part(0, 1, 0.14, 0.233, { ...at(-0.181, 0.027), ...lattice, cap: s.edge })
      part(0, 0.058, 0.251, 0.182, { ...at(-0.01, 0.027), ...planted })
      part(0.722, 0.79, 0.341, 0.087, { ...at(-0.275, 0.015), ...red })
      part(0, 0.251, 0.296, 0.107, { ...at(0.19, -0.192), ...metal, yaw: -0.272 })
      if (!simple)
        part(0.04, 0.049, 0.869, 0.61, { ...at(0, 0.028), ...ivory, round: true, ring: true })
      if (!simple) part(0.695, 0.853, 0.249, 0.265, { ...at(-0.15, 0.026), ...glass })
      if (!simple)
        for (const n of signs)
          part(0.036, 0.051, 0.071, 0.053, { ...at(n * 0.084, 0.28), ...ivory })
      return
    }

    case 'IDXX': {
      part(0, 0.94, 0.31, 0.582, { ...at(-0.168, -0.066), ...stone, yaw: -0.202 })
      part(0, 0.973, 0.321, 0.577, { ...at(0.153, -0.064), ...glass, yaw: 0.202 })
      part(0, 0.899, 0.164, 0.38, { ...at(0, 0.073), ...clear })
      for (const n of signs)
        part(0.936, 1, 0.347, 0.639, { ...at(n * 0.145, -0.038), ...metal, yaw: 0.202 * n })
      if (!simple)
        for (const n of signs)
          part(0, 0.905, 0.214, 0.119, { ...at(n * 0.158, 0.188), ...clear, yaw: 0.202 * n })
      if (!simple) part(0, 0.17, 0.344, 0.108, { ...at(-0.104, 0.281), ...ivory })
      if (!simple) part(0, 0.063, 0.255, 0.174, { ...at(0.223, 0.268), ...planted })
      return
    }

    case 'OKE': {
      part(0, 0.97, 0.481, 0.486, { ...at(0, 0), ...glass })
      for (const n of signs)
        part(0, 1, 0.119, 0.305, { panel: 'sideFrame', ...at(n * 0.209, n * 0.138), ...sand })
      for (const n of signs)
        part(0, 0.992, 0.348, 0.105, { panel: 'frontFrame', ...at(n * 0.125, n * 0.214), ...sand })
      if (!simple)
        for (let i = 1; i <= 5; i++)
          part(0.151 * i, 0.151 * i + 0.034, 0.508, 0.508, { ...at(0, 0), ...stone })
      if (!simple) part(0, 0.169, 0.302, 0.176, { ...at(-0.071, 0.249), ...clear })
      return
    }

    case 'NUE': {
      part(0, 0.554, 0.306, 0.472, { ...at(-0.209, -0.069), ...lattice, cap: s.vent })
      for (const n of signs)
        part(0, 0.862, 0.071, 0.147, { ...at(0.126 + n * 0.148, 0.088), ...sand })
      part(0.851, 1, 0.403, 0.19, { ...at(0.126, 0.088), ...metal })
      part(0.333, 0.373, 0.242, 0.632, { ...at(0.126, 0.084), ...red })
      part(0, 0.032, 0.753, 0.118, { ...at(0.003, 0.337), ...pool })
      if (!simple)
        for (const n of signs)
          part(0.292, 0.335, 0.333, 0.053, { ...at(0.131, -0.064 + 0.148 * n), ...metal })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.056 + 0.056 * k, 0.112 + 0.056 * k, 0.294, 0.123, {
            ...at(-0.247, 0.199),
            ...metal,
          })
      if (!simple) part(0.391, 0.469, 0.264, 0.077, { ...at(0.13, 0.104), ...amber })
      return
    }

    case 'LITE': {
      part(0, 0.582, 0.46, 0.51, { ...at(-0.076, -0.072), ...ivory, cap: s.vent })
      for (const n of signs) part(0, 0.935, 0.093, 0.235, { ...at(n * 0.269, -0.053), ...metal })
      part(0.912, 1, 0.627, 0.272, { ...at(0, -0.052), ...lattice })
      part(0.735, 0.782, 0.546, 0.513, { ...at(-0.015, -0.061), ...blue, round: true })
      part(0.476, 0.561, 0.122, 0.457, { ...at(0.115, 0.192), ...pool })
      if (!simple)
        part(0.633, 0.682, 0.546, 0.515, { ...at(-0.015, -0.061), ...amber, round: true })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.618, 0.91, 0.033, 0.478, { ...at(-0.014 + 0.092 * k, -0.054), ...clear })
      if (!simple) part(0.517, 0.586, 0.185, 0.097, { ...at(0.115, 0.387), ...glass })
      return
    }

    case 'DAL': {
      for (const n of signs) part(0, 0.646, 0.327, 0.508, { ...at(n * 0.183, -0.045), ...lattice })
      for (const n of signs)
        part(0.644, 0.83, 0.327, 0.508, {
          ...at(n * 0.183, -0.045),
          ...metal,
          round: true,
          profile: taper(0.53, 0.947),
        })
      part(0, 1, 0.082, 0.344, { ...at(0, 0.155), ...ivory, profile: taper(0.504, 0.622) })
      part(0.526, 0.597, 0.776, 0.151, { ...at(0.006, 0.146), ...red })
      if (!simple)
        for (const n of signs)
          part(0.553, 0.628, 0.347, 0.125, { ...at(n * 0.192, 0.182), ...ivory, yaw: 0.371 * n })
      if (!simple)
        for (const n of signs) part(0, 0.45, 0.287, 0.053, { ...at(n * 0.189, 0.207), ...stone })
      if (!simple)
        for (const n of signs)
          part(0.627, 0.693, 0.343, 0.517, { ...at(n * 0.183, -0.046), ...ivory })
      if (!simple) part(0, 0.031, 0.367, 0.142, { ...at(0, 0.33), ...pool })
      return
    }

    case 'BE': {
      part(0, 0.592, 0.314, 0.557, { ...at(-0.218, -0.063), ...glass, cap: s.solar })
      part(0, 0.893, 0.312, 0.374, { ...at(0.134, 0.006), ...stone })
      for (const n of signs) part(0, 1, 0.056, 0.14, { ...at(0.145 + 0.148 * n, 0.139), ...blue })
      part(0.891, 0.955, 0.351, 0.403, { ...at(0.145, 0.014), ...ivory })
      if (!simple)
        for (let i = 0; i < 8; i++)
          part(0.176 + i * 0.091, 0.213 + i * 0.091, 0.347, 0.39, { ...at(0.147, 0.019), ...metal })
      if (!simple) part(0, 0.146, 0.373, 0.114, { ...at(-0.122, 0.252), ...ivory })
      return
    }

    case 'GRMN': {
      part(0, 0.374, 0.706, 0.544, { ...at(0, 0), ...lattice })
      part(0.372, 0.861, 0.267, 0.241, { ...at(0.079, -0.105), ...glass })
      part(0.33, 0.576, 0.331, 0.147, { ...at(-0.163, 0.044), ...metal, yaw: 0.412 })
      part(0.533, 0.73, 0.124, 0.351, { ...at(-0.067, -0.051), ...blue, yaw: -0.382 })
      for (const n of signs)
        part(0.833, 1, 0.105, 0.355, { ...at(0.079 + 0.098 * n, -0.099), ...pool, yaw: -0.508 * n })
      if (!simple)
        for (const n of signs)
          part(0.34, 0.423, 0.118, 0.191, { ...at(0.281 * n, 0.197), ...clear })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.189, 0.121, 0.047, { ...at(k * 0.201, 0.266), ...ivory })
      return
    }

    case 'HONA': {
      part(0, 0.437, 0.675, 0.542, { ...at(0, 0), ...metal, cap: s.vent })
      part(0.429, 1, 0.149, 0.149, { ...at(0, 0), ...stone, round: true })
      part(0.536, 0.666, 0.616, 0.613, { ...at(0, 0), ...blue, round: true })
      part(0.765, 0.913, 0.414, 0.416, { ...at(0, 0), ...lattice, round: true })
      part(0.703, 0.753, 0.124, 0.436, { ...at(-0.139, 0.164), ...ivory, yaw: -0.647 })
      part(0.703, 0.753, 0.124, 0.436, { ...at(0.139, -0.164), ...ivory, yaw: -0.647 })
      if (!simple)
        part(0.871, 0.938, 0.417, 0.418, { ...at(0, 0), ...metal, round: true, ring: true })
      if (!simple)
        part(0.638, 0.691, 0.617, 0.613, { ...at(0, 0), ...metal, round: true, ring: true })
      if (!simple)
        for (const n of signs)
          part(0.407, 0.594, 0.063, 0.124, { ...at(n * 0.294, -0.202), ...amber })
      return
    }

    case 'IMO': {
      part(0, 1, 0.147, 0.653, { ...at(0, -0.007), ...clear })
      for (const n of signs)
        part(0, 0.714 - 0.122 * n, 0.314, 0.232, {
          ...at(n * 0.218, -0.171),
          ...glass,
          yaw: -0.132 * n,
        })
      for (const n of signs)
        part(0, 0.539 + 0.152 * n, 0.316, 0.211, {
          ...at(n * 0.219, 0.128),
          ...ivory,
          yaw: 0.157 * n,
        })
      part(0, 0.053, 0.517, 0.118, { ...at(0, 0.324), ...planted })
      if (!simple)
        for (const n of signs)
          part(0.327, 0.412, 0.082, 0.212, { ...at(n * 0.21, 0.024), ...glass })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0.011, 0.346, 0.042, 0.069, { ...at(0.207 * n + 0.075 * k, 0.223), ...lattice })
      return
    }

    case 'AME': {
      part(0, 0.724, 0.453, 0.221, { ...at(0, -0.156), ...lattice })
      part(0, 0.912, 0.11, 0.117, { ...at(0, 0.043), ...amber, round: true })
      part(0.862, 0.91, 0.068, 0.447, { ...at(0.105, 0.129), ...red, yaw: 0.893 })
      part(0, 1, 0.098, 0.092, { ...at(-0.284, 0.043), ...metal })
      part(0, 0.56, 0.098, 0.092, { ...at(0.284, 0.043), ...metal })
      part(0, 0.267, 0.639, 0.59, { ...at(0, 0.047), ...glass, round: true, ring: true })
      if (!simple)
        for (let k = -3; k <= 3; k++)
          part(0, 0.742 - 0.056 * k, 0.075, 0.076, {
            ...at(0.284 * Math.sin(k * 0.39), 0.045 + 0.26 * Math.cos(k * 0.39)),
            ...ivory,
          })
      return
    }

    case 'KEYS': {
      part(0, 0.325, 0.673, 0.191, { ...at(0, 0.242), ...lattice, cap: s.solar })
      part(0, 0.61, 0.651, 0.251, { ...at(-0.028, 0.015), ...glass, cap: s.solar })
      part(0, 1, 0.618, 0.235, { ...at(-0.059, -0.217), ...lattice, cap: s.solar })
      if (!simple)
        for (let i = 0; i < 9; i++)
          part(0.052, 0.264 + 0.116 * Math.cos(1.54 * i), 0.053, 0.064, {
            ...at(-0.295 + 0.072 * i, 0.342),
            ...amber,
          })
      if (!simple) part(0, 0.431, 0.102, 0.369, { ...at(0.298, -0.101), ...planted })
      return
    }

    case 'CCEP': {
      for (const n of signs)
        part(0, 0.956 - 0.044 * n, 0.187, 0.498, { ...at(n * 0.144, -0.104), ...lattice })
      part(0, 0.952, 0.126, 0.441, { ...at(0, -0.098), ...red })
      part(0, 0.168, 0.613, 0.141, { ...at(-0.071, 0.224), ...metal })
      part(0, 0.119, 0.11, 0.384, { ...at(0.194, 0.081), ...metal })
      if (!simple)
        for (let i = 0; i < 6; i++)
          part(0.149, 0.323, 0.059, 0.059, {
            ...at(-0.309 + 0.081 * i, 0.225),
            ...red,
            round: true,
            profile: taper(0.446),
          })
      if (!simple)
        for (const n of signs)
          part(0.122, 0.85, 0.065, 0.437, { panel: 'sideFin', ...at(n * 0.264, -0.09), ...ivory })
      return
    }

    case 'VMRK': {
      part(0, 0.827, 0.486, 0.428, { ...at(0, -0.057), ...glass })
      part(0.822, 1, 0.348, 0.239, { ...at(-0.063, -0.148), ...metal })
      part(0.821, 0.851, 0.441, 0.144, { ...at(-0.012, 0.079), ...planted })
      for (const n of signs)
        part(0, 0.878, 0.057, 0.509, { panel: 'sidePier', ...at(n * 0.232, -0.047), ...ivory })
      if (!simple)
        for (let i = 0; i < 4; i++)
          part(0.148 + 0.172 * i, 0.179 + 0.172 * i, 0.534, 0.462, { ...at(0, -0.058), ...ivory })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0, 0.828, 0.044, 0.081, {
              ...at(k * 0.158, 0.172 * n),
              ...ivory,
              yaw: -0.482 * k * n,
            })
      return
    }

    case 'RBLX': {
      part(0, 0.68, 0.444, 0.408, { ...at(0.123, -0.148), ...glass })
      part(0.621, 1, 0.282, 0.302, { ...at(-0.109, -0.142), ...metal })
      part(0, 0.632, 0.254, 0.438, { ...at(-0.227, -0.127), ...ivory })
      part(0, 0.537, 0.56, 0.101, { ...at(0.02, 0.089), ...stone })
      part(0.136, 0.504, 0.429, 0.034, { ...at(-0.016, 0.14), ...blue })
      part(0, 0.241, 0.203, 0.246, { ...at(0.246, 0.179), ...sand })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0.328 + 0.096 * n, 0.397 + 0.096 * n, 0.108, 0.029, {
              ...at(k * 0.122 - 0.021, 0.153),
              ...(k === 0 ? red : n > 0 ? ivory : blue),
            })
      if (!simple) part(0.413, 0.697, 0.109, 0.209, { ...at(-0.238, 0.089), ...red })
      return
    }

    case 'INFY': {
      part(0, 0.714, 0.769, 0.299, { ...at(0, -0.092), ...sand })
      for (const n of signs) part(0, 0.63, 0.167, 0.407, { ...at(n * 0.305, 0.116), ...ivory })
      part(0.71, 0.91, 0.37, 0.363, {
        ...at(0, -0.047),
        ...amber,
        round: true,
        profile: taper(0.467),
      })
      part(0.902, 1, 0.096, 0.096, { ...at(0, -0.047), ...ivory, round: true })
      part(0, 0.714, 0.317, 0.206, { ...at(0, 0.093), ...ivory })
      if (!simple)
        for (let i = 0; i < 5; i++)
          part(0, 0.678, 0.041, 0.059, { ...at(i * 0.089 - 0.176, 0.204), ...sand })
      if (!simple) part(0.803, 0.838, 0.31, 0.313, { ...at(0, -0.047), ...amber, round: true })
      if (!simple) part(0.67, 0.742, 0.41, 0.41, { ...at(0, -0.047), ...ivory, round: true })
      if (!simple)
        for (const n of signs) part(0.613, 0.67, 0.197, 0.58, { ...at(n * 0.308, 0.051), ...amber })
      return
    }
    default:
      plan satisfies never
  }
}
