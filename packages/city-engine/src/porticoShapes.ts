import type { PorticoStudiesPlan } from './porticoSites'
import type { SiteParts } from './siteParts'
export function porticoShape(plan: PorticoStudiesPlan, model: SiteParts) {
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
    case '6881.HK': {
      for (const n of signs) {
        const wing = at(n * 0.257, n * 0.108)
        part(0, n > 0 ? 0.801 : 1, 0.247, 0.525, {
          ...wing,
          ...glass,
          round: true,
          yaw: -0.343,
          cap: s.garden,
        })
        if (!simple) {
          for (const h of [0.22, 0.41, 0.785])
            belt(h, 0.278, 0.552, { ...wing, round: true, ...metal, yaw: -0.343 })
          part(0, 0.458, 0.18, 0.296, { ...at(n * 0.231, n * -0.231), ...clear, round: true })
        }
      }
      part(0.598, 0.675, 0.826, 0.75, {
        ...at(0, 0, 1.34),
        ...metal,
        round: true,
        ring: true,
        yaw: -0.4,
      })
      part(0, 0.062, 0.366, 0.581, { ...planted })
      if (!simple) {
        part(0.599, 0.636, 0.835, 0.759, {
          ...at(0, 0, 1.34),
          ...blue,
          round: true,
          ring: true,
          yaw: -0.4,
        })
        part(0.062, 0.084, 0.138, 0.254, { ...pool, round: true })
      }
      return
    }
    case '1768.HK': {
      part(0, 0.213, 0.822, 0.547, { ...red })
      part(0.213, 0.749, 0.66, 0.419, { ...amber, profile: flare(0.848) })
      for (const x of [-0.161, 0.161])
        part(0.748, 0.963, 0.055, 0.065, { ...at(x, 0.104), ...stone })
      part(0.963, 1, 0.378, 0.065, { ...at(0, 0.104), ...stone })
      if (!simple) {
        for (const x of [-0.161, 0.161])
          part(0.748, 0.953, 0.055, 0.065, { ...at(x, -0.104), ...stone })
        part(0.953, 0.996, 0.378, 0.065, { ...at(0, -0.104), ...stone })
        part(0.691, 0.749, 0.679, 0.446, { ...amber, ring: true })
        belt(0.212, 0.874, 0.578, { ...red })
        for (const n of signs) {
          part(0.031, 0.167, 0.325, 0.094, { ...at(n * 0.191, 0.244), ...clear })
          part(0.399, 0.511, 0.095, 0.028, { ...at(n * 0.107, 0.202), ...red, round: true })
        }
        part(0.52, 0.562, 0.268, 0.031, { ...at(0, 0.204), ...ivory })
      }
      return
    }
    case '0135.HK': {
      const tower = at(-0.071, -0.294)
      part(0, 1, 0.287, 0.216, { ...tower, ...blue, cap: s.vent })
      for (const n of signs) {
        const tank = at(n * 0.207, -0.022)
        part(0, 0.403, 0.361, 0.361, { ...tank, ...ivory, round: true })
        if (!simple) {
          belt(0.354, 0.374, 0.374, { ...tank, ...pool, round: true })
          part(0.403, 0.432, 0.33, 0.33, { ...tank, ...metal, round: true, profile: taper(0.384) })
          part(0.43, 0.516, 0.041, 0.041, { ...tank, ...rail, round: true })
        }
      }
      part(0, 0.043, 0.875, 0.235, { ...at(0, 0.292), ...pool })
      part(0.108, 0.146, 0.753, 0.078, { ...at(-0.032, 0.317), ...metal })
      part(0.108, 0.155, 0.066, 0.294, { ...at(0.25, 0.216), ...rail })
      if (!simple) {
        for (const x of [-0.377, 0.012, 0.277])
          part(0.043, 0.109, 0.039, 0.082, { ...at(x, 0.317), ...stone })
        part(0.876, 0.971, 0.344, 0.247, { ...tower, ...lattice })
      }
      return
    }
    case '9868.HK': {
      const design = at(-0.213, -0.209)
      part(0, 1, 0.287, 0.396, { ...design, ...ivory, cap: s.solar })
      part(0, 0.659, 0.316, 0.627, { ...at(0.186, -0.072), ...glass, cap: s.solar })
      part(0.421, 0.492, 0.277, 0.296, { ...at(0, -0.144), ...clear })
      const pad = at(-0.194, 0.169, 1.38)
      part(0.657, 0.725, 0.411, 0.411, { ...pad, ...metal, round: true })
      part(0, 0.031, 0.83, 0.121, { ...at(0, 0.359), ...pool })
      if (!simple) {
        for (const y of [0.219, 0.426, 0.632]) {
          part(y, y + 0.065, 0.297, 0.015, { ...at(-0.213, -0.008), ...glass })
          part(y - 0.103, y - 0.081, 0.33, 0.013, { ...at(0.186, 0.244), ...ivory })
        }
        part(0.725, 0.735, 0.36, 0.36, {
          ...pad,
          ...blue,
          ring: true,
          round: true,
          exposedTop: true,
        })
        part(0.725, 0.734, 0.059, 0.109, { ...pad, ...blue, exposedTop: true })
        part(0, 0.658, 0.146, 0.197, { ...at(-0.194, 0.16), ...lattice })
        part(0.561, 0.645, 0.197, 0.211, { ...at(-0.194, 0.16), ...ivory, profile: flare(0.662) })
        part(0, 0.121, 0.383, 0.149, { ...at(0.132, 0.216), ...clear })
      }
      return
    }
    case '0358.HK': {
      part(0, 0.54, 0.584, 0.273, { ...at(0, -0.216), ...lattice, cap: s.garden })
      for (const n of signs) {
        const wall = at(n * 0.236, 0.118)
        part(0, 0.829, 0.175, 0.411, { ...wall, ...glass })
        part(0, 0.94, 0.076, 0.284, { ...at(n * 0.298, 0.214), ...sand })
        if (!simple) {
          part(0, 0.955, 0.024, 0.299, { panel: 'sideFin', ...at(n * 0.33, 0.219), ...amber })
          for (const y of [0.31, 0.573, 0.811]) belt(y, 0.185, 0.419, { ...wall, ...rail })
        }
      }
      part(0.923, 1, 0.676, 0.32, { ...at(0, 0.221), ...sand })
      if (!simple) part(0.93, 0.961, 0.693, 0.342, { ...at(0, 0.221), ...amber })
      return
    }
    case '6613.HK': {
      part(0, 1, 0.257, 0.644, { ...at(-0.275, -0.075), ...lattice, cap: s.vent })
      part(0, 0.267, 0.518, 0.319, { ...at(0.142, -0.201), ...ivory, cap: s.solar })
      for (let i = 0; i < 3; i++) {
        const face = at(0.127, 0.358 - 0.152 * i)
        const y = 0.378 + 0.219 * i
        part(0, y, 0.455, 0.068, { ...face, ...clear })
        if (!simple) {
          part(y - 0.024, y, 0.47, 0.082, { ...face, ...pool })
          for (const n of signs)
            part(0, y, 0.034, 0.079, { ...at(0.127 + n * 0.217, 0.358 - 0.152 * i), ...metal })
        }
      }
      return
    }
    case '2016.HK': {
      for (const n of signs) {
        const wing = at(n * 0.171, 0)
        part(0, n > 0 ? 1 : 0.869, 0.289, 0.633, {
          ...wing,
          ...glass,
          yaw: n * 0.402,
          cap: s.solar,
        })
        if (!simple)
          part(0, n > 0 ? 0.965 : 0.818, 0.051, 0.53, {
            ...at(n * 0.298, -0.059),
            ...lattice,
            yaw: n * 0.402,
          })
      }
      for (let i = 0; i < 4; i++) {
        const k = i % 2 ? 1 : -1,
          y = 0.176 + i * 0.197
        part(y, y + 0.039, 0.775, 0.338, { ...at(k * 0.034, 0.129), ...ivory, yaw: k * 0.337 })
        if (!simple)
          part(y - 0.023, y, 0.721, 0.345, { ...at(k * 0.028, 0.119), ...metal, yaw: k * 0.337 })
      }
      if (!simple) part(0, 0.067, 0.556, 0.182, { ...at(0, 0.331), ...pool, round: true })
      return
    }

    case '2313.HK': {
      part(0, 0.716, 0.768, 0.38, { ...at(0, -0.195), ...ivory })
      for (let i = 0; i < 3; i++) {
        const p = at(-0.255 + 0.255 * i, -0.196)
        part(0.715, i === 1 ? 1 : 0.942, 0.254, 0.364, {
          ...p,
          ...lattice,
          profile: taper(0.058, 0.988),
        })
      }
      for (const n of signs) {
        const p = at(0.216 * n, 0.209)
        part(0, 0.322, 0.285, 0.285, { ...p, ...blue, round: true })
        if (!simple) {
          part(0.287, 0.329, 0.342, 0.342, { ...p, ...metal, round: true, ring: true })
          part(0.024, 0.056, 0.339, 0.339, { ...p, ...metal, round: true })
          part(0.321, 0.389, 0.123, 0.123, { ...p, ...amber, round: true, ring: true })
          for (const y of [0.143, 0.21]) belt(y, 0.297, 0.297, { ...p, ...pool, round: true })
        }
      }
      return
    }
    case '3698.HK': {
      part(0, 1, 0.321, 0.377, { ...at(0.072, -0.151), ...glass, cap: s.vent })
      for (let i = 0; i < 4; i++) {
        const x = -0.29 + 0.191 * i,
          y = 0.839 - 0.169 * i
        const a = at(x, 0.08 + 0.061 * i)
        part(0, y, 0.203, 0.323, { ...a, ...ivory })
        if (!simple) {
          part(y - 0.038, y, 0.227, 0.366, { ...a, ...stone })
          part(y - 0.126, y - 0.092, 0.193, 0.02, { ...at(x, 0.24 + 0.061 * i), ...clear })
        }
      }
      if (!simple) {
        for (const h of [0.397, 0.601, 0.979])
          belt(h, 0.366, 0.407, { ...at(0.072, -0.151), ...stone })
      }
      return
    }
    case '2618.HK': {
      part(0, 1, 0.178, 0.237, { ...at(-0.111, -0.039), ...red, cap: s.vent })
      part(0, 0.577, 0.779, 0.278, { ...at(0.007, -0.253), ...metal, cap: s.solar })
      part(0.336, 0.398, 0.572, 0.136, { ...at(0.091, 0.038), ...stone })
      part(0.336, 0.398, 0.107, 0.389, { ...at(0.289, 0.14), ...stone })
      part(0, 0.289, 0.784, 0.224, { ...at(0.011, 0.254), ...ivory })
      if (!simple) {
        for (const x of [-0.27, -0.082, 0.106, 0.294]) {
          part(0, 0.106, 0.126, 0.075, { ...at(x, 0.357), ...blue })
          part(0.106, 0.133, 0.145, 0.12, { ...at(x, 0.369), ...red })
        }
        for (const y of [0.249, 0.681, 0.882])
          belt(y, 0.182, 0.243, { ...at(-0.111, -0.039), ...rail })
        part(0.287, 0.34, 0.077, 0.139, { ...at(0.289, 0.27), ...metal })
      }
      return
    }
    case '0668.HK': {
      const tower = at(-0.04, -0.174)
      part(0, 1, 0.55, 0.354, { ...tower, ...ivory, cap: s.garden })
      for (let i = 0; i < 3; i++) {
        const y = 0.191 + 0.27 * i,
          balcony = at(-0.045 + 0.055 * i, 0.134)
        part(y, y + 0.04, 0.606, 0.353, { ...balcony, ...metal, cap: s.solar })
        if (!simple) {
          for (const n of signs)
            part(y - 0.148, y, 0.18, 0.182, { ...at(n * 0.14 - 0.043 + 0.055 * i, 0.083), ...blue })
          part(y - 0.169, y - 0.146, 0.544, 0.261, { ...balcony, ...rail })
        }
      }
      return
    }
    case '3759.HK': {
      const front = at(0, -0.244)
      part(0, 1, 0.692, 0.246, { panel: 'frontFrame', ...front, ...sand, cap: s.vent })
      part(0.172, 0.961, 0.451, 0.081, { ...at(0, -0.132), ...glass })
      for (const n of signs) {
        const lab = at(n * 0.287, 0.123)
        part(0, n > 0 ? 0.516 : 0.609, 0.232, 0.463, { ...lab, ...sand, cap: s.clinic })
        if (!simple) {
          part(0.085, 0.472, 0.178, 0.026, { ...at(n * 0.287, 0.351), ...lattice })
          part(0.241, 0.322, 0.22, 0.086, { ...at(n * 0.162, -0.097), ...clear })
          part(0, 0.062, 0.076, 0.408, { ...at(n * 0.129, 0.169), ...metal })
        }
      }
      part(0, 0.058, 0.158, 0.468, { ...at(0, 0.165), ...planted })
      if (!simple) part(0, 0.196, 0.25, 0.163, { ...at(0, -0.101), ...clear })
      return
    }
    case '2099.HK': {
      const ore = at(0.094, 0.108)
      part(0, 1, 0.231, 0.239, { ...at(-0.268, -0.249), ...lattice, cap: s.vent })
      part(0, 0.312, 0.694, 0.591, { ...ore, ...sand, round: true, ring: true })
      part(0, 0.215, 0.54, 0.459, { ...ore, ...stone, round: true, ring: true })
      part(0, 0.129, 0.414, 0.348, { ...ore, ...amber, round: true, ring: true })
      part(0, 0.058, 0.327, 0.285, { ...ore, ...stone, round: true })
      if (!simple) {
        part(0.441, 0.616, 0.294, 0.278, { ...at(-0.268, -0.249), ...amber, profile: flare(0.613) })
        for (let i = 0; i < 4; i++)
          part(0, 0.37 - i * 0.081, 0.121, 0.141, { ...at(-0.316, 0.009 + i * 0.103), ...metal })
        part(0.058, 0.097, 0.11, 0.087, { ...at(0.092, 0.103), ...amber })
      }
      return
    }
    case '1818.HK': {
      for (const n of signs) {
        const shaft = at(n * 0.17, -0.15)
        part(0, 0.895, 0.127, 0.259, { ...shaft, ...lattice, profile: taper(0.69) })
        if (!simple) {
          for (const h of [0.175, 0.384, 0.586, 0.769])
            belt(h, 0.147 - 0.055 * h, 0.291 - 0.077 * h, { ...shaft, ...metal })
        }
      }
      part(0.864, 1, 0.562, 0.271, { ...at(0, -0.15), ...amber })
      part(0, 0.429, 0.246, 0.216, { ...at(0, -0.16), ...stone })
      if (!simple) {
        for (let i = 0; i < 5; i++) {
          part(0, 0.342 - i * 0.061, 0.156, 0.159, {
            ...at(-0.281 + 0.137 * i, 0.101 + 0.05 * i),
            ...sand,
          })
        }
      } else part(0, 0.163, 0.703, 0.151, { ...at(0, 0.192), ...sand, yaw: -0.34 })
      return
    }
    default:
      plan satisfies never
  }
}
