import type { OrchardStudiesPlan } from './secondSites'
import type { SiteParts } from './siteParts'
export function orchardShape(plan: OrchardStudiesPlan, model: SiteParts) {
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
    case '2423.HK': {
      const room = (x: number, z: number, w: number, d: number, h: number) => {
        const wing = at(x, z)
        part(0, h, w, d, { ...wing, ...glass })
        belt(h - 0.07, w + 0.014, d + 0.015, { ...wing, ...ivory })
        if (!simple) part(h - 0.036, h, w + 0.01, d + 0.008, { ...wing, ...metal })
      }
      room(-0.153, -0.259, 0.459, 0.272, 1)
      room(0.222, -0.138, 0.285, 0.49, 0.756)
      room(-0.275, 0.079, 0.215, 0.391, 0.431)
      room(0.209, 0.227, 0.312, 0.217, 0.573)
      part(0, 0.207, 0.221, 0.088, { ...at(-0.257, 0.316, 2), ...ivory })
      part(0, 0.207, 0.243, 0.088, { ...at(0.191, 0.316, 2), ...ivory })
      if (!simple) {
        part(0.207, 0.243, 0.364, 0.107, { ...at(-0.047, 0.316, 2), ...sand })
        part(0, 0.046, 0.252, 0.305, { ...at(-0.044, 0.035), ...planted })
      }
      return
    }
    case '0788.HK': {
      const mast = at(-0.049, -0.017, 2)
      part(0, 0.237, 0.477, 0.384, { ...at(0.112, 0.062), ...lattice, cap: s.vent })
      part(0, 0.931, 0.246, 0.246, { ...mast, ...metal, round: true, profile: taper(0.267) })
      for (const y of [0.631, 0.79]) {
        part(y, y + 0.054, 0.315, 0.315, { ...mast, ...blue, round: true, profile: flare(0.58) })
        if (!simple)
          part(y + 0.054, y + 0.069, 0.336, 0.336, { ...mast, ...light, round: true, ring: true })
      }
      part(0.92, 1, 0.057, 0.057, { ...mast, ...rail, round: true })
      if (!simple)
        for (let i = 0; i < 3; i++) {
          const yaw = (2 * Math.PI * i) / 3
          const antenna = at(mast.x + Math.sin(yaw) * 0.101, mast.z + Math.cos(yaw) * 0.101, 3)
          part(0.861, 0.952, 0.089, 0.051, { ...antenna, ...ivory, yaw })
          part(0.912, 0.937, 0.031, 0.132, {
            ...at((mast.x + antenna.x) / 2, (mast.z + antenna.z) / 2, 2),
            ...stone,
            yaw,
          })
        }
      return
    }
    case '0762.HK': {
      for (const n of signs)
        for (let i = -1; i < 2; i++) {
          const slot = at(0.187 * n, i * 0.251),
            h = 0.796 + 0.102 * (1 - i)
          part(0, h, 0.226, 0.214, { ...slot, ...stone })
          if (!simple) {
            if (i !== 1)
              part(0.082, h - 0.053, 0.041, 0.174, { ...at(0.302 * n, i * 0.251), ...lattice })
            if (i === 1)
              for (const y of [0.163, 0.302, 0.441, 0.58])
                part(y, y + 0.027, 0.126, 0.031, { ...at(0.192 * n, 0.366, 2), ...pool })
          }
        }
      return
    }
    case '1801.HK': {
      for (const d of signs) {
        const unit = at(0.203 * d, -0.178)
        part(0, d === 1 ? 0.837 : 1, 0.361, 0.379, { ...unit, ...lattice, cap: s.vent })
        for (const y of [0.213, 0.424, 0.635]) belt(y, 0.379, 0.391, { ...unit, ...ivory })
        if (!simple) part(0.052, 0.791, 0.061, 0.041, { ...at(0.203 * d, 0.024, 2), ...rail })
      }
      part(0, 0.276, 0.356, 0.302, { ...at(-0.202, 0.206), ...stone, cap: s.solid })
      part(0, 0.403, 0.354, 0.323, { ...at(0.199, 0.223), ...ivory, cap: s.clinic })
      part(0.403, 0.457, 0.262, 0.161, { ...at(0.2, 0.223), ...clear, profile: taper(0.7, 0.102) })
      if (!simple) part(0.53, 0.622, 0.145, 0.187, { ...at(0, -0.207, 2), ...glass })
      return
    }
    case '6936.HK': {
      for (const z of signs) {
        const hall = at(0, 0.289 * z)
        part(0, 0.239, 0.863, 0.228, { ...hall, ...lattice, cap: s.vent })
        if (!simple)
          for (const x of [-0.312, -0.129, 0.129, 0.312])
            part(0.026, 0.162, 0.099, 0.043, { ...at(x, 0.401 * z, 2), ...red })
      }
      part(0, 0.348, 0.203, 0.61, { ...at(0), ...glass })
      part(0.348, 0.424, 0.261, 0.554, { ...at(0), ...ivory, profile: taper(0.604) })
      part(0.424, 1, 0.148, 0.178, { ...at(0), ...glass, cap: s.solid })
      for (const y of [0.524, 0.754, 0.956]) belt(y, 0.179, 0.198, { ...at(0), ...red })
      return
    }
    case '0175.HK': {
      const track = { ...at(0, 0.125), round: true, ring: true } as const
      part(0, 0.072, 0.853, 0.557, { ...track, ...stone })
      const tower = at(-0.142, -0.217)
      part(0, 0.733, 0.225, 0.212, { ...tower, ...ivory })
      part(0.733, 0.935, 0.353, 0.307, {
        ...at(-0.142, -0.186),
        ...glass,
        profile: flare(0.796, 0.487),
      })
      part(0.935, 1, 0.383, 0.344, { ...at(-0.142, -0.186), ...blue })
      part(0, 0.314, 0.294, 0.235, { ...at(0.198, -0.225), ...lattice, cap: s.vent })
      if (!simple)
        for (let i = 0; i < 10; i++) {
          const a = (i * Math.PI) / 5
          part(0.072, 0.081, 0.097, 0.019, {
            ...at(0.361 * Math.sin(a), 0.125 + 0.236 * Math.cos(a), 2),
            ...ivory,
            yaw: Math.atan2(0.236 * Math.sin(a), 0.361 * Math.cos(a)),
          })
        }
      return
    }
    case '1347.HK': {
      part(0, 0.46, 0.731, 0.67, { ...lattice })
      part(0.46, 0.67, 0.62, 0.593, { ...ivory })
      part(0.67, 0.942, 0.344, 0.344, { ...stone, round: true })
      part(0.942, 0.987, 0.647, 0.647, { ...blue, round: true })
      part(0.987, 1, 0.069, 0.057, { ...at(0.012, 0.296, 2), ...amber })
      if (!simple) {
        for (const x of [-0.168, -0.056, 0.056, 0.168]) {
          part(0.981, 0.994, 0.009, 0.514, { ...at(x, 0, 1), ...pool })
          part(0.981, 0.994, 0.513, 0.01, { ...at(0, x, 1), ...pool })
        }
        for (const x of signs) part(0.115, 0.632, 0.168, 0.284, { ...at(0.341 * x), ...metal })
      }
      return
    }
    case '2384.HK': {
      part(0, 1, 0.664, 0.415, { ...at(0, -0.092), ...stone, cap: s.solid })
      part(0.123, 0.946, 0.631, 0.124, { ...at(0, 0.107), ...glass })
      for (let i = -3; i < 4; i++) {
        if (simple && i % 2 === 0) continue
        const h = 0.923 - 0.085 * Math.abs(i)
        part(0.053, h, 0.04, 0.303, { ...at(i * 0.092, 0.233, 2), ...ivory })
        if (!simple) part(0.081, h - 0.022, 0.042, 0.032, { ...at(i * 0.092, 0.389, 3), ...rail })
      }
      return
    }
    case '0625.HK': {
      for (let i = 0; i < 4; i++) {
        const floor = at(-0.125, i % 2 ? 0.026 : -0.068, 1 + i * 0.1),
          low = i * 0.207
        part(low, low + 0.207, 0.483, 0.562, { ...floor, ...glass })
        if (!simple)
          part(low + 0.169, low + 0.207, 0.522, 0.611, { ...floor, ...(i % 2 ? ivory : sand) })
      }
      const roll = at(0.246, -0.114)
      part(0, 1, 0.287, 0.287, { ...roll, ...sand, round: true, ring: true })
      for (const y of [0.137, 0.405, 0.819])
        belt(y, 0.312, 0.312, { ...roll, ...ivory, round: true, ring: true })
      part(simple ? 0 : 0.058, 0.119, 0.719, 0.168, { ...at(-0.012, 0.326, 2), ...stone })
      if (!simple)
        for (let i = -2; i <= 2; i++)
          part(0, 0.071, 0.089, 0.138, { ...at(0.144 * i, 0.381, 2), ...metal })
      return
    }
    case '6810.HK': {
      const frame = { skin: s.enamel, color: { r: 0.992, g: 0.276, b: 0.057 } }
      part(0, 0.248, 0.759, 0.675, { ...clear })
      part(0.248, 0.296, 0.814, 0.723, { ...frame })
      part(0.296, 0.838, 0.197, 0.193, { ...at(0.036, 0), ...metal })
      for (const n of signs) {
        const h = n === 1 ? 1 : 0.861,
          z = n * 0.139,
          w = n === 1 ? 0.618 : 0.462
        part(0.433, h, w, 0.136, { ...at(0, z), ...frame })
        if (!simple) {
          part(0.483, h - 0.05, w - 0.075, 0.026, { ...at(0, z * 1.476), ...lattice })
          part(0.455, 0.463, 0.078, 0.03, { ...at(0, z * 1.471), ...ivory })
        }
      }
      if (!simple)
        for (const d of signs) {
          part(0, 0.248, 0.061, 0.072, { ...at(0.317 * d, 0.299, 2), ...metal })
          part(0.058, 0.171, 0.131, 0.105, { ...at(0.181 * d, 0.321, 2), ...stone })
        }
      return
    }

    case '9987.HK': {
      const lab = at(0.039, -0.155)
      part(0, 0.534, 0.682, 0.437, { ...lab, ...lattice, cap: s.vent })
      const room = at(-0.214, 0.172, 2)
      part(0, 0.366, 0.403, 0.403, { ...room, ...glass, round: true })
      part(0.366, 0.391, 0.436, 0.436, { ...room, ...red, round: true })
      for (const n of signs) {
        const hood = at(0.162 * n + 0.026, -0.192)
        const h = n > 0 ? 1 : 0.867
        part(0.534, h, 0.146, 0.146, { ...hood, ...metal, round: true })
        belt(h - 0.06, 0.175, 0.175, { ...hood, ...rail, round: true })
        if (!simple) {
          part(0.532, 0.6, 0.199, 0.199, { ...hood, ...metal, round: true, profile: taper(0.69) })
          part(h - 0.017, h, 0.153, 0.153, { ...hood, ...stone, round: true })
        }
        if (!simple || n === -1)
          part(0, 0.125, 0.089, 0.374, { ...at(0.216 + 0.09 * n, 0.219, 2), ...ivory })
      }
      return
    }
    case '1698.HK': {
      part(0, simple ? 1 : 0.951, 0.671, 0.411, { ...at(0, -0.117), ...lattice })
      const colors = [blue, pool, planted, red, amber],
        levels = [0.411, 0.663, 0.373, 0.814, 0.536]
      for (let i = 0; i < 5; i++) {
        const bar = at(0.128 * (i - 2), 0.168, 2)
        part(0.043, levels[i], 0.085, 0.218, { ...bar, ...colors[i] })
        belt(0.18, 0.091, 0.231, { ...bar, ...ivory })
      }
      if (!simple) {
        part(0.951, 0.974, 0.394, 0.394, { ...at(0, -0.117, 2), ...stone, round: true })
        part(0.974, 0.988, 0.186, 0.186, { ...at(0, -0.117, 3), ...red, round: true })
        part(0.988, 1, 0.057, 0.057, { ...at(0, -0.117, 4), ...ivory, round: true })
      }
      return
    }
    case '6031.HK': {
      part(0, 0.408, 0.512, 0.71, { ...at(-0.152, 0.009), ...glass, cap: s.vent })
      const mast = at(0.195, -0.059),
        stem = at(0.201, 0.122)
      part(0, 0.264, 0.233, 0.364, { ...mast, ...stone })
      part(0.264, 1, 0.109, 0.134, { ...mast, ...red })
      part(0.814, 0.914, 0.133, 0.278, { ...at(0.195, 0.047, 2), ...red })
      part(0.157, 0.871, 0.068, 0.068, { ...stem, ...metal, round: true })
      part(0.066, 0.176, 0.193, 0.193, { ...stem, ...stone, round: true, profile: flare(0.634) })
      if (!simple) {
        for (const n of signs) {
          part(0.024, 0.107, 0.081, 0.541, { ...at(0.204 + n * 0.136, 0.039), ...stone })
          part(0.126, 0.242, 0.089, 0.239, { ...at(0.213 + n * 0.12, -0.139), ...red })
        }
        for (const y of [0.291, 0.436, 0.581, 0.726])
          part(y, y + 0.043, 0.12, 0.18, { ...at(0.195, 0.045, 2), ...rail })
      }
      return
    }
    case '3606.HK': {
      const plate = at(-0.086, -0.211)
      part(0, 0.491, 0.741, 0.354, { ...at(0, -0.169), ...stone, cap: s.vent })
      part(0.47, 1, 0.492, 0.107, { ...plate, ...glass, profile: taper(0.831) })
      part(0.973, 1, 0.435, 0.142, { ...plate, ...pool })
      part(0, 0.104, 0.398, 0.427, { ...at(0, 0.178), ...lattice })
      for (const n of signs)
        part(0.113, 0.217, 0.037, 0.444, { ...at(n * 0.25, 0.168, 2), ...blue })
      if (!simple)
        for (let i = 0; i < 5; i++)
          part(0.104, 0.162, 0.482, 0.049, {
            ...at(0, 0.037 + i * 0.078, 1.5),
            ...ivory,
            profile: taper(0.988, 0.636),
          })
      if (!simple)
        part(0.49, 0.681, 0.156, 0.167, { ...at(0.208, -0.177, 3), ...metal, round: true })
      return
    }
    case '1179.HK': {
      const heights = [0.793, 1, 0.687, 0.449, 0.608]
      for (let i = 0; i < 5; i++) {
        const yaw = ((0.5 + i * 2) * Math.PI) / 5,
          h = heights[i]
        const site = at(0.288 * Math.sin(yaw), -0.288 * Math.cos(yaw))
        part(0, h, 0.254, 0.197, { ...site, ...glass, yaw: -yaw, cap: s.edge })
        belt(h - 0.057, 0.268, 0.211, { ...site, ...ivory, yaw: -yaw })
      }
      part(0, 0.057, 0.408, 0.408, { ...planted, round: true })
      if (!simple)
        part(0.057, 0.068, 0.401, 0.051, { ...at(-0.147, 0.033, 2), ...ivory, yaw: 0.293 })
      return
    }
    case '0003.HK': {
      for (const n of signs) {
        const z = n * 0.094,
          tank = at(n * 0.209, z)
        const h = n === 1 ? 0.585 : 1,
          d = n === 1 ? 0.303 : 0.415
        part(0, h - 0.089, d, d, { ...tank, ...metal, round: true })
        part(h - 0.089, h, d, d, { ...tank, ...ivory, round: true, profile: taper(0.52) })
        for (const t of [0.228, 0.493, 0.777])
          belt(t * h, d + 0.016, d + 0.016, { ...tank, ...blue, round: true })
        if (!simple)
          for (const x of signs)
            part(0.024, h - 0.084, 0.042, 0.048, {
              ...at(tank.x + x * d * 0.376, z + d * 0.339, 2),
              ...stone,
            })
      }
      part(0.368, 0.411, 0.511, 0.061, { ...at(0, 0.209, 2), ...amber })
      part(0, 0.312, 0.559, 0.264, { ...at(-0.009, -0.251), ...glass, cap: s.solid })
      if (!simple)
        for (const n of signs)
          part(0.048, 0.411, 0.072, 0.081, { ...at(0.228 * n, 0.209, 2), ...amber, round: true })
      return
    }
    case '1988.HK': {
      for (const n of signs) {
        part(0, 1, 0.657, 0.143, { ...at(0, 0.267 * n), ...glass })
        part(0, 1, 0.157, 0.404, { ...at(0.249 * n), ...glass, cap: s.garden })
        if (!simple)
          for (const x of [-0.272, 0, 0.272])
            part(0, 1, 0.047, 0.084, { ...at(x, n * 0.337), ...ivory })
      }
      if (!simple) for (const n of signs) part(0, 1, 0.081, 0.071, { ...at(0.333 * n), ...ivory })
      if (!simple)
        for (const n of signs)
          for (const y of [0.314, 0.663]) belt(y, 0.639, 0.151, { ...at(0, 0.267 * n), ...planted })
      return
    }
    case '9973.HK': {
      for (let i = 0; i < 4; i++) {
        const h = 0.337 + i * 0.221,
          block = at(-0.302 + i * 0.201, i % 2 ? 0.032 : -0.023)
        part(0, simple ? h : h - 0.062, 0.179, 0.593, { ...block, ...(i % 2 ? glass : lattice) })
        if (!simple) {
          part(0.046, 0.194, 0.124, 0.087, { ...at(block.x, 0.295 + block.z, 2), ...glass })
          part(h - 0.062, h, 0.18, 0.621, {
            ...block,
            ...(i === 3 ? red : ivory),
            profile: taper(0.142, 0.998),
          })
          belt(h - 0.131, 0.183, 0.624, { ...block, ...rail })
        }
      }
      part(0.103, 0.156, 0.84, 0.091, { ...at(0, 0.343, 2), ...red })
      return
    }
    case '6886.HK': {
      const rear = at(0, -0.286)
      part(0, 1, 0.742, 0.154, { ...rear, ...glass, profile: taper(0.864, 0.97) })
      for (const n of signs) {
        const side = at(0.285 * n, 0.028)
        if (simple) part(0, 0.94, 0.177, 0.574, { ...side, ...glass, profile: taper(0.761, 0.639) })
        else {
          part(0, 0.678, 0.177, 0.574, { ...side, ...glass })
          part(0.678, 0.817, 0.169, 0.488, { ...at(0.285 * n, -0.008), ...glass })
          part(0.817, 0.94, 0.146, 0.395, {
            ...at(0.285 * n, -0.056),
            ...glass,
            profile: taper(0.937, 0.68),
          })
          part(0.087, 0.664, 0.059, 0.069, { ...at(0.28 * n, 0.32, 2), ...ivory })
          belt(0.676, 0.198, 0.588, { ...side, ...metal })
        }
      }
      part(0, 0.637, 0.405, 0.359, { ...at(0, -0.039), ...clear })
      part(0.637, 0.693, 0.438, 0.404, { ...at(0, -0.041), ...pool, profile: taper(0.76) })
      part(0.12, 0.194, 0.437, 0.205, { ...at(0, 0.202), ...rail })
      if (!simple)
        for (const x of [-0.087, 0, 0.087])
          part(0.688, 0.698, 0.018, 0.331, { ...at(x, -0.04, 2), ...metal })
      return
    }
    case '2057.HK': {
      part(0, 1, 0.682, 0.371, { ...at(0, -0.162), ...glass, cap: s.edge })
      for (const y of [0.205, 0.461, 0.717, 0.958])
        belt(y, 0.701, 0.396, { ...at(0, -0.162), ...blue })
      part(0, 0.336, 0.747, 0.363, { ...at(0, -0.159), ...blue })
      part(0, 0.249, 0.142, 0.286, { ...at(0, 0.132, 2), ...stone })
      for (const n of signs) {
        const yaw = -n * 0.439
        part(0.134, 0.25, 0.41, 0.131, { ...at(0.176 * n, 0.261, 2), ...metal, yaw })
        if (!simple) {
          for (const d of [0.114, 0.281])
            part(0.25, 0.349, 0.089, 0.116, { ...at(n * d, 0.177 + 0.473 * d, 2), ...amber, yaw })
          part(0, 0.149, 0.166, 0.211, { ...at(n * 0.312, 0.304, 2), ...lattice })
        }
      }
      if (!simple) part(0.248, 0.313, 0.092, 0.091, { ...at(0, 0.111, 3), ...sand })
      return
    }
    default:
      plan satisfies never
  }
}
