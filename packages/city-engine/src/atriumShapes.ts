import type { AtriumStudiesPlan } from './atriumSites'
import type { SiteParts } from './siteParts'
export function atriumShape(plan: AtriumStudiesPlan, model: SiteParts) {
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
  } = model
  const red = { skin: s.enamel, color: { r: 0.739, g: 0.153, b: 0.093 } }
  const sand = { skin: s.enamel, color: { r: 0.672, g: 0.455, b: 0.296 } }
  const blue = { skin: s.enamel, color: { r: 0.076, g: 0.217, b: 0.417 } }
  const pool = { skin: s.enamel, color: { r: 0.136, g: 0.581, b: 0.729 } }
  switch (plan) {
    case 'E': {
      part(0, 0.763, 0.217, 0.342, { ...at(-0.26, 0.073), ...lattice, yaw: 0.134, cap: s.garden })
      part(0, 1, 0.315, 0.313, { ...at(0, -0.183), ...glass, yaw: -0.09, cap: s.garden })
      part(0, 0.884, 0.229, 0.419, { ...at(0.267, 0.069), ...glass, yaw: -0.178, cap: s.garden })
      for (const n of signs)
        part(0.459 + 0.176 * n, 0.529 + 0.176 * n, 0.316, 0.094, {
          ...at(n * 0.134, -0.002, 1.24),
          ...clear,
          yaw: -0.62 * n,
        })
      if (!simple)
        for (const n of signs)
          part(0.455 + 0.176 * n, 0.478 + 0.176 * n, 0.32, 0.101, {
            ...at(n * 0.135, 0.019, 1.29),
            ...metal,
            yaw: -0.62 * n,
          })
      if (!simple)
        for (const y of [0.373, 0.712])
          part(y, y + 0.019, 0.321, 0.319, { ...at(0, -0.183), ...ivory, yaw: -0.09 })
      return
    }

    case 'HON': {
      part(0, 0.749, 0.496, 0.383, { ...at(0, -0.063), ...glass })
      part(0.712, 1, 0.365, 0.292, {
        ...at(0.062, -0.044),
        ...lattice,
        yaw: 0,
        profile: taper(0.704, 0.631),
      })
      part(0.67, 0.849, 0.531, 0.226, {
        ...at(-0.007, 0.128),
        ...clear,
        yaw: 0,
        profile: flare(0.773),
      })
      part(0.835, 0.876, 0.554, 0.237, { ...at(-0.007, 0.128), ...red })
      if (!simple)
        for (let i = 0; i < 7; i++)
          part(0.083 + i * 0.08, 0.102 + i * 0.08, i % 2 ? 0.143 : 0.233, 0.04, {
            ...at(-0.136, 0.134),
            ...ivory,
          })
      if (!simple) part(0.133, 0.567, 0.043, 0.081, { ...at(0.086, 0.151), ...stone })
      return
    }

    case 'ORLY': {
      part(0, 0.647, 0.447, 0.382, { ...at(-0.104, -0.126), ...sand })
      part(0.614, 0.791, 0.536, 0.416, { ...at(-0.093, -0.084), ...stone, profile: taper(0.771) })
      part(0.753, 1, 0.373, 0.091, { ...at(-0.146, -0.049), ...planted })
      part(0, 0.473, 0.25, 0.253, { ...at(0.236, 0.022), ...stone, round: true })
      if (!simple)
        for (const n of signs)
          part(0, 0.394, 0.173, 0.074, { ...at(-0.104 + n * 0.121, 0.072), ...glass })
      if (!simple)
        for (const y of [0.043, 0.182, 0.336, 0.466])
          part(y, y + 0.066, 0.313, 0.311, {
            ...at(0.236, 0.022),
            ...stone,
            round: true,
            ring: true,
          })
      if (!simple) part(0.426, 0.467, 0.493, 0.182, { ...at(-0.107, 0.133), ...planted })
      if (!simple) part(0.831, 0.911, 0.207, 0.064, { ...at(-0.1, -0.072), ...ivory })
      return
    }

    case 'RACE': {
      part(0, 0.64, 0.433, 0.413, { ...at(0.087, -0.066), ...glass, cap: s.vent })
      part(0, 0.926, 0.164, 0.537, { ...at(-0.253, -0.032), ...red, profile: taper(0.726, 0.68) })
      part(0.312, 1, 0.191, 0.199, { ...at(0.219, -0.119), ...red, round: true })
      part(0.794, 0.964, 0.524, 0.151, { ...at(-0.011, -0.117, 1.42), ...red })
      part(0.081, 0.228, 0.435, 0.181, { ...at(-0.013, 0.165), ...metal })
      if (!simple) part(0.473, 0.621, 0.127, 0.506, { ...at(-0.039, 0.015), ...stone })
      if (!simple)
        for (const n of [0, 1, 2, 3])
          part(0.787, 0.977, 0.019, 0.178, { ...at(-0.184 + n * 0.116, -0.117, 1.54), ...ivory })
      if (!simple) part(0.09, 0.162, 0.272, 0.189, { ...at(0.054, 0.324), ...metal })
      return
    }

    case 'KMI': {
      part(0, 1, 0.409, 0.349, { ...at(0.001, -0.121), ...lattice })
      for (const n of signs)
        part(0, 0.754, 0.127, 0.133, { ...at(n * 0.263, -0.023), ...metal, round: true })
      for (const n of signs)
        part(0.283, 0.362, 0.113, 0.352, { ...at(n * 0.161, 0.142), ...metal, yaw: -0.557 * n })
      part(0.341, 0.416, 0.239, 0.244, { ...at(0, 0.284), ...red, round: true, ring: true })
      if (!simple) part(0, 0.313, 0.187, 0.201, { ...at(0, 0.175), ...clear })
      if (!simple)
        for (const n of signs)
          for (const y of [0.124, 0.468, 0.704])
            part(y, y + 0.037, 0.146, 0.154, { ...at(n * 0.263, -0.023), ...stone, round: true })
      if (!simple) part(0.31, 0.464, 0.044, 0.044, { ...at(0, 0.284), ...metal, round: true })
      return
    }

    case 'FCX': {
      part(0, 0.68, 0.339, 0.532, { ...at(-0.184, -0.072), ...sand })
      part(0, 0.493, 0.206, 0.417, { ...at(0.077, -0.126), ...stone })
      part(0, 0.281, 0.228, 0.314, { ...at(0.244, 0.125), ...lattice })
      for (const n of signs)
        part(0.647, 0.921 + 0.079 * n, 0.233, 0.209, {
          ...at(-0.193, n * 0.133 - 0.06),
          ...amber,
          round: true,
        })
      part(0.204, 0.267, 0.348, 0.093, { ...at(0.093, 0.15), ...clear })
      if (!simple)
        for (const k of [0, 1, 2, 3])
          part(0.146 + 0.137 * k, 0.198 + 0.137 * k, 0.357, 0.361, {
            ...at(0.095 - 0.053 * k, 0.021),
            ...sand,
            yaw: -0.076 * k,
          })
      if (!simple)
        for (const n of signs)
          part(0.872 + 0.079 * n, 0.928 + 0.069 * n, 0.247, 0.223, {
            ...at(-0.191, n * 0.133 - 0.06),
            ...metal,
            round: true,
            ring: true,
          })
      return
    }

    case 'GM': {
      for (const n of signs) part(0, 0.612, 0.278, 0.548, { ...at(0.187 * n, -0.061), ...glass })
      for (const n of signs)
        part(0.587, 0.929, 0.285, 0.556, {
          ...at(0.187 * n, -0.061),
          ...ivory,
          profile: taper(0.189, 0.937),
        })
      part(0, 1, 0.102, 0.683, { ...at(0, 0.027), ...blue })
      if (!simple) part(0.04, 0.239, 0.246, 0.141, { ...at(0, 0.32), ...clear })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1])
            part(0.067, 0.588, 0.131, 0.028, { ...at(0.273 * n, 0.166 * k - 0.064), ...metal })
      if (!simple) part(0.123, 0.877, 0.075, 0.694, { ...at(0, 0.031), ...pool })
      return
    }

    case 'TDG': {
      part(0, 0.711, 0.371, 0.332, { ...at(0, -0.097), ...lattice })
      part(0.679, 0.81, 0.612, 0.142, { ...at(0, 0.005), ...metal })
      for (const k of [-1, 0, 1])
        part(0.717, 0.924 + k * 0.076, 0.169, 0.484, {
          ...at(k * 0.197, 0.011 + 0.036 * k),
          ...ivory,
          yaw: 0.319 * k,
          profile: taper(0.679, 0.937),
        })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.771, 0.807, 0.18, 0.501, {
            ...at(k * 0.197, 0.011 + 0.036 * k),
            ...red,
            yaw: 0.319 * k,
          })
      if (!simple)
        for (const n of signs)
          part(0.027, 0.593, 0.059, 0.379, { panel: 'sideFin', ...at(0.164 * n, -0.097), ...stone })
      return
    }

    case 'FDX': {
      part(0, 1, 0.683, 0.286, { ...at(0, -0.184), ...blue, cap: s.vent })
      for (const k of [-1, 0, 1])
        part(0.153, 0.237, 0.11, 0.473, { ...at(k * 0.134, 0.12), ...rail, yaw: 0.421 * k })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.213, 0.391, 0.095, 0.094, { ...at(k * 0.221, 0.318), ...amber })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0, 0.161, 0.084, 0.091, { ...at(k * 0.109, 0.054), ...metal })
      if (!simple)
        for (const y of [0.514, 0.558, 0.606])
          part(y, y + 0.027, 0.638, 0.036, { ...at(0, -0.041), ...ivory })
      return
    }

    case 'DDOG': {
      part(0, 0.747, 0.635, 0.349, { ...at(0, -0.102), ...stone, cap: s.vent })
      for (const i of simple ? [0, 2, 4] : [0, 1, 2, 3, 4]) {
        const h = [0.31, 0.53, 1, 0.489, 0.669][i],
          x = (i - 2) * 0.127
        part(0.065, h, 0.107, 0.138, { ...at(x, 0.118), ...lattice })
        if (!simple) part(h - 0.117, h, 0.114, 0.156, { ...at(x, 0.126), ...pool })
      }
      if (!simple) part(0.024, 0.086, 0.703, 0.54, { ...at(0, 0.011), ...metal })
      return
    }

    case 'COR': {
      for (const n of signs)
        part(0, 0.868 + n * 0.132, 0.227, 0.453, {
          ...at(0.256 * n, -0.027),
          ...ivory,
          cap: s.clinic,
        })
      part(0.449, 0.604, 0.334, 0.206, { ...at(0, -0.006), ...clear })
      part(0, 0.164, 0.213, 0.141, { ...at(0, 0.249), ...ivory })
      if (!simple)
        for (const n of signs)
          part(0.149, 0.859 + n * 0.132, 0.232, 0.461, { ...at(0.256 * n, -0.027), ...glass })
      if (!simple)
        for (const n of signs)
          part(0.064, 0.227 + 0.058 * n, 0.076, 0.11, { ...at(0.112 * n, 0.259), ...ivory })
      if (!simple) part(0.434, 0.467, 0.365, 0.251, { ...at(0, -0.006), ...pool })
      return
    }

    case 'TRP': {
      part(0, 1, 0.424, 0.387, { ...at(-0.037, -0.042), ...lattice })
      for (const k of [-1, 0, 1])
        part(0, 0.818 + 0.131 * k, 0.078, 0.086, {
          ...at(0.247 * Math.sin(k * 1.411) - 0.036, 0.228 * Math.cos(k * 1.411) - 0.017),
          ...amber,
          round: true,
        })
      part(0, 0.269, 0.273, 0.239, { ...at(0.194, 0.213), ...ivory, cap: s.vent })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.099, 0.172, 0.083, 0.332, { ...at(0.131 * k, 0.162), ...amber, yaw: 0.681 * k })
      if (!simple)
        for (const y of [0.248, 0.558, 0.84])
          part(y, y + 0.032, 0.46, 0.431, { ...at(-0.037, -0.042), ...metal })
      return
    }

    case 'BSX': {
      part(0, 1, 0.237, 0.398, { ...at(0, 0.044), ...clear, cap: s.clinic })
      for (const n of signs)
        part(0, 0.717, 0.252, 0.519, { ...at(0.233 * n, -0.074), ...glass, yaw: -0.083 * n })
      part(0, 0.092, 0.562, 0.301, { ...at(0, 0.224, 0.45), ...planted })
      if (!simple)
        for (const n of signs)
          for (const h of [0.125, 0.243, 0.36, 0.474, 0.588])
            part(h, h + 0.046, 0.267, 0.53, { ...at(0.233 * n, -0.074), ...ivory, yaw: -0.083 * n })
      if (!simple)
        part(0.816, 0.971, 0.194, 0.234, { ...at(0, 0.173), ...pool, profile: taper(0.787) })
      return
    }

    case 'AEP': {
      part(0, 1, 0.411, 0.379, { ...at(-0.125, -0.064), ...glass })
      part(0, 0.833, 0.081, 0.129, { ...at(0.193, 0.05), ...metal, profile: taper(0.361) })
      for (const k of [-1, 0, 1])
        part(0.415 + k * 0.179, 0.469 + k * 0.179, 0.359, 0.083, {
          ...at(0.175, 0.061),
          ...stone,
          yaw: 0.29,
        })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.337 + k * 0.179, 0.427 + k * 0.179, 0.078, 0.073, {
            ...at(0.316, 0.011),
            ...ivory,
            round: true,
            profile: flare(0.456),
          })
      if (!simple)
        for (const k of [-2, -1, 0, 1, 2])
          part(0.077, 0.964, 0.018, 0.058, { ...at(-0.117 + k * 0.086, 0.134), ...amber })
      return
    }

    case 'CI': {
      part(0, 0.185, 0.691, 0.648, { ...at(0, 0.019, 0.428), ...planted })
      for (const n of signs)
        part(0, 0.67, 0.143, 0.592, { ...at(0.26 * n, 0.022), ...ivory, cap: s.garden })
      part(0.119, 1, 0.442, 0.156, { ...at(0, -0.219), ...clear })
      if (!simple)
        for (const n of signs)
          for (const k of signs)
            part(0.041, 0.732 + n * k * 0.097, 0.167, 0.186, {
              ...at(0.258 * n, 0.223 * k),
              ...glass,
              cap: s.garden,
            })
      if (!simple) part(0.023, 0.289, 0.413, 0.114, { ...at(0, 0.24), ...clear })
      if (!simple) part(0.178, 0.194, 0.296, 0.148, { ...at(0, 0.024), ...pool, exposedTop: true })
      return
    }

    case 'BCS': {
      part(0, 0.943, 0.483, 0.467, { ...at(0, -0.064), ...glass })
      part(0.931, 0.97, 0.349, 0.336, { ...at(0, -0.064), ...amber })
      if (simple) part(0.931, 1, 0.492, 0.476, { ...at(0, -0.064), ...blue })
      else
        for (const n of signs)
          for (const k of signs) {
            part(0, 1, 0.074, 0.082, { ...at(0.222 * n, 0.207 * k - 0.064), ...blue })
          }
      part(0.188, 0.237, 0.588, 0.203, { ...at(0, 0.199), ...metal })
      if (!simple) part(0, 0.196, 0.287, 0.161, { ...at(0, 0.213), ...clear })
      if (!simple)
        for (const y of [0.366, 0.487, 0.602, 0.795])
          part(y, y + 0.021, 0.501, 0.489, { ...at(0, -0.064), ...metal })
      return
    }

    case 'GWW': {
      part(0, 0.864, 0.509, 0.341, { ...at(-0.076, -0.109), ...glass, cap: s.vent })
      part(0, 1, 0.133, 0.177, { ...at(0.225, -0.061), ...metal })
      part(0, 0.749, 0.536, 0.187, { ...at(-0.037, 0.113), ...lattice })
      if (!simple)
        for (const k of [0, 1, 2, 3])
          part(0.626 + k * 0.103, 0.659 + k * 0.103, 0.145, 0.2, { ...at(0.225, -0.061), ...stone })
      if (!simple)
        for (const n of signs)
          for (const k of [-1, 0, 1]) {
            part(0.281 + 0.204 * k, 0.417 + 0.204 * k, 0.204, 0.116, {
              ...at(-0.037 + n * 0.126, 0.223),
              ...(n * k > 0 ? red : amber),
            })
          }
      return
    }

    case 'VRT': {
      part(0, 1, 0.529, 0.309, { ...at(0, -0.132), ...stone, cap: s.vent })
      part(0, 0.383, 0.643, 0.262, { ...at(0, 0.161), ...glass })
      for (const n of signs)
        part(0.359, 0.449, 0.237, 0.239, {
          ...at(n * 0.162, 0.162),
          ...metal,
          round: true,
          ring: true,
        })
      for (const n of signs) part(0, 0.944, 0.055, 0.114, { ...at(0.299 * n, -0.027), ...pool })
      if (!simple)
        for (const k of [-2, -1, 0, 1, 2])
          part(0.393, 0.997, 0.034, 0.141, { ...at(0.108 * k, 0.024), ...metal })
      if (!simple)
        for (const n of signs)
          part(0.354, 0.421, 0.079, 0.074, { ...at(n * 0.162, 0.162), ...ivory, round: true })
      return
    }

    case 'MFC': {
      part(0, 0.603, 0.534, 0.462, { panel: 'sidePier', ...at(0, -0.086), ...ivory })
      part(0.57, 0.853, 0.423, 0.396, { ...at(0, -0.086), ...glass })
      part(0.79, 1, 0.342, 0.292, { ...at(0, -0.086), ...planted, profile: taper(0.564) })
      part(0.393, 0.48, 0.63, 0.167, { ...at(0, 0.191), ...sand })
      if (!simple)
        for (const k of [-2, -1, 0, 1, 2])
          part(0, 0.407, 0.042, 0.057, { ...at(k * 0.127, 0.233), ...ivory, round: true })
      if (!simple)
        part(0.48, 0.538, 0.542, 0.13, { ...at(0, 0.196), ...ivory, profile: taper(0.688) })
      if (!simple)
        for (const n of signs)
          part(0.09, 0.578, 0.101, 0.454, { ...at(0.212 * n, -0.096), ...lattice })
      return
    }

    case 'LYG': {
      part(0, 1, 0.518, 0.249, { panel: 'frontFrame', ...at(0, -0.216), ...sand })
      part(0, 0.044, 0.532, 0.451, { ...at(0, 0.021, 0.42), ...pool })
      for (const k of simple ? [-2, 0, 2] : [-2, -1, 0, 1, 2]) {
        const yaw = k * 0.647
        for (const i of simple ? [0] : [0, 1]) {
          const r = 0.323 - i * 0.103
          part(0, 0.44 - 0.206 * i, 0.227 - i * 0.084, 0.102, {
            ...at(r * Math.sin(yaw), r * Math.cos(yaw) - 0.031),
            ...ivory,
            yaw: yaw,
          })
        }
      }
      if (!simple) part(0.482, 0.91, 0.531, 0.261, { ...at(0, -0.198), ...glass })
      return
    }

    case 'ASX': {
      part(0, 1, 0.656, 0.259, { ...at(0, -0.139), ...lattice, cap: s.vent })
      for (const k of [-1, 0, 1])
        part(0, 0.219 + 0.082 * k, 0.198, 0.207, { ...at(0.229 * k, 0.173), ...pool, round: true })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.195 + 0.082 * k, 0.259 + 0.082 * k, 0.222, 0.228, {
            ...at(0.229 * k, 0.173),
            ...ivory,
            round: true,
            ring: true,
          })
      if (!simple)
        for (const k of [-1, 0, 1])
          part(0.154, 0.822, 0.037, 0.055, { ...at(0.229 * k, 0.013), ...metal })
      if (!simple) part(0.816, 0.848, 0.51, 0.127, { ...at(0, -0.03), ...pool })
      return
    }

    case 'KMB': {
      part(0, 1, 0.332, 0.341, { ...at(-0.151, 0.098), ...ivory, round: true, ring: true })
      part(0, 0.705, 0.286, 0.294, { ...at(0.186, 0.081), ...ivory, round: true, ring: true })
      part(0, 0.548, 0.647, 0.248, { ...at(0, -0.151), ...sand })
      part(0.221, 0.647, 0.272, 0.037, { ...at(0.174, -0.073), ...ivory })
      if (!simple)
        part(0.928, 0.996, 0.218, 0.227, { ...at(-0.15, 0.098), ...sand, round: true, ring: true })
      if (!simple)
        part(0.655, 0.702, 0.191, 0.193, { ...at(0.182, 0.088), ...sand, round: true, ring: true })
      if (!simple) part(0.102, 0.206, 0.333, 0.149, { ...at(0, -0.097), ...lattice })
      return
    }

    case 'URI': {
      part(0, 0.146, 0.569, 0.467, { ...at(-0.063, -0.036), ...stone })
      for (const n of signs)
        part(0.137, 0.662 + n * 0.227, 0.106, 0.173, {
          ...at(-0.057 + n * 0.146, -0.029),
          ...metal,
          profile: taper(0.551),
        })
      for (const n of signs)
        part(0.653 + n * 0.227, 0.773 + n * 0.227, 0.281, 0.209, {
          ...at(0.011 + n * 0.166, -0.024),
          ...amber,
        })
      if (!simple)
        for (const n of signs)
          part(0.718 + n * 0.227, 0.764 + n * 0.227, 0.293, 0.218, {
            ...at(0.011 + n * 0.166, -0.024),
            ...clear,
          })
      if (!simple)
        for (const n of signs)
          part(0, 0.181, 0.131, 0.543, { ...at(-0.046 + n * 0.273, -0.039), ...stone, round: true })
      if (!simple)
        for (const n of signs)
          part(0.263, 0.502 + n * 0.129, 0.125, 0.199, {
            ...at(-0.057 + n * 0.146, -0.029),
            ...lattice,
          })
      return
    }

    case 'APD': {
      part(0, 1, 0.602, 0.309, { ...at(0, -0.133), ...glass })
      for (const n of signs)
        part(0, 0.558 + n * 0.143, 0.208, 0.252, {
          ...at(n * 0.187, 0.179),
          ...ivory,
          round: true,
          profile: taper(0.77),
        })
      part(0.33, 0.411, 0.456, 0.087, { ...at(0, 0.087), ...metal })
      if (!simple)
        for (const n of signs)
          part(0.33, 0.409, 0.077, 0.254, { ...at(n * 0.187, 0.081), ...metal })
      if (!simple)
        for (const y of [0.153, 0.302, 0.448, 0.596, 0.741, 0.872])
          belt(y, 0.62, 0.321, { ...at(0, -0.133), ...stone })
      return
    }

    case 'APO': {
      part(0, 1, 0.501, 0.319, { ...at(0, -0.083), ...glass, cap: s.edge })
      for (const i of simple ? [0, 2] : [0, 1, 2, 3]) {
        part(0, 0.49 - i * 0.111, 0.577 + i * 0.065, 0.431 + i * 0.049, {
          ...at(0, 0.019 + 0.033 * i),
          ...stone,
          round: true,
        })
      }
      part(0.048, 0.128, 0.231, 0.143, { ...at(0, 0.319), ...amber })
      if (!simple)
        for (const n of signs)
          part(0.45, 0.948, 0.036, 0.339, { ...at(n * 0.214, -0.08), ...metal })
      return
    }

    case 'MPWR': {
      part(0, 0.562, 0.536, 0.328, { ...at(0, -0.128), ...ivory })
      part(0.027, 1, 0.414, 0.322, { ...at(0, 0.069), ...stone, cap: s.chip })
      part(0.816, 0.956, 0.132, 0.363, { ...at(0.053, -0.091), ...amber })
      if (!simple)
        for (const n of signs)
          for (const k of [-2, -1, 0, 1, 2])
            part(0.115, 0.443, 0.146, 0.033, { ...at(n * 0.27, 0.069 + k * 0.071), ...metal })
      if (!simple) part(0.342, 0.939, 0.131, 0.064, { ...at(0.053, -0.232), ...amber })
      return
    }
    default:
      plan satisfies never
  }
}
