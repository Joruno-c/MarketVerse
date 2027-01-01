import type { WharfStudiesPlan } from './wharfSites'
import type { SiteParts } from './siteParts'
export function wharfShape(plan: WharfStudiesPlan, model: SiteParts) {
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
    case '0966.HK': {
      const p = at(0.051, -0.076)
      part(0, 0.971, 0.451, 0.486, { ...p, ...glass, cap: s.vent })
      part(0, 0.534, 0.486, 0.154, { ...at(0.041, 0.221), ...clear })
      part(0, 0.263, 0.576, 0.088, { ...at(0.032, 0.318), ...clear })
      part(0.882, 1, 0.467, 0.419, { ...p, ...stone, profile: taper(0.33, 0.83) })
      if (!simple) {
        for (const n of [-1, 0, 1]) {
          part(0, 0.921, 0.023, 0.071, { ...at(0.051 + n * 0.211, 0.175), ...amber })
          part(0.919, 1, 0.023, 0.144, { ...at(0.051 + n * 0.076, 0.136, 1.34), ...amber })
        }
        part(0.518, 0.542, 0.513, 0.173, { ...at(0.042, 0.218), ...planted })
        part(0.243, 0.27, 0.593, 0.087, { ...at(0.032, 0.314), ...planted })
      }
      return
    }
    case '1364.HK': {
      for (const n of signs) {
        const h = n > 0 ? 1 : 0.713,
          p = at(0.226 * n, -0.171)
        part(0, h, 0.296, 0.297, { ...p, ...ivory, round: true })
        part(0.308, 0.369, 0.305, 0.308, { ...p, ...planted, round: true })
        if (!simple) {
          part(h - 0.147, h, 0.306, 0.312, { ...p, ...stone, round: true, profile: taper(0.417) })
          part(0.37, 0.427, 0.31, 0.317, { ...p, ...amber, round: true })
          part(0.456, 0.481, 0.313, 0.313, { ...p, ...metal, round: true })
          part(0.289, 0.33, 0.367, 0.293, {
            ...at(n * 0.162, 0.187, 1.44),
            ...planted,
            yaw: n * 0.33,
            profile: taper(0.655, 0.344),
          })
        }
      }
      part(0, 0.302, 0.737, 0.318, { ...at(0.012, 0.161), ...sand })
      if (!simple)
        for (const n of signs) part(0, 0.223, 0.265, 0.109, { ...at(0.146 * n, 0.327), ...rail })
      return
    }
    case '0670.HK': {
      for (const n of signs) {
        part(0, 0.756, 0.084, 0.637, { ...at(n * 0.364, -0.026), ...ivory })
        part(0, 0.732, 0.132, 0.061, { ...at(n * 0.315, 0.306), ...glass })
        if (!simple) {
          for (const h of [0.136, 0.287, 0.447, 0.613])
            belt(h, 0.137, 0.081, { ...at(n * 0.315, 0.316), ...blue })
        }
      }
      part(0, 0.887, 0.76, 0.078, { ...at(0, -0.315), ...stone })
      part(0.727, 1, 0.877, 0.713, { ...at(0, -0.019, 1.46), ...metal, profile: taper(0.729) })
      if (!simple)
        for (const i of [-1, 0, 1])
          part(0.701, 0.905, 0.896, 0.047, { ...at(0, 0.028 + 0.252 * i, 1.71), ...lattice })
      return
    }
    case '9901.HK': {
      for (let i = 0; i < 3; i++) {
        const h = [0.762, 1, 0.635][i],
          x = -0.219 + i * 0.211,
          z = 0.065 - 0.049 * i
        part(0, h, 0.184, 0.48, { ...at(x, z), ...ivory })
        part(0, h, 0.199, 0.088, { ...at(x, z + 0.229), ...[blue, amber, planted][i], round: true })
        if (!simple) {
          for (const y of [0.069, 0.743, 0.824])
            belt(h * y, 0.21, 0.099, { ...at(x, z + 0.233), ...metal, round: true })
        }
      }
      if (!simple) part(0.197, 0.639, 0.059, 0.087, { ...at(0.225, -0.284), ...red })
      return
    }
    case '6862.HK': {
      const p = at(-0.06, 0.018)
      part(0, 0.634, 0.47, 0.479, { ...p, ...glass, round: true })
      part(0.627, 0.728, 0.529, 0.526, { ...p, ...red, round: true, profile: taper(0.808) })
      part(0.253, 0.323, 0.748, 0.748, { ...p, ...metal, ring: true, round: true })
      const tower = at(0.279, -0.096)
      part(0, 1, 0.184, 0.207, { ...tower, ...red })
      part(0.801, 0.906, 0.216, 0.251, { ...tower, ...clear })
      if (!simple) {
        for (let i = 0; i < 7; i++) {
          const a = 1.16 + i * 0.724
          part(0.318, 0.36, 0.082, 0.082, {
            ...at(-0.06 + 0.323 * Math.sin(a), 0.018 + 0.323 * Math.cos(a)),
            ...(i % 2 ? amber : ivory),
            round: true,
          })
        }
        for (const n of signs)
          part(0, 0.267, 0.044, 0.059, { ...at(-0.056 + n * 0.222, 0.247), ...stone })
        belt(0.119, 0.492, 0.498, { ...p, ...amber, round: true })
      }
      return
    }
    case '3939.HK': {
      for (let i = 0; i < 5; i++) {
        const w = 0.799 - i * 0.12,
          p = at(i * 0.026 - 0.055, 0.018 - i * 0.031, 1 + i * 0.081)
        const h = i * 0.183
        part(h, h + 0.184, w, w * 0.921, {
          ...p,
          ...(i % 2 ? stone : sand),
          profile: taper(0.764, 0.814),
        })
        if (!simple) part(h + 0.001, h + 0.038, w + 0.023, w * 0.939, { ...p, ...metal })
      }
      part(0.898, 1, 0.193, 0.239, { ...at(0.065, -0.084, 1.65), ...amber, yaw: 0.437 })
      if (!simple) {
        part(0.062, 0.164, 0.609, 0.099, { ...at(0.067, 0.267, 1.34), ...stone, yaw: -0.447 })
        part(0.145, 0.183, 0.142, 0.087, { ...at(0.211, 0.334, 1.39), ...amber, yaw: -0.447 })
      }
      return
    }
    case '2688.HK': {
      part(0, 1, 0.432, 0.232, { ...at(-0.148, -0.239), ...glass, cap: s.garden })
      for (const i of [-1, 0, 1]) {
        const x = 0.27 * i
        const a = at(x, 0.192)
        part(0, 0.382 + 0.062 * i, 0.179, 0.193, { ...a, ...metal, round: true })
        if (!simple) {
          part(0.241, 0.315, 0.192, 0.207, { ...a, ...blue, round: true })
          part(0.28, 0.33, 0.077, 0.304, { ...at(x, 0.036), ...blue })
          part(0.029, 0.279, 0.036, 0.046, { ...at(x, -0.057), ...rail })
        }
      }
      part(0.277, 0.339, 0.664, 0.103, { ...at(0, -0.062, 1.5), ...blue })
      part(0, 0.608, 0.241, 0.203, { ...at(0.225, -0.207), ...lattice })
      return
    }
    case '2588.HK': {
      part(0, 1, 0.242, 0.576, { ...at(0, -0.056), ...glass, cap: s.vent })
      for (const n of signs) {
        const a = at(n * 0.239, 0.019)
        const engine = at(n * 0.275, 0.126)
        part(0.514, 0.761, 0.342, 0.298, {
          ...a,
          ...metal,
          yaw: n * 0.482,
          profile: taper(0.73, 0.279),
        })
        part(0.181, 0.556, 0.151, 0.154, { ...engine, ...blue, round: true })
        if (!simple) {
          part(0.169, 0.216, 0.134, 0.151, { ...engine, ...stone, round: true })
          belt(0.218, 0.166, 0.165, { ...engine, ...ivory, round: true })
          part(0.734, 0.846, 0.062, 0.084, { ...at(0.355 * n, -0.047), ...amber })
        }
      }
      if (!simple) part(0.663, 0.775, 0.262, 0.589, { ...at(0, -0.056), ...ivory })
      return
    }
    case '1099.HK': {
      for (const i of [-1, 0, 1]) {
        const x = -0.105 + i * 0.164
        part(0, 0.865, 0.043, 0.448, { ...at(x, -0.033), ...lattice })
        if (!simple)
          for (let n = 0; n < 3; n++) {
            const h = 0.052 + 0.267 * n
            part(h, h + 0.218, 0.122, 0.299, {
              ...at(x + 0.081, 0.048, 1.38),
              ...((i + n) % 2 ? blue : ivory),
            })
          }
      }
      part(0.844, 0.907, 0.555, 0.511, { ...at(-0.031, -0.032, 1.84), ...metal })
      part(0, 1, 0.134, 0.284, { ...at(0.302, -0.139), ...clear, cap: s.vent })
      if (!simple)
        for (const y of [0.229, 0.495, 0.773])
          part(y, y + 0.04, 0.556, 0.51, { ...at(-0.026, -0.032, 1.34), ...stone })
      return
    }

    case '3998.HK': {
      for (let i = 0; i < 5; i++) {
        const h = i * 0.198,
          p = at(-0.011, -0.019)
        const w = 0.692 - 0.031 * i
        part(h, h + 0.208, w, 0.546, {
          ...p,
          ...(i === 1 ? blue : ivory),
          round: true,
          profile: flare(0.756, 0.804),
        })
        if (!simple) part(h + 0.19, h + 0.204, w + 0.026, 0.552, { ...p, ...stone, round: true })
      }
      part(0, 1, 0.064, 0.065, { ...at(0.008, 0.239), ...metal })
      if (!simple) {
        part(0.679, 0.796, 0.096, 0.089, { ...at(0.013, 0.291), ...amber, ring: true })
        for (const i of [-2, -1, 0, 1, 2])
          part(0.33 + i * 0.129, 0.39 + i * 0.129, 0.097, 0.066, {
            ...at(i % 2 ? 0.021 : -0.014, 0.252),
            ...rail,
          })
      }
      return
    }
    case '2076.HK': {
      for (const n of signs) {
        const h = 0.863 - 0.137 * n
        part(0, h, 0.284, 0.297, { ...at(n * 0.205, n * 0.141), ...glass, cap: s.garden })
        part(h * 0.48, h * 0.79, 0.239, 0.166, {
          ...at(n * 0.148, n * 0.141 + 0.177),
          ...pool,
          profile: flare(0.635),
        })
        if (!simple) {
          for (let i = -1; i <= 1; i++)
            part(h * 0.613, h * 0.683, 0.035, 0.059, {
              ...at(n * 0.148 + i * 0.056, n * 0.141 + 0.254),
              ...ivory,
              round: true,
            })
          part(0.11, 0.199, 0.314, 0.333, { ...at(n * 0.205, n * 0.141), ...blue })
        }
      }
      part(0.282, 0.344, 0.381, 0.102, { ...at(0.001, 0.037, 1.45), ...pool, yaw: -0.571 })
      return
    }
    case '2638.HK': {
      for (const i of [-1, 0, 1]) {
        const x = 0.24 * i
        const hall = at(x, 0.049)
        const h = 0.892 + 0.108 * i
        const flue = at(x, -0.216)
        part(0, 0.404, 0.209, 0.343, { ...hall, ...ivory })
        part(0, h, 0.096, 0.103, { ...flue, ...stone, round: true, profile: taper(0.598) })
        if (!simple) {
          part(0.339, 0.378, 0.044, 0.221, { ...at(x, -0.118), ...metal })
          part(0.302, 0.419, 0.061, 0.288, { ...hall, ...lattice })
          part(h - 0.141, h - 0.088, 0.076, 0.081, { ...flue, ...red, round: true })
        }
      }
      if (!simple) part(0, 0.067, 0.835, 0.178, { ...at(0.011, 0.315, 0.52), ...pool })
      return
    }
    case '0177.HK': {
      const back = at(0.011, -0.208)
      part(0, 0.721, 0.534, 0.223, { ...back, ...ivory })
      part(0.688, 1, 0.727, 0.411, { ...back, ...stone, profile: taper(0.741, 0.183) })
      for (const n of signs) {
        const p = at(n * 0.273, 0.089)
        part(0, 0.466, 0.209, 0.437, { ...p, ...ivory })
        part(0.453, 0.65, 0.289, 0.614, { ...p, ...stone, profile: taper(0.144, 0.694) })
        if (!simple) {
          part(0.176, 0.33, 0.109, 0.063, { ...at(n * 0.273, 0.316), ...lattice })
          part(0.099, 0.392, 0.058, 0.185, { ...at(n * 0.175, 0.017), ...sand })
          part(0, 0.188, 0.124, 0.159, { ...at(n * 0.102, 0.299), ...planted })
        }
      }
      if (!simple) {
        part(0, 0.059, 0.163, 0.499, { ...at(0, 0.165, 0.468), ...pool })
        part(0.272, 0.546, 0.258, 0.045, { ...at(0, -0.093), ...glass })
        part(0.082, 0.139, 0.412, 0.098, { ...at(0, 0.082, 1.5), ...metal })
      }
      return
    }
    case '9660.HK': {
      const p = at(0, -0.106)
      part(0, 1, 0.598, 0.29, { ...p, ...stone, cap: s.chip })
      for (const n of signs) {
        const a = at(n * 0.184, 0.131)
        part(0, 0.612, 0.247, 0.247, { ...a, ...lattice, round: true })
        part(0.602, 0.771, 0.319, 0.319, { ...a, ...metal, round: true, profile: flare(0.742) })
        if (!simple) {
          part(0.759, 0.806, 0.265, 0.265, { ...a, ...blue, round: true })
          part(0.794, 0.827, 0.161, 0.165, { ...a, ...pool, round: true })
          for (let i = 0; i < 3; i++)
            part(0.186 + i * 0.222, 0.23 + i * 0.222, 0.093, 0.246, {
              ...at(n * 0.317, -0.106),
              ...amber,
            })
        }
      }
      return
    }
    case '3958.HK': {
      part(0, 0.246, 0.757, 0.529, { ...at(0.013, 0.033, 0.53), ...clear })
      for (const i of [-1, 0, 1]) {
        const h = 1 - 0.169 * Math.abs(i)
        const yaw = i === 0 ? 0.47 : -0.47
        const p = at(0.227 * i, -0.028)
        part(0.221, h, 0.257, 0.207, { ...p, ...glass, yaw })
        if (!simple) {
          part(0.212, h, 0.034, 0.041, {
            ...at(
              0.227 * i + 0.104 * Math.cos(yaw) + 0.1 * Math.sin(yaw),
              -0.028 + 0.1 * Math.cos(yaw) - 0.104 * Math.sin(yaw),
            ),
            ...ivory,
          })
          part(h - 0.067, h, 0.275, 0.224, { ...p, ...metal, yaw })
          belt(0.52, 0.272, 0.218, { ...p, ...ivory, yaw })
        }
      }
      if (!simple) part(0.205, 0.238, 0.789, 0.553, { ...at(0.013, 0.033, 0.6), ...planted })
      return
    }
    case '2249.HK': {
      const fab = at(-0.023, 0.059)
      part(0, 0.512, 0.69, 0.457, { ...fab, ...stone })
      part(0.362, 1, 0.53, 0.123, { ...at(0.022, -0.186), ...glass })
      for (const i of [-1, 0, 1]) {
        const x = 0.184 * i - 0.023
        const p = at(x, 0.051, 1.32)
        part(0.489, 0.598, 0.124, 0.325, { ...p, ...(i < 0 ? red : i > 0 ? pool : planted) })
        if (!simple) {
          part(0.089, 0.378, 0.088, 0.118, { ...at(x, 0.257), ...lattice })
          part(0.664, 0.91, 0.127, 0.086, { ...at(x + 0.037, -0.139), ...clear })
        }
      }
      if (!simple) part(0.959, 1, 0.572, 0.163, { ...at(0.022, -0.186), ...metal })
      return
    }
    case '1186.HK': {
      for (const n of signs) {
        const p = at(n * 0.275, -0.061)
        part(0, 0.594, 0.126, 0.379, { ...p, ...stone })
        part(0, 0.089, 0.046, 0.815, { ...at(n * 0.109, 0.016, 0.46), ...metal })
        if (!simple) part(0.55, 0.687, 0.226, 0.413, { ...p, ...amber })
      }
      part(0.578, 0.851, 0.788, 0.429, { ...at(0, -0.061, 1.36), ...lattice })
      part(0.847, 1, 0.704, 0.368, { ...at(0, -0.061, 1.4), ...glass })
      if (!simple) {
        part(0.981, 1, 0.738, 0.395, { ...at(0, -0.061, 1.58), ...metal })
        for (let i = -3; i <= 3; i++)
          part(0, 0.046, 0.349, 0.052, { ...at(0, i * 0.114, 0.313), ...sand })
      }
      return
    }
    case '6198.HK': {
      for (const n of signs) {
        part(0, 0.782, 0.106, 0.239, { ...at(n * 0.202, -0.153), ...blue })
        if (!simple) {
          part(0.131, 0.238, 0.277, 0.152, { ...at(n * 0.202, -0.153), ...lattice })
          part(0.748, 0.796, 0.118, 0.709, { ...at(n * 0.091, -0.029, 1.5), ...metal })
        }
      }
      part(0.714, 0.792, 0.529, 0.294, { ...at(0, -0.153, 1.36), ...blue })
      part(0.76, 0.854, 0.205, 0.765, { ...at(0, 0.023, 1.56), ...lattice })
      part(0.774, 1, 0.123, 0.134, { ...at(0.028, -0.216, 1.78), ...blue })
      part(simple ? 0 : 0.321, 0.434, 0.391, 0.146, { ...at(0.033, 0.279), ...amber })
      if (!simple) {
        part(0, 0.045, 0.828, 0.355, { ...at(0, 0.22, 0.4), ...pool })
        for (const n of signs)
          part(0.433, 0.784, 0.015, 0.02, { ...at(0.033 + 0.076 * n, 0.279), ...stone })
        for (let i = 0; i < 3; i++)
          part(0, 0.129, 0.161, 0.167, {
            ...at(0.327, -0.308 + i * 0.186),
            ...(i === 1 ? ivory : red),
          })
      }
      return
    }

    case '9976.HK': {
      for (let i = 0; i < 5; i++) {
        const d = (i - 2) * 0.052,
          h = i * 0.188,
          p = at(d, -d, 1 + i * 0.124)
        part(h, h + 0.188, 0.517, 0.49, { ...p, ...(i % 2 ? blue : metal) })
        if (!simple) part(h + 0.168, h + 0.19, 0.548, 0.507, { ...p, ...stone })
      }
      part(0.926, 1, 0.489, 0.463, { ...at(0.107, -0.108, 1.63), ...blue, cap: s.chip })
      if (!simple)
        for (const n of signs)
          for (let i = 0; i < 2; i++) {
            part(0, 0.89, 0.05, 0.07, { ...at(0.342 * n, -0.135 + 0.194 * i), ...amber })
          }
      return
    }
    case '2636.HK': {
      const shell = at(-0.025, -0.036)
      part(0, 0.98, 0.434, 0.285, { panel: 'frontBand', ...shell, ...blue })
      part(0.058, 0.972, 0.377, 0.116, { ...at(-0.025, 0.092), ...glass })
      for (const n of signs) {
        const a = at(-0.025 + 0.108 * n, -0.067, 1.42)
        part(0.947, simple ? 1 : 0.989, 0.176, 0.176, { ...a, ...metal, round: true })
        if (!simple) {
          part(0.988, 0.995, 0.129, 0.129, { ...a, ...stone, round: true })
          part(0.991, 1, 0.078, 0.078, { ...a, ...clear, round: true })
          part(0.074, 0.953, 0.034, 0.317, { ...at(-0.025 + 0.211 * n, -0.036), ...metal })
        }
      }
      if (!simple) {
        part(0.549, 0.649, 0.044, 0.087, { ...at(0.213, -0.028), ...amber })
        part(0, 0.115, 0.594, 0.493, { ...at(-0.025, -0.036, 0.41), ...clear })
      }
      return
    }
    case '1055.HK': {
      for (const i of [-1, 0, 1]) {
        part(0, 0.675, 0.057, 0.583, { ...at(0.392 * i, -0.035), ...metal })
      }
      for (const i of signs) {
        const yaw = i * 0.115
        part(0.648, 1, 0.441, 0.651, {
          ...at(i * 0.204, -0.036, 1.5),
          ...lattice,
          profile: taper(0.52, 0.696),
          yaw,
        })
        if (!simple) {
          part(0.587, 0.699, 0.427, 0.079, { ...at(i * 0.204, 0.276, 1.45), ...blue, yaw })
          part(0.957, 1, 0.267, 0.493, { ...at(i * 0.204, -0.036, 1.77), ...ivory, yaw })
          part(0, 0.557, 0.316, 0.054, { ...at(i * 0.204, -0.303), ...glass })
          part(0, 0.136, 0.069, 0.321, { ...at(i * 0.204, 0.184), ...amber, round: true })
          part(0.061, 0.098, 0.27, 0.086, { ...at(i * 0.204, 0.143), ...metal })
        }
      }
      return
    }
    case '9866.HK': {
      const lounge = at(0.062, 0.064, 1.41)
      part(0, 0.533, 0.29, 0.378, { ...at(-0.052, -0.086), ...clear })
      part(0.488, 0.541, 0.719, 0.52, { ...lounge, ...metal, round: true })
      part(0.53, 0.856, 0.716, 0.512, { ...lounge, ...glass, round: true })
      part(0.838, 0.9, 0.743, 0.542, { ...lounge, ...ivory, round: true })
      part(0.889, 1, 0.434, 0.269, { ...at(-0.032, -0.039, 1.66), ...planted, round: true })
      if (!simple) {
        for (let i = -3; i <= 3; i++) {
          const a = 0.413 * i
          part(0.519, 0.851, 0.019, 0.035, {
            ...at(0.062 + Math.sin(a) * 0.344, 0.064 + Math.cos(a) * 0.247, 1.65),
            ...ivory,
            yaw: a,
          })
        }
        part(0, 0.123, 0.424, 0.149, { ...at(-0.066, 0.156), ...stone })
        belt(0.311, 0.323, 0.411, { ...at(-0.052, -0.086), ...pool })
      }
      return
    }
    case '6806.HK': {
      part(0, 1, 0.17, 0.648, { ...at(0.238, 0.004), ...blue })
      for (let i = 0; i < 5; i++) {
        const p = at(-0.11, 0.26 - i * 0.134)
        const h = 0.152 + i * 0.149
        part(0, h, 0.494, 0.138, { ...p, ...sand })
        if (!simple) {
          part(h - 0.041, h, 0.52, 0.144, { ...p, ...ivory })
          part(0.057, h - 0.061, 0.053, 0.08, { ...at(-0.356, 0.26 - i * 0.134), ...glass })
        }
      }
      if (!simple) part(0.928, 0.997, 0.195, 0.682, { ...at(0.238, 0.004), ...metal })
      return
    }
    case '1072.HK': {
      const shaft = at(-0.074, 0.036)
      part(0, 1, 0.225, 0.225, { ...shaft, ...metal, round: true })
      part(0, 0.413, 0.748, 0.207, { ...at(0.002, -0.216), ...lattice, cap: s.vent })
      for (let i = 0; i < 4; i++) {
        const a = 0.692 * i - 0.435
        const h = 0.11 + i * 0.204
        part(h, h + 0.13, 0.651, 0.126, {
          ...at(-0.074, 0.036, 1.27 + i * 0.136),
          ...ivory,
          yaw: a,
          profile: taper(0.951, 0.256),
        })
        if (!simple) {
          part(h - 0.037, h, 0.274, 0.274, {
            ...at(-0.074, 0.036, 1.26 + i * 0.136),
            ...amber,
            round: true,
          })
          part(h + 0.067, h + 0.104, 0.136, 0.531, {
            ...at(-0.074, 0.036, 1.28 + i * 0.136),
            ...metal,
            yaw: a,
          })
        }
      }
      if (!simple)
        part(0.931, 1, 0.242, 0.242, { ...at(-0.074, 0.036, 1.97), ...blue, round: true })
      return
    }
    case '2333.HK': {
      const top = at(0.042, -0.067)
      part(0, 0.512, 0.397, 0.427, { ...top, ...blue })
      part(0.468, 0.911, 0.621, 0.586, { ...top, ...ivory, profile: flare(0.463) })
      part(0.907, 1, 0.629, 0.597, { ...top, ...metal, ring: true })
      part(0, 0.279, 0.294, 0.189, { ...at(-0.006, 0.218), ...metal })
      if (!simple) {
        part(0.909, 0.946, 0.518, 0.478, { ...top, ...stone })
        part(0.946, 0.961, 0.374, 0.34, { ...top, ...lattice })
        for (const i of [-2, -1, 0, 1, 2])
          part(0.956, 0.981, 0.032, 0.382, { ...at(0.042 + i * 0.084, -0.067, 1.57), ...rail })
        part(0.011, 0.204, 0.227, 0.091, { ...at(-0.006, 0.294), ...stone })
        part(0.054, 0.119, 0.165, 0.122, { ...at(-0.006, 0.332), ...red })
        belt(0.336, 0.413, 0.439, { ...top, ...clear })
      }
      return
    }
    default:
      plan satisfies never
  }
}
