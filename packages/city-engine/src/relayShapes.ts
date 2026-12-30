import type { RelayStudiesPlan } from './relaySites'
import type { SiteParts } from './siteParts'
export function relayShape(plan: RelayStudiesPlan, model: SiteParts) {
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
    case 'PWR': {
      for (const n of signs) {
        const a = at(n * 0.23, -0.083)
        const top = n > 0 ? 1 : 0.662
        part(0, top, 0.193, 0.198, { ...a, ...lattice, profile: taper(0.326) })
        part(top - 0.134, top - 0.094, 0.387, 0.101, { ...a, ...metal })
        if (!simple) {
          for (const h of [top - 0.24, top - 0.33])
            part(h, h + 0.026, 0.349, 0.084, { ...a, ...stone })
          for (const d of signs)
            part(top - 0.114, top - 0.049, 0.032, 0.083, {
              ...at(n * 0.23 + d * 0.141, -0.083),
              ...amber,
            })
        }
      }
      part(0.36, 0.377, 0.494, 0.048, { ...at(0, -0.081), ...rail })
      part(0, 0.177, 0.598, 0.204, { ...at(0.008, 0.245), ...stone, cap: s.garden })
      return
    }
    case 'PBR.A': {
      part(0, 1, 0.202, 0.782, { ...at(-0.136, -0.008), ...glass, cap: s.solar })
      for (let i = 0; i < 3; i++) {
        const z = -0.277 + 0.264 * i
        const a = at(0.173, z)
        const h = 0.734 - 0.152 * i
        part(0, h, 0.438, 0.162, { ...a, ...clear, cap: s.garden })
        if (!simple) {
          for (const y of [h - 0.137, h - 0.049]) belt(y, 0.448, 0.178, { ...a, ...ivory })
          part(0, 0.044, 0.085, 0.133, { ...at(-0.314, z), ...planted })
        }
      }
      part(0, 0.029, 0.674, 0.077, { ...at(0.079, 0.392), ...pool })
      return
    }
    case 'CSX': {
      part(0, 0.818, 0.255, 0.444, { ...at(-0.271, -0.166), ...lattice })
      part(0.816, 1, 0.37, 0.495, { ...at(-0.23, -0.163), ...glass, cap: s.vent })
      for (const n of signs) {
        const z = n * 0.121
        part(0, 0.16, 0.217, 0.662, { ...at(0.108 + z, 0.017), ...metal })
        part(0.161, 0.177, 0.037, 0.457, { ...at(0.111 + z, 0.159), ...rail, yaw: -n * 0.295 })
        if (!simple) {
          for (const k of signs)
            part(0.16, 0.176, 0.019, 0.413, { ...at(0.108 + z + k * 0.039, -0.125), ...stone })
          part(0, 0.174, 0.193, 0.066, { ...at(0.11 + z, -0.277), ...blue })
        }
      }
      if (!simple) part(0.764, 0.812, 0.376, 0.497, { ...at(-0.23, -0.163), ...amber })
      return
    }
    case 'CNQ': {
      part(0, 0.578, 0.412, 0.619, { ...at(-0.181, 0.05), ...glass, cap: s.vent })
      const drum = at(0.157, -0.201)
      part(0, 1, 0.298, 0.298, { ...drum, ...metal, round: true, profile: taper(0.688) })
      part(0.472, 0.531, 0.511, 0.53, { ...drum, ...stone, ring: true, round: true })
      part(0, 0.48, 0.069, 0.445, { ...at(0.33, 0.041), ...stone })
      if (!simple) {
        for (const y of [0.633, 0.791, 0.907])
          belt(y, 0.338 - y * 0.086, 0.338 - y * 0.086, { ...drum, ...amber, round: true })
        part(0, 0.261, 0.254, 0.214, { ...at(0.181, 0.219), ...lattice })
        part(0.231, 0.266, 0.048, 0.492, { ...at(0.32, 0.059), ...rail })
      }
      return
    }
    case 'CTAS': {
      for (let i = 0; i < 4; i++) {
        const x = i * 0.197 - 0.298
        const h = i % 2 ? 0.716 : 0.829
        const peg = at(x, 0.016)
        part(0, h, 0.166, 0.512, {
          ...peg,
          ...(i % 2 ? blue : clear),
          profile: taper(0.938, 0.676),
        })
        if (!simple) {
          part(h, 0.961, 0.045, 0.122, { ...peg, ...metal })
          part(h - 0.074, h, 0.186, 0.27, { ...peg, ...ivory, profile: taper(0.233, 0.884) })
          part(0.164, 0.197, 0.174, 0.529, { ...peg, ...rail })
        }
      }
      part(0.924, 1, 0.824, 0.163, { ...at(0, 0.015), ...stone })
      if (simple) part(0, 0.93, 0.818, 0.089, { ...at(0, 0.026), ...lattice })
      return
    }
    case 'BX': {
      const p = at(-0.011, -0.005)
      part(0, 0.452, 0.54, 0.584, { ...p, ...stone })
      part(0.452, 0.616, 0.281, 0.348, { ...p, ...glass })
      part(0.616, 1, 0.543, 0.582, { ...p, ...stone })
      part(0.453, 0.538, 0.579, 0.452, { ...at(0.118, 0.116), ...amber, yaw: 0.176 })
      if (!simple) {
        part(0.129, 0.358, 0.049, 0.545, { ...at(0.258, 0.028), ...lattice })
        part(0.671, 0.939, 0.069, 0.531, { ...at(0.26, -0.042), ...lattice })
        for (const n of signs) part(0, 0.163, 0.023, 0.204, { ...at(0.183 * n, 0.291), ...amber })
      }
      return
    }
    case 'GLW': {
      part(0, 0.425, 0.349, 0.697, { ...at(-0.204, -0.011), ...glass, cap: s.garden })
      for (const n of signs) {
        const rod = at(0.182 + n * 0.083, 0.169, 1)
        part(0, n > 0 ? 0.919 : 1, 0.153, 0.153, { ...rod, ...clear, round: true })
        if (!simple)
          part(0, n > 0 ? 0.825 : 0.946, 0.148, 0.148, {
            ...at(0.18 + n * 0.083, 0.034),
            ...pool,
            round: true,
          })
      }
      const hub = at(0.181, 0.108, 1.37)
      for (const y of [0.365, 0.683, 0.791])
        part(y, y + 0.044, 0.447, 0.39, { ...hub, ...metal, round: true, ring: true })
      if (!simple) part(0, 0.221, 0.402, 0.422, { ...at(0.188, 0.103), ...lattice })
      return
    }
    case 'SNPS': {
      const c = at(-0.032, 0.042)
      part(0, 1, 0.432, 0.461, { ...c, ...lattice, cap: s.chip })
      for (const n of signs)
        for (const k of signs) {
          const x = n * 0.221 - 0.032,
            z = k * 0.233 + 0.042
          const p = at(x, z)
          part(0, 0.967, 0.067, 0.067, { ...p, ...amber })
          if (!simple) {
            part(0.949, 0.977, 0.108, 0.104, { ...p, ...amber })
            part(0.089, 0.134, 0.119, 0.25, { ...at(x, z * 0.923), ...blue })
          }
        }
      if (!simple) for (const y of [0.348, 0.672]) belt(y, 0.547, 0.56, { ...c, ...amber })
      return
    }
    case 'TT': {
      part(0, 1, 0.667, 0.273, { ...at(0.016, -0.259), ...lattice, cap: s.vent })
      for (const n of signs) {
        const p = at(n * 0.173, 0.102)
        part(0, 0.657, 0.279, 0.279, { ...p, ...metal, round: true })
        if (!simple) {
          part(0.591, 0.672, 0.246, 0.246, { ...p, ...blue, ring: true, round: true })
          part(0.647, 0.693, 0.146, 0.146, { ...p, ...stone, ring: true, round: true })
          for (const y of [0.14, 0.41]) belt(y, 0.297, 0.297, { ...p, ...blue, round: true })
        }
      }
      part(0.332, 0.392, 0.751, 0.536, { ...at(0, 0.078, 1.3), ...blue, ring: true })
      part(0, 0.392, 0.057, 0.44, { ...at(-0.348, 0.074), ...blue })
      part(0, 0.392, 0.057, 0.44, { ...at(0.348, 0.074), ...blue })
      return
    }
    case 'WMB': {
      const office = at(0.064, -0.133)
      part(0, 1, 0.453, 0.461, { ...office, ...glass, cap: s.vent })
      part(0, 0.15, 0.733, 0.242, { ...at(0, 0.227), ...ivory, cap: s.garden })
      if (!simple) {
        for (const n of signs) {
          for (let i = -1; i <= 1; i++)
            part(0, 0.993, 0.026, 0.476, {
              ...at(0.064 + n * (0.135 + i * 0.065), -0.133),
              ...metal,
            })
          for (const z of [-0.276, -0.139, 0.014])
            part(0, 0.967, 0.027, 0.023, { ...at(0.064 + n * 0.226, z), ...rail })
        }
        part(0, 0.116, 0.588, 0.091, { ...at(0.039, 0.311), ...clear })
      }
      return
    }
    case 'CEG': {
      part(0, 1, 0.596, 0.231, { ...at(-0.066, -0.253), ...stone, cap: s.vent })
      for (const n of signs) {
        const dome = at(n * 0.198, 0.097)
        part(0, 0.454, 0.344, 0.344, { ...dome, ...ivory, round: true })
        part(0.454, 0.537, 0.343, 0.343, { ...dome, ...ivory, round: true, profile: taper(0.578) })
        if (!simple) {
          part(0.535, 0.564, 0.196, 0.196, {
            ...dome,
            ...ivory,
            round: true,
            profile: taper(0.273),
          })
          belt(0.37, 0.361, 0.36, { ...dome, ...metal, round: true })
          part(0.299, 0.336, 0.081, 0.169, { ...at(n * 0.198, -0.112), ...metal })
        }
      }
      part(0, 0.038, 0.815, 0.087, { ...at(0, 0.376), ...pool })
      return
    }
    case 'MNST': {
      const box = at(-0.156, -0.088)
      part(0, 1, 0.43, 0.551, { ...box, ...stone, cap: s.vent })
      part(0, 0.5, 0.31, 0.6, { ...at(0.218, 0.055), ...lattice })
      for (let i = 0; i < 3; i++)
        part(0.05 + 0.113 * i, 0.892 + i * 0.037, 0.051, 0.059, {
          ...at(-0.294 + 0.131 * i, 0.187),
          ...planted,
        })
      if (!simple) {
        for (const y of [0.162, 0.323, 0.494])
          belt(y, 0.329, 0.611, { ...at(0.218, 0.055), ...metal })
        for (const y of [0.164, 0.333, 0.497, 0.661, 0.828])
          part(y, y + 0.014, 0.024, 0.53, { ...at(0.053, -0.087), ...rail })
      }
      return
    }

    case 'AEM': {
      const shaft = at(0.032, -0.083)
      part(0, 1, 0.403, 0.427, { ...shaft, ...lattice, ring: true })
      part(0.946, 1, 0.486, 0.482, { ...shaft, ...stone, ring: true })
      for (const n of signs) {
        part(n > 0 ? 0.263 : 0.579, n > 0 ? 0.427 : 0.763, 0.147, 0.161, {
          ...at(0.032 + 0.241 * n, 0.072),
          ...amber,
        })
        part(n > 0 ? 0.331 : 0.723, 0.955, 0.055, 0.041, {
          ...at(0.032 + 0.233 * n, 0.077),
          ...rail,
        })
        if (!simple) {
          part(0, 0.959, 0.047, 0.182, { ...at(0.032 + n * 0.222, -0.115), ...metal })
          part(0, 0.176, 0.216, 0.208, { ...at(0.033 + 0.249 * n, 0.249), ...sand })
        }
      }
      return
    }
    case 'EQNR': {
      const directions = [-0.233, -0.233, 1.24, 1.24, 0.491]
      part(0, 0.915, 0.437, 0.412, { ...at(0, 0, 0), ...clear })
      for (const [i, yaw] of directions.entries()) {
        const y = i === 4 ? 0.723 : i < 2 ? 0.021 : 0.372
        const n = i % 2 ? 1 : -1
        const z = i < 2 ? n * 0.21 : 0,
          x = i >= 2 && i < 4 ? n * 0.217 : 0
        const slab = at(x, z, 1 + Math.floor(i / 2) * 0.283)
        part(y, y + 0.277, 0.733, 0.224, { ...slab, ...ivory, yaw })
        if (!simple) {
          part(y + 0.041, y + 0.223, 0.74, 0.229, { ...slab, ...glass, yaw })
          part(y + 0.226, y + 0.252, 0.746, 0.241, { ...slab, ...ivory, yaw })
        }
      }
      return
    }
    case 'CDNS': {
      const board = at(0, -0.023)
      part(0, 1, 0.577, 0.187, { ...board, ...blue })
      for (let i = 0; i < 3; i++) {
        const x = -0.143 + i * 0.141,
          y = 0.128 + 0.26 * i
        part(y, y + 0.168, 0.172, 0.194, { ...at(x, 0.148), ...stone, cap: s.chip })
        if (!simple) {
          part(y - 0.103, y + 0.039, 0.028, 0.027, { ...at(x, 0.072), ...amber })
          part(y - 0.106, y - 0.092, 0.24, 0.027, { ...at(x + 0.063, 0.072), ...amber })
        }
      }
      part(0, 0.089, 0.769, 0.688, { ...at(0, 0), ...metal })
      if (!simple)
        for (const n of signs)
          part(0.087, 0.964, 0.022, 0.037, { ...at(0.269 * n, 0.075), ...amber })
      return
    }
    case 'RCL': {
      const deck = at(-0.063, -0.208)
      part(0, 1, 0.464, 0.367, { ...deck, ...clear, round: true, cap: s.edge })
      for (let i = 0; i < 4; i++) {
        const p = at(i * 0.024, -0.015 + i * -0.052, 1.1 + i * 0.24)
        const y = i * 0.183
        part(y, y + 0.184, 0.762 - 0.044 * i, 0.768 - 0.087 * i, { ...p, ...glass, round: true })
        if (!simple) {
          part(y + 0.157, y + 0.184, 0.796 - 0.044 * i, 0.815 - 0.084 * i, {
            ...p,
            ...ivory,
            round: true,
          })
          part(y + 0.179, y + 0.196, 0.804 - 0.044 * i, 0.832 - 0.084 * i, {
            ...p,
            ...rail,
            round: true,
            ring: true,
          })
        }
      }
      if (!simple)
        part(0.862, 0.946, 0.49, 0.384, { ...deck, ...ivory, round: true, profile: flare(0.756) })
      return
    }
    case 'EMR': {
      const office = at(-0.112, -0.046)
      part(0, 1, 0.477, 0.519, { ...office, ...glass, cap: s.vent })
      part(0, 0.92, 0.149, 0.399, { ...at(0.185, -0.037), ...lattice })
      for (let i = 0; i < 4; i++) {
        const y = 0.083 + i * 0.214
        const m = at(0.248, 0.036 * i, 1.21)
        part(y, y + 0.147, 0.266, 0.363, { ...m, ...metal })
        if (!simple) {
          part(y + 0.029, y + 0.119, 0.138, 0.031, {
            ...at(0.248, 0.036 * i + 0.183, 1.21),
            ...blue,
          })
          part(y + 0.063, y + 0.082, 0.156, 0.036, {
            ...at(0.248, 0.036 * i + 0.192, 1.21),
            ...ivory,
          })
        }
      }
      return
    }
    case 'ECL': {
      const back = at(-0.13, -0.232)
      part(0, 0.819, 0.426, 0.285, { ...back, ...glass, cap: s.solar })
      part(0, 1, 0.119, 0.119, { ...at(0.054, 0.097), ...ivory, round: true })
      for (let i = 0; i < 3; i++) {
        const basin = at(0.054, 0.097, 1.071 + 0.108 * i)
        const y = 0.214 * i + 0.041,
          d = 0.623 - i * 0.093
        part(y, y + 0.104, d, d, {
          ...basin,
          ...pool,
          ring: simple ? undefined : true,
          round: true,
        })
        if (!simple) {
          part(y + 0.091, y + 0.127, d + 0.033, d + 0.033, {
            ...basin,
            ...ivory,
            ring: true,
            round: true,
          })
          part(y - 0.025, y + 0.037, d - 0.038, d - 0.038, { ...basin, ...metal, round: true })
        }
      }
      part(0.784, 0.841, 0.274, 0.367, { ...at(-0.06, -0.055), ...clear })
      if (!simple) part(0.954, 1, 0.213, 0.213, { ...at(0.054, 0.097), ...blue, round: true })
      return
    }
    case 'SHW': {
      part(0, 1, 0.361, 0.463, { ...at(-0.146, -0.111), ...glass, cap: s.garden })
      part(0, 0.384, 0.306, 0.58, { ...at(0.213, -0.126), ...lattice, cap: s.vent })
      part(0, 0.163, 0.783, 0.228, { ...at(0.014, 0.261), ...clear })
      const tones = [red, pool, amber]
      for (const [i, color] of tones.entries()) {
        part(0.152, 0.192, 0.257, 0.293, { ...at(0.017 + 0.255 * (i - 1), 0.272), ...color })
        if (!simple) {
          const garage = at(0.213, -0.126)
          belt(0.086 + 0.129 * i, 0.332, 0.606, { ...garage, ...metal })
          part(0.01, 0.136, 0.018, 0.057, { ...at(0.064 + 0.244 * (i - 1), 0.371), ...ivory })
        }
      }
      if (!simple) part(0.212, 0.276, 0.186, 0.168, { ...at(0.058, 0.067), ...stone })
      return
    }
    case 'NOW': {
      part(0, 1, 0.326, 0.354, { ...at(0, 0), ...lattice, cap: s.garden })
      for (let i = 0; i < 4; i++) {
        const x = i < 2 ? -0.246 : 0.246,
          z = i === 1 || i === 2 ? 0.246 : -0.246
        const p = at(x, z)
        const y = 0.065 + 0.226 * i
        part(y, y + 0.167, 0.232, 0.223, { ...p, ...clear })
        if (!simple) {
          part(y - 0.036, y, 0.283, 0.256, { ...p, ...planted })
          part(y + 0.157, y + 0.191, 0.247, 0.242, { ...p, ...metal })
          part(y + 0.024, y + 0.071, 0.073, 0.21, {
            ...at(x * 0.67, z * 0.569),
            ...planted,
            yaw: x * z > 0 ? 0.68 : -0.68,
          })
        }
      }
      return
    }
    case 'MDLZ': {
      const cocoa = { skin: s.enamel, color: { r: 0.392, g: 0.187, b: 0.098 } }
      part(0, 0.416, 0.63, 0.566, { ...at(-0.029, 0.022), ...cocoa })
      part(0.416, 0.611, 0.581, 0.537, { ...at(0, 0, 1.4), ...ivory })
      part(0.611, simple ? 1 : 0.981, 0.628, 0.566, { ...at(0.039, -0.021, 1.74), ...cocoa })
      if (!simple) {
        for (const n of signs)
          for (const k of signs)
            part(0.978, 1, 0.143, 0.132, {
              ...at(0.042 + 0.139 * n, -0.014 + 0.135 * k, 2),
              ...sand,
              round: true,
            })
        for (const y of [0.169, 0.282, 0.715, 0.831])
          part(y, y + 0.033, 0.597, 0.024, {
            ...at(y > 0.5 ? 0.037 : -0.028, y > 0.5 ? 0.258 : 0.308, 2),
            ...clear,
          })
      }
      return
    }
    case 'NGG': {
      const tower = at(-0.034, -0.225)
      part(0, 1, 0.278, 0.278, { ...tower, ...lattice, round: true, cap: s.vent })
      part(0.79, 0.918, 0.431, 0.431, { ...tower, ...metal, ring: true, round: true })
      for (const n of signs) {
        const hatch = at(n * 0.201, 0.171)
        part(0, n > 0 ? 0.366 : 0.275, 0.293, 0.347, { ...hatch, ...sand, cap: s.vent })
        if (!simple) {
          for (let i = 0; i < 3; i++)
            part(0.096 + i * 0.062, 0.119 + i * 0.062, 0.241, 0.022, {
              ...at(n * 0.201, 0.343),
              ...stone,
            })
          part(0.03, 0.066, 0.12, 0.263, { ...at(n * 0.202, -0.088), ...metal })
        }
      }
      if (!simple)
        for (const y of [0.381, 0.573]) belt(y, 0.331, 0.331, { ...tower, ...amber, round: true })
      return
    }
    case 'JCI': {
      part(0, 1, 0.37, 0.381, { ...at(0.04, -0.073), ...clear, cap: s.garden })
      for (let i = 0; i < 3; i++) {
        const n = i - 1
        const p = at(n * 0.268, 0.176 - 0.377 * Math.abs(n))
        const yaw = n * 0.39,
          h = 0.32 + 0.174 * i
        part(0, h, 0.205, 0.409, { ...p, ...glass, yaw, cap: s.solar })
        if (!simple) {
          for (const t of [0.163, h - 0.065]) belt(t, 0.215, 0.427, { ...p, ...ivory, yaw })
          part(0, 0.044, 0.167, 0.153, {
            ...at(n === 0 ? 0.218 : n * 0.302, n === 0 ? 0.273 : 0.167),
            ...planted,
          })
        }
      }
      return
    }
    case 'NOC': {
      const ops = at(0.02, -0.235)
      part(0, 1, 0.382, 0.31, { ...ops, ...lattice, profile: taper(0.479) })
      for (const n of signs) {
        const hanger = at(n * 0.305, 0.128)
        part(0, 0.317, 0.196, 0.524, { ...hanger, ...metal })
        if (!simple) {
          part(0.04, 0.268, 0.137, 0.034, { ...at(n * 0.305, 0.388), ...blue })
          part(0.137, 0.218, 0.269, 0.311, { ...at(n * 0.193, -0.103), ...clear })
        }
      }
      part(0.282, 0.383, 0.808, 0.452, {
        ...at(0, 0.123, 1.35),
        ...ivory,
        profile: taper(0.467, 0.997),
      })
      if (!simple) {
        part(0.827, 0.902, 0.291, 0.261, { ...ops, ...glass })
        for (let i = -1; i <= 1; i++)
          part(0, 0.036, 0.022, 0.323, { ...at(0.082 * i, 0.183), ...amber })
      }
      return
    }
    case 'USB': {
      const spine = at(-0.142, -0.047)
      part(0, 1, 0.397, 0.461, { ...spine, ...glass, cap: s.vent })
      part(0.246, 0.632, 0.265, 0.541, { ...at(0.173, -0.041), ...ivory, cap: s.solar })
      part(0.212, 0.278, 0.749, 0.173, { ...at(-0.009, 0.254), ...ivory })
      for (const n of signs) {
        part(0, 0.219, 0.068, 0.097, { ...at(n * 0.311, 0.257), ...metal })
        if (!simple) {
          part(0, 0.218, 0.063, 0.097, { ...at(n * 0.107, 0.257), ...metal })
          part(0, 0.252, 0.071, 0.157, { ...at(0.206, n * 0.131 - 0.037), ...clear })
          for (const y of [0.452, 0.802])
            part(y, y + 0.054, 0.017, 0.457, { ...at(-0.142 + n * 0.193, -0.047), ...rail })
        }
      }
      if (simple) part(0, 0.25, 0.08, 0.454, { ...at(0.204, -0.05), ...clear })
      return
    }
    case 'BAM': {
      for (const n of signs) {
        const b = at(n * 0.205, -0.204)
        part(0, n > 0 ? 0.726 : 1, 0.292, 0.307, { ...b, ...glass, cap: s.solar })
        if (!simple) {
          for (const y of [0.221, 0.464, 0.667]) belt(y, 0.308, 0.327, { ...b, ...blue })
        }
      }
      const palm = at(0.031, 0.154)
      part(0, 0.214, 0.557, 0.388, { ...palm, ...clear })
      part(0.214, 0.377, 0.556, 0.388, { ...palm, ...lattice, profile: taper(0.262, 0.937) })
      if (!simple)
        for (const n of signs) {
          part(0, 0.28, 0.055, 0.279, { ...at(0.028 + n * 0.277, 0.199), ...ivory })
          part(0.048, 0.169, 0.132, 0.032, { ...at(0.024 + n * 0.149, 0.346), ...planted })
        }
      return
    }
    default:
      plan satisfies never
  }
}
