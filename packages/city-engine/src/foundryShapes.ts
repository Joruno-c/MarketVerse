import type { FoundryStudiesPlan } from './secondSites'
import type { SiteParts } from './siteParts'
export function foundryShape(plan: FoundryStudiesPlan, model: SiteParts) {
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
    case '601985.SH': {
      for (const v of signs) {
        const box = at(0.226 * v, -0.134)
        part(0, 0.417, 0.425, 0.461, { ...box, ...stone, cap: s.solid })
        part(0.417, simple ? 1 : 0.853, 0.328, 0.328, {
          ...box,
          ...ivory,
          round: true,
          profile: taper(0.805),
        })
        if (!simple) {
          for (const y of [0.475, 0.747, 0.855])
            belt(y, 0.344 - 0.143 * (y - 0.417), 0.344 - 0.143 * (y - 0.417), {
              ...box,
              ...blue,
              round: true,
            })
          part(0.853, 1, 0.27, 0.27, { ...box, ...metal, round: true, profile: taper(0.45) })
        }
      }
      part(0, 0.329, 0.798, 0.232, { ...at(0, 0.227, 2), ...glass })
      part(0, 0.06, 0.842, 0.119, { ...at(0.023, 0.383, 3), ...pool })
      if (!simple)
        for (const x of [-0.231, 0, 0.231])
          part(0.329, 0.391, 0.082, 0.181, { ...at(x, 0.23, 2), skin: s.vent })
      return
    }
    case '601668.SH': {
      const widths = [0.851, 0.666, 0.591, 0.615, 0.711, 0.793],
        heights = [0, 0.27, 0.55, 0.766, 0.927, 1]
      for (let i = 0; i < 5; i++) {
        const a = widths[i],
          b = widths[i + 1],
          broad = Math.max(a, b)
        const skin = i === 4 ? clear : glass
        const h = heights[i]
        part(h, heights[i + 1], broad, broad * 0.914, {
          ...at(0),
          ...skin,
          profile: a > b ? taper(b / a) : flare(a / b),
        })
        if (!simple) {
          const d = broad * 0.914
          const ratio = (0.5 * (a + b)) / broad
          for (const face of signs) {
            const wing = at(0, face * d * ratio * 0.5)
            part(h, heights[i + 1], 0.041, (Math.abs(a - b) * 0.5 + 0.015) * 0.914, {
              ...wing,
              ...rail,
            })
          }
        }
      }
      if (!simple) {
        belt(0.92, 0.733, 0.669, { ...at(0, 0, 1.7), ...amber })
        belt(0.973, 0.803, 0.736, { ...at(0, 0, 1.7), ...light })
      }
      return
    }
    case '601766.SH': {
      const sun = { skin: s.enamel, color: { r: 0.964, g: 0.62, b: 0.08 } }
      for (const sign of signs) {
        const car = at(0.209 * sign, -0.056)
        part(0, 0.247, 0.346, 0.738, { ...car, ...stone })
        part(0.247, 1, 0.308, 0.771, { ...car, ...ivory, profile: taper(0.741, 0.836) })
        if (!simple) {
          for (const j of [0.37, 0.51, 0.65, 0.79]) {
            const d = 0.752 - 0.152 * (j - 0.37)
            part(j, j + 0.067, 0.251, d, { ...car, ...blue })
          }
          part(0.929, 1, 0.24, 0.598, { ...car, ...metal, cap: s.vent })
        }
      }
      part(0, 0.581, 0.093, 0.909, { ...at(0), ...sun })
      if (!simple)
        for (const z of [-0.424, 0.34]) part(0.173, 0.279, 0.641, 0.04, { ...at(0, z), ...sun })
      return
    }
    case '603268.SH': {
      part(0, 0.093, 0.865, 0.846, { ...pool })
      for (const side of signs) {
        const rail = at(side * 0.334, -0.114)
        part(0.093, 1, 0.139, 0.243, { ...rail, ...red, profile: taper(0.72, 0.538) })
        if (!simple) {
          part(0.093, 0.341, 0.184, 0.816, { ...at(0.339 * side), ...metal, cap: s.solid })
          part(0.637, 0.959, 0.114, 0.132, { ...rail, ...lattice })
        }
      }
      part(0.895, 1, 0.889, 0.188, { ...at(0, -0.114, 2), ...red })
      const vessel = at(0, 0.027)
      part(0.093, 0.492, 0.407, 0.564, { ...vessel, ...blue, profile: flare(0.677, 0.948) })
      part(0.375, 0.606, 0.217, 0.224, { ...at(0, -0.127, 1.5), ...ivory, cap: s.vent })
      if (!simple) {
        for (const s of signs) {
          part(0.208, 0.49, 0.203, 0.283, {
            ...at(s * 0.068, 0.288, 2),
            yaw: -s * 0.496,
            ...blue,
            profile: flare(0.716),
          })
          part(0.589, 0.896, 0.017, 0.018, { ...at(s * 0.096, -0.114, 2), ...amber })
        }
        belt(0.921, 0.903, 0.221, { ...at(0, -0.114, 2), ...metal })
      }
      return
    }
    case '601818.SH': {
      for (const sign of signs) {
        const body = at(0.236 * sign, -0.04)
        part(0, sign === 1 ? 0.86 : 1, 0.331, 0.635, { ...body, ...glass, cap: s.solid })
        part(0.071, sign === 1 ? 0.825 : 0.973, 0.052, 0.652, {
          ...body,
          x: sign * 0.373,
          ...ivory,
        })
        if (!simple) {
          for (const y of [0.177, 0.329, 0.481, 0.633, 0.785])
            belt(y, 0.345, 0.653, { ...body, ...rail })
        }
      }
      part(0.111, 0.377, 0.161, 0.866, { ...at(0, 0, 1.1), ...red })
      part(0.619, 0.711, 0.197, 0.49, { ...at(0, -0.012, 1.2), ...clear })
      if (!simple) part(0, 0.163, 0.184, 0.133, { ...at(0, 0.298, 1.4), ...amber })
      return
    }
    case '601898.SH': {
      for (let i = 0; i < 4; i++) {
        const x = 0.061 * i,
          z = -0.039 * i
        const cliff = at(x, z, i + 1)
        const low = 0.211 * i
        part(low, low + 0.211, 0.85 - 0.171 * i, 0.847 - 0.135 * i, {
          ...cliff,
          ...sand,
          cap: s.garden,
        })
        if (!simple) belt(low + 0.063, 0.87 - 0.171 * i, 0.865 - 0.135 * i, { ...cliff, ...stone })
      }
      for (const z of simple ? [-0.128] : [-0.227, -0.127, -0.027]) {
        const tree = at(0.178, z, 5)
        part(0.844, 1, 0.127, 0.127, { ...tree, ...planted, round: true, profile: taper(0.118) })
      }
      if (!simple)
        for (const x of [-0.127, 0.012])
          part(0.633, 0.733, 0.081, 0.081, {
            ...at(x, 0.224, 4.5),
            ...planted,
            round: true,
            profile: taper(0.179),
          })
      return
    }
    case '688072.SH': {
      const rear = at(0.159, -0.109)
      part(0, 1, 0.446, 0.594, { ...rear, ...glass, cap: s.solid })
      part(0, 0.616, 0.431, 0.689, { ...at(-0.208, 0.042), ...ivory })
      part(0.207, 0.335, 0.777, 0.162, { ...at(-0.04, 0.235, 2), ...clear })
      if (!simple) {
        for (let i = 0; i < 8; i++) belt(0.412 + 0.069 * i, 0.472, 0.615, { ...rear, ...metal })
        for (const x of [-0.299, -0.101])
          for (const z of [-0.139, 0.168])
            part(0.616, 0.707, 0.141, 0.267, { ...at(x, z, 2), skin: s.vent })
        part(0.075, 0.63, 0.056, 0.707, { ...at(-0.317, 0.039, 2), ...blue })
      }
      return
    }
    case '600188.SH': {
      for (const side of signs) {
        const leg = at(0.209 * side, 0)
        part(0, 0.857, 0.228, 0.696, { ...leg, ...lattice, profile: taper(0.505, 0.413) })
        if (!simple) {
          for (const y of [0.151, 0.328, 0.505, 0.682])
            belt(y, 0.233 - y * 0.11, 0.722 - y * 0.456, { ...leg, ...rail })
        }
      }
      part(0.857, 1, 0.714, 0.484, { ...at(0, 0, 2), ...metal, cap: s.vent })
      part(0, 0.181, 0.203, 0.612, { ...at(0), ...stone })
      if (!simple) {
        part(0.27, 0.547, 0.158, 0.252, { ...at(0, 0.052, 2), ...sand })
        for (const x of signs)
          part(0.18, 0.856, 0.019, 0.026, { ...at(0.061 * x, 0.139, 2), ...rail })
        part(0.891, 0.936, 0.736, 0.496, { ...at(0, 0, 2), ...red })
      }
      return
    }

    case '2714.HK': {
      const base = at(0)
      part(0, 0.158, 0.855, 0.798, { ...base, ...stone, cap: s.solid })
      for (const n of signs) {
        const v = at(-0.056 * n, n * 0.211, 2)
        const h = n < 0 ? 1 : 0.713
        part(0.158, h - 0.132, 0.739, 0.328, { ...v, ...glass })
        part(h - 0.132, h, 0.785, 0.363, { ...v, ...metal, profile: taper(0.991, 0.176) })
        if (!simple) {
          for (const k of [0.276, 0.441, 0.604]) belt(k, 0.767, 0.343, { ...v, ...ivory })
          for (const x of [-0.246, 0.009, 0.264])
            part(0.17, h - 0.145, 0.112, 0.337, { ...v, x: x + v.x, ...lattice })
        }
      }
      part(0.158, 0.273, 0.142, 0.515, { ...at(0.093, -0.072, 2), ...sand })
      return
    }
    case '6690.HK': {
      const spine = at(0, -0.093)
      part(0, 0.688, 0.805, 0.539, { panel: 'sideBand', ...spine, ...metal })
      for (const n of signs) {
        const site = at(0.207 * n, -0.093, 2)
        part(0.688, 1, 0.394, 0.556, { ...site, skin: s.solar, profile: taper(0.217, 0.953) })
        if (!simple) {
          part(0.127, 0.657, 0.245, 0.554, { ...site, ...glass })
          for (const z of [-0.253, -0.093, 0.067])
            part(0.69, 0.973, 0.409, 0.017, { ...site, z, ...rail, profile: taper(0.225, 0.907) })
        }
      }
      part(0, 0.773, 0.18, 0.353, { ...at(0, 0.117, 2), ...clear })
      part(0.207, 0.249, 0.856, 0.134, { ...at(0, 0.34, 3), ...blue })
      if (!simple) {
        for (const x of [-0.353, -0.189, 0, 0.189, 0.353])
          part(0, 0.207, 0.039, 0.049, { ...at(x, 0.331, 3), ...ivory })
      }
      return
    }
    case '6818.HK': {
      const main = at(0, -0.035)
      part(0, 0.923, 0.729, 0.788, { ...main, ...glass, round: true })
      part(0.923, 0.955, 0.765, 0.821, { ...main, ...amber, round: true })
      part(0.955, 1, 0.497, 0.537, { ...main, ...clear, round: true, cap: s.garden })
      part(0, 0.163, 0.422, 0.289, { ...at(0.118, 0.284, 2), ...ivory })
      if (!simple) {
        for (let j = 0; j < 11; j++) {
          const a = (j * 2 * Math.PI) / 11
          part(0.039, 0.926, 0.04, 0.058, {
            ...at(0.361 * Math.sin(a), 0.387 * Math.cos(a) - 0.035),
            yaw: a,
            ...amber,
          })
        }
        belt(0.345, 0.738, 0.811, { ...main, ...light, round: true })
        part(0.146, 0.177, 0.448, 0.227, { ...at(0.117, 0.32, 2.3), ...red })
      }
      return
    }
    case '1816.HK': {
      const hall = at(0, -0.244)
      part(0, 1, 0.839, 0.324, { ...hall, ...lattice, cap: s.vent })
      for (const n of signs) {
        const unit = at(n * 0.209, 0.049, 2)
        part(0, 0.547, 0.331, 0.331, { ...unit, ...ivory, round: true })
        part(0.547, 0.76, 0.334, 0.334, { ...unit, ...metal, round: true, profile: taper(0.234) })
        if (!simple) {
          for (const h of [0.234, 0.451]) belt(h, 0.349, 0.349, { ...unit, ...pool, round: true })
          part(0.548, 0.683, 0.35, 0.35, { ...unit, ...ivory, round: true, profile: taper(0.793) })
          part(0.051, 0.907, 0.054, 0.336, { ...hall, x: n * 0.296, ...blue })
        }
      }
      part(0, 0.111, 0.732, 0.188, { ...at(0, 0.311, 2.5), ...pool, round: true })
      if (!simple) belt(0.867, 0.858, 0.355, { ...hall, ...metal })
      return
    }
    case '1766.HK': {
      const saffron = { skin: s.enamel, color: { r: 0.916, g: 0.515, b: 0.036 } }
      part(0, 0.167, 0.799, 0.85, { ...stone })
      for (const sign of signs) {
        const floor = at(sign * 0.293, -0.032)
        part(0.167, sign < 0 ? 0.87 : 1, 0.253, 0.782, { ...floor, ...ivory, cap: s.vent })
        if (!simple)
          for (let i = 0; i < 5; i++)
            part(0.247, 0.578, 0.291, 0.094, { ...floor, z: -0.325 + i * 0.148, ...saffron })
      }
      part(0.654, 0.804, 0.501, 0.181, { ...at(0, -0.132, 2), ...clear })
      part(0.167, 0.241, 0.151, 0.887, { ...at(0, 0.009), ...metal })
      if (!simple)
        for (const x of signs)
          part(0.234, 0.251, 0.023, 0.886, { ...at(x * 0.056, 0.009), ...rail })
      return
    }
    case '3288.HK': {
      const wine = { skin: s.enamel, color: { r: 0.391, g: 0.152, b: 0.047 } }
      for (const n of signs) {
        for (const z of simple ? [-0.193, 0.193] : [-0.273, 0, 0.273]) {
          const p = at(0.311 * n, z)
          part(0, z < -0.1 ? 1 : 0.867, 0.237, 0.237, { ...p, ...wine, round: true, cap: s.solid })
        }
      }
      part(0, 0.451, 0.367, 0.878, { ...at(0), ...amber })
      if (!simple)
        for (let i = 0; i < 4; i++)
          part(0.451, 0.622, 0.39, 0.199, {
            ...at(0, -0.314 + i * 0.21),
            ...clear,
            profile: taper(0.963, 0.229),
          })
      return
    }
    case '1898.HK': {
      part(0, 0.166, 0.836, 0.836, { ...stone, round: true })
      const sides = simple ? 5 : 7
      for (let i = 0; i < sides; i++) {
        const a = (i * 2 * Math.PI) / sides
        const y = 0.735 + 0.265 * Math.cos(a)
        const bank = { ...at(0.324 * Math.sin(a), -0.324 * Math.cos(a)), yaw: -a }
        part(0.153, y, simple ? 0.362 : 0.272, 0.188, { ...bank, ...sand, cap: s.garden })
      }
      if (!simple) {
        for (let j = 0; j < 3; j++) {
          const d = 0.416 - j * 0.105
          part(0.166 + j * 0.063, 0.229 + j * 0.063, d, d, { ...at(0), ...stone, round: true })
        }
      }
      return
    }
    case '1171.HK': {
      for (const n of signs) {
        const silo = at(-0.262, n * 0.171)
        const h = n < 0 ? 1 : 0.759
        part(0, h, 0.303, 0.303, { ...silo, ...metal, round: true, cap: s.vent })
        for (const f of [0.294, 0.645])
          belt(h * f, 0.316, 0.316, { ...silo, ...ivory, round: true })
      }
      part(0, 0.586, 0.323, 0.437, { ...at(0.257, 0.083), ...stone, cap: s.solid })
      part(0.473, 0.624, 0.654, 0.113, { ...at(-0.023, -0.174, 2), ...lattice })
      part(0.473, 0.624, 0.121, 0.397, { ...at(0.218, -0.066, 2), ...lattice })
      if (!simple) {
        for (const n of signs)
          part(0.062, 0.477, 0.311, 0.051, { ...at(0.247, 0.183 * n, 1.4), ...sand })
        part(0, 0.515, 0.081, 0.079, { ...at(0.218, -0.185), ...amber })
        part(0.597, 0.626, 0.611, 0.035, { ...at(-0.032, -0.122, 3), ...red })
      }
      return
    }
    case '3908.HK': {
      const plinth = at(0, 0)
      part(0, 0.134, 0.83, 0.874, { ...plinth, ...ivory, cap: s.solid })
      for (const sign of signs) {
        const wing = at(0.055 * sign, 0.263 * sign, 2)
        const h = sign === 1 ? 0.9 : 1
        part(0.134, h, 0.679, 0.273, { ...wing, ...glass, cap: s.solid })
        if (!simple) {
          for (let i = 1; i < 6; i++)
            belt(0.134 + ((h - 0.134) * i) / 6, 0.698, 0.29, { ...wing, ...metal })
        }
      }
      part(0.703, 0.803, 0.411, 0.539, { ...at(-0.069, 0, 2), ...amber })
      if (!simple) part(0.735, 0.762, 0.436, 0.541, { ...at(-0.069, 0, 2), ...clear })
      return
    }
    case '6869.HK': {
      part(0, 0.192, 0.712, 0.722, { ...at(0), ...glass, cap: s.garden })
      part(0.192, 1, 0.324, 0.483, { ...at(-0.199, -0.013), ...lattice, cap: s.solid })
      part(0.837, 1, 0.642, 0.337, { ...at(0.047, -0.034, 2), ...metal })
      const line = at(0.16, -0.032, 2)
      part(0.546, 0.837, 0.258, 0.258, { ...line, ...ivory, round: true, profile: flare(0.151) })
      part(0.344, 0.546, 0.067, 0.067, { ...line, ...pool, round: true })
      part(0.192, 0.344, 0.269, 0.269, { ...line, ...blue, round: true })
      if (!simple) {
        for (const h of [0.215, 0.338]) belt(h, 0.334, 0.334, { ...line, ...rail, round: true })
        for (const h of [0.237, 0.423, 0.609, 0.795])
          belt(h, 0.361, 0.509, { ...at(-0.199, -0.013), ...ivory })
        part(0.473, 0.52, 0.473, 0.057, { ...at(-0.022, -0.025, 2), ...metal })
      }
      return
    }
    default:
      plan satisfies never
  }
}
