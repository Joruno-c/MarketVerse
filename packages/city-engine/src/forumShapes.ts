import type { ForumStudiesPlan } from './forumSites'
import type { SiteParts } from './siteParts'
export function forumShape(plan: ForumStudiesPlan, model: SiteParts) {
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
    case 'MCO': {
      for (const n of signs) {
        const p = at(n * 0.164, -0.024)
        part(0, n === 1 ? 0.961 : 1, 0.307, 0.481, { ...p, ...glass, cap: s.edge })
        if (!simple)
          for (const k of [-1, 0, 1])
            part(0.075, n === 1 ? 0.956 : 0.999, 0.013, 0.029, {
              ...at(n * 0.164 + k * 0.102, 0.219),
              ...metal,
            })
      }
      part(0, 0.952, 0.039, 0.524, { ...at(0, -0.014, 1.2), ...ivory })
      if (!simple) part(0, 0.082, 0.719, 0.551, { ...at(0, 0, 0.51), ...clear })
      return
    }
    case 'ING': {
      for (const n of signs) {
        const p = at(0.283 * n, 0.117 * n)
        part(0, n > 0 ? 0.779 : 1, 0.279, 0.539, { ...p, ...lattice, cap: s.garden, round: true })
        part(0.415, 0.529, 0.329, 0.112, {
          ...at(0.141 * n, 0.049 * n - 0.022, 1.13),
          ...clear,
          yaw: -0.335 - 0.236 * n,
        })
        if (!simple) {
          for (const y of [0.226, 0.399, 0.541, 0.702])
            belt(y, 0.288, 0.552, { ...p, ...ivory, round: true })
          part(0.405, 0.426, 0.337, 0.12, {
            ...at(0.141 * n, 0.049 * n - 0.022, 1.11),
            ...ivory,
            yaw: -0.335 - 0.236 * n,
          })
        }
      }
      return
    }
    case 'HLT': {
      const p = at(0, -0.165)
      part(0, 0.826, 0.624, 0.384, { ...p, ...sand })
      part(0.82, 1, 0.392, 0.34, { ...p, ...stone, profile: taper(0.754, 0.732) })
      part(0.353, 0.429, 0.753, 0.34, { ...at(0, 0.191), ...amber })
      part(0.417, 0.468, 0.623, 0.23, { ...at(0, 0.194), ...red })
      for (const n of signs) {
        part(0, 0.362, 0.079, 0.08, { ...at(n * 0.309, 0.271), ...ivory, round: true })
        if (!simple) {
          part(0, 0.362, 0.079, 0.08, { ...at(n * 0.309, 0.072), ...ivory, round: true })
          part(0.257, 0.376, 0.061, 0.061, {
            ...at(n * 0.163, 0.263),
            ...amber,
            round: true,
            profile: taper(0.346),
          })
          if (n === 1)
            for (const y of [0.465, 0.625, 0.785]) belt(y, 0.649, 0.403, { ...p, ...ivory })
        }
      }
      if (!simple) part(0.457, 0.479, 0.426, 0.182, { ...at(0, 0.208), ...pool })
      return
    }
    case 'ELV': {
      const p = at(0, -0.048)
      part(0, 0.646, 0.702, 0.416, { ...p, ...lattice })
      part(0.624, 0.832, 0.329, 0.383, { ...p, ...planted, cap: s.clinic })
      for (const n of [-1, 0, 1]) {
        const h = 1 - Math.abs(n) * 0.124
        part(0.633, h, 0.087, 0.101, {
          ...at(n * 0.247, 0.143),
          ...pool,
          profile: taper(0.23, 0.86),
        })
        if (!simple) {
          for (const step of signs)
            part(0.618, h - 0.146, 0.082, 0.083, {
              ...at(n * 0.247 + step * 0.068, 0.149),
              ...clear,
              profile: taper(0.76),
            })
        }
      }
      if (!simple) part(0.602, 0.651, 0.758, 0.488, { ...p, ...ivory })
      return
    }
    case 'CP': {
      part(0, 0.637, 0.441, 0.631, { ...at(0, -0.054), ...sand })
      for (const k of [-1, 0, 1]) {
        const z = k * 0.201 - 0.054
        part(0.622, 1 - 0.109 * (k + 1), 0.445, 0.19, {
          ...at(0, z),
          ...planted,
          profile: taper(0.96, 0.29),
        })
        if (!simple) part(0.091, 0.628, 0.451, 0.047, { ...at(0, z), ...stone })
      }
      for (const n of signs) {
        part(0, 0.013, 0.038, 0.825, { ...at(n * 0.304, 0, 0.65), ...metal, exposedTop: true })
        if (!simple) {
          part(0, 0.013, 0.023, 0.818, { ...at(n * 0.35, 0, 0.7), ...rail, exposedTop: true })
          for (const z of [-0.283, 0.023, 0.287])
            part(0, 0.028, 0.147, 0.053, { ...at(n * 0.314, z, 0.48), ...stone })
        }
      }
      return
    }
    case 'KKR': {
      const p = at(-0.074, -0.059)
      part(0, 0.609, 0.587, 0.523, { ...p, ...blue, profile: taper(0.769, 0.872) })
      part(0.604, 0.729, 0.429, 0.443, { ...p, ...clear })
      part(0.717, 1, 0.493, 0.49, { ...p, ...blue, profile: taper(0.716, 0.487), yaw: 0.178 })
      part(0.661, 0.706, 0.523, 0.358, {
        ...at(0.137, 0.151, 1.27),
        ...metal,
        yaw: -0.437,
        profile: flare(0.37, 0.886),
      })
      if (!simple) {
        for (const n of signs)
          part(0.084, 0.595, 0.036, 0.394, { ...at(-0.074 + 0.226 * n, -0.059), ...glass })
        part(0.695, 0.716, 0.515, 0.33, { ...at(0.137, 0.155, 1.35), ...clear, yaw: -0.437 })
      }
      return
    }
    case 'ITW': {
      const p = at(0, -0.051)
      if (simple) part(0, 1, 0.339, 0.339, { ...p, ...glass, round: true })
      else
        for (const [low, high] of [
          [0, 0.344],
          [0.441, 0.772],
          [0.872, 1],
        ])
          part(low, high, 0.339, 0.339, { ...p, ...glass, round: true })
      for (const y of [0.331, 0.761])
        part(y, y + 0.128, 0.648, 0.648, { ...p, ...metal, round: true })
      for (const n of signs) {
        part(0.884, 0.957, 0.102, 0.119, { ...at(n * 0.261, -0.051, 1.22), ...red })
        if (!simple)
          for (const a of [0, 1, 2]) {
            const yaw = (a * Math.PI) / 3
            for (const y of [0.331, 0.761])
              part(y, y + 0.128, 0.36, 0.044, {
                ...at(n * 0.284 * Math.sin(yaw), -0.051 + n * 0.284 * Math.cos(yaw)),
                ...stone,
                yaw,
              })
          }
      }
      return
    }
    case 'PNC': {
      const p = at(-0.049, -0.069)
      part(0, 0.84, 0.491, 0.433, { ...p, ...glass })
      part(0, 0.816, 0.512, 0.078, { ...at(-0.049, 0.233), ...clear })
      for (const n of signs) {
        part(0.095, 1, 0.089, 0.128, {
          ...at(n * 0.165 - 0.049, -0.195, 1.05),
          ...stone,
          cap: s.solar,
        })
        if (!simple) {
          part(0, 0.839, 0.039, 0.47, { ...at(n * 0.289 - 0.049, 0.023), ...clear })
          for (const y of [0.213, 0.44, 0.682])
            part(y, y + 0.021, 0.084, 0.142, { ...at(n * 0.202 - 0.049, 0.169), ...ivory })
        }
      }
      part(0.829, 0.869, 0.633, 0.53, { ...p, ...metal, profile: taper(0.658) })
      return
    }

    case 'CL': {
      part(0, 0.749, 0.294, 0.373, { ...at(0.011, -0.062), ...red })
      for (const n of signs) {
        const p = at(0.213 * n, -0.026)
        part(0, n === 1 ? 0.862 : 0.92, 0.254, 0.491, { ...p, ...ivory, round: true })
        if (!simple) {
          part(0.125, 0.769, 0.054, 0.484, { ...p, ...lattice })
          for (const y of [0.062, 0.107]) belt(y, 0.28, 0.52, { ...p, ...metal, round: true })
        }
      }
      part(0.721, 0.788, 0.482, 0.124, { ...at(0, 0.169), ...stone })
      for (const k of simple ? [0] : [-2, -1, 0, 1, 2])
        part(0.779, 1 - Math.abs(k) * 0.034, 0.046, 0.067, {
          ...at(k * 0.09, 0.173),
          ...pool,
          round: true,
          profile: flare(0.551),
        })
      return
    }
    case 'RSG': {
      const bins = [blue, amber, red]
      for (const k of [-1, 0, 1]) {
        const x = k * 0.249,
          h = 1 - (1 + k) * 0.138,
          p = at(x, -0.13)
        part(0, h, 0.219, 0.335, { ...p, ...clear, round: true })
        part(0, h * 0.486, 0.117, 0.453, {
          ...at(x, 0.138),
          ...bins[k + 1],
          profile: taper(0.716, 0.25),
        })
        if (!simple) {
          part(h - 0.049, h, 0.225, 0.346, { ...p, ...bins[k + 1], round: true })
          part(0, 0.106, 0.191, 0.147, { ...at(x, 0.331), ...lattice })
        }
      }
      return
    }
    case 'DASH': {
      part(0, 1, 0.475, 0.406, { ...at(0, -0.103), ...glass, cap: s.vent })
      for (const k of [0, 1, 2, 3]) {
        const n = k % 2 === 0 ? -1 : 1,
          y = 0.152 + k * 0.201
        part(y, y + 0.069, 0.486, 0.171, { ...at(0.106 * n, 0.161), ...red })
        if (!simple) {
          part(y - 0.136, y + 0.016, 0.039, 0.164, { ...at(0.324 * n, 0.158), ...red })
          part(y + 0.042, y + 0.082, 0.244, 0.119, { ...at(0.129 * n, 0.172), ...amber })
        }
      }
      if (!simple) {
        part(0, 0.128, 0.284, 0.071, { ...at(-0.069, 0.123), ...clear })
        part(0.041, 0.065, 0.304, 0.183, { ...at(-0.069, 0.246), ...stone })
      }
      return
    }
    case 'SU': {
      const p = at(-0.111, -0.073)
      part(0, 0.133, 0.791, 0.564, { ...at(0, -0.011, 0.49), ...ivory })
      part(0.118, 1, 0.368, 0.374, { ...p, ...lattice, cap: s.vent })
      part(0.118, 0.704, 0.207, 0.332, { ...at(0.158, 0.036, 0.82), ...stone })
      for (const i of simple ? [0, 2, 4] : [0, 1, 2, 3, 4, 5, 6]) {
        const h = 0.179 + i * 0.086
        part(h, h + 0.061, 0.322 + i * 0.026, 0.398 - i * 0.024, {
          ...at(0.204 - i * 0.022, 0.064, 1.27),
          ...amber,
          yaw: (i - 3) * 0.113,
        })
      }
      if (!simple)
        for (const n of signs)
          part(0.129, 1, 0.033, 0.43, {
            panel: 'sideBand',
            ...at(-0.111 + 0.183 * n, -0.066),
            ...stone,
          })
      return
    }
    case 'INTU': {
      for (const n of signs) {
        const p = at(n * 0.173, -0.206)
        part(0, 1, 0.307, 0.302, { ...p, ...glass })
        part(0, 0.712, 0.326, 0.267, { ...at(n * 0.182, 0.038), ...clear })
        part(0, 0.37, 0.344, 0.205, { ...at(n * 0.191, 0.251), ...ivory })
        if (!simple) {
          for (const [z, h] of [
            [-0.193, 0.978],
            [0.057, 0.687],
            [0.253, 0.342],
          ])
            part(h, h + 0.021, 0.322, 0.219, { ...at(n * 0.187, z), ...planted })
          part(0.075, 0.116, 0.113, 0.117, { ...at(n * 0.198, 0.34), ...glass })
        }
      }
      if (!simple) part(0, 0.011, 0.035, 0.742, { ...at(0, 0, 0.48), ...pool, exposedTop: true })
      return
    }
    case 'AMX': {
      part(0, 0.544, 0.651, 0.263, { ...at(0, -0.159), ...glass })
      part(0.378, 0.458, 0.621, 0.214, { ...at(0, 0.076), ...clear })
      for (const k of [-1, 0, 1]) {
        const h = 1 - 0.124 * (1 - k),
          p = at(k * 0.201, 0.137)
        part(0.449, h, 0.043, 0.059, { ...p, ...metal })
        if (!simple) {
          for (const y of [0.566, 0.701]) belt(y, 0.084, 0.09, { ...p, ...stone, round: true })
        }
      }
      for (const i of simple ? [2] : [0, 1, 2]) {
        const size = 0.121 + 0.101 * i
        if (!simple)
          part(0.783 + i * 0.086, 0.802 + i * 0.086, size * 0.87, 0.021, {
            ...at(0.201, 0.137),
            ...metal,
          })
        part(0.78 + i * 0.086, 0.805 + i * 0.086, size, size, {
          ...at(0.201, 0.137),
          ...blue,
          round: true,
          ...(simple ? {} : { ring: true }),
        })
      }
      return
    }
    case 'SPG': {
      const p = at(0, -0.048)
      part(0, 0.799, 0.679, 0.651, { ...p, ...sand, round: true, ring: true })
      part(0.789, 1, 0.507, 0.491, { ...p, ...ivory, round: true, ring: true, cap: s.edge })
      for (const n of signs) {
        part(0.408, 0.479, 0.726, 0.164, { ...at(0, n * 0.325 - 0.027), ...ivory })
        part(0, 0.416, 0.143, 0.129, { ...at(n * 0.286, n * 0.325 - 0.027), ...stone })
        if (!simple) {
          for (const k of [-2, -1, 0, 1, 2])
            part(0.019, 0.413, 0.049, 0.052, {
              ...at(k * 0.127, n * 0.374 - 0.024),
              ...ivory,
              round: true,
              profile: taper(0.82),
            })
        }
      }
      return
    }
    case 'TGT': {
      const p = at(0.016, -0.029)
      part(0, 0.461, 0.759, 0.759, { ...p, ...red, round: true })
      part(0.453, 0.682, 0.519, 0.519, { ...p, ...ivory, round: true })
      part(0.676, 1, 0.262, 0.262, { ...p, ...red, round: true })
      if (!simple) {
        for (const y of [0.084, 0.201, 0.348])
          belt(y, 0.783, 0.783, { ...p, ...clear, round: true })
        for (const y of [0.492, 0.57]) belt(y, 0.541, 0.541, { ...p, ...metal, round: true })
        for (const y of [0.71, 0.822]) belt(y, 0.275, 0.275, { ...p, ...glass, round: true })
      }
      return
    }
    case 'ITUB': {
      const p = at(0, -0.089)
      part(0, 1, 0.513, 0.427, { ...p, ...lattice })
      part(0.166, 0.813, 0.28, 0.241, { ...at(0, 0.136), ...planted })
      for (const n of signs)
        for (const k of signs) {
          const q = at(n * 0.204, 0.13 + 0.086 * k)
          part(k > 0 ? 0.671 : 0.761, k > 0 ? 0.829 : 0.922, 0.171, 0.165, { ...q, ...amber })
          if (!simple)
            part(k > 0 ? 0.72 : 0.814, k > 0 ? 0.792 : 0.875, 0.176, 0.17, { ...q, ...clear })
        }
      if (!simple)
        for (const n of signs)
          part(0.034, 1, 0.063, 0.388, { panel: 'sideFrame', ...at(0.256 * n, -0.088), ...blue })
      return
    }

    case 'CNI': {
      const p = at(0, -0.059)
      part(0, 0.738, 0.191, 0.229, { ...p, ...ivory, profile: flare(0.618) })
      part(0.723, 1, 0.751, 0.352, { ...p, ...glass, profile: flare(0.545, 0.675) })
      for (const n of signs) {
        part(0, 0.012, 0.044, 0.813, {
          ...at(0.243 * n, 0, 0.56),
          ...rail,
          yaw: 0.23 * n,
          exposedTop: true,
        })
        if (!simple) {
          part(0.103, 0.64, 0.053, 0.201, { ...at(0.086 * n, -0.049), ...red })
          for (const k of [-1, 0, 1])
            part(0, 0.057, 0.14, 0.046, {
              ...at(n * (0.243 + k * 0.06), k * 0.291, 0.74),
              ...stone,
              yaw: 0.23 * n,
            })
        }
      }
      if (!simple) part(0.951, 1, 0.784, 0.371, { ...p, ...stone })
      return
    }
    case 'ARGX': {
      part(0, 0.642, 0.212, 0.339, { ...at(0, 0.015), ...clear, profile: taper(0.781) })
      for (const n of signs) {
        const p = at(n * 0.161, -0.037 * n)
        part(0.557, 0.91, 0.288, 0.261, { ...p, ...ivory, profile: flare(0.432) })
        part(0.896, 1, 0.202, 0.258, { ...at(n * 0.228, -0.041 * n), ...pool, round: true })
        if (!simple) {
          part(0.405, 0.614, 0.174, 0.273, { ...at(n * 0.067, 0.014), ...glass })
          part(0.681, 0.882, 0.11, 0.328, { ...at(n * 0.207, -0.037 * n), ...glass })
          part(0.956, 0.993, 0.212, 0.269, { ...at(n * 0.228, -0.041 * n), ...metal, round: true })
        }
      }
      return
    }
    case 'MELI': {
      const yellow = { skin: s.enamel, color: { r: 0.98, g: 0.75, b: 0.079 } }
      part(0, 1, 0.637, 0.361, { ...at(0, -0.12), ...glass, cap: s.chip })
      for (const k of [0, 1, 2, 3, 4]) {
        const x = -0.28 + k * 0.14,
          h = 0.197 + k * 0.171
        part(h - 0.12, h, 0.159, 0.196, { ...at(x, 0.156), ...yellow })
        if (!simple) {
          part(h - 0.179, h - 0.068, 0.029, 0.187, { ...at(x - 0.065, 0.148), ...yellow })
          belt(h - 0.024, 0.219, 0.166, { ...at(x, 0.107), ...glass })
        }
      }
      return
    }
    case 'RELX': {
      part(0, 0.893, 0.137, 0.172, { ...at(0, 0.228), ...stone, round: true })
      part(0, 0.155, 0.493, 0.419, { ...at(0, -0.034, 0.5), ...planted })
      for (const n of signs) {
        const p = at(n * 0.218, -0.052)
        part(0, 1, 0.156, 0.634, { ...p, ...ivory, yaw: -0.541 * n })
        part(0.096, 0.872, 0.159, 0.614, { ...at(n * 0.223, -0.106), ...glass, yaw: -0.541 * n })
        if (!simple) {
          for (const i of [0, 1, 2])
            part(0.07, 0.896 + i * 0.033, 0.038, 0.651, {
              ...at(n * (0.231 + 0.041 * i), -0.012 + i * 0.012),
              ...ivory,
              yaw: -0.541 * n - i * 0.046 * n,
            })
          part(0.198, 0.862, 0.083, 0.163, { ...at(n * 0.079, 0.139), ...amber })
        }
      }
      return
    }
    case 'AJG': {
      part(0, 0.826, 0.443, 0.407, { ...at(0, -0.071), ...glass, cap: s.garden })
      part(0, 0.106, 0.669, 0.344, { ...at(0, 0.114, 0.56), ...planted })
      for (const n of signs) {
        const p = at(n * 0.203, 0.203 + n * 0.084)
        part(0, n < 0 ? 1 : 0.919, 0.327, 0.072, { ...p, ...metal, yaw: 0.204 * n })
        if (!simple) {
          part(0.087, n < 0 ? 0.97 : 0.89, 0.247, 0.041, {
            ...at(n * 0.203, 0.244 + n * 0.084),
            ...lattice,
            yaw: 0.204 * n,
          })
          for (const y of [0.17, 0.416, 0.632])
            part(y, y + 0.038, 0.085, 0.296, { ...at(0.15 * n, 0.09 + 0.052 * n), ...stone })
        }
      }
      return
    }
    case 'EOG': {
      const p = at(-0.09, -0.051)
      part(0, 0.909, 0.475, 0.466, { ...p, ...sand, round: true })
      part(0, 1, 0.078, 0.102, { ...at(0.263, -0.075), ...metal, profile: taper(0.487) })
      part(0.942, 1, 0.431, 0.097, { ...at(0.086, -0.074), ...stone })
      for (const i of simple ? [2, 5] : [0, 1, 2, 3, 4, 5, 6, 7]) {
        const y = 0.082 + 0.104 * i
        part(y, y + 0.064, 0.491, 0.482, {
          ...p,
          ...[stone, ivory, amber, glass][i % 4],
          round: true,
        })
      }
      if (!simple) part(0.905, 0.962, 0.033, 0.049, { ...p, ...red })
      return
    }
    case 'NSC': {
      for (const n of signs) {
        const p = at(n * 0.231, n * 0.102 - 0.064)
        part(0, n === 1 ? 1 : 0.879, 0.267, 0.409, { ...p, ...lattice, cap: s.edge })
        if (!simple)
          part(0.312, n === 1 ? 0.963 : 0.846, 0.039, 0.427, {
            ...at(n * 0.252, n * 0.102 - 0.064),
            ...ivory,
          })
      }
      for (const i of simple ? [0, 2, 4] : [0, 1, 2, 3, 4]) {
        const z = 0.301 - i * 0.099,
          h = 0.138 + i * 0.082
        part(0, h, 0.311, 0.145, { ...at(0, z), ...clear })
        if (!simple) part(h - 0.015, h + 0.016, 0.33, 0.173, { ...at(0, z), ...planted })
      }
      return
    }
    case 'TAK': {
      const p = at(0, -0.061)
      part(0, 0.921, 0.61, 0.424, { ...p, ...glass })
      part(0.904, 0.954, 0.563, 0.406, { ...p, ...planted })
      part(0.927, 1, 0.337, 0.182, { ...at(-0.145, -0.154), ...ivory })
      if (simple) part(0, 0.857, 0.65, 0.114, { ...at(0, 0.194), ...sand })
      else {
        for (const k of [-3, -2, -1, 0, 1, 2, 3])
          part(0, 0.937, 0.027, 0.121, { ...at(0.104 * k, 0.184), ...sand })
        for (const k of [0, 1, 2, 3, 4])
          part(0.115 + k * 0.198, 0.147 + k * 0.198, 0.656, 0.109, { ...at(0, 0.181), ...amber })
      }
      return
    }
    case 'NTES': {
      for (const n of [-1, 0, 1]) {
        const p = at(0.235 * n, 0.104 * n * n - 0.099)
        const h = 1 - (n + 1) * 0.143
        part(0.137, h, 0.223, 0.339, { ...p, ...glass, yaw: 0.39 * n, cap: s.garden })
        part(0, 0.147, 0.149, 0.212, { ...p, ...stone, yaw: 0.39 * n })
        if (!simple) {
          for (const y of [0.152, h - 0.063])
            belt(y, 0.233, 0.359, { ...p, ...ivory, yaw: 0.39 * n })
          part(0, 0.013, 0.241, 0.127, {
            ...at(0.248 * n, 0.252 + 0.061 * n * n, 0.44),
            ...pool,
            yaw: -0.178 * n,
            exposedTop: true,
          })
        }
      }
      return
    }
    default:
      plan satisfies never
  }
}
