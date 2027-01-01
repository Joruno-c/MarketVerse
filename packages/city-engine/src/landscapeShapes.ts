import type { LandscapeStudiesPlan } from './secondSites'
import type { SiteParts } from './siteParts'
export function landscapeShape(plan: LandscapeStudiesPlan, model: SiteParts) {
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
    case 'CAT': {
      const gold = { skin: s.enamel, color: { r: 0.96, g: 0.565, b: 0.036 } }
      part(0, 0.38, 0.534, 0.495, { ...stone, cap: s.solid })
      part(0.38, 0.821, 0.824, 0.68, { ...at(0, 0, 2), ...glass, profile: flare(0.826, 0.891) })
      part(0.821, 0.926, 0.931, 0.749, { ...at(0, 0, 3), ...gold, profile: flare(0.888, 0.931) })
      for (const side of signs) {
        part(0.926, 1, 0.095, 0.747, { ...at(side * 0.417, 0, 4), ...gold })
        if (!simple) {
          for (const z of [-0.247, 0.245]) {
            const foot = at(side * 0.321, z)
            part(0, 0.38, 0.224, 0.224, { ...foot, ...stone, round: true })
            belt(0.221, 0.231, 0.231, { ...foot, ...amber, round: true })
          }
          part(0.44, 0.802, 0.093, 0.7, { ...at(0.257 * side, 0.006, 2.45), ...gold })
        }
      }
      if (!simple) part(0.926, 0.981, 0.738, 0.112, { ...at(0, -0.318, 4), ...gold })
      return
    }
    case 'ANET': {
      part(0, 0.201, 0.807, 0.77, { ...clear, cap: s.solid })
      for (const side of signs) {
        const x = side * 0.217,
          rack = at(x, side * 0.044)
        part(0.201, side === 1 ? 1 : 0.843, 0.326, 0.644, {
          panel: 'sideFin',
          ...rack,
          ...blue,
          cap: s.vent,
        })
        if (!simple) {
          for (const y of [0.318, 0.469, 0.62, 0.771])
            part(y - 0.05, y + 0.015, 0.277, 0.673, { ...rack, ...glass })
          for (const d of signs)
            part(0.215, side === 1 ? 0.96 : 0.803, 0.019, 0.689, {
              ...rack,
              x: x + 0.144 * d,
              ...rail,
            })
        }
      }
      part(0.201, 0.785, 0.136, 0.366, { ...at(0, 0, 2), ...clear })

      return
    }
    case 'NFLX': {
      part(0, 0.099, 0.867, 0.803, { ...clear, cap: s.solid })
      for (let i = 0; i < 3; i++) {
        const y = 0.099 + i * 0.29,
          box = at((i - 1) * 0.118, i === 1 ? -0.068 : 0.064, i + 1)
        part(y, y + 0.29, 0.628, 0.645, { ...box, ...glass, cap: s.garden })
        for (const dy of [0.079, 0.225]) belt(y + dy, 0.646, 0.665, { ...box, ...stone })
        if (!simple) part(y + 0.012, y + 0.252, 0.05, 0.656, { ...box, x: box.x + 0.233, ...metal })
      }
      part(0.969, 1, 0.533, 0.48, { ...at(0.12, 0.033, 4), ...stone, cap: s.solid })
      return
    }
    case 'CRWD': {
      part(0, 0.909, 0.531, 0.592, { ...clear, cap: s.solid })
      for (const side of signs) {
        const shield = at(0.326 * side, 0.129 * side)
        part(0, side < 0 ? 0.799 : 1, 0.176, 0.592, {
          ...shield,
          ...stone,
          profile: taper(0.882, 0.787),
        })
        if (!simple)
          for (const y of [0.26, 0.427, 0.594])
            part(y, y + 0.043, 0.194, 0.606, { ...shield, ...lattice })
      }
      part(0.085, 0.932, 0.051, 0.626, { ...at(0.155, 0.006, 2), ...red })
      if (!simple) {
        part(0, 0.142, 0.395, 0.157, { ...at(0.042, 0.354, 2), skin: s.lobby, cap: s.solid })
        part(0.132, 0.166, 0.414, 0.174, { ...at(0.038, 0.359, 2), ...red })
        for (const v of [-0.189, -0.067, 0.055])
          part(0.17, 0.897, 0.014, 0.61, { ...at(v), ...rail })
      }
      return
    }
    case 'AMAT': {
      const main = at(0, -0.022)
      part(0, 0.681, 0.785, 0.733, { ...main, ...blue, cap: s.vent })
      part(0.681, 0.882, 0.808, 0.768, { ...main, ...glass })
      part(0.882, 0.966, 0.876, 0.796, { ...main, ...ivory })
      for (const x of simple ? [-0.334, 0.334] : [-0.36, -0.24, -0.12, 0, 0.12, 0.24, 0.36])
        part(0.966, 1, 0.034, 0.857, { ...at(x, -0.022, 2), ...ivory })
      if (!simple) {
        part(0.18, 0.621, 0.693, 0.082, { ...at(0, 0.347, 2), ...lattice })
        for (const x of [-0.32, -0.16, 0, 0.16, 0.32])
          part(0.117, 0.674, 0.023, 0.133, { ...at(x, 0.347, 3), ...metal })
        belt(0.808, 0.822, 0.79, { ...main, ...light })
      }
      return
    }
    case 'SAP': {
      const mid = at(0, -0.087, 2)
      part(0, 0.899, 0.227, 0.624, { ...mid, ...clear, cap: s.solid })
      for (const side of signs) {
        for (let i = 0; i < 2; i++) {
          const x = (0.182 + i * 0.172) * side,
            z = i * 0.085
          const wing = { ...at(x, z), yaw: -side * (0.073 + i * 0.136) }
          part(0, i ? 0.801 : 1, 0.198, 0.554, { ...wing, ...glass, cap: s.garden })
          for (const h of [0.271, 0.724]) belt(h, 0.218, 0.581, { ...wing, ...ivory })
        }
      }
      if (!simple) part(0, 0.131, 0.216, 0.237, { ...at(0, 0.302, 3), skin: s.lobby })
      return
    }
    case 'LIN': {
      const rows = simple ? [-0.213, 0.213] : [-0.321, -0.107, 0.107, 0.321]
      for (const x of rows)
        for (const sign of signs) {
          const box = at(x, 0.239 * sign)
          part(0, sign === 1 ? 0.792 : 1, simple ? 0.376 : 0.169, 0.264, {
            ...box,
            ...metal,
            cap: s.vent,
          })
        }
      part(0.374, 0.527, 0.865, 0.306, { ...at(0, 0), ...pool })
      if (!simple) {
        for (const x of signs) part(0, 0.56, 0.048, 0.197, { ...at(0.39 * x), ...lattice })
      }
      return
    }
    case 'GS': {
      const back = at(0, -0.142)
      part(0, 0.95, 0.703, 0.398, { ...back, ...glass })
      part(0.95, 1, 0.643, 0.36, { ...back, ...metal, cap: s.solid })
      const count = simple ? 3 : 7
      for (let i = 0; i < count; i++) {
        const a = (i / (count - 1) - 0.5) * 1.24
        const x = 0.516 * Math.sin(a),
          z = 0.516 * Math.cos(a) - 0.367
        const off = { ...at(x, z, 2), yaw: a }
        part(0, 0.953, simple ? 0.279 : 0.112, 0.354, { ...off, ...glass })
        if (!simple) part(0.953, 0.991, 0.115, 0.357, { ...off, ...rail })
      }
      if (!simple) part(0, 0.156, 0.44, 0.121, { ...at(0, 0.321, 3), ...clear, cap: s.solid })
      return
    }
    case 'DIS': {
      const hall = at(0, -0.069)
      part(0, 0.695, 0.789, 0.555, { ...hall, ...sand, cap: s.solid })
      part(0.695, 0.735, 0.916, 0.759, { ...at(0, 0, 2.6), ...ivory })
      part(0.735, 1, 0.891, 0.665, { ...at(0, 0, 3), ...red, profile: taper(0.071, 0.979) })
      const xs = simple ? [-0.348, 0.348] : [-0.358, -0.215, -0.071, 0.071, 0.215, 0.358]
      for (const x of xs) {
        const pier = at(x, 0.29, 2)
        part(0.02, 0.695, 0.089, 0.113, { ...pier, ...ivory, profile: taper(0.747) })
        if (!simple) part(0.596, 0.694, 0.124, 0.154, { ...pier, ...amber, profile: flare(0.56) })
      }
      if (!simple) {
        part(0.735, 0.927, 0.116, 0.088, { ...at(0, 0.324, 3.5), ...amber, profile: taper(0.44) })
        part(0, 0.058, 0.864, 0.193, { ...at(0, 0.299, 2), ...ivory })
      }
      return
    }

    case 'WFC': {
      for (const sign of signs) {
        const block = at(0.274 * sign, -0.068)
        part(0, 1, 0.271, 0.639, { ...block, ...glass, cap: s.garden })
        belt(0.841, 0.296, 0.651, { ...block, ...rail })
      }
      part(0, 0.37, 0.308, 0.429, { ...at(0, -0.067), ...clear, cap: s.solid })
      part(0.192, 0.239, 0.204, 0.369, { ...at(0, 0.264, 2), ...metal })
      if (!simple) {
        for (const sign of signs)
          for (const z of [0.214, 0.327]) {
            part(0, 0.199, 0.051, 0.051, { ...at(0.074 * sign, z), ...rail })
            part(0.235, 0.321, 0.023, 0.123, {
              ...at(0.083 * sign, z, 2),
              ...ivory,
              yaw: sign * (z > 0.3 ? 0.25 : -0.25),
            })
          }
        part(0.37, 0.452, 0.199, 0.344, {
          ...at(0, -0.071, 2),
          ...clear,
          profile: taper(0.42, 0.872),
        })
      }
      return
    }
    case 'SHOP': {
      const green = { skin: s.enamel, color: { r: 0.192, g: 0.482, b: 0.111 } }
      part(0, 0.142, 0.724, 0.684, { ...clear })
      for (let i = 0; i < (simple ? 3 : 6); i++) {
        const a = simple ? 2 * i : i,
          delta = simple ? 2 : 1,
          low = 0.142 + a * 0.143,
          hi = low + 0.143 * delta
        const t = at(0, -0.066 + 0.019 * a, i + 1)
        part(low, hi, 0.668, 0.692, { ...t, ...glass })
        belt(hi - 0.022, 0.811, 0.757, { ...t, ...green })
      }
      if (!simple)
        for (const x of signs)
          part(0.052, 0.969, 0.03, 0.039, { ...at(x * 0.374, 0.301, 7), ...metal })
      return
    }
    case 'LRCX': {
      for (const sign of signs) {
        const bay = at(0.219 * sign)
        part(0, sign === 1 ? 0.739 : 0.837, 0.389, 0.716, { ...bay, ...ivory, cap: s.solid })
        if (!simple)
          for (const z of [-0.211, 0.169]) {
            const unit = at(0.219 * sign, z, 2)
            const y = sign === 1 ? 0.739 : 0.837
            part(y, y + 0.108, 0.286, 0.286, { ...unit, ...stone, round: true })
            part(y + 0.108, y + 0.163, 0.246, 0.246, { ...unit, skin: s.vent, round: true })
          }
        belt(0.27, 0.404, 0.736, { ...bay, ...glass })
      }
      part(0, 0.542, 0.15, 0.817, { ...at(0, 0, 2), ...clear, cap: s.vent })
      if (simple) part(0.837, 1, 0.285, 0.509, { ...at(-0.219), ...stone })
      if (!simple)
        for (const sign of signs)
          part(0.346, 0.447, 0.767, 0.037, { ...at(0, 0.37 * sign, 3), ...lattice })
      return
    }
    case 'BABA': {
      const buildings = [
        [-0.285, -0.099, 0.888, 0.252, 0.605],
        [0.281, -0.134, 1, 0.238, 0.576],
        [0, -0.305, 0.651, 0.365, 0.186],
        [-0.171, 0.287, 0.385, 0.462, 0.176],
        [0.289, 0.259, 0.515, 0.237, 0.252],
      ]
      for (const [x, z, h, w, d] of buildings) {
        const block = at(x, z)
        part(0, h, w, d, { ...block, ...lattice, cap: s.garden })
        belt(h * 0.76, w + 0.024, d + 0.024, { ...block, ...amber })
      }
      if (!simple) {
        part(0, 0.052, 0.324, 0.389, { ...at(0, 0), ...planted })
        part(0.248, 0.31, 0.592, 0.09, { ...at(0, -0.131, 2), ...clear })
        part(0.302, 0.376, 0.117, 0.513, { ...at(0.257, 0.03, 3), ...amber })
        part(0.317, 0.337, 0.131, 0.536, { ...at(0.255, 0.043, 3), ...light })
      }
      return
    }
    case 'MUFG': {
      part(0, 0.163, 0.868, 0.734, { ...glass, cap: s.solid })
      part(0.163, 0.878, 0.586, 0.552, { ...lattice })
      part(0.878, 0.911, 0.693, 0.617, { ...metal, cap: s.garden })
      part(0.911, 1, 0.489, 0.329, { ...at(0, -0.085, 2), ...clear, cap: s.solid })
      part(0.09, 0.141, 0.921, 0.095, { ...at(0, 0.373, 2), ...ivory })
      if (!simple) {
        part(0, 0.109, 0.264, 0.194, { ...at(0, 0.353, 2), skin: s.lobby })
        for (const x of signs) {
          part(0.182, 0.874, 0.033, 0.58, { panel: 'sideBand', ...at(0.28 * x), ...metal })
          part(0.911, 0.961, 0.042, 0.044, { ...at(0.247 * x, 0.187, 3), ...planted })
        }
        for (const y of [0.227, 0.447, 0.621, 0.794]) belt(y, 0.607, 0.568, rail)
        part(0.288, 0.337, 0.679, 0.123, { ...at(0, 0.309, 2), ...amber, cap: s.solid })
      }
      return
    }
    case 'MCD': {
      const main = at(-0.042, -0.057)
      part(0, 0.17, 0.796, 0.819, { ...clear, cap: s.solid })
      part(0.17, 1, 0.716, 0.611, { ...main, ...glass, cap: s.garden })
      part(0.108, 0.142, 0.833, 0.198, { ...at(0.009, 0.342, 2), ...amber })
      part(0.108, 0.142, 0.143, 0.617, { ...at(0.364, -0.053, 2), ...amber })
      if (!simple) {
        for (let j = 1; j < 8; j++) belt(0.17 + 0.101 * j, 0.735, 0.637, { ...main, ...stone })
        for (const x of [-0.312, -0.143, 0.026, 0.195, 0.364])
          part(0, 0.108, 0.023, 0.031, { ...at(x, 0.414, 2), ...red })
        part(0.179, 0.938, 0.092, 0.57, { panel: 'sideBand', ...at(0.315, -0.052, 2), ...sand })
      }
      return
    }
    case 'GILD': {
      const side = at(0.319, -0.069)
      part(0, 0.861, 0.772, 0.637, { ...glass })
      part(0.861, 0.921, 0.821, 0.692, { ...ivory })
      part(0.921, 1, 0.229, 0.492, { ...at(0.273, -0.078), ...metal, cap: s.vent })
      part(0, 0.794, 0.103, 0.695, { ...side, ...red })
      if (!simple) {
        for (let i = 0; i < 5; i++) {
          const y = 0.045 + 0.166 * i
          part(y, y + 0.074, 0.627, 0.663, { ...at(-0.054, 0, 2), ...clear })
          belt(y + 0.091, 0.791, 0.685, rail)
        }
        for (const x of [-0.239, -0.087, 0.065])
          part(0.921, 0.974, 0.118, 0.285, { ...at(x, -0.059, 2), skin: s.vent })
      }
      return
    }
    case 'GEV': {
      const bay = at(0, -0.094)
      part(0, 0.797, 0.613, 0.664, { ...bay, ...metal, cap: s.vent })
      part(0.797, 1, 0.528, 0.64, { ...bay, ...glass, profile: taper(0.297, 0.943) })
      part(0, 0.566, 0.291, 0.268, { ...at(0, 0.291, 2), ...blue, round: true })
      for (const side of signs)
        part(0, 0.349, 0.127, 0.731, { ...at(side * 0.372, -0.067), ...lattice })
      if (!simple) {
        for (let i = 0; i < 9; i++) {
          const a = (2 * Math.PI * i) / 9
          part(0.211, 0.623, 0.037, 0.126, {
            ...at(0.121 * Math.sin(a), 0.282 + 0.121 * Math.cos(a), 3),
            ...rail,
            yaw: a + 0.543,
          })
        }
        part(0.566, 0.655, 0.121, 0.121, { ...at(0, 0.286, 3), ...stone, round: true })
        for (const y of [0.372, 0.714]) belt(y, 0.641, 0.677, { ...bay, ...light })
      }
      return
    }
    case 'DELL': {
      part(0, 0.58, 0.884, 0.776, { ...clear, cap: s.solid })
      part(0.58, 1, 0.757, 0.237, { ...at(0, -0.238), ...ivory, cap: s.solar })
      for (const z of [-0.017, 0.125, 0.267]) {
        const strip = at(0, z, 2)
        part(0.58, 0.635, 0.754, 0.108, { ...strip, skin: s.solar })
        if (!simple)
          for (const x of [-0.194, 0.192])
            part(0.635, 0.644, 0.022, 0.114, { ...strip, x, ...rail })
      }
      if (!simple) {
        part(0.691, 0.913, 0.779, 0.246, { ...at(0, -0.238, 2), ...lattice })
        belt(0.443, 0.899, 0.79, light)
        for (const x of [-0.304, -0.105, 0.094, 0.293])
          part(0.036, 0.547, 0.028, 0.789, { ...at(x), ...ivory })
      }
      return
    }
    case 'WELL': {
      part(0, 0.567, 0.774, 0.648, { ...glass, cap: s.garden })
      const gallery = at(-0.109, -0.047)
      part(0.567, 0.819, 0.342, 0.561, { ...gallery, ...clear })
      part(0.819, 1, 0.381, 0.615, { ...gallery, ...ivory, profile: taper(0.482, 0.927) })
      part(0.567, 0.682, 0.266, 0.369, { ...at(0.219, -0.127), ...planted })
      part(0, 0.064, 0.304, 0.109, { ...at(0.132, 0.388, 2), ...pool, round: true })
      if (!simple) {
        for (const z of [-0.24, -0.081, 0.078])
          part(0.883, 1, 0.198, 0.096, { ...gallery, z, ...clear, cap: s.solid })
        for (const x of [-0.315, -0.219, -0.123])
          part(0, 0.157, 0.069, 0.084, { ...at(x, 0.368, 2), ...planted, round: true })
        part(0.567, 0.591, 0.157, 0.092, { ...at(0.248, 0.214, 2), skin: s.solar })
        for (const y of [0.141, 0.289, 0.437]) belt(y, 0.788, 0.671, rail)
      }
      return
    }
    default:
      plan satisfies never
  }
}
