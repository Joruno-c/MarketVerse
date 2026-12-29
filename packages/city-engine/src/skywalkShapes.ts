import type { SkywalkStudiesPlan } from './secondSites'
import type { SiteParts } from './siteParts'
export function skywalkShape(plan: SkywalkStudiesPlan, model: SiteParts) {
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
    case '2020.HK': {
      const rear = at(-0.041, -0.237)
      part(0, 1, 0.733, 0.278, { ...rear, ...glass, cap: s.garden })
      const track = at(0, 0.141, 2)
      part(0, 0.126, 0.856, 0.538, { ...track, ...red, round: true })
      part(0.126, 0.147, 0.668, 0.391, { ...track, ...planted, round: true })
      part(0.514, 0.566, 0.792, 0.146, { ...at(0, -0.077, 2), ...red, yaw: 0.125 })
      for (const x of signs) {
        const pier = at(0.356 * x, -0.081, 2)
        part(0, 0.78, 0.112, 0.181, { ...pier, ...ivory, profile: taper(0.535, 0.878) })
        if (!simple) {
          part(0.233, 0.754, 0.018, 0.187, { ...pier, ...metal })
          part(0.146, 0.259, 0.022, 0.108, { ...at(0.299 * x, 0.137, 3), ...ivory })
        }
      }
      if (!simple) {
        for (const n of [0.275, 0.461, 0.647, 0.833]) belt(n, 0.756, 0.302, { ...rear, ...rail })
        for (const z of [0, 0.091])
          part(0.117, 0.132, 0.044, 0.095, { ...at(0.374, z + 0.087, 3), ...ivory })
      }
      return
    }
    case '2378.HK': {
      part(0, 0.167, 0.835, 0.883, { ...clear, cap: s.solid })
      part(0.167, 0.862, 0.631, 0.661, { ...at(0), ...glass })
      part(0.862, 0.974, 0.473, 0.468, { ...at(0), ...clear, profile: taper(0.67, 0.881) })
      for (const n of signs) {
        const line = at(n * 0.306)
        part(0.167, 1, 0.093, 0.704, { ...line, ...rail, profile: taper(0.548, 0.554) })
        if (!simple)
          for (const j of [1, 2, 3])
            part(0.164, 0.854, 0.017, 0.029, { ...at(n * 0.074 * j, 0.325), ...metal })
      }
      if (!simple) {
        for (let i = 0; i < 5; i++) belt(0.278 + i * 0.135, 0.647, 0.673, { ...at(0), ...stone })
        part(0.877, 0.91, 0.459, 0.493, { ...at(0), ...light })
      }
      return
    }
    case '1339.HK': {
      const aqua = { skin: s.enamel, color: { r: 0.146, g: 0.39, b: 0.425 } }
      const heights = [0, 0.588, 0.767, 0.897, 1]
      for (let i = 0; i < 4; i++) {
        const step = at(0, -i * 0.051, i + 1),
          w = 0.893 - i * 0.136,
          d = 0.753 - i * 0.142
        part(heights[i], heights[i + 1], w, d, { ...step, ...aqua, cap: s.solid })
        for (const n of i ? [0.494] : [0.142, 0.332, 0.522, 0.712, 0.902]) {
          const y = heights[i] + (heights[i + 1] - heights[i]) * n
          belt(y, w + 0.026, d + 0.018, { ...step, ...ivory })
        }
      }
      part(0, 0.174, 0.309, 0.133, { ...at(-0.118, 0.358, 1.5), ...clear, cap: s.solid })
      part(0.131, 0.162, 0.359, 0.159, { ...at(-0.118, 0.358, 1.6), ...red })
      return
    }
    case '3692.HK': {
      for (const x of signs) {
        const lab = at(x * 0.213, x * 0.102),
          h = x < 0 ? 1 : 0.771
        part(0, h * 0.677, 0.414, 0.497, { ...lab, ...clear, round: true })
        part(h * 0.677, h * 0.836, 0.414, 0.497, {
          ...lab,
          ...ivory,
          round: true,
          profile: taper(0.557),
        })
        part(h * 0.836, h, 0.278, 0.33, { ...lab, ...blue, round: true })
        if (!simple) {
          part(h * 0.177, h * 0.503, 0.426, 0.509, { ...lab, ...glass, round: true })
          for (const n of [0.166, 0.509, 0.878])
            belt(n * h, n > 0.6 ? 0.299 : 0.433, n > 0.6 ? 0.353 : 0.527, {
              ...lab,
              ...rail,
              round: true,
            })
        }
      }
      if (!simple) {
        part(0, 0.111, 0.318, 0.739, { ...at(0, 0.034), ...planted })
        part(0.123, 0.223, 0.336, 0.187, { ...at(0.013, 0.233, 2), ...clear })
      }
      return
    }
    case '2513.HK': {
      const core = at(0.031, -0.017)
      part(0, 0.985, 0.677, 0.718, { ...core, ...glass })
      const step = simple ? 4 : 10
      for (let i = 1; i <= step; i++) {
        const x = i % 2 ? 0.084 : -0.022
        const y = i / step
        part(y - 0.024, y, 0.744, 0.758, { ...core, x, ...ivory })
      }
      part(0.019, 0.978, 0.078, 0.061, { ...at(-0.206, 0.352), ...blue })
      if (!simple)
        for (const n of [0.109, 0.309, 0.509, 0.709, 0.909])
          part(n - 0.061, n - 0.019, 0.097, 0.063, { ...at(-0.206, 0.38, 3), ...amber })
      return
    }
    case '9961.HK': {
      const mid = at(0, -0.184)
      part(0, 0.693, 0.851, 0.424, { ...mid, ...clear, cap: s.solid })
      for (const x of signs) {
        const wing = at(x * 0.219, -0.189, 2)
        part(simple ? 0.689 : 0.775, 1, 0.442, 0.507, {
          ...wing,
          ...ivory,
          profile: taper(0.226, 0.987),
        })
        if (!simple) {
          part(0.691, 0.775, 0.45, 0.529, { ...wing, ...blue })
          for (const z of signs)
            part(0, 0.66, 0.042, 0.056, { ...at(0.376 * x, -0.189 + 0.213 * z), ...rail })
        }
      }
      for (const x of [-0.29, 0, 0.29]) {
        const bridge = at(x, 0.204, 2)
        part(0.293, 0.424, 0.114, 0.414, { ...bridge, ...glass })
        if (!simple) {
          part(0, 0.298, 0.043, 0.067, { ...bridge, z: 0.337, ...metal })
          part(0.268, 0.44, 0.137, 0.072, { ...at(x, 0.393, 3), ...amber })
        }
      }
      return
    }
    case '6809.HK': {
      const green = { skin: s.enamel, color: { r: 0.132, g: 0.371, b: 0.268 } }
      part(0, 0.175, 0.851, 0.833, { ...stone, cap: s.solid })
      for (let i = 0; i < 4; i++) {
        const stick = at((i - 1.5) * 0.2),
          h = 0.589 + 0.137 * i
        part(0.175, h, 0.113, 0.746, { ...stick, ...green })
        if (!simple) {
          for (const z of [-0.221, 0.214])
            part(h - 0.093, h, 0.129, 0.128, { ...stick, z, ...amber })
        }
      }
      return
    }
    case '2611.HK': {
      for (const n of signs) {
        const b = at(0.271 * n, 0.074 * n)
        const h = n > 0 ? 1 : 0.867
        part(0, h, 0.293, 0.646, { ...b, ...glass, cap: s.solid })
        if (!simple) {
          for (const y of [0.312, 0.588, 0.794]) belt(y, 0.303, 0.668, { ...b, ...rail })
          part(0, h - 0.019, 0.062, 0.043, { ...at(b.x, b.z + 0.315), ...blue })
        }
      }
      const cross = at(0.013, -0.042, 2)
      part(0.478, 0.543, 0.327, 0.381, { ...cross, ...metal })
      part(0.546, 0.612, 0.354, 0.397, { ...cross, ...clear })
      part(0, 0.139, 0.318, 0.536, { ...at(0), ...lattice })
      if (!simple) belt(0.552, 0.367, 0.409, { ...cross, ...amber })
      return
    }
    case '2269.HK': {
      const vessels = [
        [-0.224, -0.163, 0.344, 1],
        [0.176, -0.171, 0.368, 0.819],
        [0.041, 0.144, 0.269, 0.69],
      ]
      for (const [x, z, d, h] of vessels) {
        const tank = at(x, z)
        part(0, h, d, d, { ...tank, ...metal, round: true, cap: s.vent })
        if (!simple) {
          part(0.206, h - 0.185, d + 0.018, d + 0.018, { ...tank, ...clear, round: true })
          belt(h - 0.111, d + 0.044, d + 0.044, { ...tank, ...pool, round: true })
          part(h - 0.129, h, 0.074, 0.074, { ...tank, x: tank.x + d * 0.437, ...blue, round: true })
        }
      }
      part(0.161, 0.322, 0.769, 0.127, { ...at(0.004, 0.347, 2), ...clear })
      for (const sign of signs)
        part(0, 0.422, 0.116, 0.442, { ...at(0.335 * sign, 0.18, 2), ...lattice })
      return
    }
    case '9992.HK': {
      const pastel = { skin: s.enamel, color: { r: 0.887, g: 0.279, b: 0.379 } }
      const boxes = [
        [-0.245, -0.195, 0.793, 0.346],
        [0.174, -0.194, 1, 0.389],
        [0.329, 0.145, 0.391, 0.203],
      ]
      for (const [x, z, h, w] of boxes) {
        const group = at(x, z)
        part(0, h, w, w, { ...group, ...(x < 0 ? pool : x < 0.3 ? pastel : blue), cap: s.solid })
        if (!simple) {
          part(0.026, h, 0.046, w + 0.019, { ...group, ...ivory })
          belt(0.822 * h, w + 0.032, w + 0.032, { ...group, ...amber })
        }
      }
      const door = at(-0.134, 0.194, 2)
      part(0, 0.404, 0.563, 0.414, { ...door, ...sand })
      part(0.404, 0.574, 0.572, 0.387, { ...at(-0.142, 0.173, 3), ...red, yaw: 0.221 })
      part(0, 0.27, 0.171, 0.136, { ...at(-0.128, 0.353, 3), ...clear })
      if (!simple) {
        for (const n of signs)
          part(0.39, 0.466, 0.046, 0.072, { ...at(n * 0.163 - 0.119, 0.167, 2), ...rail })
        part(0.424, 0.588, 0.065, 0.389, { ...at(-0.142, 0.173, 3), ...ivory, yaw: 0.221 })
      }
      return
    }

    case '1038.HK': {
      const shaft = at(0.003, -0.011)
      part(0, 0.137, 0.887, 0.828, { ...shaft, ...clear })
      part(0.137, 0.982, 0.596, 0.593, { ...shaft, ...stone })
      for (const x of signs)
        for (const z of signs) {
          const corner = at(0.293 * x + 0.003, 0.293 * z - 0.011)
          part(0.101, 1, 0.049, 0.049, { ...corner, ...rail })
        }
      if (!simple) {
        part(0.159, 0.967, 0.606, 0.602, { ...shaft, ...lattice })
        for (let n = 1; n <= 8; n++)
          belt(0.124 + n * 0.106, 0.641, 0.638, { ...at(0.003, -0.011), ...ivory })
        part(0.981, 1, 0.633, 0.634, { ...shaft, ...metal })
      }
      return
    }
    case '2338.HK': {
      part(0, 0.154, 0.778, 0.832, { ...stone, cap: s.solid })
      part(0.152, 1, 0.163, 0.841, { ...lattice })
      for (const n of signs) {
        for (const j of signs) {
          const tank = at(n * 0.219, j * 0.167 + 0.055 * n)
          const h = 0.707 + n * 0.084 + j * 0.131
          part(0.147, h, 0.308, 0.308, { ...tank, ...rail, round: true })
          if (!simple) {
            part(0.2, h - 0.112, 0.33, 0.329, { ...tank, ...glass, round: true })
            part(h - 0.109, h + 0.064, 0.257, 0.259, { ...tank, ...red, round: true })
          }
        }
      }
      if (!simple) {
        part(0.363, 0.404, 0.728, 0.107, { ...at(0.014, 0.006, 2), ...metal })
        part(0.149, 0.851, 0.163, 0.146, { ...at(0.002, 0.36, 2), ...red })
      }
      return
    }
    case '3986.HK': {
      part(0, 0.289, 0.815, 0.811, { ...at(0), ...stone })
      part(0.289, 0.813, 0.595, 0.59, { ...at(0), ...lattice, profile: flare(0.782) })
      part(0.813, 0.893, 0.646, 0.647, { ...at(0), ...stone })
      part(0.893, 1, 0.386, 0.391, { ...at(0.009, -0.009, 2), ...blue, cap: s.solid })
      if (!simple)
        for (const n of signs)
          for (const j of [-0.174, 0, 0.174]) {
            part(0.142, 0.501, 0.149, 0.063, { ...at(0.369 * n, j), ...amber })
            part(0.142, 0.501, 0.064, 0.153, { ...at(j, 0.368 * n), ...amber })
          }
      return
    }
    case '9888.HK': {
      const ring = Array.from({ length: 5 }, (_, i) => {
        const a = i * Math.PI * 0.4 + 0.241
        return at(Math.sin(a) * 0.304, -Math.cos(a) * 0.294)
      })
      for (let i = 0; i < 5; i++) {
        const lab = ring[i],
          next = ring[(i + 1) % 5],
          h = [1, 0.692, 0.451, 0.563, 0.838][i]
        part(0, h, 0.267, 0.279, { ...lab, ...clear, round: true })
        if (!simple) {
          part(h * 0.17, h - 0.054, 0.276, 0.29, { ...lab, ...glass, round: true })
          const dx = next.x - lab.x,
            dz = next.z - lab.z
          part(0.257, 0.313, Math.hypot(dx, dz) * 0.732, 0.081, {
            ...at(lab.x + dx / 2, lab.z + dz / 2, 1.25),
            ...metal,
            yaw: -Math.atan2(dz, dx),
          })
        }
      }
      part(0, 0.08, 0.377, 0.381, { ...planted, round: true })
      return
    }
    case '1378.HK': {
      part(0, 0.17, 0.841, 0.866, { ...clear })
      for (const n of signs) {
        const lane = at(0.208 * n, -0.101),
          h = n < 0 ? 0.801 : 1
        part(0.17, h - 0.048, 0.347, 0.659, { ...lane, ...glass })
        part(h - 0.048, simple ? h : h - 0.029, 0.384, 0.676, { ...lane, ...metal })
        if (!simple) {
          for (const k of signs)
            part(h - 0.088, h, 0.025, 0.648, { ...at(0.208 * n + k * 0.113, -0.101, 2), ...rail })
          part(h - 0.038, h - 0.02, 0.203, 0.683, { ...at(0.208 * n, -0.102, 2), ...stone })
          part(h - 0.131, h - 0.063, 0.139, 0.318, { ...at(0.208 * n, 0.281, 3), ...red })
          part(0.17, h - 0.117, 0.168, 0.083, { ...at(0.208 * n, 0.374, 2), ...amber })
        }
      }
      if (!simple) part(0.17, 0.272, 0.842, 0.129, { ...at(0.002, 0.334, 3), ...ivory })
      return
    }
    case 'BHP': {
      const copper = { skin: s.enamel, color: { r: 0.732, g: 0.371, b: 0.207 } }
      part(0, 0.184, 0.836, 0.863, { ...stone })
      for (const n of signs) {
        const pit = at(n * 0.213, n * 0.083),
          h = n < 0 ? 0.748 : 1
        part(0.184, h * 0.712, 0.404, 0.644, { ...pit, ...lattice, profile: flare(0.743, 0.784) })
        if (simple) part(h * 0.712, h, 0.431, 0.682, { ...pit, ...copper })
        else {
          part(h * 0.712, h * 0.828, 0.429, 0.683, { ...pit, ...sand })
          part(h * 0.827, h * 0.831, 0.309, 0.546, { ...pit, ...stone })
          for (const j of signs) {
            part(h * 0.793, h, 0.061, 0.683, { ...at(pit.x + j * 0.184, pit.z), ...copper })
            part(h * 0.791, h, 0.308, 0.071, { ...at(pit.x, pit.z + j * 0.306), ...copper })
          }
          belt(h * 0.607, 0.408, 0.645, { ...pit, ...amber })
        }
      }
      return
    }
    case 'ABT': {
      const hall = at(-0.139, -0.019)
      part(0, 0.72, 0.579, 0.814, { ...hall, ...clear })
      part(0.72, 0.766, 0.602, 0.831, { ...hall, ...blue })
      if (!simple) {
        for (const z of [-0.293, -0.156, -0.019, 0.118, 0.255])
          part(0.753, 0.775, 0.588, 0.016, { ...hall, z, ...rail })
        part(0.573, 0.608, 0.593, 0.825, { ...hall, ...metal })
      }
      for (const n of [-1, 0, 1]) {
        const silo = at(0.298, n * 0.293, 2),
          h = 1 - (n + 1) * 0.149
        part(0, h, 0.264, 0.264, { ...silo, ...rail, round: true })
        if (!simple) {
          belt(h - 0.098, 0.284, 0.284, { ...silo, ...pool, round: true })
          part(0.455, 0.499, 0.193, 0.048, { ...at(0.159, n * 0.293, 2), ...metal })
        }
      }
      return
    }
    case '688008.SH': {
      for (const n of signs) {
        const wall = at(0.259 * n),
          h = n < 0 ? 0.796 : 1
        part(0, h, 0.269, 0.826, { ...wall, ...glass, cap: s.solid })
        if (!simple) part(0.112, h - 0.031, 0.28, 0.055, { ...at(0.259 * n, 0.376, 2), ...blue })
      }
      for (let j = 0; j < 4; j++) {
        const span = at(0, -0.314 + j * 0.21, 2),
          h = 0.725 - 0.085 * j
        part(h - 0.094, h, 0.351, 0.119, { ...span, ...ivory })
        if (!simple) part(h - 0.051, h + 0.008, 0.23, 0.049, { ...span, ...metal })
      }
      if (!simple) part(0, 0.117, 0.442, 0.88, { ...clear })
      return
    }
    case '000338.SZ': {
      const rear = at(0, -0.131)
      part(0, 0.846, 0.794, 0.583, { ...rear, ...lattice })
      const fins = simple ? 3 : 8
      for (let i = 0; i < fins; i++) {
        const x = (i / (fins - 1) - 0.5) * 0.732
        part(0, 0.792 - Math.abs(x) * 0.612, 0.055, 0.403, {
          ...at(x, 0.193, 2),
          ...rail,
          profile: taper(0.856, 0.62),
        })
      }
      const fan = at(0.084, -0.126, 3)
      part(0.846, 0.922, 0.541, 0.501, { ...fan, ...metal, round: true })
      part(0.922, 1, 0.123, 0.123, { ...fan, ...red, round: true })
      if (!simple)
        for (let n = 0; n < 5; n++) {
          const angle = n * Math.PI * 0.4
          part(0.92, 0.972, 0.195, 0.073, {
            ...at(fan.x + Math.cos(angle) * 0.142, fan.z + Math.sin(angle) * 0.142, 3),
            ...stone,
            yaw: -angle - 0.31,
          })
        }
      return
    }
    case '603986.SH': {
      const core = at(-0.133, -0.071)
      part(0, 0.936, 0.42, 0.556, { ...core, ...clear })
      const count = simple ? 4 : 7
      for (let i = 0; i < count; i++) {
        const high = 1 - (count - 1 - i) / count
        const sheet = at(i % 2 ? 0.081 : -0.034, ((i % 3) - 1) * 0.067, 1 + i * 0.1)
        part(high - 0.576 / count, high, 0.693, 0.653, { ...sheet, ...(i % 2 ? lattice : blue) })
        if (!simple) belt(high - 0.062, 0.728, 0.682, { ...sheet, ...ivory })
      }
      part(0.094, 0.976, 0.059, 0.158, { ...at(0.201, 0.329, 2), ...amber })
      return
    }
    default:
      plan satisfies never
  }
}
