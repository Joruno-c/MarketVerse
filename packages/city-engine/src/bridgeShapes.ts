import type { BridgeStudiesPlan } from './secondSites'
import type { SiteParts } from './siteParts'
export function bridgeShape(plan: BridgeStudiesPlan, model: SiteParts) {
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
    case '688012.SH': {
      const lab = at(-0.061, -0.213)
      part(0, 1, 0.708, 0.34, { ...lab, ...blue, cap: s.solid })
      part(0, 0.231, 0.631, 0.291, { ...at(0.067, 0.237), ...clear, cap: s.garden })
      const rot = at(0.027, 0.084, 2)
      part(0, 0.84, 0.303, 0.303, { ...rot, ...glass, round: true })
      for (const y of [0.489, 0.729]) {
        part(y, y + 0.051, 0.539, 0.539, { ...rot, ...metal, round: true })
        belt(y + 0.05, 0.56, 0.56, { ...rot, ...rail, round: true })
      }
      if (!simple) {
        for (const i of signs)
          part(0.191, 0.952, 0.054, 0.369, { ...lab, x: lab.x + i * 0.307, ...ivory })
        for (const x of [-0.12, 0.027, 0.174])
          part(0.23, 0.437, 0.032, 0.038, { ...at(x, 0.223, 3), ...amber })
        belt(0.831, 0.356, 0.356, { ...rot, ...pool, round: true })
      }
      return
    }
    case '601816.SH': {
      const deck = at(0, 0, 2)
      for (const side of signs) {
        part(0, 0.514, 0.145, 0.555, { ...at(side * 0.318), ...glass, profile: taper(0.81) })
        const arch = at(side * 0.213, 0, 3)
        if (simple)
          part(0.568, 1, 0.401, 0.434, { ...arch, ...lattice, profile: taper(0.597, 0.921) })
        else {
          for (const x of signs) {
            const offset = arch.x + 0.151 * x
            part(0.568, 0.834, 0.102, 0.434, {
              ...at(offset, 0, 3),
              ...lattice,
              profile: taper(0.78, 0.916),
            })
            part(0.817, 0.929, 0.151, 0.407, {
              ...at(arch.x + 0.111 * x, 0, 3.5),
              ...red,
              profile: taper(0.73, 0.95),
            })
          }
          part(0.877, 1, 0.193, 0.406, {
            ...at(arch.x, 0, 4),
            ...lattice,
            profile: taper(0.731, 0.947),
          })
          part(0.941, 1, 0.165, 0.422, { ...at(arch.x, 0, 4.25), ...red })
        }
      }
      part(0.514, 0.568, 0.897, 0.558, { ...deck, ...metal })
      part(0, 0.514, 0.168, 0.658, { ...at(0), ...stone, profile: flare(0.764, 0.84) })
      if (!simple)
        for (const z of signs) part(0.514, 0.55, 0.898, 0.041, { ...deck, z: z * 0.285, ...red })
      return
    }
    case '002714.SZ': {
      for (let i = 0; i < 3; i++) {
        const wing = at((i - 1) * 0.301, (1 - i) * 0.118),
          h = [0.649, 1, 0.771][i]
        part(0, h, 0.241, 0.549, { ...wing, ...glass })
        if (!simple) {
          part(0.05, h - 0.076, 0.128, 0.577, { ...wing, ...ivory })
          for (const z of signs)
            part(h - 0.091, h, 0.235, 0.134, { ...wing, z: wing.z + z * 0.199, skin: s.vent })
        }
      }
      part(0, 0.147, 0.901, 0.156, { ...at(0, 0.276), ...planted })
      if (!simple) for (let j = 1; j < 6; j++) belt(j / 6, 0.252, 0.562, { ...at(0), ...metal })
      return
    }
    case '600919.SH': {
      const pivot = at(0, -0.164, 2)
      part(0, 0.377, 0.527, 0.527, { ...pivot, ...clear, round: true })
      for (let i = -2; i <= 2; i++) {
        const a = i * 0.394,
          blade = { ...at(0.28 * Math.sin(a), 0.28 * Math.cos(a) - 0.105), yaw: a }
        const h = 1 - Math.abs(i) * 0.092
        part(0, h, 0.164, 0.537, { ...blade, ...glass, cap: s.solid })
        if (!simple) part(0.203, h, 0.031, 0.559, { ...blade, ...amber })
      }
      if (!simple) {
        part(0.342, 0.384, 0.565, 0.565, { ...pivot, ...ivory, round: true })
        part(0.384, 0.644, 0.276, 0.276, { ...pivot, ...lattice, round: true })
      }
      return
    }
    case '003816.SZ': {
      const hall = at(0, -0.205)
      part(0, 0.727, 0.844, 0.377, { ...hall, ...metal, cap: s.vent })
      for (const side of signs) {
        const dome = at(0.212 * side, 0.16, 2)
        part(0, 0.743, 0.357, 0.357, { ...dome, ...ivory, round: true })
        part(0.743, 1, 0.357, 0.357, { ...dome, ...ivory, round: true, profile: taper(0.285) })
        if (!simple) {
          for (const h of [0.238, 0.681, 0.756])
            belt(h, 0.366, 0.366, { ...dome, ...blue, round: true })
          part(0.832, 0.946, 0.316, 0.316, {
            ...dome,
            ...ivory,
            round: true,
            profile: taper(0.644),
          })
        }
      }
      if (!simple) {
        part(0, 0.043, 0.817, 0.097, { ...at(0, 0.392, 3), ...pool })
        for (const h of [0.317, 0.514]) belt(h, 0.86, 0.387, { ...hall, ...rail })
      }
      return
    }
    case '002142.SZ': {
      const base = at(0, 0.02)
      part(0, 0.234, 0.917, 0.849, { ...base, ...clear, cap: s.garden })
      for (const side of signs) {
        const wing = at(0.214 * side, -0.134 * side, 2),
          h = side > 0 ? 1 : 0.855
        part(0.234, h, 0.338, 0.434, { ...wing, ...glass, cap: s.solid })
        for (const j of [1, 2]) {
          const y = 0.234 + ((h - 0.234) * j) / 3
          belt(y, 0.351, 0.456, { ...wing, ...stone })
          belt(y + 0.027, 0.354, 0.456, { ...wing, ...ivory })
        }
        if (!simple)
          for (const x of signs)
            part(0.231, h - 0.023, 0.021, 0.442, { ...wing, x: wing.x + x * 0.15, ...metal })
      }
      part(0.079, 0.174, 0.327, 0.094, { ...at(0.201, 0.399, 2), ...sand })
      return
    }
    case '000001.SZ': {
      const box = at(0, -0.093)
      part(0, 0.958, 0.792, 0.493, { ...box, ...glass })
      part(0.958, 1, 0.698, 0.404, { ...box, ...stone, cap: s.solid })
      part(0, 0.337, 0.843, 0.455, { ...at(-0.062, 0.116, 2), ...clear })
      for (const y of [0.112, 0.313]) {
        part(y, y + 0.026, 0.766, 0.129, { ...at(-0.062, 0.353, 3), ...red })
        if (!simple) belt(y - 0.015, 0.777, 0.156, { ...at(-0.062, 0.351, 3), ...amber })
      }
      if (!simple) {
        for (const x of [-0.315, -0.125, 0.065, 0.255])
          part(0.356, 0.949, 0.018, 0.528, { ...box, x, ...rail })
        for (const x of [-0.363, -0.071, 0.221])
          part(0, 0.307, 0.028, 0.063, { ...at(x, 0.31, 3), ...ivory })
        belt(0.757, 0.806, 0.508, { ...box, ...stone })
      }
      return
    }
    case '300760.SZ': {
      const rear = at(-0.083, -0.183)
      part(0, 1, 0.643, 0.435, { panel: 'sidePier', ...rear, ...red, cap: s.garden })
      part(0, 0.045, 0.521, 0.293, { ...at(-0.137, 0.229), ...pool, round: true })
      const hut = at(0.247, 0.214, 2)
      part(0, 0.19, 0.262, 0.273, { ...hut, ...lattice })
      part(0.19, 0.344, 0.394, 0.367, { ...hut, ...stone, profile: taper(0.251, 0.274) })
      part(0.123, 0.15, 0.671, 0.086, { ...at(0, 0.337, 2), ...sand })
      if (!simple) {
        for (const x of [-0.263, -0.083, 0.097])
          part(0.06, 0.956, 0.035, 0.449, { ...rear, x, ...glass })
        for (const h of [0.253, 0.49, 0.727]) belt(h, 0.657, 0.451, { ...rear, ...sand })
        for (const x of [-0.297, -0.155, -0.013])
          part(0, 0.124, 0.03, 0.038, { ...at(x, 0.337, 2), ...sand })
        belt(0.202, 0.415, 0.393, { ...hut, ...amber })
      }
      return
    }
    case '000651.SZ': {
      part(0, 0.184, 0.828, 0.888, { ...metal, cap: s.solid })
      part(0.184, 0.453, 0.274, 0.815, { ...at(0), ...glass, cap: s.vent })
      for (const side of signs) {
        const arm = at(side * 0.332, side * 0.091)
        part(0.184, 0.783, 0.182, 0.388, { ...arm, ...blue, profile: taper(0.82, 0.613) })
        part(0.741, 1, 0.346, 0.251, {
          ...at(side * 0.251, side * 0.091, 2),
          ...ivory,
          profile: taper(0.765),
        })
        if (!simple) {
          part(0.673, 0.83, 0.255, 0.255, {
            ...at(side * 0.332, side * 0.091, 2),
            ...red,
            round: true,
          })
          part(0.599, 0.853, 0.046, 0.149, { ...at(side * 0.124, side * 0.091, 2), ...stone })
        }
      }
      if (!simple)
        for (const z of [-0.308, -0.156, -0.004, 0.148, 0.3])
          part(0.453, 0.465, 0.267, 0.043, { ...at(0, z, 1.6), ...rail })
      return
    }

    case '600690.SH': {
      const roof = at(-0.124, -0.091)
      part(0, 0.664, 0.566, 0.62, { ...roof, ...clear })
      for (let i = 0; i < (simple ? 2 : 4); i++) {
        const step = simple ? 2 : 1,
          edge = (i + 1) * step,
          x = -0.407 + edge * 0.1415 - step * 0.07075,
          h = 0.72 + 0.07 * edge
        const loc = at(x, -0.091, 2)
        part(0.664, h, 0.14 * step, 0.604, { ...loc, skin: s.solar })
        if (!simple)
          for (const z of [-0.193, 0.011]) part(h - 0.042, h, 0.153, 0.019, { ...loc, z, ...rail })
      }
      part(0, 0.596, 0.196, 0.468, { ...at(0.302, -0.192), ...ivory, cap: s.vent })
      part(0.21, 0.251, 0.839, 0.185, { ...at(0.003, 0.309, 3), ...blue })
      if (!simple)
        for (const x of [-0.32, 0.017, 0.354])
          part(0, 0.21, 0.029, 0.043, { ...at(x, 0.309, 3), ...rail })
      return
    }
    case '600309.SH': {
      const tanks = [
        [-0.235, -0.135, 0.772, 0.337],
        [0.104, -0.189, 1, 0.286],
        [0.247, 0.174, 0.553, 0.367],
      ]
      for (const [x, z, h, w] of tanks) {
        const tank = at(x, z)
        part(0, h, w, w, { ...tank, ...metal, round: true, cap: s.vent })
        if (!simple) {
          for (const level of [0.34, 0.74])
            belt(level * h, w + 0.011, w + 0.011, { ...tank, ...rail, round: true })
          part(h * 0.836, h * 0.906, w + 0.008, w + 0.008, { ...tank, ...ivory, round: true })
        }
      }
      part(0.369, 0.405, 0.642, 0.045, { ...at(0.006, -0.12, 1), ...amber })
      part(0.369, 0.405, 0.045, 0.363, { ...at(0.247, 0.017, 1), ...amber })
      part(0, 0.225, 0.484, 0.218, { ...at(-0.189, 0.257), ...lattice })
      if (!simple) part(0.225, 0.405, 0.048, 0.354, { ...at(-0.224, 0.102, 1), ...amber })
      return
    }
    case '600025.SH': {
      part(0, 0.719, 0.73, 0.436, { ...at(0, -0.218), ...pool })
      const n = simple ? 5 : 10
      for (let j = 0; j < n; j++) {
        const a = (j / (n - 1) - 0.5) * 1.59,
          x = 0.464 * Math.sin(a),
          z = 0.464 * Math.cos(a) - 0.298
        const dam = { ...at(x, z, 2), yaw: a }
        part(0, 1, simple ? 0.191 : 0.097, 0.317, { ...dam, ...metal, profile: taper(0.99, 0.347) })
        if (!simple && j % 2 === 0)
          part(0.403, 0.953, 0.05, 0.115, {
            ...dam,
            z: z + 0.073,
            ...pool,
            profile: taper(0.721, 0.483),
          })
      }
      if (!simple) {
        for (const sign of signs)
          part(0, 0.24, 0.211, 0.171, { ...at(sign * 0.244, 0.301, 3), ...stone })
      }
      return
    }
    case '600887.SH': {
      const base = at(0)
      part(0, 0.538, 0.68, 0.68, { ...base, ...glass, round: true })
      part(0.538, 0.636, 0.78, 0.78, { ...base, ...ivory, round: true, profile: flare(0.749) })
      part(0.636, 0.698, 0.534, 0.534, { ...base, ...clear, round: true })
      part(0.698, 0.815, 0.327, 0.327, { ...base, ...ivory, round: true, profile: flare(0.451) })
      part(0.815, 1, 0.327, 0.327, { ...base, ...ivory, round: true, profile: taper(0.056) })
      if (!simple)
        part(0.726, 0.857, 0.388, 0.388, { ...base, ...ivory, round: true, profile: taper(0.89) })
      if (!simple) {
        for (const y of [0.136, 0.259, 0.382])
          belt(y, 0.703, 0.703, { ...base, ...rail, round: true })
        for (const x of signs)
          part(0, 0.291, 0.18, 0.282, {
            ...at(x * 0.324, 0.147),
            ...clear,
            profile: flare(0.461, 0.87),
          })
        belt(0.646, 0.68, 0.68, { ...base, ...pool, round: true })
        belt(0.683, 0.571, 0.571, { ...base, ...light, round: true })
      }
      return
    }
    case '603288.SH': {
      const rear = simple ? [-0.233, 0.233] : [-0.294, 0, 0.294]
      for (const x of rear) {
        const cask = at(x, -0.193),
          d = simple ? 0.394 : 0.261
        part(0, 1, d, d, { ...cask, ...sand, round: true, cap: s.solid })
        if (!simple) belt(0.49, d + 0.018, d + 0.018, { ...cask, ...amber, round: true })
      }
      const n = simple ? 2 : 4
      for (let i = 0; i < n; i++) {
        const rack = at(((i - (n - 1) * 0.5) * 0.85) / n, 0.197, 2)
        part(0, 0.389, 0.787 / n, 0.412, { ...rack, ...amber })
        if (!simple)
          part(0.389, 0.431, 0.788 / n, 0.423, { ...rack, ...clear, profile: taper(0.795, 0.946) })
      }
      return
    }
    case '601869.SH': {
      for (const x of signs) {
        const pier = at(x * 0.237, -0.057)
        part(0.138, 1, 0.082, 0.243, { ...pier, ...lattice })
        if (!simple)
          for (let j = 1; j <= 3; j++) belt(0.148 + j * 0.193, 0.099, 0.262, { ...pier, ...metal })
      }
      part(0, 0.138, 0.779, 0.644, { ...clear, cap: s.solid })
      part(0.815, 1, 0.677, 0.442, { ...at(0, -0.057, 2), ...glass, cap: s.vent })
      const rod = at(0, -0.057, 1.3)
      part(0.427, 0.815, 0.185, 0.185, { ...rod, ...ivory, round: true, profile: flare(0.19) })
      part(0.138, 0.427, 0.039, 0.039, { ...rod, ...pool, round: true })
      if (!simple) {
        part(0.437, 0.511, 0.311, 0.308, { ...rod, ...red, round: true })
        part(0.138, 0.189, 0.326, 0.326, { ...rod, ...rail, round: true })
        for (const y of [0.289, 0.662])
          part(y, y + 0.023, 0.521, 0.04, { ...at(0, -0.129), ...metal })
      }
      return
    }
    case '601995.SH': {
      part(0, 0.164, 0.8, 0.731, { ...lattice, cap: s.solid })
      part(0.164, 0.947, 0.612, 0.532, { ...glass })
      part(0.947, 1, 0.514, 0.431, { ...metal, cap: s.solid })
      part(0.722, 0.771, 0.709, 0.627, { ...at(0, 0, 3), ...amber })
      if (!simple) {
        for (const x of [-0.266, -0.16, -0.053, 0.053, 0.16, 0.266])
          part(0.17, 0.933, 0.026, 0.556, { ...at(x), ...rail })
        for (const y of [0.224, 0.361, 0.498, 0.635, 0.909])
          belt(y, 0.629, 0.571, { ...at(0, 0, 2), ...stone })
        part(0.739, 0.757, 0.725, 0.65, { ...at(0, 0, 3.1), ...light })
        part(0.087, 0.121, 0.321, 0.144, { ...at(0.104, 0.357, 2), ...amber })
      }
      return
    }
    case '600406.SH': {
      for (const side of signs) {
        const v = at(-0.067 * side, side * 0.303),
          h = side < 0 ? 1 : 0.758
        part(0, h, 0.728, 0.226, { ...v, ...glass, cap: s.garden })
        if (!simple) {
          for (const y of [0.252, 0.504, 0.756]) belt(y * h, 0.741, 0.243, { ...v, ...ivory })
          part(0.038, h - 0.046, 0.096, 0.262, { ...v, x: 0.211 * side, ...metal })
        }
      }
      part(0, 0.417, 0.166, 0.422, { ...at(-0.301), ...lattice })
      part(0, 0.076, 0.454, 0.396, { ...at(0.036), ...planted })
      part(0.373, 0.437, 0.151, 0.516, { ...at(0.274), ...red })
      if (!simple) {
        part(0.377, 0.416, 0.049, 0.524, { ...at(0.346), ...amber })
        for (const z of signs) part(0, 0.379, 0.061, 0.059, { ...at(0.274, 0.124 * z), ...metal })
      }
      return
    }
    default:
      plan satisfies never
  }
}
