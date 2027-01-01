import type { CampusStudiesPlan } from './secondSites'
import type { SiteParts } from './siteParts'

// The campus outlines compete with each other on the same plot. Heights,
// colors and activity continue to come from the market/portfolio builder.
export function campusShape(plan: CampusStudiesPlan, model: SiteParts) {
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
  const cells = { skin: s.enamel, color: { r: 0.069, g: 0.211, b: 0.358 } }
  switch (plan) {
    case 'AVGO': {
      for (const row of signs)
        for (const col of signs) {
          const wing = at(0.247 * col, 0.253 * row)
          const top = row === col ? 1 : 0.8
          part(0, top, 0.377, 0.363, { ...wing, ...glass, cap: s.solid })
          belt(top * 0.68, 0.402, 0.389, { ...wing, ...ivory })
          if (!simple) part(0.055, top * 0.96, 0.074, 0.37, { ...wing, ...lattice, x: col * 0.116 })
        }
      for (const sign of signs)
        part(0.463, 0.592, 0.13, 0.152, { ...at(0.247 * sign, 0, 2), ...clear })
      if (!simple) part(0, 0.033, 0.316, 0.109, planted)
      return
    }
    case 'TSM': {
      part(0, 0.187, 0.94, 0.691, { ...stone, profile: flare(0.875, 0.962) })
      part(0.187, 0.862, 0.919, 0.643, ivory)
      part(0.168, 1, 0.163, 0.722, { ...at(0.121), ...lattice })
      part(0.862, 0.964, 0.482, 0.571, { ...at(-0.213), ...metal })
      part(0.862, 0.917, 0.199, 0.599, { ...at(0.334), ...clear })
      for (const y of [0.33, 0.523, 0.716]) {
        belt(y, 0.951, 0.676, cells)
        if (!simple) part(y, y + 0.066, 0.944, 0.66, glass)
      }
      if (!simple) {
        for (const x of [-0.364, -0.211, -0.058])
          part(0.964, 0.994, 0.127, 0.368, { ...at(x), skin: s.vent })
        part(0.069, 0.34, 0.266, 0.098, { ...at(0.105, 0.383, 2), ...clear, cap: s.solid })
      }
      return
    }
    case 'LLY': {
      for (let i = 0; i < 4; i++) {
        const wing = at([-0.301, -0.047, 0.139, 0.325][i], 0.015 * i)
        const h = 1 - i * 0.197,
          w = i === 0 ? 0.324 : 0.187,
          z = 0.576 - i * 0.042
        part(0, h, w, z, { ...wing, ...glass, cap: s.garden })
        belt(h - 0.051, w + 0.014, z + 0.027, { ...wing, ...rail })
        if (!simple) part(0.115, h - 0.061, w * 0.118, z + 0.032, { ...wing, ...ivory })
      }
      part(0, 0.187, 0.848, 0.209, { ...at(0, 0.322, 2), ...lattice, cap: s.solid })
      return
    }
    case 'MU': {
      part(0, 1, 0.551, 0.457, { ...lattice, cap: s.solid })
      for (const sign of signs) {
        const x = sign * 0.388,
          z = sign * 0.103
        part(0, 0.551, 0.137, 0.416, { panel: 'sideBand', ...at(x, z), ...metal, cap: s.vent })
        part(0.295, 0.398, 0.145, 0.131, { ...at(sign * 0.296, z, 2), ...clear, cap: s.solid })
      }
      if (!simple) {
        for (let i = 1; i < 7; i++) belt(i / 7, 0.594, 0.493, ivory)
        part(0.036, 0.161, 0.233, 0.141, { ...at(-0.013, 0.297, 2), skin: s.lobby, cap: s.solid })
      }
      return
    }
    case 'SKHY': {
      part(0, 0.139, 0.878, 0.414, stone)
      part(0.139, 0.843, 0.94, 0.456, { ...lattice, cap: s.solid })
      for (const x of [-0.309, 0, 0.309]) {
        part(0.843, x === 0 ? 1 : 0.953, 0.224, 0.401, { ...at(x), ...metal, cap: s.vent })
      }
      if (!simple) {
        for (const sign of signs) {
          part(0.135, 0.854, 0.079, 0.494, { panel: 'sideBand', ...at(0.435 * sign), ...ivory })
          part(0.223, 0.743, 0.079, 0.038, { ...at(-0.233, sign * 0.241, 2), ...rail })
        }
        for (const level of [0.16, 0.203, 0.774, 0.833]) belt(level, 0.958, 0.489, ivory)
      }
      return
    }
    case '688825.SH': {
      for (const sign of signs) {
        const off = at(sign * 0.118, sign * 0.201)
        const top = sign < 0 ? 0.76 : 1
        part(0, top * 0.425, 0.509, 0.247, { ...off, ...lattice, profile: flare(0.639, 0.941) })
        part(top * 0.425, top, 0.693, 0.32, {
          ...off,
          ...glass,
          profile: taper(0.847, 0.993),
          cap: s.garden,
        })
        for (const level of [0.421, 0.693, 0.892])
          belt(level * top, 0.721 - (level - 0.421) * 0.199, 0.351, { ...off, ...ivory })
        if (!simple) {
          for (const side of signs)
            part(0.023, top * 0.431, 0.096, 0.261, {
              ...off,
              ...rail,
              x: sign * 0.118 + side * 0.267,
              profile: flare(0.118, 0.963),
            })
        }
      }
      part(0.459, 0.681, 0.467, 0.112, { ...at(0, 0, 2), ...clear, cap: s.solid })
      return
    }

    case '601857.SH': {
      for (const sign of signs) {
        const flank = at(sign * 0.342, sign * 0.046)
        const rear = at(-sign * 0.103, sign * 0.319)
        part(0, 1, 0.185, 0.801, { ...flank, ...glass, cap: s.solid })
        part(0, 0.858, 0.535, 0.173, { ...rear, ...ivory, cap: s.solid })
        for (const y of [0.275, 0.688]) {
          belt(y, 0.209, 0.816, { ...flank, ...rail })
          belt(y, 0.554, 0.192, { ...rear, ...stone })
        }
      }
      part(0.7, 0.952, 0.509, 0.227, { ...at(0, 0, 2), ...clear, cap: s.solid })
      if (!simple) {
        belt(0.727, 0.531, 0.252, light)
      }
      return
    }
    case '0857.HK': {
      for (const sign of signs) {
        const side = at(sign * 0.244, 0)
        const wing = at(sign * 0.094, -sign * 0.318)
        part(0, 1, 0.212, 0.505, { panel: 'sidePier', ...side, ...ivory, cap: s.solid })
        part(0, 0.667, 0.698, 0.157, { ...wing, ...glass, cap: s.garden })
        belt(0.477, 0.716, 0.176, { ...wing, ...rail })
        if (!simple) {
          part(0.092, 0.971, 0.109, 0.528, { ...side, ...lattice })
          part(0, 0.714, 0.032, 0.291, { ...at(sign * 0.121, 0.158, 2), ...amber })
        }
      }
      part(0.691, 0.882, 0.292, 0.496, { ...at(0, 0, 2), ...glass, cap: s.solid })
      belt(0.705, 0.311, 0.527, amber)
      return
    }
    case '002594.SZ':
    case '1211.HK': {
      // Place each wall tangent to a circle. Its outer span joins the next
      // wall at 30 degrees. Small alternate setbacks avoid coplanar corners.
      const cn = plan === '002594.SZ'
      const radius = cn ? 0.313 : 0.337,
        depth = cn ? 0.172 : 0.134
      const length = (2 * (radius + depth / 2)) / Math.sqrt(3)
      for (let i = 0; i < 6; i++) {
        const yaw = Math.PI * (i / 3 + (cn ? 0 : 1 / 6))
        const r = radius + (i % 2) * 0.002
        const side = { ...at(Math.sin(yaw) * r, Math.cos(yaw) * r), yaw }
        part(0, cn || simple ? 1 : 0.947, length, depth, { ...side, ...(cn ? glass : lattice) })
        if (cn) {
          belt(0.335, length + 0.011, depth + 0.021, { ...side, ...ivory })
          belt(0.669, length + 0.013, depth + 0.024, { ...side, ...ivory })
        } else {
          belt(0.421, length + 0.014, depth + 0.022, { ...side, ...rail })
          if (!simple) part(0.947, 1, length + 0.01, depth + 0.019, { ...side, ...planted })
        }
      }
      return
    }
    case '601899.SH': {
      part(0, 0.138, 0.804, 0.639, { ...lattice, cap: s.solid })
      for (let i = 0; i < 3; i++) {
        const bottom = 0.138 + 0.2873 * i,
          width = 0.583 - 0.055 * i
        part(bottom, i === 2 ? 1 : bottom + 0.2873, width, 0.368, { ...glass, cap: s.solid })
        if (!simple) {
          belt(bottom + 0.028, width + 0.03, 0.391, amber)
          part(bottom + 0.044, bottom + 0.253, 0.052, 0.381, {
            ...at(i * 0.036 - 0.051),
            ...lattice,
          })
        }
      }
      if (!simple) part(0.138, 0.149, 0.642, 0.091, { ...at(0, 0.249), ...planted })
      return
    }
    case '2899.HK': {
      part(0, 1, 0.426, 0.523, { ...at(0.039), ...lattice, cap: s.solid })
      part(0, 0.949, 0.134, 0.459, { ...at(-0.237), ...amber, profile: taper(0.324, 0.844) })
      part(0, 0.213, 0.307, 0.667, { ...at(0.285, 0.03), ...stone, cap: s.solid })
      part(0.121, 0.137, 0.568, 0.23, { ...at(-0.04, 0.344, 2), ...amber })
      for (const y of [1 / 3, 2 / 3]) belt(y, 0.459, 0.539, { ...at(0.039), ...rail })
      if (!simple) {
        part(0.137, 0.919, 0.038, 0.061, { ...at(-0.194, 0.297, 2), ...amber })
        part(0.003, 0.119, 0.204, 0.109, { ...at(-0.052, 0.308, 2), skin: s.lobby })
      }
      return
    }
    case '601288.SH': {
      part(0, 0.197, 0.95, 0.667, { ...lattice, cap: s.solid })
      part(0.197, 0.893, 0.869, 0.568, glass)
      part(0.893, 0.943, 0.963, 0.661, { ...ivory, profile: flare(0.895, 0.858) })
      part(0.943, 1, 0.754, 0.465, stone)
      for (let i = 1; i < 4; i++) belt(0.197 + 0.174 * i, 0.907, 0.589, ivory)
      if (!simple) {
        for (const sign of signs) {
          part(0.195, 0.905, 0.074, 0.589, { ...at(0.337 * sign), ...ivory })
          part(0.022, 0.328, 0.047, 0.068, { ...at(0.157 * sign, 0.352, 2), ...amber })
        }
        part(0.303, 0.338, 0.361, 0.176, { ...at(0, 0.33, 2), ...rail })
      }
      return
    }
    case '1288.HK': {
      part(0, 0.237, 0.609, 0.577, { ...clear, cap: s.solid })
      part(0.237, 0.846, 0.373, 0.481, glass)
      part(0.846, 0.937, 0.412, 0.522, { ...lattice, profile: flare(0.925) })
      part(0.937, 1, 0.477, 0.584, ivory)
      if (!simple) {
        for (const sign of signs) {
          for (const x of [0.088, 0.176])
            part(0.233, 0.941, 0.035, 0.511, { panel: 'sideFrame', ...at(x * sign), ...ivory })
          for (const x of [0.147, 0.273])
            part(0.009, 0.231, 0.045, 0.622, { ...at(sign * x), ...ivory })
        }
        belt(0.241, 0.669, 0.656, ivory)
        belt(0.958, 0.504, 0.609, rail)
      }
      return
    }

    case '300750.SZ': {
      for (const i of [-1, 0, 1]) {
        const wing = at(0.286 * i, 0.048 * i)
        const roof = i === 0 ? 1 : 0.742
        part(0, simple ? roof : roof - 0.088, 0.239, 0.764, {
          ...wing,
          ...ivory,
          profile: taper(0.956, 0.993),
        })
        if (!simple) {
          for (const side of signs)
            part(roof - 0.088, roof, 0.091, 0.698, {
              ...wing,
              ...cells,
              x: 0.286 * i + side * 0.054,
              profile: taper(0.882, 0.935),
            })
          part(roof - 0.088, roof - 0.01, 0.221, 0.744, { ...wing, ...metal })
          belt(roof - 0.143, 0.251, 0.788, { ...wing, ...rail })
        }
      }
      part(0.186, 0.332, 0.81, 0.149, { ...at(0, 0.335, 2), ...clear, cap: s.solid })
      return
    }
    case '3750.HK': {
      part(0, 0.199, 0.833, 0.69, { ...glass, cap: s.solid })
      part(0.199, 0.817, 0.895, 0.747, ivory)
      part(0.817, 0.941, 0.596, 0.714, { ...at(-0.127), ...cells, profile: taper(0.96, 0.937) })
      part(0.817, 1, 0.157, 0.619, { ...at(0.317), skin: s.vent, cap: s.solid })
      for (const y of [0.351, 0.711]) belt(y, 0.919, 0.762, stone)
      if (!simple) {
        for (let j = 0; j < 4; j++)
          part(0.939, 0.947, 0.004, 0.655, { ...at(-0.304 + j * 0.119), ...rail })
        for (const z of [-0.218, 0, 0.218])
          part(0.244, 0.657, 0.035, 0.111, { ...at(0.45, z), ...lattice })
      }
      return
    }
    case '600519.SH': {
      const red = { skin: s.enamel, color: { r: 0.656, g: 0.133, b: 0.081 } }
      part(0, 0.731, 0.632, 0.394, { ...at(0, -0.158), ...ivory })
      part(0.731, 1, 0.843, 0.617, { ...at(0, -0.158), ...stone, profile: taper(0.496, 0.099) })
      for (const sign of signs)
        part(0, 0.437, 0.079, 0.119, { ...at(0.189 * sign, 0.285, 2), ...red })
      part(0.437, 0.625, 0.733, 0.323, {
        ...at(0, 0.285, 3),
        ...stone,
        profile: taper(0.521, 0.157),
      })
      part(0.286, 0.437, 0.502, 0.193, { ...at(0, 0.285, 3), ...red })
      if (!simple) {
        for (const sign of signs) {
          part(0, 0.247, 0.209, 0.413, { ...at(0.362 * sign, -0.018), ...ivory })
          part(0.247, 0.384, 0.249, 0.453, {
            ...at(0.362 * sign, -0.018),
            ...stone,
            profile: taper(0.14, 0.719),
          })
          part(0.016, 0.718, 0.033, 0.416, { ...at(0.237 * sign, -0.158, 2), ...red })
        }
        belt(0.749, 0.793, 0.599, { ...at(0, -0.158), ...amber })
        part(0.55, 0.743, 0.764, 0.533, {
          ...at(0, -0.158, 2),
          ...stone,
          profile: taper(0.678, 0.34),
        })
        part(0.316, 0.411, 0.257, 0.018, { ...at(0, 0.387, 4), ...amber })
      }
      return
    }
    default:
      plan satisfies never
  }
}
