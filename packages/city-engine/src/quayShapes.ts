import type { QuayStudiesPlan } from './secondSites'
import type { SiteParts } from './siteParts'
export function quayShape(plan: QuayStudiesPlan, model: SiteParts) {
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
    case '0688.HK': {
      for (const n of signs) {
        for (let i = 0; i < 3; i++) {
          if (simple && i === 1) continue
          const side = at(0.314 * n, i * 0.24 - 0.198)
          part(0, 0.769 - 0.143 * i + 0.029 * n, 0.167, 0.182, {
            ...side,
            ...glass,
            cap: i === 1 ? s.vent : s.garden,
          })
        }
      }
      part(0, 1, 0.339, 0.186, { ...at(0, -0.289), ...lattice, cap: s.edge })
      if (!simple) {
        for (const n of signs) {
          part(0, 0.192, 0.052, 0.266, { ...at(0.136 * n, 0.134, 2), ...sand })
          part(0, 0.202, 0.318, 0.059, { ...at(0, 0.134 + n * 0.109, 2), ...rail })
        }
        part(0, 0.027, 0.108, 0.097, { ...at(0, -0.099), ...planted })
      }
      return
    }
    case '1776.HK': {
      const trim = at(0.009, -0.046)
      part(0, 0.579, 0.497, 0.502, { ...trim, ...glass })
      part(0.579, 0.738, 0.531, 0.53, { ...trim, ...clear })
      part(0.738, 1, 0.486, 0.487, { ...trim, ...glass, profile: taper(0.914), cap: s.edge })
      if (!simple)
        for (const x of [-0.213, -0.106, 0, 0.106, 0.213]) {
          part(0, 0.579, 0.024, 0.062, { ...at(x + 0.009, 0.213, 2), ...rail })
          part(0.738, 0.941, 0.025, 0.059, {
            ...at(0.009 + x * 0.984, 0.184, 2),
            ...ivory,
            profile: taper(0.591, 0.652),
          })
        }
      part(0.068, 0.117, 0.449, 0.204, {
        ...at(0.009, 0.287, 2),
        ...clear,
        profile: taper(0.963, 0.767),
      })
      belt(0.731, 0.548, 0.556, { ...trim, ...metal })
      return
    }
    case '6951.HK': {
      const tile = at(-0.067, -0.064)
      if (simple) part(0, 0.913, 0.419, 0.437, { ...tile, ...glass })
      else
        for (let i = 0; i < 6; i++) {
          const y = 0.16 + (i - 1) * 0.179
          part(i === 0 ? 0 : y, i === 5 ? 0.913 : y + 0.132, 0.427, 0.461, { ...tile, ...glass })
        }
      part(0.386, 0.483, 0.306, simple ? 0.263 : 0.123, { ...at(0.108, 0.271, 2), ...amber })
      for (let i = 0; i < 5; i++) {
        if (simple && (i % 2 !== 0 || i === 2)) continue
        const x = i % 2 ? 0.014 : -0.093,
          y = 0.113 + i * 0.179
        part(y, y + 0.047, 0.61, 0.552, { ...tile, x, z: -0.033, ...ivory })
      }
      for (const n of signs)
        part(0.913, 1, 0.148, 0.19, { ...at(-0.067 + n * 0.106, -0.064, 2), ...metal })
      return
    }
    case '6618.HK': {
      part(0, 0.735, 0.64, 0.444, { ...glass, cap: s.edge })
      for (const n of signs) {
        part(0, 0.856, 0.131, 0.573, { ...at(0.313 * n), ...ivory, profile: flare(0.713, 0.9) })
        part(0.735, 0.93, 0.073, 0.09, { ...at(0.113 * n), ...pool })
      }
      part(0.93, 1, 0.299, 0.09, { ...at(0, 0, 2), ...pool })
      if (!simple) {
        const emblem = at(0, 0.246, 2)
        part(0.311, 0.416, 0.31, 0.066, { ...emblem, ...ivory })
        part(0.226, 0.501, 0.123, 0.063, { ...emblem, ...ivory })
        part(0, 0.115, 0.418, 0.144, { ...at(0, 0.258, 2), ...clear })
      }
      return
    }
    case '1929.HK': {
      const table = { round: true }
      part(0, 0.556, 0.318, 0.318, { ...table, ...metal })
      part(0.556, 0.839, 0.501, 0.501, { ...table, ...amber, profile: flare(0.511) })
      part(0.839, 1, 0.469, 0.469, { ...table, ...red, profile: taper(0.521) })
      if (simple) {
        for (const n of signs) part(0, 0.236, 0.184, 0.527, { ...at(n * 0.311), ...glass })
      } else
        for (let i = 0; i < 6; i++) {
          const angle = (i * Math.PI) / 3 + 0.14
          part(0, i % 2 ? 0.236 : 0.331, 0.176, 0.203, {
            ...at(Math.sin(angle) * 0.327, Math.cos(angle) * 0.327),
            ...glass,
            yaw: angle,
            cap: s.edge,
          })
        }
      return
    }
    case '1177.HK': {
      for (const n of signs) {
        const side = at(n * 0.241, 0.106 * n)
        part(0, n === 1 ? 0.711 : 1, 0.264, 0.48, {
          ...side,
          ...(n === 1 ? lattice : glass),
          cap: n === 1 ? s.vent : s.clinic,
        })
        for (const y of [0.296, 0.554]) belt(y, 0.288, 0.487, { ...side, ...rail })
      }
      part(0.429, 0.548, 0.264, 0.123, { ...at(0, -0.034, 2), ...clear })
      const door = { ...at(-0.072, 0.182, 2), round: true }
      part(0, 0.208, 0.259, 0.334, { ...door, ...pool })
      part(0.208, 0.341, 0.259, 0.334, { ...door, ...ivory, profile: taper(0.56) })
      if (!simple) part(0.08, 0.179, 0.169, 0.21, { ...at(-0.061, 0.295, 3), ...glass })
      return
    }
    case '1308.HK': {
      for (let i = 0; i < 3; i++) {
        const h = 0.256 + i * 0.187,
          x = -0.249 + i * 0.216
        const wall = at(x, 0.041)
        part(0, h, 0.189, 0.573, { ...wall, ...[red, blue, amber][i]! })
        if (!simple)
          for (let j = 1; j <= i + 1; j++)
            belt((h * j) / (i + 2), 0.195, 0.584, { ...wall, ...rail })
      }
      for (const x of [-0.389, 0.349]) part(0, 0.961, 0.071, 0.168, { ...at(x, -0.108), ...metal })
      part(0.923, 1, 0.867, 0.173, { ...at(-0.019, -0.108, 2), ...lattice })
      if (!simple) {
        part(0.741, 0.926, 0.033, 0.058, { ...at(0.211, -0.108, 2), ...metal })
        part(0.697, 0.756, 0.179, 0.173, { ...at(0.211, -0.108, 2), ...red })
      }
      return
    }
    case '6990.HK': {
      for (const n of signs) {
        const x = n * 0.184,
          wing = at(x, 0.062 * n)
        part(0, n === 1 ? 0.741 : 1, 0.329, 0.616, { ...wing, ...ivory, cap: s.solar })
        if (!simple) {
          const y = n === 1 ? 0.741 : 1
          part(y - 0.081, y, 0.101, 0.514, { ...at(x, 0.063 * n, 2), ...blue })
          for (const h of [0.124, 0.405]) belt(h, 0.349, 0.642, { ...wing, ...metal })
        }
      }
      part(0, 0.585, 0.181, 0.348, { ...at(0, 0.014, 2), ...glass, cap: s.edge })
      part(0, 0.223, 0.416, 0.186, { ...at(0.071, 0.277, 2), ...clear })
      return
    }
    case '1336.HK': {
      const room = at(0.016, -0.125)
      part(0, 0.306, 0.549, 0.378, { ...room, ...glass, cap: s.garden })
      for (const n of signs) {
        const floor = at(n * 0.261, 0.061 * n)
        part(0, n === 1 ? 0.834 : 1, 0.24, 0.441, { ...floor, ...glass, cap: s.garden })
        if (!simple)
          for (let i = 0; i < 4; i++) belt(0.214 + i * 0.188, 0.292, 0.498, { ...floor, ...ivory })
      }
      part(0, 0.052, 0.302, 0.227, { ...at(0.008, 0.196), ...planted })
      if (!simple)
        part(0.052, 0.129, 0.143, 0.146, { ...at(-0.063, 0.222, 2), ...planted, round: true })
      return
    }
    case '2476.HK': {
      part(0, 0.383, 0.651, 0.437, { ...at(0, -0.096), ...ivory, cap: s.chip })
      for (const n of signs) {
        const wing = at(0.225 * n, 0.148)
        part(0, n === 1 ? 1 : 0.869, 0.162, 0.261, { ...wing, ...lattice, cap: s.vent })
      }
      for (let i = 0; i < 3; i++) {
        const y = 0.232 + 0.207 * i,
          z = i === 1 ? 0.128 : 0.256
        part(y, y + 0.048, 0.336, 0.113, { ...at(0, z, 2), ...amber })
        if (!simple)
          for (const x of [-0.209, 0.209])
            part(y - 0.03, y + 0.087, 0.068, 0.096, {
              ...at(x, z + 0.033, 3),
              ...amber,
              round: true,
            })
      }
      return
    }
    case '2600.HK': {
      const transfer = at(0.274, 0.106)
      part(0, 1, 0.144, 0.182, { ...transfer, ...lattice, cap: s.vent })
      part(0, 0.054, 0.79, 0.167, { ...at(0.001, 0.286), ...pool })
      for (const i of [-1, 0, 1]) {
        const drum = { ...at(i * 0.231, -0.131), round: true }
        part(0, 0.602 - i * 0.103, 0.204, 0.206, { ...drum, ...rail })
        if (!simple)
          part(0.602 - i * 0.103, 0.687 - i * 0.103, 0.204, 0.206, {
            ...drum,
            ...ivory,
            profile: taper(0.325),
          })
      }
      part(0.277, 0.321, 0.737, 0.064, { ...at(-0.038, 0.161, 2), ...amber })
      if (!simple)
        for (const x of [-0.314, -0.106, 0.104])
          part(0, 0.282, 0.036, 0.037, { ...at(x, 0.162, 2), ...rail })
      return
    }
    case '0083.HK': {
      for (const n of signs) {
        const wing = at(0.21 * n, -0.132)
        part(0, n === 1 ? 1 : 0.92, 0.385, 0.388, { ...wing, ...glass, cap: s.edge })
        for (let i = 0; i < 4; i++)
          belt(0.163 + i * 0.194 + n * 0.033, 0.401, 0.421, { ...wing, ...(i % 2 ? light : pool) })
      }
      part(0, 0.051, 0.818, 0.171, { ...at(0, 0.124), ...sand })
      part(0, 0.047, 0.819, 0.14, { ...at(0, 0.284), ...pool })
      if (!simple)
        for (const x of [-0.295, -0.039, 0.307])
          part(0.051, 0.142, 0.094, 0.089, { ...at(x, 0.136, 2), ...planted, round: true })
      return
    }

    case '0836.HK': {
      for (const n of signs) {
        const vent = { ...at(0.213 * n, 0.011 * n), round: true, ring: true } as const
        const h = n === 1 ? 0.844 : 1
        part(0, h * 0.703, 0.382, 0.382, { ...vent, ...ivory, profile: taper(0.571) })
        part(h * 0.703, h, 0.266, 0.266, { ...vent, ...rail, profile: flare(0.821) })
        if (!simple) {
          part(h * 0.923, h * 0.953, 0.267, 0.267, { ...vent, ...red })
          part(0, 0.236, 0.031, 0.619, { ...at(0.432 * n), ...lattice })
        }
      }
      part(0, 0.237, 0.886, 0.038, { ...at(0, -0.316), ...lattice })
      return
    }
    case '3808.HK': {
      const garage = at(-0.021, -0.094)
      part(0, 0.516, 0.722, 0.413, { ...garage, ...metal, cap: s.solar })
      for (const n of signs) part(0, 0.941, 0.048, 0.075, { ...at(0.249 * n, -0.311), ...amber })
      part(0.918, 1, 0.589, 0.087, { ...at(0, -0.311), ...amber })
      part(0, 0.187, 0.123, 0.108, { ...at(-0.041, 0.336, 3), ...red })
      part(0, 0.224, 0.121, 0.142, { ...at(-0.041, 0.213, 2), ...ivory })
      if (!simple) {
        for (const x of [-0.246, -0.038, 0.179])
          part(0, 0.336, 0.159, 0.053, { ...at(x, 0.125, 2), ...glass })
        for (const n of signs)
          part(0, 0.062, 0.037, 0.244, { ...at(-0.041 + n * 0.067, 0.249, 3), ...stone })
      }
      return
    }
    case '6099.HK': {
      const rounded = { round: true }
      part(0, 0.202, 0.797, 0.722, { ...rounded, ...metal, cap: s.garden })
      part(0.202, 0.872, 0.486, 0.534, { ...rounded, ...glass })
      part(0.872, 0.931, 0.499, 0.543, { ...rounded, ...amber })
      part(0.931, 1, 0.488, 0.535, { ...rounded, ...glass, cap: s.vent })
      for (const y of [0.262, 0.591]) belt(y, 0.538, 0.586, { ...rounded, ...ivory })
      if (!simple)
        for (const d of signs) {
          const wing = at(0.293 * d, -0.102, 2)
          part(0.202, 0.453, 0.116, 0.195, { ...wing, ...clear, profile: taper(0.788) })
        }
      return
    }
    case '0902.HK': {
      part(0, 0.396, 0.708, 0.316, { ...at(0, 0.099), ...lattice, cap: s.vent })
      part(0, 0.053, 0.838, 0.126, { ...at(0, 0.332), ...pool })
      for (const n of signs) {
        const drum = { ...at(n * 0.188, -0.155), round: true }
        const h = n === 1 ? 1 : 0.852
        part(0, h, 0.139, 0.139, { ...drum, ...ivory, profile: taper(0.611) })
        if (!simple) {
          for (const y of [-0.141, -0.068]) belt(h + y, 0.116, 0.116, { ...drum, ...red })
          part(0.226, 0.263, 0.064, 0.265, { ...at(n * 0.188, -0.086, 2), ...metal })
        }
      }
      return
    }
    case '1093.HK': {
      const rear = at(0, -0.138)
      part(0, 0.895, 0.646, 0.334, { ...rear, ...glass })
      part(0.895, 1, 0.485, 0.194, { ...rear, ...clear, profile: taper(0.731, 0.465) })
      for (const x of [-0.223, 0, 0.223]) {
        const neck = { ...at(x, 0.127), round: true }
        const h = x === 0 ? 0.612 : 0.436
        part(0, h, 0.177, 0.194, { ...neck, ...(x ? glass : clear), profile: taper(0.842) })
        if (!simple) {
          part(h, h + 0.055, 0.149, 0.163, { ...neck, ...ivory, profile: taper(0.581) })
          part(h + 0.055, h + 0.108, 0.109, 0.123, { ...neck, ...rail })
        }
      }
      part(0, 0.167, 0.496, 0.124, { ...at(0, 0.266, 2), ...ivory })
      return
    }
    case '2050.HK': {
      const body = { round: true }
      part(0, 0.537, 0.36, 0.36, { ...body, ...metal, profile: flare(0.635) })
      part(0.264, 0.396, 0.791, 0.162, { ...blue, ...at(0, 0.04, 2) })
      part(0.537, 0.96, 0.109, 0.109, { ...body, ...ivory })
      part(0.909, 1, 0.486, 0.486, { ...body, ...red, ring: true })
      part(0.917, 0.945, 0.456, 0.035, { ...red })
      part(0.917, 0.945, 0.035, 0.456, { ...red })
      if (!simple) {
        for (const d of signs)
          part(0.219, 0.446, 0.082, 0.269, { ...at(d * 0.346, 0.04, 2), ...rail })
        belt(0.558, 0.213, 0.213, { ...body, ...sand })
      }
      return
    }
    case '0914.HK': {
      const core = at(-0.201, -0.222)
      part(0, 1, 0.278, 0.273, { ...core, ...metal, cap: s.vent })
      for (const n of [-1, 0, 1]) {
        const silo = { ...at(n * 0.244, 0.108), round: true }
        const h = 0.605 - n * 0.127
        part(0, h, 0.221, 0.235, { ...silo, ...ivory })
        if (!simple) {
          part(h, h + 0.037, 0.231, 0.239, { ...silo, ...rail })
          if (h < 0.711) part(h + 0.037, 0.723, 0.058, 0.072, { ...silo, ...metal })
        }
      }
      part(0.714, 0.783, 0.61, 0.084, { ...at(0, 0.126, 2), ...lattice })
      part(0.714, 0.783, 0.084, 0.379, { ...at(-0.239, -0.053, 2), ...lattice })
      return
    }
    case '6823.HK': {
      const office = at(0.083, -0.042)
      part(0, 0.867, 0.43, 0.516, { ...office, ...glass, cap: s.vent })
      part(0, 0.736, 0.13, 0.428, { ...at(-0.182, -0.042), ...lattice })
      for (const n of signs) {
        const disk = { ...at(0.083, 0.109 * n - 0.046, 2), round: true }
        part(0.867, 0.963, 0.063, 0.063, { ...disk, ...metal })
        part(0.951, 1, 0.184, 0.188, { ...disk, ...ivory, profile: flare(0.337) })
      }
      if (!simple)
        for (let i = 0; i < 5; i++) {
          const y = 0.121 + 0.128 * i
          part(y, y + 0.061, 0.084, 0.155, { ...at(-0.252, 0.017, 2), ...rail })
        }
      return
    }
    case '1024.HK': {
      const facade = at(0.021, -0.067)
      part(0, 1, 0.499, 0.442, { ...facade, ...glass, cap: s.vent })
      const orange = { skin: s.enamel, color: { r: 0.901, g: 0.224, b: 0.049 } }
      for (const n of signs)
        part(0.186, 0.908, 0.077, 0.119, {
          ...at(0.021 + n * 0.231, 0.183, 2),
          ...orange,
          profile: taper(0.631, 1),
        })
      part(0.877, 0.929, 0.513, 0.121, { ...at(0.021, 0.183, 3), ...orange })
      part(0.145, 0.193, 0.538, 0.118, { ...at(0.021, 0.184, 3), ...orange })
      part(0.187, 0.22, 0.357, 0.068, { ...at(-0.041, 0.246, 3), ...light })
      if (!simple) {
        part(0.162, 0.243, 0.036, 0.049, { ...at(0.128, 0.251, 3), ...ivory })
        part(0.391, 0.663, 0.174, 0.169, { ...at(0.021, 0.152, 2), ...orange, round: true })
        part(0.449, 0.588, 0.089, 0.173, { ...at(0.021, 0.174, 3), ...ivory, round: true })
      }
      return
    }
    case '0316.HK': {
      part(0, 0.044, 0.768, 0.91, { ...pool, exposedTop: true })
      part(0.044, 0.174, 0.337, 0.866, { ...at(0, 0, 1), ...stone, profile: flare(0.725, 0.724) })
      const bridge = at(0, -0.183, 2)
      part(0.174, 0.849, 0.16, 0.136, { ...bridge, ...ivory })
      part(0.848, 1, 0.323, 0.153, { ...bridge, ...glass, profile: flare(0.769), cap: s.edge })
      if (simple) {
        for (const z of [-0.327, 0.144])
          part(0.174, 0.376, 0.262, z > 0 ? 0.4 : 0.129, { ...at(0, z, 2), ...red })
      } else {
        for (const x of [-0.07, 0.07])
          for (const z of [-0.334, -0.026, 0.124, 0.274]) {
            part(0.174, z > 0.2 ? 0.336 : 0.47, 0.123, 0.129, {
              ...at(x, z, 2),
              ...(z > 0 === x > 0 ? blue : red),
            })
          }
        for (const d of signs)
          part(0.174, 0.209, 0.023, 0.693, { ...at(0.151 * d, 0, 2), ...ivory })
      }
      return
    }
    case '0763.HK': {
      const office = at(-0.134, -0.179),
        mast = at(0.23, -0.073)
      part(0, 1, 0.327, 0.313, { ...office, ...lattice, cap: s.chip })
      part(0, 0.766, 0.156, 0.194, { ...mast, ...blue, cap: s.vent })
      part(0.535, 0.608, 0.191, 0.105, { ...at(0.095, -0.127, 2), ...clear })
      part(0, 0.219, 0.689, 0.347, { ...at(-0.012, 0.181, 2), ...rail, cap: s.solar })
      if (!simple)
        for (let i = -2; i <= 2; i++)
          part(0.033, 0.176, 0.083, 0.063, { ...at(0.123 * i, 0.352, 3), ...stone })
      return
    }
    case '1209.HK': {
      const base = at(-0.069, -0.197)
      part(0, 1, 0.469, 0.344, { ...base, ...glass, cap: s.garden })
      part(0, 0.056, 0.729, 0.376, { ...at(0, 0.163), ...stone })
      part(0, 0.944, 0.132, 0.104, { ...at(0.097, -0.019, 2), ...pool, profile: taper(0.629) })
      for (const n of signs) {
        const arc = at(0.236 * n, 0.129, 2)
        part(0.374, 0.445, 0.229, 0.477, { ...arc, ...ivory, profile: flare(0.841, 0.935) })
        if (!simple) {
          for (const z of [-0.069, 0.091, 0.301])
            part(0.056, 0.385, 0.056, 0.066, { ...at(0.279 * n, z, 2), ...rail })
          part(0.326, 0.379, 0.136, 0.473, { ...arc, ...clear })
        }
      }
      part(0.056, 0.081, 0.224, 0.194, { ...at(0.091, 0.123, 2), ...pool, exposedTop: true })
      return
    }
    default:
      plan satisfies never
  }
}
