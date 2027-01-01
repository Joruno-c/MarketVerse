import type { MillStudiesPlan } from './millSites'
import type { SiteParts } from './siteParts'
export function millShape(plan: MillStudiesPlan, model: SiteParts) {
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
    case '601868.SH': {
      const face = at(-0.104, -0.124)
      part(0, 0.901, 0.574, 0.414, { ...face, ...glass })
      part(0.901, 1, 0.578, 0.419, { ...face, ...metal, profile: taper(0.867, 0.72), cap: s.solar })
      part(0, 0.728, 0.213, 0.403, { ...at(0.272, -0.031), ...lattice, cap: s.garden })
      for (const n of signs) {
        const h = n === 1 ? 0.219 : 0.552,
          a = at(0.135 * n, 0.145)
        part(h, h + 0.051, 0.473, 0.179, { ...a, ...ivory, cap: s.solar })
        if (!simple) {
          for (const k of signs)
            part(0, h, 0.034, 0.034, { ...at(a.x + 0.157 * k, 0.195), ...metal })
          belt(h - 0.035, 0.418, 0.141, { ...a, ...blue })
        }
      }
      if (!simple) {
        for (const h of [0.221, 0.541, 0.89]) belt(h, 0.599, 0.439, { ...face, ...ivory })
        part(0, 0.024, 0.546, 0.097, { ...at(0, 0.353), ...pool })
      }
      return
    }
    case '600362.SH': {
      const smelt = at(0.071, -0.128)
      part(0, 0.673, 0.291, 0.324, { ...smelt, ...sand, cap: s.vent })
      part(0.673, 1, 0.185, 0.198, { ...smelt, ...amber, round: true, profile: taper(0.558) })
      part(0, 0.428, 0.31, 0.578, { ...at(-0.264, 0.014), ...metal, cap: s.solar })
      part(0, 0.262, 0.555, 0.223, { ...at(0.074, 0.277), ...stone, cap: s.vent })
      part(0, 0.559, 0.166, 0.166, { ...at(0.314, -0.259), ...ivory, round: true })
      if (!simple) {
        for (const h of [0.752, 0.826, 0.9, 0.973]) {
          const d = 0.201 - 0.231 * (h - 0.7)
          belt(h, d, d, { ...smelt, ...red, round: true })
        }
        part(0.386, 0.439, 0.376, 0.065, { ...at(0.226, -0.174, 2), yaw: 0.436, ...metal })
        part(0.153, 0.218, 0.042, 0.433, { ...at(0.35, 0.023), ...amber })
        part(0, 0.186, 0.185, 0.167, { ...at(0.335, 0.035), ...blue })
      }
      return
    }
    case '688498.SH': {
      const lab = at(0.193, -0.173)
      part(0, 1, 0.379, 0.448, { ...lab, ...glass, cap: s.edge })
      part(0, 0.617, 0.269, 0.279, { ...at(-0.238, -0.19), ...blue, cap: s.chip })
      const n = simple ? 2 : 4
      for (let i = 0; i < n; i++) {
        const a = at(((i + 0.5) * 0.81) / n - 0.405, 0.237)
        part(0, 0.258, 0.737 / n, 0.338, { ...a, ...ivory })
        if (!simple)
          part(0.258, 0.357, 0.737 / n, 0.338, { ...a, ...lattice, profile: taper(0.142, 0.98) })
      }
      if (!simple) {
        part(0.328, 0.387, 0.426, 0.086, { ...at(-0.038, -0.199, 2), ...pool })
        part(0.521, 0.666, 0.133, 0.136, { ...at(-0.242, -0.016), ...blue, round: true })
        for (const h of [0.643, 0.915]) belt(h, 0.398, 0.478, { ...lab, ...rail })
      }
      return
    }
    case '688506.SH': {
      const back = at(-0.037, -0.255)
      part(0, 1, 0.604, 0.271, { ...back, ...ivory, cap: s.clinic })
      for (const n of signs) {
        const a = at(n * 0.302, 0.069)
        part(0, n === 1 ? 0.644 : 0.789, 0.181, 0.49, { ...a, ...ivory, cap: s.garden })
        part(0, 0.274, 0.114, 0.43, { ...at(n * 0.166, 0.069), ...clear })
        if (!simple)
          for (const h of [0.129, 0.283, 0.444, 0.609]) belt(h, 0.203, 0.521, { ...a, ...lattice })
      }
      part(0, 0.174, 0.198, 0.089, { ...at(-0.132, 0.347), ...planted })
      if (!simple) {
        part(0, 0.927, 0.514, 0.048, { ...at(-0.037, -0.132), ...glass })
        part(0, 0.043, 0.145, 0.145, { ...at(0, 0.137), round: true, ...pool })
      }
      return
    }
    case '603501.SH': {
      part(0, 0.567, 0.823, 0.778, { ...lattice })
      part(0.567, 0.751, 0.752, 0.711, { ...stone, ring: true })
      part(0.567, 0.899, 0.546, 0.546, { ...blue, round: true, profile: flare(0.866) })
      part(0.899, 1, 0.542, 0.542, { ...metal, round: true, ring: true })
      part(0.899, 0.987, 0.404, 0.404, { ...clear, round: true, profile: taper(0.64) })
      if (!simple) {
        for (const n of signs)
          for (const m of signs)
            part(0.751, 0.772, 0.071, 0.071, { ...at(n * 0.322, m * 0.301, 2), ...amber })
        for (const h of [0.156, 0.206, 0.477]) belt(h, 0.859, 0.803, { ...rail })
        part(0, 0.149, 0.282, 0.068, { ...at(0.076, 0.411), ...clear })
      }
      return
    }
    case '600584.SH': {
      const office = at(-0.192, -0.18)
      part(0, 1, 0.361, 0.473, { ...office, ...lattice, cap: s.solar })
      for (const i of [0, 1]) {
        const shed = at(0.213, -0.25 + 0.35 * i)
        part(0, i ? 0.379 : 0.466, 0.39, 0.316, { ...shed, ...ivory, cap: s.solar })
        if (!simple) for (const h of [0.136, 0.287]) belt(h, 0.407, 0.329, { ...shed, ...stone })
      }
      const park = at(-0.099, 0.343)
      part(simple ? 0 : 0.115, 0.142, 0.672, 0.177, { ...park, ...blue, cap: s.solar })
      if (!simple) {
        for (let i = 0; i < 5; i++)
          part(0, 0.115, 0.025, 0.029, { ...at(i * 0.141 - 0.382, 0.349), ...metal })
        part(0, 0.522, 0.292, 0.135, { ...at(-0.167, 0.142), ...clear })
        belt(0.926, 0.372, 0.488, { ...office, ...ivory })
      }
      return
    }
    case '688271.SH': {
      part(0, 0.324, 0.748, 0.175, { ...at(0, -0.348), ...stone, cap: s.vent })
      for (const n of signs) {
        const tower = at(0.235 * n, -0.027)
        part(0, 1, 0.294, 0.371, { ...tower, ...glass, cap: s.clinic })
        if (!simple) {
          part(0.012, 0.972, 0.042, 0.394, { ...at(n * 0.356, -0.03), ...ivory })
          for (const h of [0.318, 0.631, 0.955]) belt(h, 0.31, 0.398, { ...tower, ...ivory })
        }
      }
      const lens = { ...at(0, 0.22), round: true }
      part(0, 0.184, 0.386, 0.383, { ...lens, ...clear })
      part(0.184, 0.277, 0.432, 0.432, { ...lens, ...ivory, ring: true })
      if (!simple) part(0.221, 0.273, 0.313, 0.314, { ...lens, ...pool, ring: true })
      return
    }
    case '688111.SH': {
      const back = at(0, -0.298)
      part(0, 0.624, 0.688, 0.255, { ...back, ...glass, cap: s.garden })
      for (const n of signs) {
        const side = at(0.298 * n, 0.061)
        part(0, n === 1 ? 0.76 : 1, 0.234, 0.59, {
          panel: 'frontFrame',
          ...side,
          ...ivory,
          cap: s.edge,
        })
        if (!simple) part(0, n === 1 ? 0.699 : 0.943, 0.241, 0.52, { ...side, ...glass })
      }
      for (let i = 0; i < 3; i++) {
        const a = at(0.031 * (1 - i), 0.242 - i * 0.139, 2),
          h = 0.09 + 0.117 * i
        part(h, h + 0.042, 0.498 - i * 0.026, 0.149, { ...a, ...sand })
        if (!simple) {
          part(0, h, 0.031, 0.052, { ...at(0.149 * (i === 1 ? -1 : 1), a.z), ...metal })
          part(h + 0.039, h + 0.061, 0.421 - i * 0.022, 0.03, {
            ...at(a.x, a.z + 0.059, 2),
            ...red,
          })
        }
      }
      if (!simple) part(0, 0.128, 0.303, 0.081, { ...at(0, -0.012), ...clear })
      return
    }
    case '000408.SZ': {
      const a = { ...at(-0.138, -0.181), yaw: 0.349 }
      part(0, 0.66, 0.377, 0.398, { ...a, ...ivory, profile: flare(0.494) })
      part(0.66, 1, 0.377, 0.398, { ...a, ...clear, profile: taper(0.091) })
      for (const n of signs) {
        const crystal = { ...at(0.294 * n, 0.022 * n), yaw: -0.28 }
        part(0, 0.524, 0.222, 0.211, { ...crystal, ...ivory, profile: taper(0.324) })
        if (!simple)
          part(0.524, 0.691, 0.078, 0.075, { ...crystal, ...glass, profile: taper(0.174) })
      }
      const count = simple ? 2 : 5
      for (let i = 0; i < count; i++) {
        const pond = at(((i + 0.5) * 0.856) / count - 0.428, 0.265)
        part(0, 0.021, 0.801 / count, 0.226, { ...pond, ...(i % 2 ? blue : pool) })
      }
      if (!simple) {
        part(0, 0.02, 0.178, 0.236, { ...at(0.274, -0.248), ...pool })
        part(0, 0.047, 0.755, 0.042, { ...at(0.025, 0.117), ...sand })
      }
      return
    }
    case '600487.SH': {
      part(0, 0.321, 0.735, 0.362, { ...at(0.026, -0.155), ...lattice, cap: s.vent })
      const a = { ...at(-0.182, -0.154), round: true }
      part(0.321, 0.646, 0.265, 0.265, { ...a, ...ivory, profile: taper(0.277) })
      part(0.646, 1, 0.072, 0.072, { ...a, ...pool })
      for (let i = 0; i < 3; i++) {
        const drum = { ...at(-0.274 + i * 0.273, 0.219), round: true }
        part(0, 0.174, 0.183, 0.183, { ...drum, ...blue, ring: true })
        if (!simple) {
          for (const h of [0.021, 0.166]) belt(h, 0.222, 0.222, { ...drum, ...metal })
        }
      }
      if (!simple) {
        part(0.321, 0.608, 0.179, 0.241, { ...at(0.164, -0.134), ...stone })
        for (const h of [0.743, 0.824, 0.914]) belt(h, 0.106, 0.106, { ...a, ...rail })
      }
      return
    }

    case '601727.SH': {
      const main = at(0.038, -0.078)
      part(0, 0.398, 0.669, 0.48, { ...main, ...metal })
      if (!simple)
        for (let i = 0; i < 4; i++)
          part(0.398, 0.541, 0.16, 0.466, {
            ...at(-0.201 + 0.16 * i, -0.078),
            ...lattice,
            profile: taper(0.168, 0.932),
          })
      else part(0.398, 0.541, 0.669, 0.48, { ...main, ...lattice })
      for (const k of signs) {
        part(0, 0.856, 0.047, 0.179, { ...at(k * 0.348, 0.209), ...red, profile: taper(1, 0.552) })
        if (!simple) part(0, 0.365, 0.101, 0.113, { ...at(0.349 * k, 0.321), ...lattice })
      }
      part(0.856, 1, 0.812, 0.078, { ...at(0, 0.215, 2), ...red })
      part(0, 0.156, 0.229, 0.171, { ...at(-0.029, 0.261), ...clear, cap: s.edge })
      if (!simple) {
        part(0.724, 0.858, 0.078, 0.065, { ...at(0.114, 0.207, 2), ...amber })
        part(0.323, 0.426, 0.025, 0.483, { ...at(0.289, -0.078), ...blue })
      }
      return
    }
    case '600795.SH': {
      const dam = at(0.001, -0.046)
      part(0, 0.71, 0.857, 0.484, { ...dam, ...stone, profile: taper(0.983, 0.305) })
      part(0, 0.61, 0.821, 0.279, { ...at(0, -0.289, 0), ...pool })
      part(0, 0.053, 0.816, 0.194, { ...at(0, 0.293, 0), ...blue })
      part(0.71, 1, 0.19, 0.134, { ...at(-0.021, -0.045), ...lattice, cap: s.edge })
      for (const sign of signs) {
        const gate = at(sign * 0.273, -0.046)
        part(0.71, 0.843, 0.152, 0.147, { ...gate, ...ivory })
        if (!simple) {
          part(0.712, 0.827, 0.072, 0.159, { ...gate, ...metal })
          for (const h of [0.15, 0.323, 0.486])
            belt(h, 0.169, 0.489 - 0.471 * h, { ...gate, ...rail })
        }
      }
      if (!simple) part(0.681, 0.719, 0.882, 0.146, { ...dam, ...amber })
      return
    }
    case '603893.SH': {
      part(0, 0.294, 0.685, 0.678, { ...metal, cap: s.vent })
      part(0.294, 0.79, 0.567, 0.552, { ...lattice })
      part(0.79, 1, 0.411, 0.417, { ...stone, cap: s.chip })
      for (const n of signs) {
        if (simple) part(0.084, 0.209, 0.179, 0.506, { ...at(0.363 * n, 0), ...amber })
        else
          for (let i = -2; i <= 2; i++) {
            const lead = at(n * 0.361, i * 0.121)
            part(0, 0.176, 0.184, 0.059, { ...lead, ...amber, profile: taper(0.76, 0.93) })
          }
      }
      if (!simple) {
        for (const h of [0.362, 0.637, 0.767]) belt(h, 0.583, 0.574, { ...metal })
        part(0.776, 0.798, 0.591, 0.576, { ...amber })
      }
      return
    }
    case '600585.SH': {
      const top = at(-0.288, -0.092)
      part(0, 1, 0.194, 0.469, { ...top, ...lattice, cap: s.vent })
      for (const i of signs)
        for (const k of signs) {
          const a = { ...at(0.144 + 0.138 * i, 0.024 + 0.146 * k), round: true }
          part(0, 0.579, 0.248, 0.248, { ...a, ...ivory })
          if (!simple) {
            belt(0.222, 0.267, 0.267, { ...a, ...blue })
            belt(0.542, 0.27, 0.27, { ...a, ...metal })
          }
        }
      part(0.579, 0.637, 0.638, 0.105, { ...at(0.006, -0.121, 2), ...glass })
      if (!simple) {
        part(0.579, 0.62, 0.083, 0.314, { ...at(0.271, 0.017, 2), ...stone })
        part(0.579, 0.62, 0.082, 0.314, { ...at(0.012, 0.017, 2), ...stone })
      }
      return
    }
    case '601689.SH': {
      for (const n of signs)
        for (const v of signs) {
          const pillar = { ...at(n * 0.287, v * 0.214, 0), round: true }
          part(0, 0.244, 0.172, 0.173, { ...pillar, ...stone })
          if (!simple)
            for (const h of [0.064, 0.199]) belt(h, 0.181, 0.181, { ...pillar, ...metal })
        }
      part(0.244, 0.357, 0.836, 0.589, { ...metal, profile: flare(0.886) })
      part(0.357, 1, 0.492, 0.373, { ...glass, profile: flare(0.73, 0.983), cap: s.solar })
      if (!simple) {
        for (const n of signs)
          part(0.357, 0.634, 0.15, 0.341, { ...at(0.283 * n, -0.041), ...lattice })
        belt(0.816, 0.474, 0.396, { ...rail })
      }
      return
    }
    case '600489.SH': {
      const hall = at(-0.159, -0.212),
        side = at(0.18, 0.143)
      part(0, 0.534, 0.482, 0.346, { ...hall, ...sand, cap: s.vent })
      part(0, 0.35, 0.445, 0.361, { ...side, ...metal, cap: s.solar })
      for (const n of signs) {
        const pier = at(-0.113 + 0.131 * n, -0.158)
        part(0.534, 1, 0.105, 0.121, { ...pier, ...amber })
        if (!simple) {
          for (const h of [0.665, 0.89, 0.957]) belt(h, 0.125, 0.147, { ...pier, ...rail })
          part(0.35, 0.397, 0.136, 0.242, { ...at(0.172 + n * 0.091, 0.139), ...lattice })
        }
      }
      part(0.317, 0.383, 0.466, 0.099, { ...at(0.017, -0.047, 2), yaw: -0.786, ...amber })
      if (!simple) part(0, 0.281, 0.185, 0.388, { ...at(-0.243, 0.146), ...glass })
      return
    }
    case '601825.SH': {
      const podium = at(0.005, 0.04)
      part(0, 0.226, 0.816, 0.728, { ...podium, ...sand, cap: s.edge })
      const corner = { ...at(0, -0.069), round: true }
      part(0.226, 1, 0.334, 0.334, { ...corner, ...glass })
      for (const sign of signs) {
        const wing = { ...at(0.202 * sign, 0.002), yaw: -0.374 * sign }
        part(0.226, sign > 0 ? 0.841 : 0.693, 0.37, 0.259, { ...wing, ...lattice, cap: s.garden })
        if (!simple) {
          for (const h of [0.322, 0.488, 0.669]) belt(h, 0.389, 0.281, { ...wing, ...ivory })
          part(0.027, 0.21, 0.318, 0.063, { ...at(0.171 * sign, 0.38), ...metal })
        }
      }
      if (!simple) {
        part(0.226, 0.485, 0.165, 0.183, { ...at(0, 0.19), ...clear, cap: s.vault })
        belt(0.955, 0.353, 0.353, { ...corner, ...rail })
      }
      return
    }
    case '000895.SZ': {
      const rear = at(0.251, -0.254)
      part(0, 1, 0.317, 0.301, { ...rear, ...ivory, cap: s.vent })
      part(0, 0.291, 0.107, 0.759, { ...at(-0.013, 0.023), ...red })
      if (!simple) part(0.267, 0.334, 0.251, 0.116, { ...at(0.077, -0.251, 2), ...red })
      for (let i = 0; i < 4; i++) {
        const unit = at(i % 2 ? 0.196 : -0.199, i * 0.158 - 0.152)
        const h = 0.227 + i * 0.054
        part(0, h, 0.304, 0.171, { ...unit, ...metal })
        if (!simple) {
          part(0.074, 0.158, 0.323, 0.164, { ...unit, ...glass })
          part(0, 0.097, 0.084, 0.131, { ...at(unit.x * 1.845, unit.z), ...ivory })
        }
      }
      if (!simple) belt(0.851, 0.339, 0.32, { ...rear, ...red })
      return
    }
    case '601006.SH': {
      const top = at(-0.322, -0.099)
      part(0, 0.818, 0.128, 0.233, { ...top, ...metal })
      part(0.818, 1, 0.238, 0.331, { ...top, ...lattice, cap: s.edge, profile: flare(0.744) })
      for (let i = 0; i < 4; i++) {
        const x = -0.123 + i * 0.164
        const z = -0.037 + 0.124 * (i % 2)
        const span = [0.686, 0.482, 0.751, 0.566][i]
        if (!simple) part(0, 0.047, 0.137, 0.848, { ...at(x, 0.011, 0), ...ivory })
        part(simple ? 0 : 0.047, 0.121, 0.103, span, { ...at(x, z), ...stone })
        if (!simple) {
          part(0.093, 0.159, 0.112, 0.072, { ...at(x, z + span * 0.5 - 0.036), ...blue })
          if (i % 2)
            part(0.121, 0.133, 0.105, 0.014, { ...at(x, z - 0.071), ...metal, exposedTop: true })
        }
      }
      if (!simple) {
        part(0.668, 0.714, 0.191, 0.246, { ...top, ...red })
        part(0, 0.189, 0.199, 0.18, { ...at(-0.338, 0.217), ...lattice })
      }
      return
    }
    default:
      plan satisfies never
  }
}
