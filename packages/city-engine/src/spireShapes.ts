import type { SpireStudiesPlan } from './spireSites'
import type { SiteParts } from './siteParts'
export function spireShape(plan: SpireStudiesPlan, model: SiteParts) {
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
    case 'GSK': {
      const spine = at(-0.237, -0.02)
      part(0, 1, 0.344, 0.711, { ...spine, ...glass, cap: s.garden })
      part(0, 0.782, 0.491, 0.367, { ...at(0.174, -0.205), ...lattice, cap: s.solar })
      part(0, 0.316, 0.494, 0.393, { ...at(0.143, 0.097), ...ivory, cap: s.garden })
      const t = at(0.119, 0.154)
      part(0.316, 0.334, 0.415, 0.177, {
        ...t,
        yaw: -0.739,
        ...planted,
        profile: taper(0.112, 0.932),
      })
      if (!simple) {
        part(0, 0.149, 0.262, 0.12, { ...at(0.008, 0.349), ...clear })
        for (const h of [0.492, 0.757, 0.978]) belt(h, 0.36, 0.728, { ...spine, ...ivory })
        part(0.311, 0.374, 0.035, 0.285, { ...at(0.114, 0.138), ...metal, yaw: 0.76 })
      }
      return
    }
    case 'HCA': {
      const main = at(-0.208, -0.121)
      part(0, 1, 0.414, 0.483, { ...main, ...lattice, cap: s.clinic })
      part(0, 0.748, 0.367, 0.287, { ...at(0.168, -0.206), ...ivory, cap: s.vent })
      part(0, 0.317, 0.423, 0.289, { ...at(-0.231, 0.27), ...clear, round: true })
      const park = at(0.23, 0.169)
      part(0, 0.411, 0.39, 0.344, { ...park, ...stone })
      part(0, 0.149, 0.076, 0.719, { ...at(0.007, 0.063), ...red })
      if (!simple) {
        for (const h of [0.11, 0.21, 0.31, 0.407]) belt(h, 0.423, 0.375, { ...park, ...ivory })
        part(0, 0.989, 0.053, 0.501, { ...at(-0.318, -0.121), ...clear })
        part(0.144, 0.166, 0.379, 0.092, { ...at(0.041, 0.387), ...red })
      }
      return
    }
    case 'GD': {
      const hall = at(0, -0.047)
      part(0, 1, 0.194, 0.628, { ...hall, ...clear, cap: s.edge })
      for (const n of signs) {
        const f = { ...at(n * 0.257, -0.081), yaw: -0.131 * n }
        part(0, 0.882, 0.293, 0.605, { ...f, ...lattice, cap: s.garden })
        part(0, 0.065, 0.26, 0.169, { ...at(n * 0.284, 0.346), ...planted, round: true })
        if (!simple) {
          for (const h of [0.293, 0.585]) belt(h, 0.313, 0.629, { ...f, ...rail })
          part(0, 0.416, 0.04, 0.056, { ...at(n * 0.113, 0.275), ...ivory })
        }
      }
      part(0.384, 0.419, 0.27, 0.073, { ...at(0, 0.275, 2), ...ivory })
      if (!simple)
        for (const h of [0.328, 0.647, 0.974]) belt(h, 0.217, 0.647, { ...hall, ...rail })
      return
    }
    case 'ICE': {
      part(0, 1, 0.443, 0.272, { ...at(0.064, -0.31), ...glass, cap: s.edge })
      part(0, 0.429, 0.719, 0.305, { ...at(0, -0.036), ...ivory })
      part(0, 0.084, 0.91, 0.703, { ...at(0, 0.073), ...ivory })
      if (simple) part(0.084, 0.44, 0.704, 0.238, { ...at(0, 0.209), ...lattice })
      else {
        for (let i = 0; i < 6; i++) {
          const leg = { ...at(0.132 * (i - 2.5), 0.291), round: true }
          part(0.084, 0.427, 0.079, 0.079, { ...leg, ...ivory })
          part(0.385, 0.43, 0.094, 0.094, { ...leg, ...sand })
        }
        part(0.085, 0.404, 0.681, 0.06, { ...at(0, 0.132), ...stone })
      }
      part(0.427, 0.48, 0.861, 0.482, { ...at(0, 0.115), ...ivory })
      part(0.48, 0.616, 0.838, 0.439, { ...at(0, 0.115), ...sand, profile: taper(0.036, 0.928) })
      return
    }
    case 'MRSH': {
      const center = at(0, -0.055)
      part(0, 0.157, 0.822, 0.678, { ...center, ...stone })
      part(0.157, 0.932, 0.675, 0.559, { ...center, ...lattice })
      part(0.932, 1, 0.683, 0.564, { ...center, ...stone, cap: s.vent })
      for (const n of signs) {
        part(0, 1, 0.071, 0.591, { panel: 'sidePier', ...at(n * 0.324, -0.055), ...amber })
        if (!simple) {
          part(0.182, 0.919, 0.026, 0.57, { ...at(n * 0.139, -0.055), ...stone })
          part(0.02, 0.156, 0.173, 0.109, { ...at(n * 0.281, 0.318), ...lattice })
        }
      }
      part(0.121, 0.156, 0.605, 0.211, { ...at(0, 0.313), ...amber })
      if (!simple) {
        part(0, 0.12, 0.411, 0.061, { ...at(0, 0.291), ...clear })
        for (const h of [0.187, 0.882]) belt(h, 0.679, 0.572, { ...center, ...rail })
      }
      return
    }
    case 'DUK': {
      const pad = at(0.024, 0.017),
        core = at(-0.09, -0.09)
      part(0, 0.187, 0.809, 0.679, { ...pad, ...stone, cap: s.garden })
      if (!simple)
        for (let i = 1; i <= 7; i++)
          belt(0.026 * i, 0.815 + 0.009 * i, 0.691 + 0.006 * i, { ...pad, ...ivory })
      part(0.187, 0.93, 0.438, 0.402, { ...core, ...glass })
      part(0.929, 1, 0.438, 0.402, { ...core, ...blue, profile: taper(0.91, 0.388) })
      part(0.187, 0.88, 0.108, 0.314, { ...at(0.169, -0.057), ...lattice })
      part(0.886, 0.943, 0.044, 0.487, { ...at(0.028, -0.109), yaw: -0.516, ...ivory })
      if (!simple) {
        part(0.191, 0.93, 0.037, 0.428, { ...at(-0.257, -0.088), ...ivory })
        belt(0.883, 0.447, 0.416, { ...core, ...rail })
      }
      return
    }
    case 'PBR': {
      part(0, 1, 0.374, 0.374, { ...lattice, cap: s.garden })
      for (const n of signs) {
        part(0, 0.933, 0.274, 0.34, { ...at(n * 0.303, -n * 0.045), ...stone })
        part(0, 0.862, 0.353, 0.256, { ...at(n * 0.056, n * 0.305), ...glass })
      }
      if (!simple)
        for (let i = 0; i < 4; i++) {
          const x = i % 2 === 0 ? -0.302 : 0.302,
            z = i < 2 ? -0.302 : 0.302
          const a = at(x, z),
            h = i % 3 === 0 ? 0.219 : 0.041
          for (const b of [h, h + 0.418]) {
            part(b, b + 0.19, 0.265, 0.265, { ...a, ...lattice })
            if (b > 0.41) part(b + 0.19, b + 0.211, 0.29, 0.29, { ...a, ...planted })
          }
        }
      return
    }
    case 'WM': {
      part(0, 1, 0.349, 0.618, { ...at(-0.251, -0.039), ...glass, cap: s.garden })
      part(0, 0.817, 0.365, 0.247, { ...at(0.099, -0.214), ...stone })
      const count = simple ? 4 : 7
      for (let i = 0; i < count; i++) {
        const u = i / (count - 1),
          h = 0.845 - 0.717 * u
        const step = at(-0.045 + 0.441 * u, 0.088 + 0.117 * u)
        part(0, h, simple ? 0.136 : 0.088, 0.438, { ...step, ...sand })
        if (!simple) part(h, h + 0.027, 0.092, 0.452, { ...step, ...planted })
      }
      return
    }
    case 'BNS': {
      const center = at(0, -0.03)
      part(0, 0.186, 0.832, 0.681, { ...center, ...red, cap: s.edge })
      part(0.186, 1, 0.361, 0.458, { ...center, ...red, cap: s.vent })
      part(0.186, 0.998, 0.085, 0.484, { ...center, ...glass })
      for (const n of signs) {
        part(0.186, 0.906, 0.159, 0.37, { ...at(n * 0.237, -0.033), ...red })
        if (!simple) {
          part(0.188, 0.862, 0.091, 0.284, { ...at(n * 0.327, -0.026), ...red })
          part(0.189, 0.793, 0.061, 0.185, { ...at(n * 0.396, -0.016), ...lattice })
          part(0.188, 0.924, 0.03, 0.427, { ...at(n * 0.202, -0.037), ...amber })
        }
      }
      if (!simple)
        for (const h of [0.31, 0.49, 0.67, 0.85]) belt(h, 0.366, 0.462, { ...center, ...rail })
      return
    }
    case 'SNDK': {
      const p = at(0, -0.103)
      part(0, 0.711, 0.828, 0.521, { ...p, ...ivory, cap: s.solar })
      part(0.711, 0.932, 0.691, 0.432, { ...p, ...lattice })
      const n = simple ? 2 : 5
      for (let i = 0; i < n; i++) {
        const c = at((i / (n - 1) - 0.5) * 0.608, -0.083)
        part(0.932, 1, simple ? 0.279 : 0.084, 0.348, { ...c, ...amber })
        if (!simple)
          part(0, 0.419, 0.118, 0.237, {
            ...at(c.x, 0.268),
            ...blue,
            ...(i === 2 ? { cap: s.chip } : {}),
          })
      }
      if (simple) part(0, 0.419, 0.695, 0.216, { ...at(0, 0.271), ...blue })
      else {
        belt(0.598, 0.84, 0.542, { ...p, ...red })
        part(0.47, 0.549, 0.728, 0.043, { ...at(0.022, 0.157), ...lattice })
      }
      return
    }
    case 'HWM': {
      const pin = { round: true, ...at(0.005, -0.043) }
      part(0, 1, 0.349, 0.339, { ...pin, ...metal, cap: s.edge })
      for (const n of signs) {
        const blade = { ...at(0.201 * n, -0.146 * n), yaw: 0.633, round: true }
        part(0, 0.844, 0.575, 0.217, { ...blade, ...glass, profile: taper(0.618, 0.972) })
        part(0, 0.705, 0.361, 0.123, {
          ...at(0.237 * n, -0.028 * n),
          round: true,
          yaw: 0.317,
          ...metal,
        })
        if (!simple) {
          part(0.844, 0.872, 0.356, 0.216, { ...blade, ...ivory })
          part(0, 0.038, 0.416, 0.113, {
            ...at(0.14 * n, 0.332 * n),
            ...pool,
            yaw: -0.285,
            round: true,
          })
        }
      }
      if (!simple) for (const h of [0.327, 0.679, 0.968]) belt(h, 0.372, 0.362, { ...pin, ...rail })
      return
    }

    case 'MMM': {
      const middle = at(0, -0.204)
      part(0, 1, 0.391, 0.236, { ...middle, ...lattice, cap: s.garden })
      for (const n of signs) {
        const outer = { ...at(n * 0.274, 0.021), yaw: n * 0.287 }
        part(0, 0.735, 0.231, 0.561, { ...outer, ...glass, cap: s.edge })
        part(0.314, 0.492, 0.103, 0.057, { ...at(0.234 * n, 0.239), ...red })
        if (!simple) {
          for (const h of [0.156, 0.293, 0.564, 0.693])
            belt(h, 0.239, 0.573, { ...outer, ...ivory })
          part(0, 0.142, 0.226, 0.139, { ...at(0.175 * n, 0.374), ...clear })
        }
      }
      part(0.29, 0.413, 0.459, 0.075, { ...at(0, 0.217, 2), ...red })
      return
    }
    case 'MPC': {
      part(0, 1, 0.281, 0.841, { ...glass, cap: s.edge })
      for (const n of signs) {
        const wing = at(0.36 * n, 0)
        part(0, n === 1 ? 0.645 : 0.611, 0.187, 0.761, { ...wing, ...lattice, cap: s.garden })
        if (!simple) belt(0.437, 0.206, 0.778, { ...wing, ...rail })
        const count = simple ? 1 : n === 1 ? 2 : 3
        for (let i = 0; i < count; i++) {
          const z = count === 1 ? 0 : (i / (count - 1) - 0.5) * (count === 3 ? 0.559 : 0.405)
          part(0.304, 0.365, 0.168, 0.066, { ...at(0.199 * n, z, 2), ...ivory })
        }
      }
      if (!simple)
        for (const x of [-0.334, 0.334])
          part(0, 0.075, 0.202, 0.059, { ...at(x, 0.433), ...planted })
      return
    }
    case 'VLO': {
      const tower = { ...at(0.037, -0.124), round: true }
      part(0, 0.87, 0.236, 0.236, { ...tower, ...metal })
      part(0.87, 1, 0.232, 0.232, { ...tower, ...sand, profile: taper(0.419) })
      part(0, 0.602, 0.116, 0.116, { ...at(-0.199, -0.361), ...stone, round: true })
      for (const n of signs) {
        const tank = { ...at(0.276 * n, n === 1 ? -0.243 : 0.106), round: true }
        part(0, 0.327, 0.323, 0.323, { ...tank, ...ivory, cap: s.edge })
        if (!simple) {
          belt(0.112, 0.337, 0.337, { ...tank, ...blue })
          part(0, 0.192, 0.184, 0.184, {
            ...at(0.351 * n, n === 1 ? 0.077 : -0.207),
            ...metal,
            round: true,
          })
        }
      }
      part(0, 0.023, 0.716, 0.119, { ...at(0.043, 0.361), ...pool, round: true })
      if (!simple) {
        for (let i = 1; i <= 5; i++) belt(0.161 * i, 0.255, 0.255, { ...tower, ...red })
        part(0.48, 0.51, 0.392, 0.046, { ...at(-0.098, -0.275), yaw: -0.796, ...amber })
      }
      return
    }
    case 'UPS': {
      part(0, 0.308, 0.581, 0.487, { ...at(0, -0.087), ...sand, cap: s.solar })
      for (const n of signs) {
        const dock = { ...at(n * 0.19, 0.039), yaw: n * 0.245 }
        part(0, 0.231, 0.151, 0.803, { ...dock, ...sand })
        if (!simple)
          for (let i = 0; i < 4; i++)
            part(0, 0.135, 0.094, 0.077, {
              ...at(n * (0.272 + 0.04 * i), -0.188 + i * 0.149),
              yaw: n * 0.245,
              ...amber,
            })
      }
      const stem = at(0, -0.258)
      part(0.308, 0.815, 0.237, 0.198, { ...stem, ...ivory, profile: taper(0.51) })
      part(0.815, 0.912, 0.359, 0.325, { ...stem, ...glass, profile: flare(0.423) })
      part(0.912, 1, 0.361, 0.32, { ...stem, ...amber, profile: taper(0.733) })
      if (!simple) part(0, 0.04, 0.202, 0.294, { ...at(0, 0.312), ...stone })
      return
    }
    case 'CM': {
      for (const n of signs) {
        const side = at(n * 0.279, -0.057 * n),
          top = n === 1 ? 0.934 : 1
        if (simple) part(0, top, 0.266, 0.562, { ...side, ...glass })
        else
          for (let i = 0; i < 6; i++) {
            const profile = i % 2 ? taper(0.671, 0.87) : flare(0.671, 0.87)
            part((top * i) / 6, (top * (i + 1)) / 6, 0.316, 0.594, {
              ...side,
              ...glass,
              profile,
              ...(i === 5 ? { cap: s.edge } : {}),
            })
          }
      }
      part(0.124, 0.171, 0.369, 0.402, { ...at(0, 0.043), ...planted })
      if (!simple) {
        part(0.107, 0.124, 0.369, 0.414, { ...at(0, 0.042), ...metal })
        for (const n of signs) part(0, 0.037, 0.026, 0.928, { ...at(0.063 * n, 0), ...rail })
      }
      return
    }
    case 'BN': {
      const peak = { ...at(0.051, -0.124), yaw: -0.168 }
      part(0, 0.916, 0.466, 0.429, { ...peak, ...glass })
      for (const n of signs)
        part(0, 0.916, 0.286, 0.422, {
          ...at(peak.x + n * 0.227, peak.z + n * 0.039),
          yaw: peak.yaw,
          round: true,
          ...glass,
        })
      part(0.916, 1, 0.741, 0.41, {
        ...peak,
        wing: simple ? undefined : [2, peak.x, peak.z],
        ...clear,
        profile: taper(0.657, 0.813),
      })
      part(0, 0.171, 0.667, 0.195, { ...at(-0.043, 0.234), ...clear, cap: s.edge })
      if (!simple) {
        for (const n of signs)
          part(0, 0.156, 0.098, 0.219, { ...at(-0.043 + n * 0.314, 0.241), ...ivory })
        for (const h of [0.837, 0.875, 0.913]) belt(h, 0.639, 0.438, { ...peak, ...rail })
        part(0, 0.021, 0.602, 0.093, { ...at(-0.046, 0.392), ...pool })
      }
      return
    }
    case 'PSX': {
      for (const n of signs) {
        const side = { ...at(n * 0.232, 0.092 * n), yaw: -0.201 }
        const h = n === 1 ? 13 / 15 : 1
        part(0, h, 0.333, 0.539, { ...side, ...lattice, cap: s.vent })
        if (!simple)
          for (const i of [-1, 0, 1]) {
            const x = side.x - 0.052 + i * 0.105,
              z = side.z + 0.273 + i * 0.021
            part(0.111, h - 0.028, 0.027, 0.086, { ...at(x, z), ...ivory, yaw: 0.58 })
          }
      }
      part(0.469, 0.567, 0.312, 0.136, { ...at(0, 0.013, 2), ...clear, yaw: -0.384 })
      part(0, 0.223, 0.342, 0.193, { ...at(-0.231, 0.33), ...stone, cap: s.garden })
      if (!simple)
        for (const h of [0.055, 0.109, 0.163, 0.218])
          belt(h, 0.355, 0.205, { ...at(-0.231, 0.33), ...metal })
      return
    }
    case 'MSI': {
      const body = at(0, -0.033)
      part(0, 0.183, 0.786, 0.613, { ...body, ...stone, cap: s.garden })
      part(0.183, 0.73, 0.561, 0.406, { ...body, ...glass })
      part(0.73, 0.837, 0.337, 0.237, { ...body, ...lattice })
      part(0.837, 0.89, 0.331, 0.226, { ...body, ...metal, profile: taper(0.589) })
      for (const n of signs) {
        const mast = at(n * 0.071, -0.033)
        part(0.89, n === 1 ? 1 : 0.979, 0.033, 0.033, { ...mast, ...rail, round: true })
        if (!simple) part(0.953, 0.973, 0.049, 0.04, { ...mast, ...red })
      }
      if (!simple)
        for (let i = 0; i < 6; i++) belt(0.432 + 0.051 * i, 0.581, 0.419, { ...body, ...ivory })
      return
    }
    case 'BNY': {
      for (const n of signs) {
        const a = at(0.304 * n, 0)
        part(0, 0.907, 0.219, 0.726, { ...a, ...lattice })
        part(0, n === 1 ? 0.804 : 1, 0.39, 0.186, {
          panel: 'frontFrame',
          ...at(0, n * 0.276),
          ...stone,
        })
        if (!simple) {
          for (const h of [0.214, 0.513, 0.878]) belt(h, 0.237, 0.745, { ...a, ...amber })
          part(0, 0.961, 0.094, 0.151, { ...at(0.309 * n, -0.288), ...metal })
        }
      }
      part(0, 0.713, 0.391, 0.371, { ...clear })
      part(0.713, 0.871, 0.388, 0.365, { ...clear, profile: taper(0.683, 0.085) })
      if (!simple) {
        part(0, 0.221, 0.238, 0.074, { ...at(0, 0.374), ...glass })
        part(0.197, 0.248, 0.355, 0.165, { ...at(0, 0.373), ...amber })
      }
      return
    }
    case 'AMT': {
      const base = at(0, -0.043)
      part(0, 0.335, 0.664, 0.53, { ...base, ...lattice, cap: s.vent })
      part(0.335, 0.623, 0.386, 0.304, { ...base, ...stone, profile: taper(0.34) })
      part(0.623, 0.941, 0.136, 0.104, { ...base, ...metal, profile: taper(0.453) })
      part(0.941, 1, 0.044, 0.044, { ...base, ...red })
      if (!simple) {
        for (let i = 0; i < 3; i++) {
          const theta = (i * 2 * Math.PI) / 3
          part(0.748, 0.884, 0.092, 0.091, {
            ...at(0.074 * Math.sin(theta), base.z + 0.074 * Math.cos(theta)),
            yaw: theta,
            ...ivory,
          })
        }
        for (const h of [0.731, 0.896]) belt(h, 0.234, 0.225, { ...base, ...rail, round: true })
        part(0, 0.117, 0.537, 0.156, { ...at(-0.031, 0.319), ...clear })
      }
      return
    }
    case 'MRNA': {
      for (const n of [-1, 0, 1]) {
        const depth = 0.184 * n
        const slot = at(0.24 * n, depth)
        const h = n === -1 ? 1 : n === 0 ? 0.747 : 0.569
        part(0, h, 0.225, 0.457, { ...slot, ...ivory, cap: s.clinic })
        part(0, h * 0.885, 0.197, 0.133, { ...at(0.24 * n, depth + 0.181), ...glass })
        if (!simple)
          for (const z of [0.27, 0.58, 0.812]) belt(z * h, 0.235, 0.464, { ...slot, ...blue })
      }
      if (!simple)
        part(0.143, 0.225, 0.829, 0.095, { ...at(0.006, 0.118, 2), yaw: -0.636, ...clear })
      return
    }
    default:
      plan satisfies never
  }
}
