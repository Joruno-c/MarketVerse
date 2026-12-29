import type { ChinaStudiesPlan } from './secondSites'
import type { SiteParts } from './siteParts'

// One compact silhouette in each case, plus room for trim in the close view.
// Keep detached prisms together for the software painter when the camera turns.
export function chinaShape(plan: ChinaStudiesPlan, model: SiteParts) {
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
  const blue = { skin: s.enamel, color: { r: 0.072, g: 0.273, b: 0.478 } }
  const pine = { skin: s.enamel, color: { r: 0.045, g: 0.335, b: 0.258 } }
  switch (plan) {
    case '601088.SH': {
      const west = at(-0.268, -0.103),
        east = at(0.277, -0.069)
      part(0, 0.798, 0.291, 0.528, { ...west, ...glass, cap: s.solid })
      part(0, 1, 0.299, 0.64, { ...east, ...lattice, cap: s.solid })
      part(0.54, 0.739, 0.82, 0.163, {
        ...at(0, 0.233, 2),
        ...lattice,
        profile: taper(0.941, 0.948),
      })
      part(0.701, 0.83, 0.482, 0.179, { ...at(0.171, 0.21, 3), ...glass, yaw: 0.292 })
      part(0, 0.114, 0.369, 0.236, { ...at(-0.024, -0.079), skin: s.lobby })
      if (!simple) {
        for (const h of [0.229, 0.481, 0.733]) {
          belt(h, 0.314, 0.551, { ...west, ...metal })
          belt(h, 0.321, 0.659, { ...east, ...rail })
        }
        belt(0.541, 0.841, 0.188, { ...at(0, 0.233, 2), ...light })
      }
      return
    }
    case '1088.HK': {
      for (const sign of signs) {
        const side = at(0.279 * sign)
        part(0, 0.753, 0.286, 0.482, { ...side, ...lattice })
        if (!simple) {
          part(0.06, 0.741, 0.039, 0.497, { ...side, ...rail, x: 0.171 * sign })
          part(0.258, 0.731, 0.085, 0.53, {
            ...side,
            ...clear,
            x: 0.291 * sign,
            profile: flare(0.321, 1),
          })
          belt(0.262, 0.315, 0.516, { ...side, ...amber })
        }
      }
      part(0.753, 1, 0.944, 0.565, { ...at(0, 0, 2), ...lattice, cap: s.solar })
      part(0, 0.208, 0.819, 0.438, { ...at(0, 0.102), skin: s.lobby, cap: s.solid })
      part(0.208, 0.273, 0.548, 0.319, {
        ...at(0, 0.174, 2),
        ...glass,
        profile: taper(0.561, 0.792),
      })
      belt(0.76, 0.961, 0.591, { ...at(0, 0, 2), ...rail })
      return
    }
    case '688981.SH': {
      for (const sign of signs) {
        const side = at(0.231 * sign, -0.109)
        part(0, 0.891, 0.42, 0.621, { ...side, ...ivory, cap: s.solid })
        part(0.891, sign === 1 ? 1 : 0.945, 0.286, 0.407, { ...side, skin: s.vent })
        if (!simple) {
          part(0.329, 0.451, 0.43, 0.635, { ...side, ...glass })
          part(0.074, 0.78, 0.156, 0.63, { ...side, ...blue })
          belt(0.837, 0.439, 0.659, { ...side, ...metal })
        }
      }
      part(0, 0.539, 0.901, 0.166, { ...at(0, 0.281, 2), ...glass, cap: s.solar })
      return
    }
    case '0981.HK': {
      for (let i = 0; i < 3; i++) {
        const off = at(-0.033, 0.279 * (1 - i))
        const y = 0.418 + 0.291 * i
        part(0, y, 0.769, 0.268, { ...off, ...ivory, cap: s.vent })
        if (!simple) {
          part(0.15 * y, 0.326 * y, 0.788, 0.28, { ...off, ...glass })
          part(0.775 * y, 0.852 * y, 0.788, 0.28, { ...off, ...blue })
        }
      }
      part(0, 0.956, 0.078, 0.69, { ...at(0.331, -0.069, 2), ...lattice, cap: s.solid })
      part(0, 0.751, 0.074, 0.518, { ...at(0.404, -0.153, 2), ...clear })
      return
    }
    case '601138.SH': {
      for (let i = 0; i < 3; i++) {
        const off = at((i - 1) * 0.311, -0.057)
        const y = i === 1 ? 0.619 : 0.754
        part(0, y, 0.245, 0.721, { ...off, ...metal, cap: s.solar })
        if (!simple) {
          part(0.311, 0.483, 0.259, 0.742, { ...off, ...glass })
          belt(y - 0.045, 0.264, 0.744, { ...off, ...rail })
        }
      }
      part(0, 1, 0.811, 0.156, { ...at(0, 0.32, 2), ...glass, cap: s.solid })
      part(0, 0.864, 0.149, 0.426, { ...at(0, 0.166), ...lattice })
      belt(0.766, 0.83, 0.183, { ...at(0, 0.32, 2), ...amber })
      if (!simple) part(0.779, 0.91, 0.822, 0.172, { ...at(0, 0.32, 2), ...clear })
      return
    }
    case '600028.SH': {
      for (let k = 0; k < 3; k++) {
        const x = 0.945 - k * 0.035
        part(k * 0.093, (k + 1) * 0.093, x, 0.717 - k * 0.031, {
          skin: k === 0 ? s.lobby : glass.skin,
          cap: s.solid,
        })
        belt((k + 1) * 0.093 - 0.009, x + 0.022, 0.758 - k * 0.031, ivory)
      }
      part(0.279, 0.368, 0.768, 0.571, { ...stone, cap: s.vent })
      part(0.368, 1, 0.642, 0.445, { ...at(0, -0.055), ...lattice, cap: s.solid })
      if (!simple) {
        for (const x of [-0.286, 0, 0.286])
          part(0.368, 0.978, 0.034, 0.478, { ...at(x, -0.055), ...ivory })
        belt(0.915, 0.672, 0.464, { ...at(0, -0.055), ...rail })
      }
      return
    }
    case '0386.HK': {
      part(0, 0.238, 0.815, 0.609, { ...clear, cap: s.solid })
      part(0.238, 0.348, 0.892, 0.69, { ...stone, cap: s.vent })
      for (const sign of signs) {
        const off = at(sign * 0.186, sign * 0.059)
        const top = sign === 1 ? 1 : 0.889
        part(0.348, top, 0.338, 0.544, { ...off, ...glass, cap: s.solid })
        if (!simple) {
          part(0.36, top - 0.025, 0.086, 0.571, { ...off, ...ivory, x: 0.287 * sign })
          belt(0.662, 0.358, 0.563, { ...off, ...metal })
        }
      }
      part(0.354, 0.767, 0.044, 0.359, { ...at(0), ...rail })
      return
    }
    case '601658.SH': {
      const tower = at(0, -0.194)
      part(0, 0.257, 0.869, 0.749, { ...lattice, cap: s.solid })
      part(0.257, 0.922, 0.667, 0.315, { ...tower, ...glass })
      part(0.922, 1, 0.708, 0.367, { ...tower, ...pine, profile: taper(0.928, 0.98) })
      part(0.214, 0.267, 0.765, 0.159, { ...at(0, 0.353, 2), ...ivory })
      if (!simple) {
        for (let k = -3; k <= 3; k++)
          part(0.015, 0.216, 0.032, 0.051, { ...at(k * 0.116, 0.403, 2), ...ivory })
        for (const y of [0.476, 0.72, 0.91]) belt(y, 0.69, 0.345, { ...tower, ...rail })
      }
      return
    }
    case '1658.HK': {
      part(0, 0.165, 0.936, 0.814, { ...glass, cap: s.solid })
      part(0.165, 0.333, 0.496, 0.772, { ...at(0.176), ...lattice, cap: s.garden })
      part(0.165, 1, 0.368, 0.467, { ...at(-0.198, -0.113), ...glass, cap: s.solid })
      part(0.051, 0.957, 0.078, 0.089, { ...at(-0.186, 0.127, 2), ...pine })
      part(0, 0.179, 0.319, 0.044, { ...at(-0.197, 0.419, 2), skin: s.lobby })
      if (!simple) {
        part(0.159, 0.194, 0.082, 0.326, { ...at(-0.186, 0.289, 2), ...pine })
        for (const y of [0.312, 0.516, 0.72, 0.924])
          belt(y, 0.396, 0.483, { ...at(-0.198, -0.113), ...rail })
        part(0.332, 0.355, 0.304, 0.38, { ...at(0.222, 0.078), ...planted })
      }
      return
    }
    case '601728.SH': {
      part(0, 0.248, 0.952, 0.647, { ...clear, cap: s.solid })
      const control = at(0.201),
        switches = at(-0.26, -0.031)
      part(0.248, 1, 0.402, 0.536, { ...control, ...glass, cap: s.solar })
      part(0.248, 0.781, 0.323, 0.513, { ...switches, ...metal, cap: s.vent })
      for (const y of [0.083, 0.166]) belt(y, 0.975, 0.666, ivory)
      if (!simple) {
        for (const y of [0.342, 0.467, 0.592, 0.717])
          belt(y, 0.338, 0.528, { ...switches, ...stone })
        part(0.267, 0.973, 0.074, 0.555, { ...control, ...lattice })
        part(0.042, 0.161, 0.327, 0.091, { ...at(0, 0.351, 2), skin: s.lobby, cap: s.solid })
      }
      return
    }
    case '0728.HK': {
      const rear = at(0, -0.274)
      part(0, 0.892, 0.49, 0.286, { ...rear, ...glass, cap: s.solid })
      part(0, 0.038, 0.358, 0.318, { ...at(0, 0.063), ...planted })
      for (const sign of signs) {
        const off = at(0.297 * sign, 0.153)
        part(0, 0.194, 0.32, 0.529, { ...off, ...clear })
        part(0.194, sign === 1 ? 0.693 : 1, 0.249, 0.403, {
          ...off,
          ...(sign === 1 ? metal : lattice),
          cap: sign === 1 ? s.vent : s.solid,
        })
        belt(0.412, 0.265, 0.419, { ...off, ...blue })
        belt(0.184, 0.342, 0.543, { ...off, ...rail })
      }
      return
    }
    case '300308.SZ': {
      const tower = at(-0.303, -0.02),
        shed = at(0.179, 0.059)
      part(0, 1, 0.265, 0.698, { ...tower, ...glass, cap: s.solar })
      part(0, 0.423, 0.511, 0.652, { ...shed, ...metal, cap: s.solid })
      part(0.387, 0.477, 0.635, 0.073, { ...at(0.021, 0.209, 2), ...light })
      part(0.423, 0.647, 0.121, 0.511, { ...shed, ...lattice })
      if (!simple) {
        for (const sign of signs)
          part(0.423, 0.512, 0.067, 0.61, { ...at(0.179 + 0.159 * sign, 0.059), skin: s.vent })
        for (const h of [0.237, 0.481, 0.73, 0.957]) belt(h, 0.293, 0.716, { ...tower, ...ivory })
        part(0.07, 0.278, 0.515, 0.665, { ...shed, ...lattice })
      }
      return
    }
    case '3308.HK': {
      const tower = at(0, -0.329)
      part(0, 1, 0.824, 0.184, { ...tower, ...glass, cap: s.solid })
      for (const k of [-1.5, -0.5, 0.5, 1.5]) {
        const off = at(k * 0.198, 0.087)
        const high = k > 0 ? 0.558 : 0.39
        part(0, high, 0.146, 0.623, { ...off, ...ivory, cap: s.vent })
        if (!simple) {
          part(high * 0.436, high * 0.853, 0.166, 0.644, { ...off, ...glass })
        }
      }
      part(0.127, 0.199, 0.827, 0.081, { ...at(0, 0.336, 2), ...clear })
      belt(0.842, 0.857, 0.21, { ...tower, ...light })
      return
    }

    case '688235.SH': {
      for (const sign of signs) {
        const t = at(0.215 * sign, -0.126 + 0.082 * sign)
        const top = sign < 0 ? 1 : 0.817
        part(0, top, 0.337, 0.468, { ...t, ...ivory, cap: s.solar })
        if (!simple) {
          part(0.227, 0.419, 0.347, 0.491, { ...t, ...glass })
          part(top - 0.123, top - 0.061, 0.354, 0.49, { ...t, ...rail })
        }
      }
      part(0, 0.381, 0.392, 0.226, { ...at(-0.203, 0.222, 2), ...glass, cap: s.solid })
      part(0, 0.028, 0.394, 0.209, { ...at(0.213, 0.324), ...planted })
      if (!simple) {
        for (const x of [0.088, 0.211, 0.334])
          part(0.028, x === 0.211 ? 0.206 : 0.154, 0.125, 0.119, {
            ...at(x, 0.318, 2),
            ...planted,
            round: true,
            profile: taper(0.24),
          })
      }
      return
    }
    case '6160.HK': {
      part(0, 0.036, 0.898, 0.873, planted)
      for (const sign of signs) {
        const t = at(sign * 0.196, -0.188)
        const u = at(sign * 0.196, 0.223)
        part(0.036, sign === 1 ? 1 : 0.894, 0.341, 0.362, { ...t, ...lattice, cap: s.solid })
        part(0.036, 0.442, 0.323, 0.246, { ...u, ...ivory, cap: s.garden })
        belt(0.711, 0.359, 0.38, { ...t, ...rail })
        belt(0.214, 0.342, 0.272, { ...u, ...glass })
      }
      return
    }
    case '002475.SZ': {
      const plant = at(0, -0.224),
        office = at(-0.259, 0.204)
      part(0, 0.539, 0.887, 0.384, { ...plant, ...metal, cap: s.solar })
      part(0, 1, 0.311, 0.417, { ...office, ...glass, cap: s.solid })
      part(0, 0.247, 0.448, 0.176, { ...at(0.151, 0.26), ...ivory })
      part(0.247, 0.338, 0.475, 0.193, {
        ...at(0.151, 0.26),
        ...stone,
        profile: taper(0.457, 0.952),
      })
      part(0, 0.144, 0.309, 0.142, { ...at(0.128, 0.042), ...clear })
      if (!simple) {
        for (const y of [0.213, 0.483, 0.749, 0.934]) belt(y, 0.326, 0.438, { ...office, ...ivory })
        part(0.096, 0.311, 0.896, 0.411, { ...plant, ...glass })
        for (const i of [-1, 0, 1])
          part(0.059, 0.206, 0.029, 0.039, { ...at(0.151 + 0.142 * i, 0.359, 2), ...rail })
      }
      return
    }
    case '2475.HK': {
      for (let i = 0; i < 3; i++) {
        const off = at(-0.338 + 0.229 * i, -0.112)
        const high = i === 0 ? 1 : 0.72
        part(0, high, 0.188, 0.645, { ...off, ...glass, cap: s.solid })
        belt(0.583, 0.201, 0.667, { ...off, ...ivory })
      }
      part(0, 0.529, 0.192, 0.389, { ...at(0.328, -0.221), ...lattice, cap: s.solar })
      for (const sign of signs) {
        const off = at(0.211 * sign, 0.332)
        part(0, 0.217, 0.348, 0.156, { ...off, ...ivory, cap: s.garden })
      }
      return
    }
    case '600276.SH': {
      const tower = at(0, -0.074)
      part(0, 0.173, 0.836, 0.57, { ...lattice, cap: s.solid })
      part(0.173, 1, 0.615, 0.379, { ...tower, ...glass, cap: s.vent })
      for (const side of signs) {
        const col = at(side * 0.332, -0.074)
        part(0, 0.897, 0.036, 0.451, { ...col, ...rail, profile: taper(0.442, 0.963) })
      }
      if (!simple) {
        for (const k of [-2, -1, 0, 1, 2]) {
          const x = 0.127 * k
          const h = 0.983 - Math.abs(k) * 0.043
          part(0.163 + 0.03 * Math.abs(k), h, 0.022, 0.051, { ...at(x, 0.174, 2), ...rail })
          part(0.176, h, 0.017, 0.043, { ...at(x, -0.311, 2), ...rail })
        }
        part(0.066, 0.184, 0.462, 0.162, { ...at(0, 0.222, 2), ...clear })
      }
      return
    }
    case '1276.HK': {
      const core = at(-0.069, -0.054)
      part(0, 1, 0.512, 0.589, { ...core, ...glass, cap: s.solid })
      part(0.211, 0.289, 0.741, 0.801, {
        ...at(0, 0.011, 2),
        ...clear,
        profile: taper(0.922, 0.84),
      })
      for (const k of signs) {
        const off = at(0.253 * k - 0.066, 0.251, 3)
        part(0.284, 0.649, 0.126, 0.07, { ...off, ...rail, profile: taper(0.568, 0.571) })
        part(0.659, 0.968, 0.105, 0.071, { ...off, ...ivory, profile: flare(0.741, 0.859) })
        if (!simple) {
          for (const z of [-0.249, -0.089, 0.071])
            part(0.221, 0.908 + (z + 0.25) * 0.174, 0.045, 0.039, {
              ...at(0.279 * k - 0.063, z, 2),
              ...metal,
            })
        }
      }
      return
    }
    case '601319.SH': {
      const body = at(-0.028, -0.022)
      part(0, 0.134, 0.794, 0.599, { ...clear, cap: s.solid })
      for (let k = 0; k < 4; k++) {
        const w = 0.487 - 0.018 * k,
          d = 0.387 + 0.02 * k
        part(0.134 + k * 0.2165, 0.134 + (k + 1) * 0.2165, w, d, {
          ...body,
          ...glass,
          cap: s.solid,
        })
        belt(0.151 + k * 0.2165, w + 0.025, d + 0.025, { ...body, ...ivory })
      }
      part(0, 0.183, 0.43, 0.134, { ...at(0, 0.32, 2), ...lattice })
      if (!simple) {
        for (const sign of signs)
          part(0.118, 0.942, 0.041, 0.052, { ...at(-0.028 + 0.219 * sign, 0.182, 2), ...amber })
      }
      return
    }
    case '2328.HK': {
      part(0, 0.521, 0.593, 0.53, { ...glass, cap: s.solid })
      part(0.521, 0.956, 0.537, 0.469, { ...lattice, cap: s.solid })
      for (const sign of signs) {
        const off = at(0.081 * sign, 0.268, 2)
        part(0, 1, 0.131, 0.148, { ...off, ...clear, cap: s.solid })
        part(sign === -1 ? 0 : 0.51, sign === -1 ? 0.518 : 0.993, 0.043, 0.057, {
          ...at(0.087 * sign, 0.351, 3),
          ...(sign === 1 ? amber : blue),
        })
        if (!simple) {
          belt(0.475, 0.151, 0.177, { ...off, ...rail })
          belt(0.963, 0.155, 0.165, { ...off, ...rail })
        }
      }
      return
    }
    case '601919.SH': {
      for (const sign of signs) {
        const off = { ...at(0.148 * sign, 0.021), yaw: -0.39 * sign }
        part(0, 0.348, 0.255, 0.743, { ...off, ...lattice, profile: flare(0.654, 0.921) })
        part(0.348, 0.794, 0.214, 0.632, { ...off, ...glass, cap: s.solid })
        belt(0.347, 0.273, 0.765, { ...off, ...ivory })
        belt(0.621, 0.229, 0.659, { ...off, ...rail })
      }
      part(0.73, 0.907, 0.482, 0.331, { ...at(0, -0.16, 2), ...ivory })
      part(0.907, 1, 0.442, 0.287, { ...at(0, -0.16, 2), ...glass, cap: s.solid })
      return
    }
    case '1919.HK': {
      for (let k = 0; k < 3; k++) {
        const tier = at(0, -0.073 * k)
        const w = 0.727 - 0.132 * k,
          d = 0.851 - 0.139 * k
        part(k * 0.304, (k + 1) * 0.304, w, d, {
          ...tier,
          ...glass,
          cap: s.solid,
          profile: flare(0.889, 0.94),
        })
        belt(k * 0.304 + 0.257, w + 0.018, d + 0.026, { ...tier, ...ivory })
      }
      part(0.824, 0.933, 0.393, 0.264, { ...at(0, 0.244, 2), ...clear, cap: s.solid })
      part(0.912, 1, 0.336, 0.335, { ...at(0, -0.203, 2), ...metal })
      if (!simple)
        part(0, 0.294, 0.292, 0.137, { ...at(0, 0.37, 2), ...lattice, profile: flare(0.241, 0.7) })
      return
    }
    case '3690.HK': {
      const rear = at(-0.241, -0.204),
        other = at(0.259, -0.203)
      part(0, 1, 0.316, 0.374, { ...rear, ...glass, cap: s.solid })
      part(0, 5 / 6, 0.291, 0.342, { ...other, ...glass, cap: s.solid })
      for (const sign of signs) {
        const low = at(0.258 * sign, 0.221)
        part(0, sign === 1 ? 0.392 : 0.265, 0.29, 0.303, { ...low, ...lattice, cap: s.garden })
        belt(0.169, 0.317, 0.329, { ...low, ...rail })
      }
      part(0.57, 0.672, 0.248, 0.187, { ...at(0.019, -0.193, 2), ...clear, cap: s.solid })
      part(0, 0.172, 0.887, 0.112, { ...at(0, 0.059), ...ivory })
      if (!simple) {
        belt(0.576, 0.26, 0.219, { ...at(0.019, -0.193, 2), ...amber })
        part(0.132, 0.938, 0.031, 0.39, { ...rear, ...rail })
        part(0.162, 0.779, 0.031, 0.359, { ...other, ...rail })
      }
      return
    }
    case '0001.HK': {
      part(0, 0.119, 0.683, 0.667, { ...clear, cap: s.solid })
      const core = at(0)
      part(0.119, 0.914, 0.513, 0.513, { ...core, ...glass })
      part(0.914, 0.977, 0.528, 0.528, { ...core, ...lattice })
      part(0.977, 1, 0.461, 0.461, { ...core, ...metal })
      if (!simple) {
        for (const sx of signs) {
          for (const sz of signs)
            part(0.117, 0.977, 0.022, 0.022, { ...at(sx * 0.26, sz * 0.26), ...rail })
          part(0.117, 0.964, 0.018, 0.034, { ...at(sx * 0.261, 0), ...rail })
          part(0.117, 0.964, 0.034, 0.018, { ...at(0, sx * 0.261), ...rail })
        }
        for (const y of [0.195, 0.377, 0.559, 0.741, 0.923])
          belt(y, 0.54, 0.54, { ...core, ...light })
      }
      return
    }
    case '0992.HK': {
      for (const sign of signs) {
        const off = at(0.352 * sign)
        part(0, sign === -1 ? 0.872 : 1, 0.189, 0.791, { ...off, ...glass, cap: s.solar })
        belt(0.523, 0.211, 0.811, { ...off, ...ivory })
        const link = at(0, 0.298 * sign)
        part(sign === 1 ? 0.311 : 0.437, sign === 1 ? 0.465 : 0.583, 0.569, 0.154, {
          ...link,
          ...clear,
          cap: s.solid,
        })
      }
      part(0, 0.049, 0.478, 0.432, planted)
      if (!simple) {
        for (const k of signs)
          part(0.049, 0.061, 0.309, 0.051, { ...at(0.109 * k, 0.073), yaw: -0.541 * k, ...ivory })
        part(0, 0.16, 0.189, 0.129, { ...at(-0.165, -0.254, 2), skin: s.lobby })
      }
      return
    }
    default:
      plan satisfies never
  }
}
