import type { TideStudiesPlan } from './tideSites'
import type { SiteParts } from './siteParts'
export function tideShape(plan: TideStudiesPlan, model: SiteParts) {
  const {
    part,
    simple,
    s,
    rail,
    metal,
    taper,
    flare,
    belt,
    ivory,
    stone,
    amber,
    planted,
    clear,
    glass,
    lattice,
    signs,
    at,
    light,
  } = model
  const red = { skin: s.enamel, color: { r: 0.739, g: 0.153, b: 0.093 } }
  const sand = { skin: s.enamel, color: { r: 0.672, g: 0.455, b: 0.296 } }
  const blue = { skin: s.enamel, color: { r: 0.076, g: 0.217, b: 0.417 } }
  const pool = { skin: s.enamel, color: { r: 0.136, g: 0.581, b: 0.729 } }
  switch (plan) {
    case '601881.SH': {
      const tower = { ...at(-0.041, -0.04), round: true }
      part(0, 1, 0.358, 0.395, { ...tower, ...lattice, cap: s.edge })
      part(0, 0.194, 0.504, 0.42, { ...at(0.102, 0.071, 0), ...clear })
      for (const n of signs) {
        const loop = { ...at(0.078 * n, 0.04 * n, 2), round: true, ring: true } as const
        const h = 0.558 + 0.173 * n
        part(h, h + 0.065, 0.621, 0.498, { ...loop, ...(n === 1 ? metal : amber), yaw: n * 0.359 })
        if (!simple) part(h - 0.043, h, 0.586, 0.435, { ...loop, ...blue, yaw: n * 0.359 })
      }
      return
    }
    case '600011.SH': {
      const stack = { ...at(0.337, -0.23, 2), round: true }
      part(0, 1, 0.121, 0.121, { ...stack, ...ivory, profile: taper(0.593) })
      part(0, 0.711, 0.61, 0.291, { ...at(-0.064, -0.172), ...stone, cap: s.vent })
      for (let i = 0; i < 4; i++) {
        const face = at(0.195 * i - 0.294, 0.163)
        part(0, 0.311, 0.183, 0.366, { ...face, ...lattice })
        if (!simple)
          part(0.311, 0.377, 0.19, 0.377, { ...face, ...metal, profile: taper(0.22, 0.977) })
      }
      if (!simple) for (const y of [0.765, 0.867, 0.963]) belt(y, 0.09, 0.09, { ...stack, ...red })
      return
    }
    case '603019.SH': {
      for (const n of signs) {
        for (let i = 0; i < 2; i++) {
          const h = 1 - i * 0.279 - (n + 1) * 0.071
          const bay = at(0.246 * n, 0.348 * (i - 0.5))
          part(0, h, 0.241, 0.327, { ...bay, ...lattice, cap: s.vent })
          if (!simple) for (const y of [0.34, 0.714]) belt(y * h, 0.253, 0.343, { ...bay, ...rail })
        }
      }
      part(0, 0.192, 0.183, 0.815, { ...at(0, 0, 0), ...blue })
      return
    }
    case '600760.SH': {
      part(0, 0.254, 0.621, 0.506, { ...ivory })
      part(0.254, 1, 0.151, 0.748, { ...at(0, 0, 2), ...clear, profile: taper(0.62, 0.72) })
      for (const n of signs) {
        const wing = { ...at(0.222 * n, 0.047), yaw: n * 0.542 }
        part(0.254, 0.416, 0.393, 0.235, { ...wing, ...metal, profile: taper(0.868, 0.638) })
        if (!simple) part(0.416, 0.443, 0.341, 0.155, { ...wing, ...ivory })
        part(0, 0.263, 0.063, 0.165, { ...at(0.299 * n, 0.001), ...lattice })
      }
      if (!simple) part(0.075, 0.152, 0.291, 0.182, { ...at(0, 0.277, 2), ...red })
      return
    }
    case '001289.SZ': {
      part(0, 0.016, 0.838, 0.771, { ...pool, exposedTop: true })
      for (const n of signs) {
        const h = n < 0 ? 1 : 0.704
        const post = { ...at(0.212 * n, 0.179 * n), round: true }
        part(0.016, h - 0.095, 0.097, 0.097, { ...post, ...ivory, profile: taper(0.536) })
        part(h - 0.121, h, 0.121, 0.132, { ...post, ...metal })
        if (!simple)
          for (let i = 0; i < 3; i++) {
            const yaw = (i * Math.PI * 2) / 3 + n * 0.223
            part(h - 0.042, h, 0.031, 0.206, {
              ...at(post.x + 0.106 * Math.sin(yaw), post.z + 0.106 * Math.cos(yaw), 2),
              ...ivory,
              yaw,
            })
          }
      }
      part(0.016, 0.17, 0.159, 0.157, { ...at(-0.214, 0.196), ...lattice, cap: s.edge })
      return
    }
    case '601872.SH': {
      part(0, 0.219, 0.419, 0.784, { ...stone, profile: flare(0.659, 0.797) })
      part(0.219, 0.269, 0.462, 0.807, { ...amber })
      part(0.269, 0.495, 0.436, 0.362, { ...at(0, -0.186), ...lattice })
      part(0.495, 0.72, 0.459, 0.291, { ...at(0, -0.216), ...ivory })
      part(0.72, 0.889, 0.392, 0.231, { ...at(0, -0.234), ...ivory })
      part(0.889, 1, 0.157, 0.126, { ...at(0, -0.248), ...red })
      if (!simple) {
        for (const h of [0.615, 0.811])
          belt(h, h > 0.7 ? 0.412 : 0.471, h > 0.7 ? 0.261 : 0.304, {
            ...at(0, -0.226, 2),
            ...glass,
          })
        for (const n of signs)
          part(0.269, 0.304, 0.031, 0.379, { ...at(0.187 * n, 0.187, 2), ...rail })
      }
      return
    }
    case '688361.SH': {
      part(0, 0.301, 0.738, 0.646, { ...lattice })
      part(0.301, 0.472, 0.532, 0.483, { ...at(0, 0), ...ivory })
      for (const n of signs) {
        const pillar = at(0.242 * n, -0.064)
        part(0.461, 1, 0.081, 0.18, { ...pillar, ...metal })
      }
      part(0.927, 1, 0.571, 0.21, { ...at(0, -0.064, 2), ...metal })
      const lens = { ...at(0, 0.006, 2), round: true, ring: true } as const
      part(0.652, simple ? 0.937 : 0.85, 0.336, 0.336, { ...lens, ...clear })
      if (!simple) {
        part(0.84, 0.952, 0.217, 0.217, { ...lens, ...stone })
        belt(0.691, 0.361, 0.361, { ...lens, ...light })
        part(0.472, 0.503, 0.285, 0.285, { ...at(0, 0.013, 2), ...blue, round: true })
      }
      return
    }
    case '688808.SH': {
      part(0, 0.185, 0.84, 0.528, { ...glass })
      const signal = simple
        ? [0.27, 0.336, 1, 0.635, 0.278]
        : [0.235, 0.395, 0.313, 0.735, 1, 0.573, 0.312, 0.357, 0.27]
      const size = 0.815 / signal.length
      for (const [i, h] of signal.entries()) {
        const column = at((i - (signal.length - 1) * 0.5) * size)
        part(0.185, h, size * 0.771, 0.263, { ...column, ...(h > 0.51 ? lattice : stone) })
        if (!simple && h > 0.56) belt(h - 0.052, size * 0.867, 0.279, { ...column, ...light })
      }
      return
    }
    case '600176.SH': {
      part(0, 0.307, 0.724, 0.658, { ...sand })
      part(0.307, 1, 0.225, 0.594, { ...at(-0.211), ...glass, cap: s.vent })
      const bobbin = { ...at(0.201, 0.064), round: true }
      part(0.307, 0.744, 0.317, 0.317, { ...bobbin, ...ivory })
      part(0.744, 0.79, 0.366, 0.366, { ...bobbin, ...metal })
      part(0.307, 0.366, 0.366, 0.366, { ...bobbin, ...metal })
      part(0.594, 0.637, 0.368, 0.222, { ...at(-0.042, 0.064, 2), ...clear })
      if (!simple) {
        for (const n of signs)
          part(0.632, 0.661, 0.363, 0.027, { ...at(-0.046, 0.064 + 0.082 * n, 2), ...rail })
        for (const y of [0.426, 0.514, 0.598, 0.664]) belt(y, 0.331, 0.331, { ...bobbin, ...glass })
      }
      return
    }
    case '600547.SH': {
      const shaft = at(-0.119, -0.061)
      part(0, 0.783, 0.353, 0.336, { ...shaft, ...lattice, profile: taper(0.642) })
      part(0, 0.298, 0.694, 0.289, { ...at(0.035, -0.204, 0), ...stone })
      part(0, 0.021, 0.831, 0.114, { ...at(0, 0.342), ...pool })
      part(0.783, 0.869, 0.457, 0.252, { ...shaft, ...ivory })
      for (const n of signs)
        part(0.869, 1, 0.208, 0.208, {
          ...at(-0.119 + 0.121 * n, -0.061, 2),
          ...amber,
          round: true,
          ring: true,
        })
      if (!simple) {
        for (const y of [0.241, 0.479, 0.704])
          belt(y, 0.364 - 0.126 * y, 0.347 - 0.127 * y, { ...shaft, ...metal })
        part(0.092, 0.121, 0.107, 0.327, { ...at(0.167, 0.092, 2), ...amber })
      }
      return
    }
    case '300498.SZ': {
      part(0, 1, 0.432, 0.213, { ...at(0, -0.274), ...glass, cap: s.garden })
      for (const n of signs) {
        const wing = at(0.28 * n, 0.126)
        part(0, 0.221, 0.182, 0.458, { ...wing, ...sand })
        part(0.221, 0.297, 0.224, 0.487, { ...wing, ...ivory, profile: taper(0.095, 0.967) })
        if (!simple)
          for (const z of [-0.026, 0.133, 0.277])
            part(0.092, 0.14, 0.194, 0.109, { ...at(0.281 * n, z, 2), ...glass })
      }
      part(0, 0.026, 0.291, 0.546, { ...at(0, 0.129), ...planted })
      return
    }
    case '001399.SZ': {
      part(0, 0.204, 0.699, 0.682, { ...metal })
      for (let i = 0; i < 3; i++) {
        const pane = at(0, -0.216 + i * 0.211)
        const h = 1 - i * 0.249
        part(0.204, h, 0.601, 0.074, {
          panel: 'frontFin',
          ...pane,
          ...(i === 0 ? clear : i === 1 ? glass : blue),
        })
        if (!simple)
          for (const n of signs)
            part(0.204, h, 0.031, 0.089, { ...at(0.305 * n, pane.z, 2), ...stone })
      }
      return
    }
    case '600346.SH': {
      part(0, 0.109, 0.785, 0.695, { ...stone })
      for (let i = 0; i < 3; i++) {
        const tube = { ...at(0.148 * i - 0.284, 0.031 - 0.116 * i), round: true }
        const h = [0.721, 1, 0.816][i]
        part(0.109, h, 0.136, 0.136, { ...tube, ...metal })
        if (!simple)
          for (const y of [0.327, 0.575, 0.844])
            belt(0.109 + y * (h - 0.109), 0.158, 0.158, { ...tube, ...rail })
      }
      part(0.109, 0.444, 0.302, 0.302, { ...at(0.186, 0.141), round: true, ...ivory, cap: s.edge })
      part(0.291, 0.342, 0.509, 0.073, { ...at(-0.046, 0.088, 2), yaw: -0.144, ...amber })
      if (!simple)
        part(0.413, 0.466, 0.071, 0.387, { ...at(0.071, -0.056, 2), yaw: 0.32, ...amber })
      return
    }
    case '688120.SH': {
      const table = { ...at(-0.049, 0.035), round: true }
      part(0, 0.336, 0.704, 0.704, { ...table, ...stone })
      part(0.336, 0.414, 0.675, 0.675, { ...table, ...blue })
      part(0.414, 0.487, 0.56, 0.56, { ...table, ...metal, ring: true })
      part(0, 1, 0.153, 0.226, { ...at(0.306, -0.156), ...glass })
      part(0.819, 0.946, 0.454, 0.194, { ...at(0.136, -0.083, 2), ...ivory, yaw: 0.463 })
      part(0.617, 0.856, 0.28, 0.28, { ...at(-0.009, -0.018, 2), round: true, ...metal })
      if (!simple) {
        part(0.572, 0.638, 0.332, 0.332, { ...at(-0.009, -0.018, 2), round: true, ...amber })
        belt(0.256, 0.718, 0.718, { ...table, ...rail })
      }
      return
    }

    case '601888.SH': {
      for (const n of signs) {
        const wing = { ...at(0.241 * n, 0.025 * n), round: true, yaw: n * 0.339 }
        part(0, n < 0 ? 1 : 0.868, 0.321, 0.716, {
          ...wing,
          ...ivory,
          profile: flare(0.814, 0.914),
          cap: s.garden,
        })
        if (!simple)
          for (const h of [0.214, 0.485, 0.717]) belt(h, 0.309, 0.728, { ...wing, ...glass })
      }
      part(0.485, 0.591, 0.278, 0.131, { ...at(0, 0.034, 2), ...clear })
      part(0, 0.125, 0.17, 0.414, { ...at(0, 0.097), ...planted, round: true })
      return
    }
    case '601390.SH': {
      for (const n of signs) {
        const wing = at(n * 0.246)
        part(0, 1, 0.192, 0.521, { ...wing, ...lattice, cap: s.edge })
        part(0, 0.047, 0.042, 0.812, { ...at(n * 0.097, 0, 0), ...metal })
        if (!simple) for (const h of [0.359, 0.618]) belt(h, 0.201, 0.532, { ...wing, ...rail })
      }
      part(0.819, 0.933, 0.482, 0.401, { ...at(0, 0, 2), ...ivory })
      part(0.702, 0.819, 0.433, 0.342, { ...at(0, 0, 2), ...stone, profile: flare(0.889, 0.881) })
      return
    }
    case '600104.SH': {
      part(0, 0.497, 0.69, 0.526, { ...at(0, -0.103), ...stone })
      for (let i = 0; i < 3; i++) {
        const x = 0.226 * (i - 1)
        part(0.497, 1 - i * 0.132, 0.225, 0.56, {
          ...at(x, -0.103),
          ...ivory,
          profile: taper(0.226, 0.953),
        })
      }
      part(0, 0.038, 0.407, 0.311, { ...at(0, 0.253, 2), ...metal })
      part(0.038, 0.118, 0.121, 0.201, { ...at(-0.038, 0.285, 3), ...red })
      if (!simple) {
        part(0.118, 0.162, 0.099, 0.128, {
          ...at(-0.038, 0.261, 3),
          ...clear,
          profile: taper(0.78),
        })
        part(0.35, 0.399, 0.454, 0.127, { ...at(0, 0.195, 2), ...blue })
        for (const n of signs) part(0, 0.39, 0.056, 0.096, { ...at(n * 0.217, 0.175, 2), ...ivory })
      }
      return
    }
    case '001232.SZ': {
      part(0, 0.524, 0.716, 0.651, { ...glass })
      part(0.524, 0.592, 0.789, 0.739, { ...planted })
      part(0.592, 1, 0.321, 0.346, { ...at(-0.063, 0.019), ...stone, cap: s.chip })
      for (const n of signs) {
        part(0.592, 0.633, 0.059, 0.517, { ...at(0.267 * n, 0, 2), ...amber })
        if (!simple) {
          part(0.592, 0.667, 0.105, 0.107, {
            ...at(0.267 * n, 0.249 * n, 2),
            ...metal,
            round: true,
          })
          part(0.592, 0.633, 0.211, 0.053, { ...at(0.172 * n, -0.116 * n, 2), ...amber })
          for (const z of [-0.066, 0.011, 0.092])
            part(0.595, 0.676, 0.08, 0.028, { ...at(0.173 * n - 0.063, z, 2), ...ivory })
        }
      }
      return
    }
    case '600015.SH': {
      part(0, 0.432, 0.698, 0.642, { ...glass })
      part(0.432, 0.494, 0.674, 0.639, { ...metal })
      for (const n of signs) {
        part(0.494, 1, 0.134, 0.553, { ...at(0.237 * n), ...ivory })
        part(0.494, 1, 0.338, 0.113, { ...at(0, 0.219 * n), ...sand })
      }
      if (!simple) {
        part(0.494, 0.932, 0.297, 0.297, { ...at(0, 0, 0), ...red })
        for (const n of signs) belt(0.354, 0.149, 0.555, { ...at(0.237 * n), ...rail })
      }
      return
    }
    case '001280.SZ': {
      for (let i = 0; i < 5; i++) {
        const strata = { ...at(0.04 * Math.sin(i), 0.037 * Math.cos(i), i), yaw: (i - 2) * 0.188 }
        part(i * 0.2, (i + 1) * 0.2, 0.564, 0.521, {
          ...strata,
          ...[sand, ivory, amber, stone, glass][i],
          profile: taper(0.941),
        })
        if (!simple && i !== 0) belt(0.2 * i, 0.573, 0.532, { ...strata, ...metal })
      }
      return
    }
    case '000166.SZ': {
      const frame = at(-0.05, 0.029)
      part(0, 0.841, 0.432, 0.415, { ...frame, ...lattice })
      part(0.841, 0.928, 0.388, 0.383, { ...frame, ...stone })
      part(0.928, 1, 0.453, 0.428, { ...frame, ...metal })
      part(0, 0.983, 0.093, 0.161, { ...at(0.206, 0.07, 2), ...ivory })
      part(0, 0.136, 0.628, 0.552, { ...at(0, 0, 0), ...clear })
      if (!simple) {
        for (let i = 0; i < 8; i++)
          belt(0.208 + 0.095 * i, i % 2 === 1 ? 0.116 : 0.166, 0.172, {
            ...at(0.223, 0.072, 2),
            ...blue,
          })
        belt(0.917, 0.411, 0.403, { ...frame, ...rail })
      }
      return
    }
    case '601633.SH': {
      const office = at(0.081, -0.169)
      part(0, 0.481, 0.57, 0.368, { ...office, ...ivory })
      part(0.481, 0.846, 0.594, 0.384, { ...office, ...stone, profile: taper(0.895, 0.825) })
      part(0.846, 1, 0.537, 0.333, { ...office, ...metal, cap: s.edge })
      part(0, 0.362, 0.493, 0.213, { ...at(-0.118, 0.19), ...glass, cap: s.vent })
      part(0.173, 0.234, 0.198, 0.227, { ...at(-0.066, 0.046, 2), ...red })
      if (!simple) {
        for (const n of signs)
          part(0.448, 0.87, 0.044, 0.118, { ...at(0.254 * n + 0.076, -0.057, 2), ...ivory })
        belt(0.347, 0.593, 0.375, { ...office, ...glass })
      }
      return
    }
    case '000100.SZ': {
      part(0, 0.203, 0.794, 0.538, { ...stone })
      for (const [i, tone] of [red, planted, blue].entries())
        part(0.203, 1 - i * 0.084, 0.191, 0.281, { ...at((i - 1) * 0.229, -0.053), ...tone })
      part(0.203, 0.778, 0.684, 0.047, { ...at(0, 0.129, 2), ...clear })
      if (!simple) {
        for (const x of [-0.331, -0.112, 0.112, 0.331])
          part(0.188, 0.766, 0.021, 0.098, { ...at(x, 0.124, 3), ...rail })
        part(0.188, 0.262, 0.715, 0.086, { ...at(0, 0.158, 3), ...metal })
      }
      return
    }
    case '002493.SZ': {
      part(0, 0.021, 0.883, 0.825, { ...pool })
      part(0.021, 0.124, 0.794, 0.715, { ...metal, round: true })
      for (let i = 0; i < 3; i++) {
        const angle = 0.413 + i * 2.094
        const tank = { ...at(0.244 * Math.cos(angle), 0.195 * Math.sin(angle)), round: true }
        part(0.121, 0.412, 0.213, 0.213, { ...tank, ...ivory, cap: s.edge })
        if (!simple) belt(0.307, 0.224, 0.224, { ...tank, ...sand })
      }
      part(0.121, 1, 0.119, 0.119, { ...at(0.095, -0.177, 2), ...stone, round: true })
      if (!simple) {
        part(0.121, 0.756, 0.085, 0.085, { ...at(0.213, -0.101, 2), ...lattice, round: true })
        part(0.344, 0.384, 0.403, 0.036, { ...at(0.05, -0.028, 2), ...amber, yaw: -0.568 })
        part(0.344, 0.386, 0.047, 0.318, { ...at(0.031, -0.021, 2), ...amber })
      }
      return
    }
    case '002938.SZ': {
      const tower = at(0, -0.028)
      part(0, 0.936, 0.459, 0.469, { ...tower, ...glass })
      part(0, 0.207, 0.651, 0.576, { ...metal })
      for (const n of signs) {
        part(0.174, 1, 0.083, 0.054, { ...at(0.092, n * 0.25 - 0.028, 2), ...amber })
        if (!simple) {
          part(0.557, 0.63, 0.227, 0.049, { ...at(0.015, n * 0.263 - 0.028, 2), ...sand })
          part(0.37, 0.628, 0.088, 0.041, { ...at(-0.118, n * 0.265 - 0.028, 2), ...amber })
        }
      }
      part(0.937, 1, 0.091, 0.54, { ...at(0.092, -0.028, 3), ...amber })
      if (!simple) part(0.936, 0.971, 0.128, 0.221, { ...at(-0.092, -0.075, 2), ...stone })
      return
    }
    case '601800.SH': {
      part(0, 0.089, 0.884, 0.764, { ...pool })
      for (const n of signs) {
        part(0.084, 0.175, 0.315, 0.483, { ...at(0.24 * n), ...sand, round: true })
        part(0.175, 0.303, 0.334, 0.151, {
          ...at(0.278 * n),
          ...metal,
          profile: taper(0.967, 0.801),
        })
        if (!simple) {
          for (const m of signs)
            part(0.175, n === 1 ? 0.704 : 0.947, 0.078, 0.074, {
              ...at(0.303 * n, m * 0.121, 2),
              ...glass,
              profile: taper(0.612, 0.78),
            })
          const h = n === 1 ? 0.752 : 1
          part(h - 0.062, h, 0.071, 0.307, { ...at(0.303 * n, 0, 3), ...ivory })
          part(0.271, 0.356, 0.271, 0.124, { ...at(0.312 * n, 0, 2), ...stone })
          part(0.212, 0.29, 0.134, 0.121, { ...at(0.146 * n, 0, 2), ...stone })
          part(0.089, 0.226, 0.081, 0.116, { ...at(0.098 * n, 0, 2), ...stone })
          part(0.523, 0.552, 0.074, 0.275, { ...at(0.303 * n, 0, 2), ...metal })
        }
      }
      if (simple)
        part(0.159, 1, 0.075, 0.308, {
          ...at(-0.303, -0.041),
          ...lattice,
          profile: taper(0.838, 0.263),
        })
      return
    }
    case '000538.SZ': {
      const seed = { ...at(0, -0.217), round: true }
      part(0, 0.807, 0.309, 0.329, { ...seed, ...lattice })
      part(0.807, 1, 0.31, 0.324, { ...seed, ...sand, profile: taper(0.091) })
      for (const n of signs) {
        part(0, 0.29, 0.197, 0.574, { ...at(0.263 * n, 0.069), ...ivory })
        if (!simple)
          for (const z of [-0.113, 0.068, 0.249])
            part(0.29, 0.338, 0.168, 0.141, { ...at(0.263 * n, z, 2), ...planted })
      }
      part(0.202, 0.255, 0.372, 0.078, { ...at(0, 0.278, 2), ...sand })
      part(0, 0.096, 0.314, 0.278, { ...at(0, 0.118), ...planted })
      return
    }
    case '603296.SH': {
      part(0, 0.29, 0.692, 0.67, { ...stone })
      part(0.29, 0.372, 0.724, 0.686, { ...ivory })
      for (const n of signs) {
        const frame = at(0.166 * n, -0.028 - 0.075 * n)
        const h = n === 1 ? 1 : 0.816
        part(0.372, h, 0.224, 0.14, { ...frame, ...metal })
        part(0.423, h - 0.043, 0.19, 0.033, { ...at(frame.x, frame.z + 0.075, 2), ...blue })
      }
      if (!simple) {
        part(0.116, 0.153, 0.611, 0.052, { ...at(0, 0.343, 2), ...light })
        for (const n of signs)
          part(0.09, 0.182, 0.073, 0.071, { ...at(0.218 * n, 0.342, 3), ...amber })
      }
      return
    }
    default:
      plan satisfies never
  }
}
