import type { HarbourStudiesPlan } from './secondSites'
import type { SiteParts } from './siteParts'
export function harbourShape(plan: HarbourStudiesPlan, model: SiteParts) {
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
    case '300033.SZ': {
      const back = at(-0.036, -0.139)
      part(0, 1, 0.651, 0.415, { ...back, ...glass, cap: s.edge })
      for (let i = 0; i < 3; i++) {
        const x = (i - 1) * 0.217,
          h = [0.371, 0.765, 0.581][i]!
        const cell = at(x, 0.106, 2)
        part(0, h, 0.165, 0.252, { ...cell, ...lattice })
        if (!simple) {
          part(0, h, 0.093, 0.037, { ...at(x, 0.232, 3), ...(i === 2 ? planted : red) })
          part(h - 0.022, h, 0.216, 0.037, { ...at(x, 0.25, 4), ...light })
          if (i < 2)
            part(i ? 0.559 : 0.349, 0.765, 0.033, 0.036, { ...at(x + 0.104, 0.25, 4), ...light })
        }
      }
      return
    }
    case '002916.SZ': {
      const board = at(0.038, -0.119)
      part(0, 1, 0.394, 0.346, { ...board, ...glass, cap: s.chip })
      for (const x of [-0.281, 0.281])
        part(0, 0.769, 0.077, 0.077, { ...at(x, 0.207, 2), ...amber, round: true })
      for (let i = 0; i < 3; i++) {
        const y = 0.185 + 0.263 * i
        part(y, y + 0.068, 0.729, 0.567, { ...at(0, 0.057, 2), ...planted })
        if (!simple) {
          belt(y, 0.744, 0.585, { ...at(0, 0.057, 2), ...amber })
          for (const x of [-0.281, 0.281])
            part(y + 0.068, y + 0.081, 0.136, 0.136, {
              ...at(x, 0.207, 3),
              ...amber,
              round: true,
              ring: true,
            })
        }
      }
      return
    }
    case '300604.SZ': {
      const main = at(-0.073, -0.149)
      part(0, 1, 0.443, 0.426, { ...main, ...stone, cap: s.chip })
      part(0, 0.448, 0.781, 0.332, { ...at(0, 0.094), ...lattice })
      for (const n of signs) {
        const x = n * 0.13
        part(0.448, 0.486, 0.158, 0.396, { ...at(x, 0.097, 2), ...ivory, yaw: -n * 0.477 })
        part(0, 0.491, 0.24, 0.138, {
          ...at(x * 1.73, 0.331, 2),
          ...(n === 1 ? blue : red),
          cap: s.vent,
        })
        if (!simple)
          for (const q of signs)
            part(0.486, 0.531, 0.022, 0.393, {
              ...at(x + 0.061 * q, 0.097, 3),
              ...rail,
              yaw: -n * 0.477,
            })
      }
      if (!simple)
        for (const y of [0.573, 0.654, 0.735]) belt(y, 0.465, 0.449, { ...main, ...rail })
      return
    }
    case '300274.SZ': {
      const axis = at(0.022, -0.068)
      part(0, 1, 0.511, 0.474, { ...axis, ...glass, cap: s.solar })
      for (let i = 0; i < 7; i++) {
        const offset = [0, 0.066, 0.115, 0.045, -0.061, -0.118, -0.054][i]!,
          y = i * 0.131 + 0.049
        if (simple) {
          if (i % 2 === 0)
            part(y, y + 0.079, 0.742, 0.501, { ...at(0.022, offset - 0.068), ...ivory })
          continue
        }
        for (const n of signs)
          part(y, y + 0.055, 0.213, 0.483, {
            ...at(0.022 + 0.229 * n, -0.068 + n * offset, 2),
            ...rail,
          })
      }
      return
    }
    case '600018.SH': {
      part(0, 0.055, 0.854, 0.25, { ...at(0, 0.251, 0), ...pool })
      for (const x of [-0.193, 0.193]) {
        part(0, 0.77, 0.071, 0.199, { ...at(x, -0.012), ...rail, profile: taper(0.748, 0.39) })
        if (!simple) part(0.77, 0.954, 0.052, 0.052, { ...at(x, 0.007), ...red })
      }
      part(0.758, 0.831, 0.504, 0.806, { ...at(0, 0.012, 2), ...lattice })
      part(0.831, 1, 0.449, 0.094, { ...at(0, 0.009, 3), ...red, profile: taper(1, 0.686) })
      if (!simple) {
        const z = -0.216
        for (const n of signs) {
          part(0.264, 0.758, 0.024, 0.029, { ...at(0.071 * n, z, 2), ...metal })
          for (const m of signs)
            part(0, 0.093, 0.251, 0.094, {
              ...at(0.173 * n, -0.282 + 0.061 * m),
              ...(n === m ? red : amber),
            })
        }
        part(0.198, 0.264, 0.254, 0.143, { ...at(0, z, 2), ...blue })
        part(0, 0.099, 0.926, 0.038, { ...at(0, 0.132), ...stone })
      }
      return
    }
    case '302132.SZ': {
      const hall = at(0, -0.038)
      part(0, 0.359, 0.287, 0.668, { ...hall, ...glass, cap: s.edge })
      part(0.359, 1, 0.109, 0.326, { ...at(0, -0.193), ...blue, profile: taper(0.516, 0.439) })
      for (const n of signs) {
        const wing = { ...at(0.207 * n, 0.027, 2), yaw: n * 0.566 }
        part(0.312, 0.399, 0.454, 0.164, { ...wing, ...rail, profile: taper(0.927, 0.689) })
        part(0, 0.072, 0.228, 0.483, { ...at(0.27 * n, -0.024, 1), ...planted })
        if (!simple) {
          belt(0.363, 0.461, 0.175, { ...wing, ...red })
          part(0.072, 0.318, 0.041, 0.041, { ...at(0.297 * n, -0.013, 2), ...metal })
        }
      }
      if (!simple)
        part(0.026, 0.271, 0.22, 0.187, {
          ...at(0, 0.299, 2),
          ...clear,
          profile: taper(0.541, 0.787),
        })
      return
    }
    case '300408.SZ': {
      part(0, 0.367, 0.613, 0.612, { ...clear, cap: s.edge })
      for (let i = 0; i < 3; i++) {
        const theta = (i * Math.PI * 2) / 3 - 0.086
        const core = {
          ...at(Math.sin(theta) * 0.211, Math.cos(theta) * 0.211, 2),
          round: true,
          ring: true,
        } as const
        const h = [0.757, 1, 0.836][i]!
        if (simple) part(0.367, h, 0.304, 0.304, { ...core, ...ivory })
        else {
          part(0.367, 0.421, 0.333, 0.333, { ...core, ...rail })
          part(0.421, h - 0.041, 0.304, 0.304, { ...core, ...ivory })
          part(h - 0.041, h, 0.304, 0.304, { ...core, ...amber })
        }
      }
      return
    }
    case '001248.SZ': {
      part(0, 0.046, 0.866, 0.801, { ...pool })
      for (const n of signs) {
        const h = n === 1 ? 0.782 : 1,
          x = n * 0.214,
          z = -n * 0.109,
          mast = at(x, z)
        part(0.046, h - 0.12, 0.087, 0.087, {
          ...mast,
          ...ivory,
          round: true,
          profile: taper(0.508),
        })
        part(h - 0.169, h, 0.116, 0.163, { ...mast, ...rail, profile: flare(0.541) })
        if (!simple) {
          part(0.046, 0.133, 0.151, 0.151, { ...mast, ...amber, round: true })
          part(h - 0.154, h - 0.124, 0.368, 0.052, { ...at(x, z + 0.105, 2), ...ivory })
          part(h - 0.267, h - 0.107, 0.048, 0.053, {
            ...at(x, z + 0.108, 2),
            ...ivory,
            profile: flare(0.313),
          })
          part(h - 0.169, h - 0.095, 0.068, 0.093, { ...at(x, z + 0.126, 3), ...blue })
          part(0.105, 0.132, 0.057, 0.27 - z, { ...at(x, (0.27 + z) / 2), ...rail })
        }
      }
      part(0.046, 0.135, 0.621, 0.091, { ...at(0, 0.289, 2), ...sand })
      return
    }

    case '300999.SZ': {
      const core = at(-0.036, -0.154)
      part(0, 1, 0.661, 0.386, { ...core, ...lattice, cap: s.garden })
      part(0.641, 0.705, 0.677, 0.089, { ...at(0, 0.177, 2), ...metal })
      for (const x of [-0.236, 0, 0.236]) {
        const bin = { ...at(x, 0.187, 2), round: true }
        part(0, simple ? 0.641 : 0.568, 0.217, 0.217, { ...bin, ...ivory })
        if (!simple) {
          part(0.568, 0.651, 0.219, 0.219, { ...bin, ...amber, profile: taper(0.214) })
          for (const y of [0.124, 0.498]) belt(y, 0.226, 0.226, { ...bin, ...metal })
        }
      }
      if (!simple) part(0.613, 0.706, 0.088, 0.21, { ...at(0, 0.082, 2), ...rail })
      return
    }
    case '600019.SH': {
      part(0, 0.352, 0.729, 0.437, { ...stone })
      part(0.352, 0.567, 0.912, 0.212, { ...red })
      for (let i = -3; i <= 3; i++) {
        const x = i * 0.103
        if (simple && i % 3 !== 0) continue
        const h = 1 - Math.abs(i) * 0.071
        part(0, h, 0.075, 0.488, { ...at(x), ...metal })
        if (!simple) part(0.377, 0.477, 0.078, 0.515, { ...at(x, 0, 2), ...amber })
      }
      if (!simple) part(0.397, 0.464, 0.071, 0.413, { ...at(0.423, 0.079, 2), ...red })
      return
    }
    case '601600.SH': {
      const frame = at(0.027, -0.242)
      part(0, 0.817, 0.244, 0.228, { ...frame, ...lattice })
      part(0.699, 0.746, 0.653, 0.154, { ...frame, ...metal })
      for (const n of signs)
        part(0, 0.143, 0.587, 0.153, { ...at(-0.032, 0.158 + 0.119 * n), ...rail, cap: s.vent })
      for (const i of [-1, 0, 1]) {
        if (simple && i === -1) continue
        part(0.721, i ? 0.901 : 1, 0.041, 0.048, { ...at(0.027 + 0.223 * i, -0.242, 2), ...ivory })
        if (!simple)
          for (const n of signs)
            part(0.143, 0.189, 0.158, 0.108, {
              ...at(-0.032 + i * 0.184, 0.158 + 0.119 * n, 2),
              ...metal,
            })
      }
      return
    }
    case '600999.SH': {
      const rear = at(-0.146, -0.144)
      part(0, 1, 0.424, 0.426, { ...rear, ...glass, cap: s.vent })
      for (const n of signs) {
        const along = n === 1
        const wing = at(along ? 0.194 : -0.192, along ? -0.192 : 0.194)
        part(0, along ? 0.777 : 0.864, along ? 0.383 : 0.332, along ? 0.332 : 0.383, {
          ...wing,
          ...lattice,
          cap: s.garden,
        })
        if (!simple)
          for (const y of [0.336, 0.662])
            belt(y, along ? 0.406 : 0.356, along ? 0.356 : 0.406, { ...wing, ...rail })
      }
      const seam = at(0.031, 0.032, 2)
      part(0, 0.931, 0.134, 0.138, { ...seam, ...clear })
      part(0.085, 0.128, 0.369, 0.375, { ...at(0.169, 0.167, 2), ...amber, profile: taper(0.88) })
      if (!simple)
        for (let i = -1; i <= 1; i++)
          part(0.128, 0.492, 0.038, 0.051, { ...at(0.06 + i * 0.041, 0.122, 3), ...ivory })
      return
    }
    case '600050.SH': {
      for (const n of signs) {
        const axis = { ...at(0.173 * n, 0.103 * n), round: true, ring: true } as const
        const h = n === 1 ? 0.68 : 1
        part(0, h, 0.449, 0.509, { ...axis, ...glass, cap: s.edge })
        part(h * 0.641, h * 0.709, 0.488, 0.548, { ...axis, ...red })
        if (!simple)
          for (let i = 0; i < 4; i++) {
            const a = i * 1.571
            part(h * 0.661, h * 0.692, 0.048, 0.044, {
              ...at(0.173 * n + 0.243 * Math.cos(a), 0.103 * n + 0.266 * Math.sin(a), 3),
              ...light,
              round: true,
            })
          }
      }
      return
    }
    case '000063.SZ': {
      const core = at(-0.103, -0.066)
      part(0, 1, 0.417, 0.428, { ...core, ...glass, cap: s.vent })
      part(0, 0.21, 0.609, 0.281, { ...at(0.021, 0.203), ...lattice })
      part(0, 0.953, 0.064, 0.064, { ...at(0.143, -0.068), ...metal, round: true })
      for (const i of [0, 1, 2]) {
        const y = 0.284 + i * 0.233
        part(y, y + 0.171, 0.059, 0.163, {
          ...at(simple ? 0.191 : 0.226, -0.069, 2),
          ...ivory,
          profile: taper(0.794, 0.83),
        })
        if (!simple) {
          for (const j of signs)
            part(y + 0.035, y + 0.147, 0.084, 0.085, {
              ...at(0.154, -0.068 + 0.128 * j, 2),
              ...ivory,
              yaw: j * 0.426,
            })
          part(y - 0.016, y + 0.016, 0.211, 0.181, { ...at(0.151, -0.071, 2), ...blue })
        }
      }
      return
    }
    case '000568.SZ': {
      const halls = at(0, -0.176)
      part(0, 0.412, 0.693, 0.346, { ...halls, ...red })
      part(0.412, 0.554, 0.806, 0.432, { ...halls, ...stone, profile: taper(0.859, 0.333) })
      if (!simple)
        for (const x of [-0.195, 0, 0.195])
          part(0.112, 0.348, 0.109, 0.042, { ...at(x, 0.006, 2), ...glass })
      part(0.554, 0.836, 0.484, 0.221, { ...halls, ...red })
      part(0.836, 1, 0.639, 0.321, { ...halls, ...metal, profile: taper(0.823, 0.16) })
      part(0, 0.076, 0.679, 0.329, { ...at(-0.009, 0.218, 1), ...sand })
      if (!simple)
        for (const i of [-1, 1])
          for (const j of [-1, 1]) {
            const pit = at(-0.009 + 0.154 * i, 0.218 + 0.084 * j, 2)
            part(0.076, 0.103, 0.239, 0.127, { ...pit, ...metal, exposedTop: true })
            part(0.103, 0.117, 0.193, 0.093, { ...pit, ...stone, exposedTop: true })
          }
      return
    }
    case '601169.SH': {
      part(0, 0.839, 0.659, 0.541, { ...glass, cap: s.vent })
      part(0.839, 0.884, 0.544, 0.319, { ...clear, profile: taper(0.71, 0.874) })
      part(0, 0.195, 0.211, 0.198, { ...at(0, 0.268, 2), ...clear })
      for (const d of signs) {
        const z = 0.217 * d
        if (simple) {
          part(0.839, 1, 0.641, 0.037, { ...at(0, z), ...lattice })
          continue
        }
        part(0.963, 1, 0.639, 0.041, { ...at(0, z, 2), ...metal })
        for (const x of [-0.294, -0.099, 0.099, 0.294])
          part(0.839, 0.972, 0.034, 0.043, { ...at(x, z, 2), ...rail })
      }
      return
    }
    case '600926.SH': {
      const block = at(-0.036, -0.101)
      part(0, 1, 0.527, 0.446, { ...block, ...lattice, cap: s.vent })
      part(0, 0.053, 0.687, 0.083, { ...at(-0.026, 0.359), ...pool })
      for (let i = 0; i < 3; i++) {
        const y = 0.763 - i * 0.275,
          x = 0.026 - i * 0.035,
          z = 0.081 + i * 0.053
        part(y, y + 0.057, 0.578 + i * 0.059, 0.238 + i * 0.041, {
          ...at(x, z, 2),
          ...ivory,
          profile: flare(0.941, 0.782),
        })
        if (!simple)
          part(y - 0.183, y, 0.486 + i * 0.021, 0.171 + i * 0.048, {
            ...at(x, z - 0.014, 2),
            ...glass,
          })
      }
      return
    }
    case '601111.SH': {
      const body = at(0.003, -0.028)
      part(0, 0.621, 0.317, 0.693, { ...body, ...glass })
      part(0.621, 1, 0.461, 0.744, { ...body, ...amber, profile: taper(0.345, 0.713) })
      for (const n of signs) {
        const concourse = { ...at(0.256 * n, 0.112), yaw: -0.417 * n }
        part(0, 0.353, 0.173, 0.558, { ...concourse, ...clear })
        part(0.353, 0.444, 0.193, 0.574, { ...concourse, ...amber, profile: taper(0.72, 0.938) })
      }
      if (!simple)
        for (let i = -2; i <= 2; i++)
          part(0.951, 1, 0.212, 0.054, {
            ...at(0.004, -0.027 + 0.119 * i, 2),
            ...red,
            profile: taper(0.874, 0.269),
          })
      return
    }

    case '000792.SZ': {
      part(0, 0.106, 0.847, 0.807, { ...ivory })
      for (const d of signs)
        for (const k of signs) {
          if (!simple || d === 1)
            part(0.106, 0.113, 0.352, 0.341, {
              ...at(0.191 * d, 0.182 * k, 1),
              ...(d === k ? pool : blue),
              exposedTop: true,
            })
        }
      const deck = at(-0.147, -0.143, 2)
      part(0.106, 0.868, 0.148, 0.148, { ...deck, ...ivory, round: true, profile: taper(0.456) })
      part(0.868, 1, 0.302, 0.303, {
        ...deck,
        ...glass,
        round: true,
        profile: flare(0.457),
        cap: s.edge,
      })
      part(0.113, 0.169, 0.092, 0.729, { ...at(0.011, 0.018, 2), ...sand })
      if (!simple)
        for (const n of signs)
          part(0.113, 0.172, 0.232, 0.044, { ...at(-0.092, n * 0.103, 2), ...sand })
      return
    }
    case '600886.SH': {
      const mountain = at(-0.287, 0.033)
      part(0, 1, 0.263, 0.753, { ...mountain, ...stone, profile: taper(0.4, 0.694) })
      for (const n of signs) {
        const h = n === 1 ? 0.312 : 0.656,
          x = 0.036 + n * 0.043
        part(0, h, 0.639, 0.353, { ...at(x, 0.189 * n), ...metal })
        part(h, h + 0.022, 0.492, 0.313, { ...at(x - 0.037, 0.189 * n, 2), ...pool })
        if (!simple) {
          part(h, h + 0.139, 0.133, 0.308, {
            ...at(x + 0.253, 0.189 * n, 2),
            ...lattice,
            cap: s.vent,
          })
          for (const j of signs)
            part(h * 0.27, h, 0.074, 0.06, {
              ...at(x + 0.091 * j, 0.189 * n + 0.177, 3),
              ...ivory,
              profile: taper(0.761),
            })
        }
      }
      return
    }
    case '300476.SZ': {
      const deck = at(0, -0.081)
      for (const x of [-0.239, 0, 0.239]) {
        part(0, 1, 0.184, 0.421, { ...at(x, -0.081), ...planted })
        if (!simple)
          for (const y of [0.179, 0.476, 0.769])
            part(y, y + 0.094, 0.082, 0.098, { ...at(x, 0.161, 2), ...amber })
      }
      part(0.986, 1, 0.642, 0.039, { ...deck, ...amber })
      if (!simple)
        for (const x of [-0.239, 0.239])
          part(0.977, 1, 0.092, 0.093, { ...at(x, -0.081, 2), ...amber, round: true })
      return
    }
    case '301666.SZ': {
      const spine = at(0.03, -0.104)
      part(0, 1, 0.552, 0.298, { ...spine, ...lattice, cap: s.edge })
      for (const n of signs) {
        const x = n * 0.213 + 0.027
        part(0, 0.972, 0.088, 0.446, { ...at(x, -0.071, 2), ...rail })
        for (const y of [0.264, 0.612])
          if (n === 1 || !simple)
            part(y, y + 0.238, 0.147, 0.177, { ...at(n * 0.085 + 0.026, 0.071, 2), ...stone })
      }
      part(0, 0.169, 0.384, 0.27, { ...at(0.027, 0.056, 2), ...amber })
      if (!simple)
        for (let i = -2; i <= 2; i++)
          part(0.025, 0.156, 0.023, 0.039, { ...at(0.027 + 0.064 * i, 0.193, 3), ...metal })
      return
    }
    case '688082.SH': {
      for (const x of [-0.272, 0.272]) {
        const wing = at(x, -0.088)
        part(0, 0.739, 0.242, 0.484, { ...wing, ...ivory, cap: s.vent })
        for (const y of [0.182, 0.494]) belt(y, 0.26, 0.503, { ...wing, ...blue })
      }
      const pod = { ...at(0, 0.057, 2), round: true }
      part(0, 0.872, 0.369, 0.447, { ...pod, ...clear })
      part(0.872, 1, 0.432, 0.41, { ...pod, ...pool, ring: true })
      if (!simple) {
        for (const y of [0.242, 0.571, 0.853]) belt(y, 0.385, 0.473, { ...pod, ...rail })
        part(0, 0.102, 0.746, 0.14, { ...at(0, 0.292, 2), ...lattice })
      }
      return
    }
    case '300433.SZ': {
      part(0, 0.194, 0.796, 0.696, { ...lattice, cap: s.edge })
      for (const n of [-1, 0, 1]) {
        const slab = { ...at(0.058 * n, 0.186 * n, 1), yaw: -0.147 * n }
        const y = n === -1 ? 1 : n === 1 ? 0.662 : 0.839
        part(0.194, y, 0.591, 0.068, { ...slab, ...clear })
        belt(y - 0.019, 0.608, 0.092, { ...slab, ...pool })
        if (!simple)
          for (const d of signs)
            part(0.194, y, 0.025, 0.081, {
              ...at(0.058 * n + d * 0.284, 0.186 * n + 0.042 * d * n, 2),
              ...light,
            })
      }
      return
    }
    case '600111.SH': {
      const warehouse = at(0.118, -0.088)
      part(0, 1, 0.459, 0.413, { ...warehouse, ...lattice, cap: s.vent })
      for (let i = 1; i <= 4; i++)
        if (!simple || i === 2)
          part(0.187 * i, 0.187 * i + 0.041, 0.481, 0.267, { ...at(0.117, 0.13, 2), ...rail })
      const arm = at(-0.261, 0.021, 2)
      part(0, 0.527, 0.094, 0.131, { ...arm, ...amber })
      part(0.516, 0.603, 0.256, 0.153, { ...at(-0.172, 0.037, 2), ...red })
      part(0.399, 0.553, 0.048, 0.052, { ...at(-0.069, 0.073, 3), ...amber })
      if (!simple) {
        part(0, 0.034, 0.781, 0.094, { ...at(0, 0.317, 2), ...stone })
        part(0.034, 0.085, 0.156, 0.094, { ...at(0.162, 0.317, 3), ...red })
        for (const x of [-0.028, 0.242])
          part(0.184, 0.865, 0.031, 0.061, { ...at(x, 0.245, 3), ...metal })
      }
      return
    }
    case '601229.SH': {
      const base = at(0, -0.053)
      part(0, 0.236, 0.735, 0.499, { ...base, ...ivory })
      part(0.236, 0.82, 0.735, 0.499, { ...base, ...sand })
      part(0.82, 1, 0.737, 0.506, { ...base, ...ivory, cap: s.edge })
      const gate = at(0.005, 0.214, 2)
      part(0, 0.234, 0.25, 0.064, { ...gate, ...stone })
      part(0.234, 0.328, 0.25, 0.064, { ...gate, ...stone, profile: taper(0.527, 1) })
      if (!simple) {
        belt(0.816, 0.757, 0.521, { ...base, ...rail })
        for (const n of signs) {
          part(0, 0.264, 0.071, 0.113, { ...at(0.005 + n * 0.159, 0.236, 3), ...ivory })
          for (const m of [0.424, 0.63])
            part(m, m + 0.117, 0.161, 0.05, { ...at(n * 0.213, 0.198, 2), ...glass })
        }
        part(0.263, 0.374, 0.364, 0.106, {
          ...at(0.005, 0.216, 2),
          ...ivory,
          profile: taper(0.604),
        })
        for (const i of [-1, 0, 1])
          part(0, 0.264, 0.019, 0.019, { ...at(0.005 + 0.065 * i, 0.258, 3), ...amber })
      }
      return
    }
    default:
      plan satisfies never
  }
}
