import type { NextStudiesPlan } from './secondSites'
import type { SiteParts } from './siteParts'

export function nextShape(plan: NextStudiesPlan, model: SiteParts) {
  const {
    part,
    simple,
    s,
    rail,
    metal,
    taper,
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
    case '688256.SH': {
      const tower = at(0.038, -0.106)
      part(0, 0.137, 0.827, 0.608, { ...lattice, cap: s.solid })
      part(0.137, 0.937, 0.607, 0.387, { ...tower, ...glass })
      part(0.937, 1, 0.627, 0.419, { ...tower, ...metal, profile: taper(0.927) })
      part(0, 0.746, 0.198, 0.351, { ...at(-0.327, 0.127), ...clear, cap: s.solid })
      if (!simple) {
        const windows = [5, 11, 13, 16, 21]
        for (const floor of windows) {
          const base = 0.137 + (0.8 * (floor - 1)) / 24
          part(base, base + 0.029, 0.628, 0.413, { ...tower, ...light })
        }
        part(0.069, 0.198, 0.299, 0.147, { ...at(0.124, 0.201, 2), ...clear, cap: s.solid })
      }
      return
    }
    case '603259.SH': {
      const lab = at(-0.193, 0.199),
        production = at(0.02, -0.211)
      part(0, 0.634, 0.861, 0.43, { ...production, ...ivory, cap: s.vent })
      part(0, 1, 0.429, 0.363, { ...lab, ...glass, cap: s.solar })
      part(0, 0.319, 0.401, 0.151, { ...at(0.226, 0.141), ...clear, cap: s.solid })
      for (const y of [0.271, 0.463, 0.655, 0.847]) belt(y, 0.445, 0.387, { ...lab, ...rail })
      if (!simple) {
        for (const x of [-0.229, 0.003, 0.235]) {
          part(0.076, 0.419, 0.139, 0.441, { ...production, x, ...lattice })
          part(0.634, 0.746, 0.181, 0.317, { ...at(x, -0.211), ...metal, cap: s.vent })
        }
      }
      return
    }
    case '2359.HK': {
      for (const sign of signs) {
        const off = at(0.281 * sign, 0.048)
        part(0, sign < 0 ? 1 : 0.633, 0.296, 0.592, {
          ...off,
          ...(sign === 1 ? ivory : glass),
          cap: s.solid,
        })
        part(0, 0.413, 0.252, 0.162, { ...at(0.281 * sign, -0.347), skin: s.vent, cap: s.solid })
        belt(0.311, 0.313, 0.607, { ...off, ...rail })
      }
      part(0, 0.509, 0.293, 0.525, { ...at(0.004, 0.149, 2), ...clear, cap: s.solid })
      part(0, 0.129, 0.239, 0.086, { ...at(0, 0.412, 3), skin: s.lobby })
      return
    }
    case '688041.SH': {
      part(0, 0.44, 0.694, 0.647, { ...clear, cap: s.solid })
      for (let k = 0; k < 2; k++) {
        const off = at((k - 0.5) * 0.093, 0.071)
        part(0.44 + k * 0.164, 0.604 + k * 0.164, 0.822, 0.572, { ...off, ...blue, cap: s.solid })
        if (!simple) {
          part(0.467 + k * 0.164, 0.574 + k * 0.164, 0.669, 0.596, { ...off, ...glass })
          for (const x of [-0.181, 0, 0.181])
            part(0.464 + 0.164 * k, 0.574 + 0.164 * k, 0.027, 0.61, {
              ...off,
              x: x + (k - 0.5) * 0.093,
              ...rail,
            })
        }
      }
      part(0.768, 1, 0.559, 0.467, { ...lattice, cap: s.vent })
      return
    }
    case '601166.SH': {
      const main = at(0, -0.119)
      part(0, 0.943, 0.431, 0.416, { ...main, ...glass })
      part(0.943, 1, 0.446, 0.434, { ...main, ...lattice })
      part(0, 0.299, 0.247, 0.619, { ...at(0.313, 0.054), ...metal, cap: s.vent })
      part(0, 0.183, 0.247, 0.547, { ...at(-0.317, 0.089), ...clear, cap: s.solid })
      part(0, 0.137, 0.37, 0.226, { ...at(0, 0.183, 2), skin: s.lobby, cap: s.solid })
      if (!simple) {
        for (const y of [0.097, 0.166, 0.235])
          belt(y, 0.267, 0.635, { ...at(0.313, 0.054), ...stone })
        for (const side of signs)
          part(0.159, 0.958, 0.024, 0.438, { ...main, x: side * 0.195, ...ivory })
        belt(0.917, 0.468, 0.433, { ...main, ...rail })
      }
      return
    }
    case '002371.SZ': {
      part(0, 0.702, 0.537, 0.842, { ...glass, cap: s.vent })
      part(0.702, 1, 0.513, 0.814, { ...clear, profile: taper(0.315, 0.974) })
      for (const sign of signs) {
        const t = at(0.348 * sign)
        part(0, sign === 1 ? 0.489 : 0.31, 0.149, 0.757, {
          panel: 'sideFin',
          ...t,
          ...metal,
          cap: s.solid,
        })
        if (!simple) {
          for (const z of [-0.266, 0, 0.266])
            part(0.039, 0.271, 0.166, 0.161, { ...t, z, ...ivory })
        }
      }
      belt(0.683, 0.553, 0.863, rail)
      return
    }
    case '688347.SH': {
      for (const k of [-1, 0, 1]) {
        const off = at(0.299 * k, -0.018 * k)
        const top = k === 0 ? 1 : k === 1 ? 0.823 : 0.672
        part(0, top * 0.713, 0.251, 0.789, { ...off, ...ivory, cap: s.solid })
        part(top * 0.713, top, 0.239, 0.723, { ...off, ...glass, profile: taper(0.353, 0.941) })
        if (!simple) {
          part(top * 0.291, top * 0.449, 0.259, 0.812, { ...off, ...lattice })
          belt(top * 0.629, 0.276, 0.804, { ...off, ...rail })
        }
      }
      return
    }
    case '002415.SZ': {
      for (const sign of signs) {
        const x = 0.207 * sign
        const back = at(x, -0.264),
          fore = at(x, 0.28)
        part(0, sign < 0 ? 0.927 : 1, 0.349, 0.326, { ...back, ...glass, cap: s.solar })
        part(0, sign < 0 ? 0.253 : 0.429, 0.39, 0.248, {
          ...fore,
          ...(sign < 0 ? clear : lattice),
          cap: s.solid,
        })
        part(0.152, 0.236, 0.131, 0.286, { ...at(x, 0.022), ...clear, cap: s.solid })
        belt(0.568, 0.366, 0.343, { ...back, ...ivory })
      }
      return
    }
    case '688836.SH': {
      const office = at(0.116, -0.218)
      part(0, 1, 0.624, 0.339, { ...office, ...lattice, cap: s.solid })
      part(0, 0.412, 0.302, 0.604, { ...at(-0.275, 0.104), ...clear, cap: s.solid })
      part(0, 0.066, 0.561, 0.394, { ...at(0.168, 0.181), ...metal })
      part(0, 0.247, 0.311, 0.092, { ...at(0.042, 0.008, 2), skin: s.lobby })
      if (!simple) {
        for (const step of [-1, 0, 1])
          belt(0.073, 0.449, 0.011, { ...at(0.139, 0.214 + 0.079 * step, 2), ...ivory })
        for (const y of [0.311, 0.624, 0.916]) belt(y, 0.647, 0.36, { ...office, ...rail })
        part(0.177, 0.315, 0.316, 0.614, { ...at(-0.275, 0.104), ...glass })
      }
      return
    }
    case '000858.SZ': {
      const central = at(0, -0.148)
      part(0, 0.887, 0.552, 0.428, { ...central, ...glass, cap: s.solid })
      for (const sign of signs) {
        const tube = at(0.29 * sign, -0.152)
        part(0, 1, 0.209, 0.209, { ...tube, round: true, ...lattice, cap: s.solid })
        if (!simple)
          for (const y of [0.296, 0.594, 0.908])
            belt(y, 0.227, 0.227, { ...tube, ...rail, round: true })
      }
      part(0, 0.179, 0.294, 0.142, { ...at(0, 0.105, 2), skin: s.lobby })
      part(0.152, 0.235, 0.337, 0.164, {
        ...at(0, 0.119, 3),
        ...red,
        round: true,
        profile: taper(0.683),
      })
      part(0, 0.027, 0.235, 0.235, { ...at(0, 0.331), ...pool, round: true })
      if (!simple)
        part(0, 0.047, 0.268, 0.268, { ...at(0, 0.331, 2), round: true, ring: true, ...ivory })
      return
    }
    case '300059.SZ': {
      for (const x of signs)
        for (const z of signs) {
          const corner = at(x * 0.233, z * 0.213)
          const high = z === 1 ? (x === -1 ? 0.55 : 0.394) : x === 1 ? 0.829 : 1
          part(0, high, 0.235, 0.241, { ...corner, ...glass, cap: s.garden })
          belt(0.304, 0.253, 0.269, { ...corner, ...rail })
        }
      part(0, 0.167, 0.736, 0.116, { ...at(0, 0.377, 2), ...clear, cap: s.solid })
      part(0, 0.028, 0.208, 0.226, planted)
      return
    }

    case '601225.SH': {
      part(0, 0.184, 0.891, 0.736, { ...lattice, cap: s.solid })
      for (const sign of signs) {
        const tower = at(0.232 * sign, -0.138)
        part(0.184, sign === 1 ? 0.846 : 1, 0.281, 0.376, { ...tower, ...glass, cap: s.solid })
        for (const h of [0.417, 0.627]) belt(h, 0.299, 0.393, { ...tower, ...sand })
      }
      for (const k of [-1, 0, 1]) {
        part(0.184, 0.418 - 0.092 * k, 0.194, 0.183, {
          ...at(k * 0.209, 0.202, 2),
          ...stone,
          cap: s.garden,
        })
      }
      return
    }
    case '300502.SZ': {
      part(0, 0.237, 0.759, 0.761, { ...metal, cap: s.solid })
      for (const sign of signs) {
        const side = at(0.229 * sign, -0.033)
        part(0.237, 0.901, 0.242, 0.621, { ...side, ...glass, cap: s.solar })
        part(0.901, 1, 0.192, 0.357, { ...side, ...rail, profile: taper(0.752, 0.937) })
        if (!simple) {
          for (const h of [0.381, 0.57, 0.759]) belt(h, 0.26, 0.636, { ...side, ...ivory })
        }
      }
      part(0.237, 0.574, 0.179, 0.783, { ...at(0, 0.034, 2), ...clear, cap: s.solid })
      return
    }
    case '688820.SH': {
      part(0, 0.195, 0.853, 0.907, { ...stone, cap: s.solid })
      part(0.195, 0.781, 0.731, 0.721, { ...ivory, profile: taper(0.975, 0.981) })
      part(0.781, 0.904, 0.839, 0.799, { skin: s.vent, cap: s.solid })
      part(0.904, 1, 0.543, 0.584, { ...lattice, cap: s.solar })
      part(0.183, 0.802, 0.151, 0.098, { ...at(-0.16, 0.374, 2), ...glass })
      if (!simple) {
        part(0.394, 0.501, 0.747, 0.74, glass)
        for (const h of [0.201, 0.366, 0.543, 0.747]) belt(h, 0.764, 0.756, rail)
        part(0.073, 0.213, 0.343, 0.066, { ...at(0.038, 0.442, 3), skin: s.lobby })
      }
      return
    }
    case '600150.SH': {
      part(0, 0.059, 0.353, 0.913, pool)
      for (const sign of signs) {
        const off = at(0.308 * sign)
        part(0, 0.379, 0.229, 0.827, { ...off, ...metal, cap: s.vent })
        part(0.379, 0.889, 0.106, 0.152, {
          ...at(0.291 * sign, -0.122),
          ...red,
          profile: taper(0.671, 0.937),
        })
        if (!simple) {
          part(0.096, 0.253, 0.258, 0.853, { ...off, ...glass })
          belt(0.353, 0.253, 0.843, { ...off, ...ivory })
        }
      }
      part(0.889, 1, 0.843, 0.181, { ...at(0, -0.122, 2), ...red, cap: s.solid })
      if (!simple) {
        part(0.734, 0.9, 0.022, 0.026, { ...at(0.143, -0.114, 2), ...amber })
        part(0.698, 0.737, 0.062, 0.026, { ...at(0.143, -0.114, 2), ...rail })
      }
      return
    }
    case '603993.SH': {
      for (let i = 0; i < 4; i++) {
        const sz = 0.929 - 0.151 * i
        const tier = at(-0.046 * i, -0.054 * i)
        part(i * 0.19, (i + 1) * 0.19, sz, sz * 0.914, {
          ...tier,
          ...(i % 2 === 0 ? stone : metal),
          cap: s.garden,
        })
        belt((i + 1) * 0.19 - 0.034, sz + 0.023, sz * 0.914 + 0.018, { ...tier, ...amber })
      }
      part(0.76, 1, 0.296, 0.229, { ...at(-0.114, -0.164, 2), ...glass, cap: s.solar })
      if (!simple) {
        for (let k = 0; k < 3; k++)
          part((k + 1) * 0.19, (k + 1) * 0.19 + 0.022, 0.596 - 0.093 * k, 0.067, {
            ...at(-k * 0.043, 0.351 - 0.123 * k, 2),
            ...ivory,
          })
      }
      return
    }
    case '3993.HK': {
      for (let i = 0; i < 3; i++) {
        const t = at((i - 1) * 0.259, -0.129)
        const top = 0.886 - 0.204 * i
        part(0, top, 0.227, 0.456, { ...t, ...metal, cap: s.vent })
        belt(top * 0.775, 0.245, 0.472, { ...t, ...amber })
        if (!simple) part(0.126, 0.319, 0.234, 0.479, { ...t, ...lattice })
      }
      part(0, 1, 0.206, 0.206, { ...at(-0.218, 0.258, 2), ...glass, cap: s.solid })
      part(0.215, 0.338, 0.432, 0.145, { ...at(0.046, 0.16, 2), ...ivory })
      return
    }
    case '601211.SH': {
      part(0, 25 / 60, 0.557, 0.52, { ...glass, cap: s.solid })
      part(25 / 60, 27 / 60, 0.678, 0.61, clear)
      part(27 / 60, 0.924, 0.494, 0.437, lattice)
      part(0.924, 1, 0.464, 0.409, { ...blue, profile: taper(0.718, 0.827) })
      if (!simple) {
        for (let i = 0; i < 3; i++) {
          const yaw = i * 0.827 - 0.586
          const height = 0.375 + i * 0.048
          part(height, height + 0.027, 0.356, 0.122, {
            ...at(0.3 * Math.sin(yaw), 0.3 * Math.cos(yaw), 2),
            yaw,
            ...ivory,
          })
        }
        for (const h of [0.144, 0.287, 0.563, 0.718, 0.872])
          belt(h, h < 0.4 ? 0.573 : 0.517, h < 0.4 ? 0.536 : 0.454, rail)
      }
      return
    }
    case '9999.HK': {
      part(0, 0.173, 0.928, 0.806, { ...planted, profile: taper(0.87, 0.893) })
      for (const k of [-1, 0, 1]) {
        const off = at(k * 0.284, k === 0 ? -0.16 : 0.082)
        part(0.173, k === 0 ? 1 : k === -1 ? 0.711 : 0.493, 0.245, 0.347, {
          ...off,
          ...glass,
          cap: s.garden,
        })
        if (!simple) {
          part(0.247, 0.316, 0.261, 0.366, { ...off, ...ivory })
          belt(0.443, 0.267, 0.368, { ...off, ...rail })
        }
      }
      for (const k of signs)
        part(0.228, 0.431, 0.079, 0.199, {
          ...at(0.14 * k, -0.038, 2),
          ...clear,
          yaw: -0.664 * k,
          cap: s.solid,
        })
      return
    }
    case '2259.HK': {
      part(0, 0.126, 0.908, 0.876, { ...planted, profile: taper(0.909) })
      part(0.126, 0.288, 0.705, 0.653, { ...at(-0.046, -0.028), ...metal, profile: taper(0.845) })
      part(0.288, 0.507, 0.501, 0.493, { ...at(-0.092, -0.089), ...stone, cap: s.solid })
      part(0.507, 0.733, 0.397, 0.366, {
        ...at(-0.122, -0.091),
        ...metal,
        profile: taper(0.74, 0.819),
      })
      part(0.733, 1, 0.226, 0.267, { ...at(-0.136, -0.102), ...glass, cap: s.solid })
      part(0.126, 0.42, 0.197, 0.332, { ...at(0.268, 0.134), ...ivory, cap: s.vent })
      belt(0.743, 0.31, 0.33, { ...at(-0.123, -0.095), ...amber })
      if (!simple)
        for (const sign of signs)
          part(0.126, 0.275, 0.094, 0.117, {
            ...at(0.036 + 0.086 * sign, 0.333, 2),
            ...planted,
            round: true,
            profile: taper(0.195),
          })
      return
    }
    case '0669.HK': {
      const hall = at(-0.084, -0.037)
      part(0, 0.172, 0.873, 0.697, { ...glass, cap: s.solid })
      part(0.172, 0.887, 0.589, 0.578, { ...hall, ...ivory })
      part(0.887, 1, 0.677, 0.652, { ...hall, ...lattice, cap: s.solar })
      part(0.172, 0.554, 0.176, 0.521, { ...at(0.301, 0.039), ...metal, cap: s.vent })
      part(0.471, 0.53, 0.813, 0.075, { ...at(0, 0.255, 2), ...red })
      if (!simple) {
        part(0.201, 0.338, 0.618, 0.606, { ...hall, ...glass })
        for (let i = -2; i <= 2; i++)
          part(0.195, 0.893, 0.029, 0.619, { ...hall, x: -0.084 + i * 0.123, ...rail })
        belt(0.825, 0.603, 0.591, { ...hall, ...metal })
      }
      return
    }
    default:
      plan satisfies never
  }
}
