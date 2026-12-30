import type { PathStudiesPlan } from './secondSites'
import type { SiteParts } from './siteParts'
export function pathShape(plan: PathStudiesPlan, model: SiteParts) {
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
    case 'NVO': {
      const core = { ...at(0.014, -0.032), round: true, ring: true } as const
      part(0, 0.079, 0.824, 0.824, { ...core, ...stone })
      part(0.079, 0.962, 0.698, 0.698, { ...core, ...glass })
      part(0.962, 1, 0.724, 0.724, { ...core, ...ivory })
      // Each tread meets the next at the outer radius, even on tall towers.
      if (!simple)
        for (let n = 0; n < 14; n++) {
          const yaw = (2 * Math.PI * n) / 14 - 0.805,
            h = 0.051 + n * 0.065
          part(h, h + 0.072, 0.199, 0.133, {
            ...at(0.014 + 0.362 * Math.sin(yaw), -0.032 + 0.362 * Math.cos(yaw)),
            yaw,
            ...ivory,
          })
        }
      return
    }
    case 'APH': {
      part(0, 0.204, 0.814, 0.791, { ...ivory, cap: s.solar })
      part(0.486, 0.534, 0.598, 0.117, { ...at(0, -0.079), ...amber })
      for (const x of signs) {
        const pin = at(x * 0.221, -0.079),
          h = x < 0 ? 0.777 : 1
        part(0.204, h - 0.133, 0.27, 0.384, { ...pin, ...blue, profile: taper(0.707, 0.917) })
        part(h - 0.133, h, 0.145, 0.215, { ...pin, ...amber, cap: s.chip })
        for (const y of [0.29, 0.337, 0.384]) belt(y, 0.272, 0.391, { ...pin, ...metal })
        if (!simple) part(0.198, 0.242, 0.097, 0.478, { ...at(x * 0.221, 0.202, 2), ...amber })
      }
      if (!simple) part(0.21, 0.296, 0.529, 0.117, { ...at(0, 0.323, 2), ...stone })
      return
    }
    case 'TTE': {
      const h = [0.526, 0.794, 1, 0.898, 0.653]
      h.forEach((top, i) => {
        const tube = at((i - 2) * 0.139, [0.051, -0.111, 0.013, -0.068, 0.091][i])
        part(0, top, 0.256, 0.335, { ...tube, ...glass, yaw: Math.PI * 0.25, cap: s.solid })
        belt(top - 0.037, 0.272, 0.349, { ...tube, ...rail, yaw: Math.PI * 0.25 })
        if (!simple && i % 2 === 1) part(0.011, top - 0.04, 0.059, 0.449, { ...tube, ...clear })
      })
      part(0, 0.121, 0.838, 0.622, { ...stone, cap: s.solid })
      return
    }
    case 'KLAC': {
      const green = { ...glass, cap: s.garden }
      part(0, 1, 0.371, 0.618, { ...at(-0.236, -0.068), ...green })
      part(0, 0.792, 0.31, 0.612, { ...at(0.256, 0.07), ...green })
      part(0, 0.953, 0.153, 0.506, { ...at(0.026), ...clear })
      part(0.787, 0.83, 0.144, 0.516, { ...at(0.026), ...ivory })
      if (!simple) {
        for (const n of signs) {
          const side = at(0.246 * n, 0.07 * n)
          for (const y of [0.243, 0.46, 0.677])
            belt(y, n === 1 ? 0.332 : 0.368, 0.648, { ...side, ...rail })
          for (const m of [0, 1, 2])
            part(0, 0.07 + 0.015 * m, 0.103, 0.117, {
              ...at(n * (0.17 + 0.111 * m), -n * 0.324, 3),
              ...planted,
              round: true,
              profile: taper(0.649),
            })
        }
      }
      return
    }
    case 'TD': {
      const shaft = at(-0.11, -0.11)
      part(0, 0.109, 0.438, 0.368, { ...shaft, ...clear })
      part(0.109, 0.978, 0.544, 0.49, { ...shaft, ...stone })
      part(0.978, 1, 0.513, 0.443, { ...shaft, ...metal })
      part(0, 0.092, 0.374, 0.328, { ...at(0.236, 0.233), ...glass, cap: s.solid })
      part(0.092, 0.125, 0.445, 0.385, { ...at(0.236, 0.233), ...stone })
      if (!simple) {
        for (let n = -2; n <= 2; n++)
          part(0, 0.977, 0.019, 0.505, { ...at(n * 0.119 - 0.11, -0.11), ...metal })
        for (let n = 1; n <= 7; n++) belt(n * 0.122, 0.551, 0.501, { ...shaft, ...rail })
      }
      return
    }
    case 'ARM': {
      for (const x of signs)
        for (const z of signs) {
          const tower = at(x * 0.216, z * 0.198),
            h = 0.84 - 0.087 * x - 0.073 * z
          part(0, h, 0.326, 0.311, { ...tower, ...lattice, cap: s.chip })
          if (!simple) {
            const y = 0.375 + x * 0.145 + z * 0.079
            part(y, y + 0.064, 0.184, 0.279, { ...at(0, z * 0.198), ...blue })
            part(y + 0.124, y + 0.179, 0.252, 0.125, { ...at(x * 0.216, 0), ...ivory })
          }
        }
      part(0, 0.086, 0.762, 0.724, { ...clear, cap: s.garden })
      return
    }
    case 'UNP': {
      part(0, 0.091, 0.869, 0.86, { ...stone })
      const lookout = at(0.225, -0.216)
      part(0.091, 0.813, 0.131, 0.161, { ...lookout, ...ivory, profile: flare(0.681, 0.763) })
      part(0.813, 0.973, 0.321, 0.268, { ...lookout, ...glass, profile: flare(0.719) })
      part(0.973, 1, 0.349, 0.296, { ...lookout, ...amber })
      for (const [x, z, mat] of [
        [-0.19, -0.079, red],
        [0.019, 0.238, blue],
      ] as const)
        part(simple ? 0.091 : 0.102, 0.202, 0.091, 0.281, { ...at(x, z, 3), ...mat })
      if (!simple)
        for (const x of [-0.33, -0.191, -0.052, 0.039, 0.165, 0.294]) {
          const railZ = x > 0.1 ? 0.178 : 0.121
          part(0.089, 0.105, 0.049, x > 0.1 ? 0.481 : 0.582, { ...at(x, railZ, 2), ...metal })
          part(0.089, 0.105, 0.039, 0.267, {
            ...at(x * 0.797, x > 0.1 ? -0.143 : -0.282, 2),
            ...metal,
            yaw: x * 0.793,
          })
        }
      return
    }
    case 'NEE': {
      part(0, 0.104, 0.902, 0.856, { cap: s.solar, ...stone })
      for (let i = 0; i < 4; i++) {
        const level = 0.37 + 0.21 * i,
          slot = at(-0.31 + 0.197 * i, -0.213)
        part(0.104, level, 0.161, 0.291, { ...slot, ...blue })
        belt(level - 0.049, 0.17, 0.302, { ...slot, ...light })
        if (!simple)
          for (const z of [0.103, 0.298]) {
            part(0.103, 0.201, 0.176, 0.137, { ...at(-0.299 + i * 0.2, z, 2), ...ivory })
          }
      }
      return
    }
    case 'TMUS': {
      const pink = { skin: s.enamel, color: { r: 0.846, g: 0.052, b: 0.373 } }
      for (const n of signs) {
        const wing = at(0.236 * n, 0.065 * n)
        part(0, n === 1 ? 0.821 : 1, 0.295, 0.591, { ...wing, ...glass, cap: s.garden })
        for (const y of [0.276, 0.542, 0.779]) belt(y, 0.315, 0.607, { ...wing, ...rail })
      }
      for (const i of [0, 1])
        part(0.321 + i * 0.329, 0.408 + i * 0.329, 0.368, 0.183, {
          ...at(0, 0.11 - i * 0.218, 2),
          ...pink,
        })
      part(0, 0.146, 0.601, 0.21, { ...at(0, 0.285), ...stone })
      if (!simple)
        for (let i = 0; i < 5; i++)
          part(0, 0.033 * (i + 1), 0.297, 0.045, { ...at(0.033, 0.439 - i * 0.042, 3), ...ivory })
      return
    }
    case 'QCOM': {
      const lab = at(0, 0.147)
      part(0, 0.18, 0.784, 0.491, { ...lab, ...clear })
      part(0.18, 0.219, 0.851, 0.567, { ...lab, ...blue })
      if (!simple) part(0.215, 0.228, 0.293, 0.292, { ...at(0.113, 0.155, 2), skin: s.chip })
      for (let i = 0; i < 3; i++) {
        const fin = at(-0.268 + i * 0.258, -0.217 + i * 0.043),
          top = 1 - i * 0.172
        part(0, top, 0.178, 0.36, { ...fin, ...rail, profile: flare(0.417, 0.803), yaw: -0.188 })
        if (!simple) {
          part(0.165, top - 0.072, 0.038, 0.393, { ...fin, ...blue })
          for (const y of [0.268, 0.33, 0.392]) belt(y, 0.15, 0.383, { ...fin, ...metal })
        }
      }
      return
    }

    case 'DHR': {
      part(0, 0.166, 0.823, 0.679, { ...clear, cap: s.clinic })
      part(0.363, 0.425, 0.802, 0.453, { ...at(0, 0.01, 1.5), ...ivory })
      for (let i = 0; i < 3; i++) {
        const needle = { ...at((i - 1) * 0.242, 0.057 * (1 - i), 2), round: true },
          top = [0.677, 1, 0.808][i]
        if (!simple)
          part(0.166, 0.366, 0.194, 0.194, {
            ...at((i - 1) * 0.242, 0.057 * (1 - i), 1),
            round: true,
            ...glass,
          })
        part(simple ? 0.166 : 0.425, top, 0.194, 0.194, { ...needle, ...glass, cap: s.clinic })
        if (!simple) {
          part(top - 0.094, top, 0.229, 0.229, { ...needle, ...(i === 1 ? red : blue) })
          belt(0.492, 0.208, 0.208, { ...needle, ...rail })
        }
      }
      return
    }
    case 'ADI': {
      part(0, 0.188, 0.887, 0.701, { ...stone, cap: s.chip })
      for (const x of signs) {
        const hall = at(0.23 * x, -0.117)
        part(0.188, x === 1 ? 1 : 0.757, 0.391, 0.406, { ...hall, ...lattice })
        if (!simple) {
          for (let j = 0; j < 6; j++) {
            const h = 0.438 + 0.191 * Math.sin(j * 0.775 - 0.793)
            part(0.184, x < 0 ? h : x * 0.108 * Math.round(h / 0.108), 0.057, 0.121, {
              ...at(0.226 * x - 0.155 + 0.062 * j, 0.21, 2),
              ...(x < 0 ? amber : blue),
            })
          }
        }
      }
      for (const n of signs)
        part(0.584, 0.679, 0.371, 0.476, { ...at(-0.235, -0.117, 2), ...metal, yaw: n * 0.384 })
      return
    }
    case 'SAN': {
      part(0, 0.142, 0.844, 0.888, { ...planted, cap: s.garden })
      part(0.142, 1, 0.609, 0.214, { ...at(0, -0.302), ...lattice, cap: s.solar })
      for (const n of signs) {
        part(0.142, 0.576, 0.242, 0.576, { ...at(n * 0.288, 0.089), ...glass, cap: s.solar })
        if (!simple) {
          for (const y of [0.239, 0.374, 0.506])
            belt(y, 0.252, 0.589, { ...at(n * 0.288, 0.089), ...sand })
          part(0.141, 0.246, 0.086, 0.497, { ...at(0.11 * n, 0.088), ...planted, round: true })
        }
      }
      part(0.142, 0.255, 0.283, 0.075, { ...at(0, -0.179, 2), ...clear })
      belt(0.619, 0.625, 0.234, { ...at(0, -0.302), ...ivory })
      return
    }
    case 'SCHW': {
      for (const n of signs) {
        const a = at(n * 0.194, n * 0.114)
        part(0, n === 1 ? 0.746 : 1, 0.322, 0.58, { ...a, ...glass, yaw: n * 0.171, cap: s.garden })
        for (let i = 1; i <= 5; i++) belt(i * 0.142, 0.34, 0.611, { ...a, ...rail, yaw: n * 0.171 })
        if (!simple)
          part(0, 0.125, 0.164, 0.159, { ...at(0.199 * n, -0.295 * n), ...planted, round: true })
      }
      part(0, 0.286, 0.517, 0.211, { ...at(0, -0.029), ...clear })
      part(0.286, 0.333, 0.574, 0.244, { ...at(0, -0.029), ...ivory })
      return
    }
    case 'BUD': {
      const brick = { skin: s.enamel, color: { r: 0.567, g: 0.236, b: 0.152 } }
      part(0, 0.476, 0.721, 0.483, { ...at(0, 0.073), ...glass, cap: s.vent })
      const keep = at(-0.242, 0.198, 2)
      part(0, 0.965, 0.325, 0.34, { ...keep, ...brick })
      part(0.885, simple ? 1 : 0.938, 0.368, 0.388, { ...keep, ...sand })
      for (const x of signs) {
        part(0, x === 1 ? 0.663 : 0.72, 0.236, 0.236, {
          ...at(0.088 + x * 0.132, -0.206),
          ...amber,
          round: true,
          profile: taper(0.724),
        })
        if (!simple) {
          for (const z of signs)
            part(0.932, 1, 0.094, 0.123, {
              ...at(-0.242 + 0.118 * x, 0.198 + 0.112 * z, 3),
              ...brick,
            })
          for (const y of [0.439, 0.718])
            part(y, y + 0.112, 0.052, 0.05, { ...at(-0.242 + x * 0.072, 0.358, 3), ...stone })
        }
      }
      for (const y of [0.322, 0.617, 0.865]) belt(y, 0.349, 0.359, { ...keep, ...ivory })
      return
    }
    case 'TJX': {
      part(0, 1, 0.572, 0.581, { ...at(0, -0.099), ...glass, cap: s.garden })
      for (const x of signs) {
        const side = at(0.277 * x, 0.192, 2),
          yaw = x * 0.564
        part(0, 0.81, 0.209, 0.307, { ...side, ...sand, yaw, profile: flare(0.471) })
        for (const y of [0.16, 0.33, 0.5, 0.67]) belt(y, 0.22, 0.329, { ...side, ...ivory, yaw })
      }
      part(0.413, 0.918, 0.114, 0.088, { ...at(0.04, 0.219, 2), ...red })
      if (!simple)
        part(0.818, 0.896, 0.068, 0.096, { ...at(0.04, 0.222, 2), ...ivory, round: true })
      return
    }
    case 'HDB': {
      part(0, 1, 0.612, 0.514, { ...at(0, -0.13), ...blue, cap: s.solid })
      part(0.411, 0.733, 0.285, 0.135, { ...at(0, 0.136), ...clear })
      for (const n of signs) {
        part(0, 0.879, 0.113, 0.191, { ...at(n * 0.28, 0.232, 2), ...red })
        if (!simple)
          for (const j of [-1, 0, 1])
            part(0.042, 0.961, 0.031, 0.047, { ...at(0.15 * n + 0.096 * j, 0.131, 1.5), ...metal })
      }
      for (const y of [0.247, 0.792])
        part(y, y + 0.087, 0.614, 0.194, { ...at(0, 0.232, 2), ...red })
      if (!simple) part(0, 0.209, 0.384, 0.202, { ...at(0, 0.265, 2), ...clear })
      return
    }
    case 'SONY': {
      const rise = 0.2
      for (let i = 0; i < 5; i++) {
        const y = i * rise,
          offset = [0.092, -0.045, 0.047, -0.065, 0.021][i]
        const deck = at(offset, 0.022 * i - 0.059, i + 1)
        part(simple ? y : y + 0.146, (i + 1) * rise, 0.731, 0.689, {
          ...deck,
          ...(simple ? glass : rail),
          cap: i === 4 ? s.garden : undefined,
          profile: flare(0.936),
        })
        if (!simple) {
          part(y, y + 0.146, 0.382, 0.374, { ...at(-offset, -0.051, i + 1), ...glass })
          for (const n of i < 3 ? signs : [i === 3 ? -1 : 1])
            part(y, y + 0.152, 0.032, 0.036, { ...at(n * 0.251 + offset, 0.189, i + 1), ...metal })
        }
      }
      return
    }
    case 'COP': {
      part(0, 0.062, 0.881, 0.882, { ...pool, cap: s.basin })
      const gold = { skin: s.enamel, color: { r: 0.939, g: 0.632, b: 0.092 } }
      for (const n of signs) {
        const rig = at(0.23 * n, 0.143 * n, 2)
        part(0.054, 0.42, 0.297, 0.319, {
          ...at(0.23 * n, 0.143 * n, 1),
          ...lattice,
          profile: taper(0.658),
        })
        part(0.402, 0.536, 0.397, 0.422, { ...rig, ...stone, cap: s.vent })
        if (!simple) {
          part(0.519, n === 1 ? 0.677 : 1, 0.181, 0.182, {
            ...rig,
            ...(n === 1 ? ivory : lattice),
            profile: taper(0.417),
          })
          for (const x of signs)
            part(0.064, 0.426, 0.05, 0.065, {
              ...at(n * 0.23 + x * 0.135, n * 0.143 + 0.145, 1),
              ...amber,
            })
        }
      }
      if (simple)
        part(0.506, 1, 0.181, 0.182, { ...at(-0.23, -0.143), ...lattice, profile: taper(0.414) })
      else
        for (const x of signs)
          part(0.411, 0.46, 0.51, 0.047, { ...at(x * 0.041, -x * 0.074, 3), ...gold, yaw: -0.547 })
      return
    }
    case 'APP': {
      for (const n of signs) {
        const rear = n < 0,
          slot = at(0.119 * n, 0.158 * n),
          h = rear ? 1 : 0.733,
          w = rear ? 0.511 : 0.474
        part(0, h, w, 0.258, { ...slot, ...stone })
        part(0.088, h - 0.067, w - 0.061, 0.039, {
          ...at(0.119 * n, 0.158 * n + 0.127),
          ...(rear ? glass : blue),
        })
        if (!simple) {
          part(0.019, 0.058, 0.079, 0.033, { ...at(0.119 * n, 0.158 * n + 0.124), ...metal })
          for (const k of [0, 1, 2])
            part(0.127 + k * 0.13, 0.224 + k * 0.13, w - 0.147, 0.029, {
              ...at(0.119 * n, 0.158 * n + 0.151),
              ...[ivory, pool, amber][k],
            })
        }
      }
      return
    }
    case 'UL': {
      for (const n of [-1, 0, 1]) {
        const slot = at(0.271 * n, -0.072 * n * n),
          yaw = n * 0.278,
          h = n === 0 ? 1 : 0.824
        part(0, h, 0.285, 0.46, { ...slot, ...glass, yaw, cap: s.solid })
        if (!simple) {
          for (const x of [-0.088, 0.088]) {
            const col = at(
              0.271 * n + x + 0.22 * Math.sin(yaw),
              -0.072 * n * n + 0.219 - x * Math.sin(yaw),
              2,
            )
            part(0.209, 0.699, 0.051, 0.051, { ...col, ...ivory, round: true })
            if (n === 0) part(0.675, 0.722, 0.076, 0.076, { ...col, ...ivory })
          }
          belt(0.726, 0.294, 0.603, { ...slot, ...rail, yaw })
        }
      }
      return
    }
    case 'ISRG': {
      part(0, 0.291, 0.842, 0.746, { ...clear, cap: s.clinic })
      for (const n of signs) {
        const column = at(0.311 * n, -n * 0.097)
        const h = n < 0 ? 1 : 0.877
        part(0.287, h, 0.163, 0.244, { ...column, ...ivory, profile: taper(0.749) })
        part(h - 0.145, h - 0.041, 0.248, 0.167, { ...at(0.212 * n, -n * 0.097, 2), ...metal })
        if (!simple) {
          part(h - 0.204, h - 0.08, 0.072, 0.081, { ...at(0.116 * n, -n * 0.097, 3), ...blue })
          part(h - 0.274, h - 0.153, 0.028, 0.029, { ...at(0.116 * n, -n * 0.097, 3), ...stone })
          for (const y of [0.348, 0.457, 0.749]) belt(y, 0.159, 0.239, { ...column, ...rail })
        }
      }
      part(0.28, 0.42, 0.243, 0.212, { ...at(0, 0.006, 2), ...glass, cap: s.clinic })
      return
    }
    case 'LMT': {
      part(0, 0.428, 0.832, 0.524, { ...at(0, 0.115), ...stone, cap: s.vent })
      part(0, 1, 0.258, 0.292, { ...at(-0.036, -0.257), ...lattice, profile: taper(0.57, 0.769) })
      for (const x of signs) {
        const wing = at(0.187 * x, 0.084, 2)
        part(0.415, 0.516, 0.407, 0.295, {
          ...wing,
          ...metal,
          yaw: x * 0.45,
          profile: taper(0.55, 0.422),
        })
        if (!simple)
          for (const y of [0.058, 0.132, 0.206, 0.28, 0.354])
            part(y, y + 0.047, 0.303, 0.024, { ...at(x * 0.162, 0.377, 2), ...rail })
      }
      part(0.354, 0.4, 0.693, 0.081, { ...at(0, 0.387, 2), ...ivory })
      return
    }
    default:
      plan satisfies never
  }
}
