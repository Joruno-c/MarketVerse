import type { EstuaryStudiesPlan } from './estuarySites'
import type { SiteParts } from './siteParts'
export function estuaryShape(plan: EstuaryStudiesPlan, model: SiteParts) {
  const {
    part,
    simple,
    s,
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
    case '1071.HK': {
      for (const k of [0, 1, 2]) {
        const p = at(-0.095 + k * 0.107, -0.041 * k, 1 + 0.18 * k)
        part(0.323 * k, 0.354 + k * 0.323, 0.577, 0.409, { ...p, ...[stone, glass, ivory][k] })
        if (!simple) {
          belt(0.291 + 0.329 * k, 0.591, 0.427, { ...p, ...metal })
          part(0.072 + 0.334 * k, 0.187 + 0.334 * k, 0.279, 0.433, { ...p, ...lattice })
        }
      }
      for (const n of signs) {
        part(0.422 + n * 0.051, 0.473 + n * 0.051, 0.074, 0.324, {
          ...at(n * 0.137, 0.242, 1.49),
          ...(n > 0 ? red : blue),
        })
        if (!simple)
          part(0, 0.466 + n * 0.051, 0.069, 0.074, {
            ...at(n * 0.137, 0.373),
            ...(n > 0 ? red : blue),
            round: true,
          })
      }
      return
    }
    case '3228.HK': {
      const p = at(0, -0.041)
      part(0, 0.347, 0.507, 0.478, { ...p, ...lattice })
      if (simple) part(0.345, 0.581, 0.623, 0.593, { ...p, ...planted, ring: true })
      else
        for (const i of [0, 1, 2]) {
          const h = 0.345 + i * 0.092
          part(h, h + 0.052, 0.623, 0.593, { ...p, ...planted, ring: true })
        }
      // The drill is suspended over the bore. Keep both uprights and the
      // crossbeam even at a distance instead of resting on the hollow core.
      for (const n of signs) part(0.34, 0.883, 0.042, 0.054, { ...at(0.221 * n, -0.154), ...metal })
      part(0.81, 0.889, 0.509, 0.174, { ...at(0, -0.098), ...lattice })
      part(0.493, 1, 0.125, 0.128, { ...p, ...metal, round: true, profile: flare(0.264) })
      if (!simple)
        for (const n of signs) {
          part(0.563, 0.594, 0.049, 0.199, { ...at(n * 0.209, -0.028), ...amber })
          part(0.565, 0.596, 0.116, 0.041, { ...at(n * 0.25, 0.083), ...amber })
        }
      return
    }
    case '9927.HK': {
      part(0, 1, 0.671, 0.217, { ...at(0, -0.223), ...glass, cap: s.vent })
      part(0, 0.286, 0.291, 0.527, {
        ...at(0, 0.091),
        ...metal,
        round: true,
        profile: taper(0.668),
      })
      for (const n of signs) {
        part(0, 0.669, 0.099, 0.143, { ...at(0.327 * n, 0.113), ...amber, profile: taper(0.687) })
        part(0.574, 0.676, 0.228, 0.117, { ...at(n * 0.241, 0.101), ...amber, yaw: n * 0.209 })
        if (!simple) {
          part(0.413, 0.587, 0.053, 0.059, {
            ...at(n * 0.153, 0.124),
            ...stone,
            profile: flare(0.426),
          })
          part(0.048, 0.185, 0.168, 0.181, { ...at(n * 0.327, 0.113), ...stone, round: true })
          part(0.182, 0.357, 0.068, 0.623, { ...at(n * 0.311, 0.074, 0.72), ...clear })
        }
      }
      if (!simple)
        part(0.274, 0.378, 0.179, 0.217, { ...at(0, 0.081), ...lattice, profile: taper(0.731) })
      return
    }
    case '1800.HK': {
      const p = at(-0.053, -0.12)
      part(0, 1, 0.451, 0.402, { ...p, ...glass, profile: taper(0.743, 0.689) })
      part(0, 0.059, 0.738, 0.519, { ...at(0, 0.136, 0.42), ...pool })
      for (const n of signs)
        for (const k of simple ? [1] : [0, 1, 2]) {
          const q = at(n * (0.154 + 0.097 * k), 0.214 - 0.039 * k * k)
          part(0, 0.384, 0.106, 0.109, { ...q, ...metal, round: true })
          if (!simple) part(0.349, 0.406, 0.115, 0.117, { ...q, ...stone, round: true, ring: true })
        }
      part(0.097, 0.168, 0.153, 0.442, { ...at(0, 0.175), ...ivory })
      return
    }
    case '1508.HK': {
      part(0, 1, 0.513, 0.37, { ...at(0, -0.119), ...glass })
      for (const n of signs) {
        const q = at(0.128 * n, 0.193 + 0.06 * n, 1.19 + 0.168 * n),
          h = 0.79 - 0.139 * n
        part(0, h * 0.631, 0.417, 0.12, {
          ...q,
          ...(n < 0 ? amber : metal),
          profile: flare(0.155, 0.988),
        })
        part(h * 0.625, h, 0.417, 0.12, { ...q, ...(n < 0 ? amber : metal) })
        if (!simple) {
          for (const k of signs)
            part(h * 0.409, h * 0.964, 0.032, 0.133, {
              ...at(0.128 * n + k * 0.089, 0.193 + 0.06 * n, 1.27 + 0.168 * n),
              ...ivory,
            })
          part(0.103, 0.929, 0.063, 0.179, { ...at(n * 0.203, 0.023), ...lattice })
        }
      }
      return
    }
    case '1157.HK': {
      const p = at(-0.139, -0.094)
      part(0.183, 0.676, 0.277, 0.34, { ...p, ...lattice })
      part(0.385, 1, 0.137, 0.159, { ...at(0.042, -0.103), ...planted, profile: taper(0.672) })
      part(0.91, 1, 0.348, 0.099, { ...at(0.167, -0.006, 1.44), ...planted, yaw: -0.681 })
      part(0.286, 0.941, 0.094, 0.101, { ...at(0.28, 0.081), ...amber })
      for (const n of signs)
        part(0, 0.194, 0.109, 0.532, { ...at(-0.09 + n * 0.159, -0.006), ...stone, round: true })
      if (!simple) {
        part(0.146, 0.324, 0.207, 0.193, { ...at(0.272, 0.141), ...metal, profile: flare(0.438) })
        part(0.161, 0.231, 0.205, 0.108, { ...at(0.272, 0.275), ...stone })
        part(0.607, 0.687, 0.308, 0.367, { ...p, ...planted })
      }
      return
    }
    case '6181.HK': {
      const p = at(0, 0.062)
      part(0, 0.332, 0.685, 0.441, { ...p, ...red })
      part(0.301, 0.384, 0.706, 0.462, { ...p, ...amber, ring: true })
      part(0.301, 1, 0.679, 0.104, { ...at(0, -0.189), ...red })
      part(0.355, 0.586, 0.342, 0.337, { ...p, ...amber, round: true, ring: true })
      if (!simple) {
        for (let i = 0; i < 8; i++) {
          const yaw = i * Math.PI * 0.25
          part(0.537, 0.607, 0.058, 0.055, {
            ...at(0.154 * Math.sin(yaw), 0.062 + 0.153 * Math.cos(yaw), 1.36),
            ...ivory,
            round: true,
          })
        }
        for (const n of signs)
          part(0.384, 0.955, 0.039, 0.119, { ...at(n * 0.28, -0.191), ...amber })
      }
      return
    }
    case '6969.HK': {
      const p = at(-0.064, -0.061)
      part(0, 0.647, 0.556, 0.558, { ...p, ...glass, round: true, ring: true })
      for (const k of [0, 1, 2]) {
        const x = 0.067 + 0.128 * Math.sin(k * 2),
          h = 0.724 + k * 0.138
        part(h - 0.132, h, 0.152 - k * 0.024, 0.16 - k * 0.024, {
          ...at(x, 0.026 - k * 0.044, 1.28),
          ...pool,
          round: true,
          profile: taper(0.341),
        })
      }
      if (!simple) {
        for (const y of [0.155, 0.399, 0.606])
          belt(y, 0.57, 0.576, { ...p, ...ivory, round: true, ring: true })
        part(0, 0.539, 0.123, 0.209, { ...at(0.234, 0.109), ...clear })
      }
      return
    }
    case '3311.HK': {
      for (const n of signs) {
        const p = at(n * 0.18, -0.089)
        part(0, 1, 0.281, 0.358, { ...p, ...glass })
        for (const i of simple ? [0, 2] : [0, 1, 2, 3]) {
          const y = 0.189 + i * 0.208,
            q = at(n * 0.175 * (i % 2 ? 0.718 : 1.21), 0.136)
          part(y, y + 0.168, 0.254, 0.242, { ...q, ...((i + n + 1) % 3 ? ivory : sand) })
          if (!simple) part(y + 0.047, y + 0.13, 0.169, 0.25, { ...q, ...lattice })
        }
      }
      return
    }

    case '1070.HK': {
      const p = at(0, 0.104)
      part(0, 0.154, 0.328, 0.419, { ...p, ...metal })
      part(0.153, 1, 0.677, 0.123, { ...p, ...stone })
      part(0.222, 0.94, 0.621, 0.044, { ...at(0, 0.16), ...glass })
      for (const n of [-1, 0, 1]) {
        const q = at(n * 0.223, -0.068)
        part(0.134, 0.967, 0.173, 0.244, { ...q, ...[red, planted, blue][n + 1] })
        if (!simple) part(0.208, 0.908, 0.082, 0.261, { ...q, ...clear })
      }
      if (!simple) part(0, 0.061, 0.584, 0.466, { ...at(0, 0.074, 0.46), ...stone })
      return
    }
    case '0270.HK': {
      const p = at(0, -0.136)
      part(0.479, 1, 0.407, 0.382, { ...p, ...clear, round: true, profile: flare(0.462) })
      part(0, 0.532, 0.124, 0.165, { ...p, ...lattice })
      for (const n of [-1, 0, 1]) {
        part(0, 0.012, 0.082, 0.452, {
          ...at(n * 0.127, 0.159, 0.69),
          ...pool,
          yaw: 0.601 * n,
          exposedTop: true,
        })
        if (!simple) {
          part(0, 0.143, 0.103, 0.138, { ...at(n * 0.22, 0.28), ...glass })
          if (n !== 0) part(0, 0.691, 0.047, 0.057, { ...at(n * 0.113, -0.079), ...ivory })
        }
      }
      if (!simple) {
        for (const y of [0.659, 0.799, 0.912])
          belt(y, 0.334 + (y - 0.659) * 0.253, 0.323 + (y - 0.659) * 0.221, {
            ...p,
            ...blue,
            round: true,
          })
        part(0, 0.012, 0.135, 0.382, { ...at(0, -0.164, 0.66), ...pool, exposedTop: true })
      }
      return
    }
    case '0991.HK': {
      const p = at(0, -0.184)
      part(0, 1, 0.132, 0.137, { ...p, ...stone, round: true, profile: taper(0.633) })
      for (const n of signs) {
        const q = at(n * 0.204, 0.056)
        part(0, 0.562, 0.267, 0.346, { ...q, ...sand, cap: s.vent })
        part(0.495, 0.708, 0.112, 0.266, { ...at(n * 0.169, -0.093), ...ivory })
        if (!simple) {
          part(0.138, 0.478, 0.116, 0.141, { ...at(n * 0.22, 0.177), ...glass })
          part(0.632, 0.698, 0.137, 0.094, { ...at(n * 0.109, -0.177), ...ivory })
          for (const y of [0.22, 0.455]) belt(y, 0.279, 0.361, { ...q, ...stone })
        }
      }
      if (!simple)
        for (const y of [0.826, 0.905]) belt(y, 0.131, 0.131, { ...p, ...red, round: true })
      return
    }
    case '6082.HK': {
      const p = at(0, -0.023, 0.42)
      part(0, 0.295, 0.736, 0.601, { ...p, ...blue })
      for (const n of signs) {
        const q = at(0.203 * n, -0.033)
        part(0.275, n > 0 ? 0.761 : 1, n > 0 ? 0.224 : 0.318, 0.43, {
          ...q,
          ...lattice,
          cap: s.chip,
        })
        if (!simple)
          for (const k of [-1, 0, 1])
            part(0.294, 0.332, 0.059, 0.094, { ...at(k * 0.094 + n * 0.182, 0.218), ...amber })
      }
      for (const k of [-1, 0, 1])
        part(0.531, 0.606, 0.235, 0.054, { ...at(0.013, 0.138 * k - 0.018), ...metal })
      return
    }
    case '2039.HK': {
      for (const k of [0, 1, 2, 3]) {
        const n = k % 2 ? 1 : -1,
          p = at(n * 0.062, 0.081 * n, k * 0.18 + 0.91)
        part(0.245 * k, 0.265 + k * 0.245, 0.568, 0.362, { ...p, ...[stone, blue, red, amber][k] })
        if (!simple) {
          part(0.245 * k + 0.053, 0.245 * k + 0.217, 0.477, 0.375, { ...p, ...glass })
          for (const j of signs)
            part(0.245 * k + 0.005, 0.245 * k + 0.24, 0.043, 0.023, {
              ...at(0.286 + n * 0.062, 0.081 * n + 0.086 * j, k * 0.18 + 1.16),
              ...ivory,
            })
        }
      }
      return
    }
    case '0241.HK': {
      for (const n of signs) {
        const p = at(0.256 * n, -0.066)
        part(0, n > 0 ? 1 : 0.879, 0.189, 0.466, { ...p, ...lattice, cap: s.clinic })
        if (!simple) for (const y of [0.21, 0.434, 0.713]) belt(y, 0.201, 0.483, { ...p, ...ivory })
      }
      for (const h of [0.251, 0.617]) {
        part(h, h + 0.057, 0.434, 0.439, { ...at(0, 0.061), ...blue, round: true, ring: true })
        if (!simple)
          for (const n of signs)
            part(h + 0.056, h + 0.143, 0.109, 0.084, { ...at(n * 0.104, 0.219), ...ivory })
      }
      part(0.164, 0.273, 0.214, 0.322, { ...at(0, 0.242), ...metal })
      return
    }
    case '3774.HK': {
      part(0, 0.145, 0.552, 0.467, { ...at(0, 0.025, 0.35), ...planted, round: true })
      for (const n of simple ? [-2, 0, 2] : [-2, -1, 0, 1, 2]) {
        const h = 1 - 0.068 * Math.abs(n),
          yaw = -0.427 * n
        part(0, h, 0.135, 0.225, { ...at(0.14 * n, -0.184 + 0.068 * n * n), ...clear, yaw })
        if (!simple) {
          part(0.064, h - 0.052, 0.114, 0.056, {
            ...at(0.14 * n + 0.089 * Math.sin(yaw), -0.184 + 0.068 * n * n + 0.112 * Math.cos(yaw)),
            ...ivory,
            yaw: yaw - 0.532,
          })
        }
      }
      return
    }
    case '2726.HK': {
      const p = at(-0.111, -0.021)
      part(0, 0.957, 0.517, 0.519, { ...p, ...stone, round: true })
      part(0.931, 1, 0.516, 0.518, { ...p, ...pool, round: true })
      part(0, 0.674, 0.233, 0.273, { ...at(0.238, 0.062), ...glass, round: true, ring: true })
      part(0.682, 0.728, 0.237, 0.261, { ...at(0.258, -0.058), ...metal, round: true })
      if (!simple)
        for (const k of [0, 1, 2, 3, 4]) {
          const y = 0.145 + k * 0.161
          part(y, y + 0.038, 0.539, 0.538, { ...p, ...metal, round: true })
          part(y + 0.028, y + 0.057, 0.53, 0.531, { ...p, ...clear, round: true })
        }
      return
    }
    case '1377.HK': {
      part(0, 0.234, 0.712, 0.356, { ...at(0, 0.015, 0.46), ...lattice })
      for (const i of [-1, 0, 1]) {
        const p = at(i * 0.203 - 0.042, 0.041),
          h = 0.863 + i * 0.137,
          w = 0.123 - i * 0.043
        part(0.211, h, w, w, { ...p, ...metal, round: true, profile: taper(0.206) })
        if (!simple)
          for (const y of [0.251, 0.329, 0.411])
            belt(y, w + 0.02, w + 0.02, { ...p, ...amber, round: true })
      }
      part(0.139, 0.881, 0.083, 0.052, { ...at(0.265, -0.067), ...ivory })
      if (!simple)
        for (const y of [0.286, 0.454, 0.618, 0.764])
          part(y, y + 0.018, 0.063, 0.062, { ...at(0.261, -0.064), ...stone })
      return
    }

    case '0916.HK': {
      part(0, 0.076, 0.773, 0.624, { ...at(0, -0.031, 0.39), ...sand })
      part(0.061, 0.091, 0.684, 0.236, { ...at(0, 0.175, 0.43), ...pool, yaw: 0.223 })
      for (const n of signs) {
        const h = n > 0 ? 0.776 : 1,
          p = at(0.192 * n, 0.068 * n)
        part(0.064, h - 0.072, 0.11, 0.111, { ...p, ...ivory, round: true, profile: taper(0.443) })
        part(h - 0.088, h, 0.132, 0.104, { ...p, ...glass })
        if (!simple)
          for (const k of [0, 1, 2]) {
            const yaw = (k * 2 * Math.PI) / 3 + n * 0.466
            part(h - 0.054, h - 0.006, 0.044, 0.212, {
              ...at(0.192 * n + 0.096 * Math.sin(yaw), 0.068 * n + 0.096 * Math.cos(yaw)),
              ...ivory,
              yaw,
              profile: taper(0.363, 0.972),
            })
          }
      }
      return
    }
    case '9903.HK': {
      part(0, 0.176, 0.644, 0.471, { ...at(0, -0.041, 0.42), ...stone, cap: s.chip })
      for (const n of signs) {
        part(0, 0.876, 0.112, 0.325, { ...at(0.259 * n, -0.075), ...lattice })
        if (!simple) {
          for (const k of [0, 1, 2])
            part(0.116, 0.184, 0.039, 0.241, { ...at(n * (0.048 + 0.081 * k), 0.203), ...amber })
        }
      }
      for (const k of [-1, 0, 1]) {
        const q = at(0, k * 0.128 - 0.067)
        part(0.691, 1 - Math.abs(k) * 0.114, 0.53, 0.105, { ...q, ...blue })
        if (!simple)
          for (const n of signs)
            part(0.621, 0.736, 0.144, 0.097, { ...at(0.125 * n, k * 0.128 - 0.056), ...clear })
      }
      return
    }
    case '1828.HK': {
      const orange = { skin: s.enamel, color: { r: 0.94, g: 0.324, b: 0.059 } }
      const p = at(0, -0.047)
      part(0, 0.817, 0.249, 0.391, { ...p, ...glass, profile: flare(0.722, 0.863) })
      for (const n of signs)
        for (const k of signs) {
          const q = at(0.153 * n, 0.149 * k - 0.047)
          part(0.759, 0.948, 0.303, 0.3, { ...q, ...orange, profile: taper(0.333, 0.28) })
          if (!simple) part(0.729, 0.774, 0.319, 0.311, { ...q, ...metal })
        }
      part(0.823, 1, 0.178, 0.176, { ...p, ...orange, round: true, profile: taper(0.218) })
      if (!simple) {
        part(0, 0.212, 0.461, 0.246, { ...at(0, 0.166), ...clear })
        part(0.178, 0.228, 0.485, 0.285, { ...at(0, 0.174), ...orange })
      }
      return
    }
    case '6656.HK': {
      part(0, 0.206, 0.577, 0.373, { ...at(0, -0.022, 0.58), ...stone })
      for (const n of signs) part(0, 1, 0.069, 0.442, { ...at(0.27 * n, -0.023), ...ivory })
      for (const i of simple ? [0, 2, 4] : [0, 1, 2, 3, 4]) {
        const y = 0.207 + i * 0.162,
          q = at(0, -0.021)
        part(y, y + 0.139, 0.508, 0.399, { ...q, ...ivory })
        if (!simple) part(y + 0.099, y + 0.14, 0.428, 0.427, { ...q, ...glass })
      }
      if (!simple)
        for (const n of signs)
          part(0.058, 0.14, 0.079, 0.161, { ...at(n * 0.142, 0.181), ...pool, round: true })
      return
    }
    case '0247.HK': {
      part(0, 0.208, 0.757, 0.531, { ...at(0, 0.014, 0.481), ...glass })
      for (const k of [-1, 0, 1]) {
        const p = at(k * 0.235, -0.098),
          h = 1 - 0.137 * Math.abs(k)
        part(0.196, h, 0.201, 0.298, { ...p, ...amber })
        if (!simple) {
          part(0.747, h - 0.071, 0.225, 0.344, { ...p, ...amber })
          part(0.611, h - 0.133, 0.25, 0.381, { ...p, ...amber })
          part(0.252, 0.697, 0.132, 0.302, { ...p, ...lattice })
        }
      }
      part(0.18, 0.34, 0.567, 0.104, { ...at(0.073, 0.176), ...clear })
      part(0, 0.428, 0.167, 0.209, { ...at(0.246, 0.269), ...amber })
      return
    }
    case '0020.HK': {
      const p = at(0.02, -0.066)
      part(0, 1, 0.631, 0.278, { ...p, ...lattice })
      for (const k of [0, 1, 2, 3]) {
        const x = 0.02 + [0, -1, 1, 0][k] * 0.191,
          y = 0.112 + k * 0.219,
          q = at(x, 0.148)
        part(y, y + 0.144, 0.144, 0.232, { ...q, ...blue })
        if (!simple) part(y + 0.022, y + 0.126, 0.093, 0.254, { ...q, ...pool })
      }
      if (!simple)
        for (const h of [0.075, 0.281, 0.476, 0.714, 0.922])
          belt(h, 0.658, 0.289, { ...p, ...metal })
      return
    }
    case '3223.HK': {
      part(0, 1, 0.634, 0.136, { ...at(0, -0.037), ...planted })
      for (const n of signs) {
        const p = at(n * 0.149, -0.037)
        part(0.298, 0.842, 0.21, 0.262, { ...p, ...stone })
        if (!simple) {
          for (const y of [0.35, 0.514, 0.676]) belt(y, 0.239, 0.277, { ...p, ...metal })
          for (const k of [0, 1, 2])
            part(0, 0.188, 0.046, 0.158, { ...at(n * (0.052 + k * 0.093), -0.037), ...amber })
        }
      }
      return
    }
    case '2799.HK': {
      for (const n of signs) {
        const p = at(n * 0.178, n * 0.12)
        part(0, n > 0 ? 1 : 0.728, 0.412, 0.388, { ...p, ...glass, round: true, ring: true })
        if (!simple) {
          for (const y of [0.175, 0.384, 0.591])
            belt(y, 0.437, 0.409, { ...p, ...amber, round: true, ring: true })
          part(0.061, 0.52, 0.083, 0.089, { ...at(0.294 * n, 0.259 * n), ...clear, round: true })
        }
      }
      part(0.537, 0.653, 0.211, 0.096, { ...at(0, 0), ...metal, yaw: -0.585 })
      return
    }
    default:
      plan satisfies never
  }
}
