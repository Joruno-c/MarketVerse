import type { GlobalSitePlan } from './sites'
import type { SiteParts } from './siteParts'

// Street, skyline and courtyard views share one unit plot. Only the secondary
// ribs, equipment and fascia are culled when the building is far away.
export function globalSiteShape(plan: GlobalSitePlan, model: SiteParts) {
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
  switch (plan) {
    case 'BRK.A':
    case 'BRK.B': {
      const side = plan === 'BRK.A'
      const wide = side ? 0.582 : 0.821,
        deep = side ? 0.846 : 0.574
      part(0, 0.122, 0.958, 0.896, { skin: s.lobby, cap: s.solid })
      part(0.122, 0.18, wide - 0.083, deep - 0.037, { ...stone })
      part(0.18, 0.958, wide, deep, { skin: side ? 2 : 1, cap: s.solid })
      part(0.958, 1, 0.412, 0.357, { ...stone, x: side ? 0.049 : -0.106, z: -0.051, cap: s.vent })
      for (const sign of signs) {
        if (side)
          part(0.134, 0.979, 0.069, 0.822, { panel: 'sideFrame', x: sign * 0.306, ...ivory })
        else part(0.145, 0.975, 0.052, 0.614, { panel: 'sideBand', x: sign * 0.405, ...stone })
      }
      if (!simple) {
        for (let i = -2; i <= 2; i++)
          part(0.138, 0.974, 0.021, 0.035, {
            x: i * (side ? 0.096 : 0.137),
            z: deep / 2,
            ...(side ? stone : ivory),
          })
        for (const y of [0.203, 0.592, 0.922]) belt(y, wide + 0.025, deep + 0.02, metal)
        part(0.057, 0.087, 0.416, 0.113, { z: 0.412, x: -0.078, ...amber })
      }
      break
    }
    case 'AMD': {
      const ridge = at(-0.322, -0.01),
        back = at(0.094, -0.296),
        low = at(0.275, 0.176)
      part(0, 0.089, 0.951, 0.922, { skin: s.courtyard, cap: s.garden })
      part(0.089, 1, 0.219, 0.742, { ...ridge, ...glass, cap: s.solar })
      part(0.089, 0.741, 0.453, 0.273, { ...back, ...lattice, cap: s.solar })
      part(0.089, 0.508, 0.284, 0.512, { ...low, ...glass, cap: s.garden })
      part(0.418, 0.534, 0.163, 0.132, { ...clear, x: -0.172, z: -0.292 })
      part(0.311, 0.42, 0.124, 0.188, { ...clear, x: 0.228, z: -0.123 })
      if (!simple) {
        for (const y of [0.34, 0.58, 0.81]) belt(y, 0.25, 0.759, { ...ridge, ...ivory })
        part(0.14, 0.326, 0.151, 0.427, {
          ...planted,
          ...at(0.004, 0.135),
          profile: taper(0.644, 0.87),
        })
        part(0.085, 0.414, 0.09, 0.268, { ...low, x: 0.124, ...metal })
        part(0.205, 0.289, 0.468, 0.116, { ...back, z: -0.168, ...ivory })
      }
      break
    }
    case 'MA': {
      part(0, 0.11, 0.905, 0.853, { ...stone, skin: s.basin })
      part(0.11, 0.274, 0.576, 0.399, { ...clear })
      for (let i = 0; i < 4; i++) {
        const start = 0.274 + i * 0.1815,
          edge = start + 0.1815
        const width = 0.716 + i * 0.04
        part(start, Math.min(edge, 1), width, 0.617, { ...glass, cap: s.solid })
        if (!simple) {
          part(edge - 0.054, Math.min(edge, 1), width + 0.094, 0.781, ivory)
          part(start + 0.02, edge - 0.068, 0.047, 0.708, { ...stone, x: width * 0.475 })
        }
      }
      break
    }
    case 'NVS': {
      const disc = { round: true, ring: true as const }
      part(0, 0.148, 0.933, 0.926, { round: true, ...metal })
      part(0.148, 0.342, 0.669, 0.672, { ...disc, ...clear })
      part(0.342, 0.925, 0.939, 0.937, {
        ...at(0, 0, 2),
        ...disc,
        ...lattice,
        profile: flare(0.819),
      })
      part(0.925, 1, 0.94, 0.937, { ...at(0, 0, 2), ...disc, ...ivory })
      part(0.669, 0.692, 0.649, 0.649, { round: true, skin: s.courtyard })
      if (!simple) {
        for (const sign of signs)
          part(0.102, 0.322, 0.181, 0.198, {
            ...clear,
            ...at(0.114 * sign, 0.327),
            profile: flare(0.718),
          })
        for (let i = 0; i < 5; i++)
          belt(0.38 + i * 0.124, 0.802 + i * 0.036, 0.804 + i * 0.036, {
            ...at(0, 0, 2),
            ...disc,
            ...(i % 2 ? metal : light),
          })
      }
      break
    }
    case 'INTC': {
      const center = at(0.022, -0.186)
      part(0, 0.104, 0.962, 0.929, { skin: s.podium, cap: s.solid })
      part(0.104, 1, 0.779, 0.364, { ...center, ...glass, cap: s.solar })
      for (const sign of signs) {
        const corner = at(sign * 0.298, 0.162)
        part(0.104, sign > 0 ? 0.602 : 0.691, 0.258, 0.442, {
          ...glass,
          ...corner,
          yaw: -sign * 0.171,
          cap: s.solid,
        })
        belt(0.269, 0.289, 0.45, { ...corner, ...ivory, yaw: -sign * 0.171 })
      }
      part(0.104, 0.393, 0.35, 0.235, { ...clear, z: 0.1, profile: flare(0.689, 1) })
      part(0.104, 0.299, 0.157, 0.061, { skin: s.screen, ...at(-0.076, 0.412, 2) })
      if (!simple) {
        for (const y of [0.676, 0.885]) belt(y, 0.812, 0.401, { ...center, ...ivory })
        part(0.383, 0.413, 0.371, 0.255, { ...light, z: 0.111 })
        part(0.118, 0.217, 0.198, 0.082, { ...stone, ...at(0.07, 0.205) })
      }
      break
    }
    case 'SHEL': {
      part(0, 0.129, 0.961, 0.913, { skin: s.lobby, cap: s.solid })
      part(0.129, 1, 0.548, 0.482, { skin: 2, cap: s.vent, z: -0.128, x: 0.034 })
      part(0.129, 0.321, 0.23, 0.639, { ...at(-0.339, 0.044), ...ivory, cap: s.garden })
      part(0.129, 0.246, 0.627, 0.161, { ...at(0.06, 0.295), ...glass, cap: s.solid })
      for (const sign of signs) {
        part(0.129, 0.996, 0.034, 0.503, {
          panel: 'sideFrame',
          ...ivory,
          x: 0.034 + sign * 0.275,
          z: -0.128,
        })
        if (!simple)
          part(0.17, 0.973, 0.032, 0.029, { ...ivory, x: 0.034 + sign * 0.109, z: 0.113 })
      }
      if (!simple)
        for (const y of [0.268, 0.489, 0.704, 0.934])
          belt(y, 0.577, 0.502, { ...ivory, z: -0.128, x: 0.034 })
      break
    }
    case 'MS': {
      part(0, 0.253, 0.946, 0.838, { skin: 1, cap: s.edge })
      part(0.253, 0.859, 0.701, 0.626, { ...glass, cap: s.vent, z: -0.059 })
      part(0.859, 1, 0.681, 0.487, { ...lattice, z: -0.111, profile: taper(0.806, 0.994) })
      part(0.067, 0.143, 0.966, 0.856, { skin: s.screen })
      part(0.105, 0.501, 0.117, 0.187, { skin: s.screen, ...at(-0.358, 0.336, 2) })
      part(0.253, 0.689, 0.134, 0.53, { skin: 2, ...at(0.341, 0.04) })
      if (!simple) {
        for (const y of [0.073, 0.136, 0.217]) belt(y, 0.982, 0.871, light)
        for (const x of [-0.239, -0.156, 0.149, 0.24])
          part(0.269, 0.856, 0.023, 0.034, { ...metal, x, z: 0.257 })
        part(0.269, 0.351, 0.495, 0.121, { ...clear, ...at(0.051, 0.279) })
      }
      break
    }
    case 'TM': {
      const brick = { skin: s.enamel, color: { r: 0.715, g: 0.227, b: 0.128 } }
      part(0, 0.129, 0.937, 0.833, { ...brick, cap: s.solid })
      for (const sign of signs) {
        const bay = at(sign * 0.204, 0.053)
        part(0.129, 0.501, 0.402, 0.637, { ...bay, ...brick })
        part(0.501, 0.693, 0.421, 0.68, { ...bay, ...metal, profile: taper(0.07, 0.966) })
        if (!simple) {
          part(0.201, 0.452, 0.291, 0.047, { ...at(sign * 0.204, 0.375, 2), ...glass })
          part(0.447, 0.465, 0.337, 0.065, { ...at(sign * 0.204, 0.374, 2), ...stone })
          part(0.213, 0.395, 0.048, 0.45, { ...at(sign * 0.406, 0.042, 2), ...glass })
          part(0.409, 0.459, 0.064, 0.498, { ...bay, ...ivory, x: sign * 0.393 })
          belt(0.671, 0.069, 0.646, { ...bay, ...clear })
        }
      }
      part(0.129, 1, 0.221, 0.247, { ...at(0.07, -0.297, 0), ...lattice, cap: s.vent })
      break
    }
    case 'RY': {
      const gold = { ...amber, skin: 2 }
      part(0, 0.159, 0.941, 0.842, { ...clear, cap: s.solid })
      for (const sign of signs) {
        const tower = { ...at(sign * 0.216, sign * 0.071), yaw: sign * 0.198 }
        const end = sign < 0 ? 1 : 0.735
        part(0.159, 0.211, 0.309, 0.491, { ...tower, ...ivory })
        part(0.211, end, 0.383, 0.551, { ...tower, ...gold, cap: s.vault })
        if (!simple) {
          belt(end - 0.076, 0.405, 0.571, { ...tower, ...amber })
          for (const f of [-1, 0, 1])
            part(0.209, end - 0.05, 0.018, 0.057, {
              ...tower,
              x: sign * 0.27 + f * 0.151,
              z: sign * 0.071 + 0.263 - sign * f * 0.03,
              ...amber,
            })
        }
      }
      part(0.126, 0.278, 0.213, 0.251, {
        ...clear,
        ...at(0.006, 0.248, 2),
        profile: taper(0.776, 0.735),
      })
      break
    }
    case 'TXN': {
      part(0, 0.093, 0.945, 0.951, { skin: s.podium })
      part(0.093, 0.61, 0.166, 0.844, { ...lattice, cap: s.rack })
      for (const sign of signs)
        for (const row of signs) {
          const plant = at(sign * 0.258, row * 0.224)
          const h = 0.802 + row * 0.083 - sign * 0.115
          part(0.093, simple ? h : h - 0.083, 0.363, 0.405, { ...plant, skin: 3, cap: s.solar })
          if (!simple) {
            part(h - 0.083, h, 0.238, 0.219, { ...plant, ...metal, skin: s.cooler })
            part(0.143, h - 0.129, 0.064, 0.289, { ...plant, x: sign * 0.435, skin: s.vent })
          }
        }
      break
    }
    case 'VZ': {
      part(0, 0.195, 0.924, 0.845, { skin: 2, cap: s.solid })
      part(0.195, 0.352, 0.809, 0.766, { skin: 1, cap: s.solid })
      part(0.352, 0.461, 0.684, 0.635, { skin: 2, cap: s.garden })
      part(0.461, 0.848, 0.54, 0.503, { skin: 1 })
      part(0.848, 0.933, 0.412, 0.414, { ...ivory, profile: taper(0.822) })
      part(0.933, 1, 0.298, 0.305, { ...amber, profile: taper(0.487, 0.621) })
      if (!simple)
        for (const sign of signs) {
          part(0.374, 0.804, 0.073, 0.465, { ...ivory, x: sign * 0.28 })
          for (const f of [0.087, 0.219])
            part(0.234, 0.863, 0.029, 0.066, { ...ivory, x: sign * f, z: 0.256 })
          part(0.843, 0.948, 0.063, 0.09, {
            ...amber,
            x: sign * 0.146,
            z: 0.17,
            profile: taper(0.604),
          })
        }
      break
    }
    case 'AXP': {
      part(0, 0.144, 0.957, 0.872, { skin: s.podium, cap: s.solid })
      part(0.144, 0.252, 0.768, 0.634, { ...glass, cap: s.garden })
      part(0.252, 0.837, 0.645, 0.633, { skin: 1, cap: s.solid })
      part(0.837, 1, 0.648, 0.638, { ...metal, profile: taper(0.03) })
      part(0.144, 0.202, 0.539, 0.138, { ...clear, ...at(-0.085, 0.364) })
      part(0.144, 0.338, 0.183, 0.182, { ...clear, ...at(0.27, 0.313), profile: taper(0.702) })
      for (let i = 0; i < 9; i++) belt(0.277 + i * 0.063, 0.667, 0.651, ivory)
      break
    }
    case 'PEP': {
      part(0, 0.112, 0.951, 0.955, { skin: s.courtyard, cap: s.garden })
      const points = [
        [0.268, 0.241, 0.562],
        [-0.264, 0.256, 0.696],
        [0.261, -0.227, 0.862],
        [-0.239, -0.249, 1],
      ]
      for (const [x, z, h] of points) {
        const off = at(x, z)
        part(0.112, h, 0.404, 0.393, { ...glass, ...off, profile: flare(0.558), cap: s.solid })
        for (const u of [0.236, 0.646]) {
          const w = 0.261 + 0.16 * u
          belt(0.112 + (h - 0.112) * u, w, w, { ...ivory, ...off })
        }
      }
      part(0.112, 0.313, 0.257, 0.261, { ...clear, profile: flare(0.607) })
      break
    }
    case 'DE': {
      const steel = { skin: s.enamel, color: { r: 0.439, g: 0.207, b: 0.129 } }
      part(0, 0.09, 0.971, 0.94, { skin: s.basin })
      const main = at(-0.085, -0.221),
        shop = at(0.17, 0.294)
      part(0.09, 1, 0.685, 0.332, { ...main, ...glass, cap: s.solid })
      part(0.09, 0.449, 0.536, 0.227, { ...shop, skin: 2, cap: s.garden })
      part(0.213, 0.329, 0.138, 0.491, { x: 0.087, ...clear })
      part(0.329, 0.356, 0.163, 0.516, { x: 0.087, ...steel })
      if (!simple) {
        for (let i = -2; i <= 2; i++)
          part(0.115, 0.985, 0.028, 0.393, { ...main, ...steel, x: -0.085 + 0.15 * i })
        for (const y of [0.154, 0.399, 0.651, 0.904]) belt(y, 0.744, 0.391, { ...main, ...steel })
        belt(0.316, 0.57, 0.26, { ...shop, ...steel })
      }
      break
    }
    case 'BLK': {
      part(0, 0.151, 0.905, 0.746, { ...clear })
      const sections = [
        [0.151, 0.473, 0.82],
        [0.473, 0.753, 0.728],
        [0.753, 1, 0.607],
      ]
      for (const [from, to, w] of sections) {
        part(from, to, w, 0.673, { ...glass, cap: s.solid })
        if (!simple) {
          for (const sign of signs)
            part(from - 0.018, to, 0.068, 0.736, {
              panel: 'sideFrame',
              ...ivory,
              x: sign * w * 0.468,
            })
          part(to - 0.056, to, w + 0.029, 0.74, ivory)
        }
      }
      for (const sign of signs) part(0, 0.151, 0.081, 0.796, { ...ivory, x: sign * 0.386 })
      if (!simple) part(0.129, 0.154, 0.883, 0.294, { ...ivory, z: 0.274 })
      break
    }
    case 'PFE': {
      part(0, 0.112, 0.957, 0.924, { skin: s.lobby, cap: s.garden })
      for (let i = 0; i < 5; i++) {
        const theta = i * Math.PI * 0.5
        const y = 0.112 + i * 0.1776
        const size = 0.81 - 0.083 * i
        const x = Math.sin(theta) * 0.05,
          z = -Math.cos(theta) * 0.05
        part(y, Math.min(1, y + 0.1776), size, size * 0.927, {
          ...glass,
          x,
          z,
          profile: taper(0.922, 0.923),
          cap: s.garden,
        })
        if (!simple) {
          const w = size * 0.647,
            d = 0.081
          part(y, y + 0.044, i % 2 ? d : w, i % 2 ? w : d, {
            ...planted,
            x: x - Math.sin(theta) * size * 0.531,
            z: z + Math.cos(theta) * size * 0.5,
          })
        }
      }
      break
    }
    case 'SBUX': {
      part(0, 0.336, 0.944, 0.669, { ...amber, skin: 2, cap: s.solid })
      part(0.336, 0.457, 0.807, 0.65, { skin: 2, cap: s.garden })
      part(0.457, 0.55, 0.577, 0.633, { skin: 2, cap: s.solid })
      part(0.073, 0.853, 0.301, 0.573, { ...at(0, 0.107), skin: 1, cap: s.vault })
      part(0.853, 1, 0.23, 0.246, { ...at(0, 0.107), ...amber, profile: taper(0.713) })
      if (!simple) {
        for (const sign of signs) {
          part(0.096, 0.844, 0.037, 0.068, { ...amber, ...at(sign * 0.131, 0.389, 2) })
          part(0.084, 0.459, 0.039, 0.049, { ...ivory, ...at(sign * 0.342, 0.331) })
          part(0.069, 0.331, 0.026, 0.046, { ...amber, ...at(sign * 0.441, 0.337) })
        }
        part(0.62, 0.794, 0.156, 0.044, { ...at(0, 0.39, 2), skin: s.screen })
        belt(0.241, 0.958, 0.684, amber)
      }
      break
    }
    case 'ADBE': {
      const older = at(0.31, -0.121),
        main = at(-0.252, 0.07)
      part(0, 0.085, 0.936, 0.902, { skin: s.courtyard, cap: s.garden })
      part(0.085, 1, 0.363, 0.698, { ...main, ...glass, cap: s.solar })
      part(0.085, 0.654, 0.281, 0.593, { ...older, ...lattice, cap: s.garden })
      part(0.318, 0.407, 0.346, 0.166, { ...clear, x: 0.05, z: 0.036 })
      part(0.407, 0.452, 0.36, 0.251, { ...amber, x: 0.055, z: 0.04, profile: flare(0.811, 0.658) })
      if (!simple) {
        for (const y of [0.267, 0.587, 0.794, 0.955]) belt(y, 0.39, 0.724, { ...main, ...ivory })
        part(0.112, 0.881, 0.076, 0.707, { ...main, ...metal, x: -0.17 })
        for (let i = 0; i < 4; i++)
          part(0.437, 0.472, 0.026, 0.244, {
            ...(i % 2 ? light : amber),
            x: -0.047 + i * 0.061,
            z: 0.043,
          })
        part(0.231, 0.631, 0.194, 0.072, { ...older, ...glass, z: 0.177 })
      }
      break
    }
    case 'AON': {
      part(0, 0.069, 0.894, 0.854, { skin: s.podium })
      part(0.069, 0.14, 0.527, 0.523, { ...clear })
      part(0.14, 0.986, 0.625, 0.624, { ...stone, skin: 1 })
      part(0.986, 1, 0.595, 0.594, ivory)
      if (!simple) {
        for (const sign of signs) {
          for (const f of [0.038, 0.119, 0.201, 0.288])
            part(0.081, 0.991, 0.039, 0.661, { ...ivory, x: sign * f })
          for (const f of [-0.186, 0, 0.186])
            part(0.081, 0.991, 0.033, 0.046, { ...ivory, x: sign * 0.319, z: f })
        }
      }
      break
    }
    case 'MET': {
      part(0, 0.123, 0.959, 0.732, { skin: 1, cap: s.solid })
      part(0.123, 0.197, 0.52, 0.278, { ...clear })
      part(0.197, 1, 0.558, 0.413, { skin: 2, cap: s.vent })
      for (const sign of signs) {
        const cheek = { x: sign * 0.277, yaw: Math.PI / 4 }
        part(0.197, 0.997, 0.293, 0.293, { ...cheek, skin: 2 })
        if (!simple) {
          part(0.201, 0.986, 0.047, 0.154, { ...ivory, x: sign * 0.412 })
          for (const y of [0.423, 0.73, 0.965]) belt(y, 0.318, 0.318, { ...cheek, ...ivory })
        }
      }
      for (const y of [0.423, 0.73, 0.965]) belt(y, 0.568, 0.44, ivory)
      if (!simple) part(0.864, 0.943, 0.311, 0.048, { skin: s.screen, z: 0.195 })
      break
    }
    case 'F': {
      part(0, 0.411, 0.961, 0.901, { skin: 3, cap: s.garden })
      part(0.411, 0.483, 0.392, 0.822, { ...planted, x: -0.253 })
      part(0.411, 0.528, 0.402, 0.818, { ...planted, x: 0.223 })
      part(0.483, 0.705, 0.154, 0.693, { ...clear, x: -0.264, profile: taper(0.41, 1) })
      part(0.528, 0.729, 0.161, 0.689, { ...clear, x: 0.225, profile: taper(0.417, 1) })
      part(0.411, 1, 0.169, 0.603, { ...glass, z: -0.066, cap: s.solar })
      if (!simple) {
        for (const sign of signs) {
          for (const f of [0.151, 0.323])
            part(0.078, 0.305, 0.115, 0.055, { ...stone, ...at(f * sign, 0.447) })
          part(0.287, 0.346, 0.342, 0.086, { ...ivory, ...at(sign * 0.236, 0.442) })
        }
        part(0.811, 0.971, 0.141, 0.06, { skin: s.screen, z: 0.241 })
        belt(0.963, 0.196, 0.635, rail)
      }
      break
    }
    default: {
      const exhaustive: never = plan
      return exhaustive
    }
  }
}
