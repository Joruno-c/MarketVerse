import type { CrownStudiesPlan } from './crownSites'
import type { SiteParts } from './siteParts'
export function crownShape(plan: CrownStudiesPlan, model: SiteParts) {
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
    case '2319.HK': {
      for (let i = 0; i < 3; i++) {
        const room = at(0.24 * (i - 1))
        const h = [0.671, 0.847, 0.521][i]
        part(0, h, 0.215, 0.692, { ...room, ...glass })
        if (!simple) {
          part(h - 0.125, h - 0.039, 0.219, 0.707, { ...room, ...ivory })
          belt(h * 0.484, 0.229, 0.713, { ...room, ...blue })
        }
      }
      part(0.847, 1, 0.219, 0.284, {
        ...at(0.005, 0.077, 2),
        ...amber,
        profile: taper(0.069, 0.963),
      })
      return
    }
    case '2015.HK': {
      part(0, 0.341, 0.684, 0.641, { ...lattice })
      part(0.341, 0.907, 0.639, 0.608, { ...at(0, 0), ...glass, profile: taper(0.944, 0.521) })
      part(0.907, 1, 0.617, 0.341, { ...at(0, 0), ...metal })
      part(0, 0.228, 0.367, 0.15, { ...at(0.023, 0.319, 2), ...lattice })
      if (!simple) {
        for (const n of signs) {
          part(0.346, 0.892, 0.046, 0.412, {
            ...at(n * 0.307, 0, 2),
            ...glass,
            profile: taper(0.946, 0.79),
          })
          part(0.902, 0.97, 0.028, 0.311, { ...at(0.292 * n, 0, 2), ...ivory })
        }
        part(0.215, 0.263, 0.385, 0.163, { ...at(0.023, 0.319, 2), ...amber })
      }
      return
    }
    case '1913.HK': {
      for (let i = 0; i < 4; i++) {
        const shelf = at(-i * 0.022, -i * 0.057, i)
        const w = 0.681 - i * 0.074,
          d = 0.699 - i * 0.133
        part(0.25 * i, 0.25 * (i + 1), w, d, { ...shelf, ...glass, cap: s.garden })
        if (!simple) belt(0.25 * i + 0.231, w + 0.018, d + 0.013, { ...shelf, ...sand })
      }
      return
    }
    case '0288.HK': {
      for (const n of signs) {
        const wing = at(n * 0.242, -n * 0.053)
        const h = n < 0 ? 1 : 0.719
        part(0, h, 0.287, 0.613, { ...wing, ...(n === 1 ? lattice : glass), cap: s.vent })
        part(0, h * 0.34, 0.182, 0.122, { ...at(n * 0.242, 0.278 * n, 2), ...red })
        if (!simple) {
          belt(0.462, 0.304, 0.631, { ...wing, ...rail })
          part(h - 0.083, h, 0.216, 0.644, { ...wing, ...ivory })
        }
      }
      part(0, 0.284, 0.156, 0.776, { ...at(0, 0, 0), ...clear })
      return
    }
    case '1880.HK': {
      for (let i = 0; i < 4; i++) {
        const disk = {
          ...at(0.05 * Math.cos(1.67 * i), 0.064 * Math.sin(1.67 * i), i),
          round: true,
        }
        part(0.191 * i, 0.191 * (i + 1), 0.64, 0.558, {
          ...disk,
          ...blue,
          ...glass,
          profile: flare(0.874),
        })
        if (!simple) belt(0.191 * i + 0.171, 0.748, 0.626, { ...disk, ...ivory })
      }
      const crown = { ...at(0, 0, 4), round: true }
      part(0.764, 0.941, 0.425, 0.429, { ...crown, ...clear })
      part(0.941, 1, 0.528, 0.523, { ...crown, ...amber, ring: true, profile: flare(0.789) })
      return
    }
    case '2268.HK': {
      for (const n of signs) {
        const side = at(0.259 * n, 0.062 * n)
        const h = n === 1 ? 0.738 : 1
        part(0, h, 0.266, 0.465, { ...side, ...(n === 1 ? lattice : glass), cap: s.clinic })
        part(0.434, 0.575, 0.215, 0.175, {
          ...at(n * 0.166, -n * 0.024, 2),
          ...(n === 1 ? amber : metal),
        })
        if (!simple)
          for (const y of [0.271, 0.363, 0.614])
            belt(y, 0.283, 0.48, { ...side, ...(n === 1 ? ivory : blue) })
      }
      part(0.455, 0.551, 0.177, 0.082, { ...at(0, 0, 3), ...red })
      return
    }
    case '1876.HK': {
      for (let i = 0; i < 3; i++) {
        const tank = { ...at(0.231 * (i - 1), i === 1 ? -0.235 : -0.091), round: true }
        const h = [0.816, 1, 0.743][i]
        part(0, h, 0.203, 0.203, { ...tank, ...metal })
        if (!simple) {
          part(h - 0.118, h, 0.219, 0.219, { ...tank, ...ivory, profile: taper(0.219) })
          belt(0.207, 0.221, 0.221, { ...tank, ...rail })
        }
      }
      part(0, 0.314, 0.543, 0.179, { ...at(0, 0.264), ...glass, cap: s.vent })
      part(0.225, 0.278, 0.698, simple ? 0.224 : 0.074, { ...at(0, 0.083, 2), ...red })
      if (!simple) part(0.228, 0.277, 0.063, 0.499, { ...at(0.029, 0.052, 2), ...red })
      return
    }
    case '1519.HK': {
      part(0, 1, 0.662, 0.259, { ...at(0, -0.196), ...lattice, cap: s.solar })
      part(0, 0.314, 0.651, 0.377, { ...at(0, 0.082), ...glass })
      for (const n of signs) {
        const h = n === 1 ? 0.323 : 0.518
        const arm = { ...at(0, 0.093, 2), yaw: n * 0.475 }
        part(h, h + 0.068, 0.769, 0.107, { ...arm, ...stone })
        part(h + 0.068, h + 0.184, 0.114, 0.114, {
          ...at(0.191 * n, -0.009, 3),
          ...red,
          yaw: n * 0.475,
        })
        if (!simple)
          for (const m of signs)
            part(0, h, 0.042, 0.047, { ...at(0.299 * m, 0.093 - 0.153 * m * n, 2), ...metal })
      }
      return
    }

    case '1787.HK': {
      for (let i = 0; i < 3; i++) {
        const level = at(0.062 * i, -0.054 * i, i)
        const w = 0.747 - i * 0.116
        const d = 0.648 - i * 0.113
        part(i * 0.327, (i + 1) * 0.327, w, d, {
          ...level,
          ...(i === 1 ? sand : stone),
          profile: taper(0.806),
        })
        if (!simple)
          part(0.106 + i * 0.327, 0.18 + i * 0.327, w * 0.78, 0.084, {
            ...at(level.x, level.z + d * 0.403, i + 1),
            ...amber,
          })
      }
      part(0.981, 1, 0.328, 0.244, { ...at(0.134, -0.112, 4), ...metal })
      return
    }
    case '3296.HK': {
      const axis = { ...at(0, -0.182), round: true }
      part(0, 1, 0.155, 0.155, { ...axis, ...metal })
      part(0, 0.104, 0.675, 0.351, { ...at(0, 0.153, 0), ...planted })
      for (const n of signs) {
        const front = { ...at(0.186 * n, -0.044), yaw: -n * 0.596 }
        part(0, 0.813 + 0.094 * n, 0.414, 0.127, { ...front, ...lattice, cap: s.edge })
        if (!simple)
          for (const y of [0.201, 0.397, 0.605]) belt(y, 0.42, 0.141, { ...front, ...rail })
      }
      return
    }
    case '9926.HK': {
      part(0, 0.481, 0.361, 0.423, { ...at(0, -0.121), ...clear })
      part(0.481, 0.783, 0.126, 0.362, { ...at(0, -0.106), ...glass })
      for (const n of signs) {
        const branch = { ...at(0.132 * n, 0.141, 2), yaw: n * 0.776 }
        part(0.701, 0.945, 0.142, 0.416, { ...branch, ...lattice })
        part(0.945, 1, 0.146, 0.122, {
          ...at(0.229 * n, 0.238, 3),
          yaw: n * 0.776,
          ...(n === 1 ? blue : amber),
        })
        if (!simple) part(0.314, 0.701, 0.086, 0.158, { ...at(0.115 * n, 0.093), ...ivory })
      }
      return
    }
    case '0753.HK': {
      part(0, 0.879, 0.783, 0.586, { ...at(0, -0.046), ...lattice })
      part(0.879, 1, 0.819, 0.641, { ...at(0, -0.03), ...ivory, profile: taper(0.987, 0.21) })
      for (let i = 0; i < 4; i++) {
        const door = at(0.19 * (i - 1.5), 0.244, 2)
        part(0, 0.604, 0.174, 0.085, { ...door, ...glass })
        if (!simple) belt(0.5, 0.18, 0.096, { ...door, ...rail })
      }
      if (!simple) part(0.673, 0.746, 0.816, 0.122, { ...at(0, 0.237, 2), ...red })
      return
    }
    case '0144.HK': {
      part(0, 0.021, 0.839, 0.831, { ...pool })
      part(0.021, 0.246, 0.756, 0.473, { ...at(0, -0.107), ...stone })
      for (const n of signs)
        part(0.235, 0.869, 0.076, 0.139, {
          ...at(0.203 * n, -0.059),
          ...red,
          profile: taper(0.669, 0.642),
        })
      part(0.844, 0.911, 0.498, 0.179, { ...at(0, -0.064, 2), ...ivory })
      part(0.911, 1, 0.095, 0.658, { ...at(0, 0.065, 3), ...amber })
      if (!simple) {
        part(0.486, 0.916, 0.03, 0.035, { ...at(0, 0.335, 3), ...metal })
        part(0.428, 0.502, 0.202, 0.091, { ...at(0, 0.335, 3), ...red })
        for (const n of signs)
          part(0.246, 0.359, 0.194, 0.13, {
            ...at(0.197 * n, -0.214, 2),
            ...(n === 1 ? blue : ivory),
          })
      }
      return
    }
    case '0291.HK': {
      for (const n of signs) {
        part(0, n === 1 ? 0.774 : 1, 0.248, 0.231, {
          ...at(n * 0.196, -0.219),
          ...glass,
          cap: s.garden,
        })
        part(0, 0.278, 0.151, 0.429, { ...at(0.259 * n, 0.156), ...sand })
        part(0, 0.328, 0.133, 0.133, { ...at(0.147 * n, 0.192, 2), ...metal, round: true })
        if (!simple)
          for (const z of [0.047, 0.178, 0.309])
            part(0.278, 0.355, 0.163, 0.125, {
              ...at(0.259 * n, z, 2),
              ...ivory,
              profile: taper(0.931, 0.045),
            })
      }
      return
    }
    case '0322.HK': {
      part(0, 0.606, 0.626, 0.622, { ...at(0, -0.051), ...glass })
      const bowl = { ...at(0, -0.058), round: true }
      part(0.606, 0.82, 0.436, 0.436, { ...bowl, ...red, profile: flare(0.531) })
      part(0.82, 1, 0.628, 0.628, { ...bowl, ...ivory, profile: flare(0.697), ring: true })
      for (const n of signs) {
        const strip = at(0.184 * n, 0.303, 2)
        part(0.319, 0.372, 0.263, 0.069, { ...strip, ...amber, yaw: n * 0.433 })
        if (!simple) {
          part(0.451, 0.504, 0.272, 0.069, { ...strip, ...amber, yaw: n * 0.433 })
          part(0.335, 0.479, 0.063, 0.069, { ...at(0.286 * n, 0.257, 2), ...amber })
        }
      }
      part(0.335, 0.422, 0.192, 0.059, { ...at(0, 0.352, 2), ...amber })
      if (!simple) part(0.438, 0.516, 0.187, 0.077, { ...at(0, 0.35, 2), ...amber })
      return
    }
    case '0501.HK': {
      part(0, 0.299, 0.684, 0.636, { ...lattice })
      const lens = { ...at(0.051, -0.043), round: true }
      for (let i = 0; i < 3; i++) {
        const d = 0.473 - i * 0.077
        part(0.299 + i * 0.212, 0.511 + i * 0.212, d, d, { ...lens, ...(i === 1 ? metal : stone) })
      }
      part(0.935, 1, 0.307, 0.307, { ...lens, ...blue, ring: true })
      if (!simple)
        for (const [i, tone] of [red, planted, blue].entries())
          part(0.299, 0.365, 0.079, 0.074, { ...at(-0.232 + i * 0.103, 0.239, 2), ...tone })
      return
    }
    case '9980.HK': {
      part(0, 0.141, 0.759, 0.396, { ...stone })
      for (let i = 0; i < 3; i++) {
        const h = 0.68 + i * 0.16
        const bottle = { ...at(0.251 * (i - 1)), round: true }
        part(0.141, simple && i !== 2 ? h : h - 0.145, 0.221, 0.221, {
          ...bottle,
          ...amber,
          profile: taper(0.777),
        })
        if (!simple || i === 2) part(h - 0.145, h, 0.118, 0.118, { ...bottle, ...red })
        if (!simple) belt(h * 0.526, 0.208, 0.208, { ...bottle, ...ivory })
      }
      return
    }
    case '2097.HK': {
      const cup = { ...at(0, 0.009), round: true }
      part(0, 0.672, 0.526, 0.526, { ...cup, ...ivory, ...glass, profile: flare(0.618) })
      part(0.672, 0.745, 0.581, 0.581, { ...cup, ...red })
      part(0.745, 0.772, 0.504, 0.504, { ...cup, ...ivory })
      part(0.771, 1, 0.068, 0.068, { ...at(0.114, -0.073, 2), round: true, ...red })
      if (!simple) {
        belt(0.248, 0.417, 0.417, { ...cup, ...red })
        for (const n of signs)
          part(0, 0.139, 0.162, 0.177, { ...at(0.213 * n, 0.118, 2), ...glass, round: true })
      }
      return
    }
    case '1208.HK': {
      for (const n of signs) {
        for (let i = 0; i < 3; i++) {
          const rise = 0.215 + i * 0.319 + (n === 1 ? 0.147 : 0)
          part(0, rise, 0.141, 0.548 - 0.082 * i, {
            ...at((0.117 + 0.128 * i) * n, 0.062 * i * n),
            ...(i === 1 ? sand : amber),
            profile: taper(0.852),
          })
        }
      }
      if (!simple) part(0, 0.057, 0.079, 0.768, { ...at(0, 0, 2), ...stone })
      return
    }
    case '1138.HK': {
      part(0, 0.272, 0.411, 0.763, { ...stone, profile: flare(0.638, 0.941) })
      part(0.272, 0.327, 0.444, 0.807, { ...metal })
      part(0.327, 0.801, 0.305, 0.228, { ...at(0, -0.218), ...ivory })
      part(0.801, 1, 0.396, 0.218, { ...at(0, -0.218), ...glass, cap: s.edge })
      for (const n of signs)
        part(0.327, 0.408, 0.044, 0.481, { ...at(0.091 * n, 0.132, 2), ...amber })
      if (!simple) {
        part(0.327, 0.419, 0.226, 0.043, { ...at(0, -0.092, 2), ...amber })
        for (const y of [0.49, 0.661]) belt(y, 0.323, 0.238, { ...at(0, -0.218), ...rail })
      }
      return
    }

    case '1888.HK': {
      const plates = simple ? 5 : 9
      for (let i = 0; i < plates; i++) {
        part(i / plates, (i + 1) / plates, 0.513, 0.469, {
          ...at(0, 0),
          ...(i % 2 === 0 ? amber : stone),
          profile: flare(0.904, 0.876),
        })
      }
      if (!simple) {
        for (const n of signs)
          for (const m of signs)
            part(0, 1, 0.073, 0.073, { ...at(n * 0.299, m * 0.267, 2), ...metal, round: true })
      }
      return
    }
    case '3618.HK': {
      for (let i = 0; i < 4; i++) {
        const floor = at(0, -0.067 * i, i)
        const w = 0.771 - i * 0.117
        const d = 0.711 - i * 0.14
        part(i * 0.136, (i + 1) * 0.136, w, d, { ...floor, ...(i === 0 ? ivory : glass) })
        if (!simple) belt(i * 0.136 + 0.121, w + 0.028, d + 0.024, { ...floor, ...metal })
      }
      part(0.544, 1, 0.298, 0.209, { ...at(0, -0.219, 4), ...lattice, cap: s.edge })
      part(0, 0.251, 0.246, 0.239, { ...at(-0.035, 0.286, 3), ...clear })
      return
    }
    case '6693.HK': {
      for (const n of signs) {
        const ore = { ...at(n * 0.181, n * 0.068), yaw: n * 0.318 }
        const h = n < 0 ? 0.692 : 1
        const tint = n === 1 ? amber : sand
        part(0, h * 0.686, 0.279, 0.361, { ...ore, ...tint, profile: flare(0.541, 0.802) })
        part(h * 0.686, h, 0.279, 0.361, { ...ore, ...tint, profile: taper(0.31, 0.417) })
        if (!simple) belt(h * 0.671, 0.291, 0.386, { ...ore, ...metal })
      }
      part(0, 0.213, 0.119, 0.682, { ...at(0, 0, 2), ...stone })
      return
    }
    case '1548.HK': {
      part(0, 0.351, 0.637, 0.219, { ...at(0, 0.195), ...glass, cap: s.vent })
      part(0, 0.128, 0.776, 0.343, { ...at(0, -0.149), ...metal })
      for (let i = 0; i < 3; i++) {
        const tube = { ...at((i - 1) * 0.228, -0.155), round: true }
        const h = i === 1 ? 1 : i === 0 ? 0.775 : 0.869
        part(0.128, simple && i !== 1 ? h : h - 0.135, 0.192, 0.192, {
          ...tube,
          ...clear,
          profile: taper(0.926),
        })
        if (!simple || i === 1) part(h - 0.135, h, 0.107, 0.107, { ...tube, ...metal })
        if (!simple) belt(h - 0.049, 0.142, 0.142, { ...tube, ...[red, amber, blue][i] })
      }
      return
    }
    case '0100.HK': {
      for (let i = 0; i < 4; i++) {
        const n = i % 2 === 0 ? 1 : -1
        const card = at(0.093 * n, 0.041 * n, i)
        part(i * 0.25, (i + 1) * 0.25, 0.53, 0.375, {
          ...card,
          ...(n === 1 ? glass : lattice),
          profile: taper(0.958),
        })
        if (!simple) {
          part(i * 0.25 + 0.013, i * 0.25 + 0.121, 0.109, 0.099, {
            ...at(0.345 * n, 0.059 * n, i + 1),
            ...(n === 1 ? blue : ivory),
            yaw: 0.722,
          })
          belt(i * 0.25 + 0.198, 0.545, 0.384, { ...card, ...(n === 1 ? ivory : rail) })
        }
      }
      return
    }
    case '0390.HK': {
      for (const n of signs) {
        const pier = at(0.203 * n)
        part(0, 1, 0.114, 0.163, { ...pier, ...ivory, profile: taper(0.578, 0.837) })
        if (!simple) belt(0.955, 0.097, 0.156, { ...pier, ...red })
      }
      for (const y of [0.44, 0.859]) part(y, y + 0.062, 0.392, 0.124, { ...at(0, 0, 2), ...metal })
      for (const y of [0.191, 0.303])
        part(y, y + 0.06, 0.339, 0.786, { ...at(0, 0, 2), ...(y > 0.2 ? lattice : stone) })
      if (!simple) {
        part(0, 0.029, 0.781, 0.682, { ...at(0, 0, 0), ...pool })
        for (const n of signs) part(0.026, 0.198, 0.562, 0.084, { ...at(0, n * 0.224), ...metal })
      }
      return
    }
    case '6066.HK': {
      part(0, 0.489, 0.471, 0.462, { ...glass, profile: taper(0.608, 0.64) })
      part(0.489, 0.54, 0.316, 0.317, { ...amber })
      part(0.54, 1, 0.391, 0.418, { ...glass, profile: flare(0.739, 0.711), cap: s.edge })
      if (!simple) {
        for (const y of [0.104, 0.213, 0.747, 0.816]) {
          const w = y < 0.5 ? 0.485 - y * 0.337 : 0.298 + (y - 0.5) * 0.242
          belt(y, w, w + 0.013, { ...rail })
        }
        part(0, 0.075, 0.531, 0.493, { ...stone })
      }
      return
    }
    case '2382.HK': {
      const core = { ...at(-0.104, -0.042), round: true }
      part(0, 0.278, 0.594, 0.594, { ...core, ...lattice })
      for (let i = 0; i < 3; i++) {
        const w = 0.557 - i * 0.076
        part(0.278 + 0.211 * i, 0.489 + 0.211 * i, w, w, { ...core, ...stone })
        if (!simple) belt(0.383 + 0.211 * i, w + 0.028, w + 0.028, { ...core, ...metal })
      }
      part(0.911, 1, 0.412, 0.412, { ...core, ...blue, ring: true })
      const glassCase = { ...at(0.244, 0.217), round: true }
      part(0, 0.396, 0.286, 0.286, { ...glassCase, ...clear })
      if (!simple) part(0.396, 0.461, 0.313, 0.313, { ...glassCase, ...metal, ring: true })
      return
    }
    default:
      plan satisfies never
  }
}
