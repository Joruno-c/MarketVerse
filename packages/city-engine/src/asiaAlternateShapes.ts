import type { AsiaAlternatePlan } from './secondSites'
import type { SiteParts } from './siteParts'

// Each pair of local and overseas counters has its own view of the site.
// Footprints and shadow geometry stay in the same normalized plot.
export function asiaAlternateShape(plan: AsiaAlternatePlan, model: SiteParts) {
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
  const brick = { skin: s.enamel, color: { r: 0.588, g: 0.242, b: 0.14 } }
  const pond = { ...stone, skin: s.basin }
  const rim = { round: true, ring: true as const }
  switch (plan) {
    case '601398.SH':
    case '1398.HK': {
      const avenue = plan === '601398.SH'
      const side = avenue ? 0.789 : 0.624,
        rear = avenue ? 0.844 : 1,
        front = avenue ? 0.592 : 0.478
      part(0, 0.117, 0.964, 0.965, { skin: s.lobby })
      for (const sign of signs) {
        const wing = at(sign * 0.381, 0)
        part(0.117, side, 0.183, 0.914, { ...wing, skin: 2, cap: s.solid })
        belt(side - 0.064, 0.203, 0.934, { ...wing, ...ivory })
      }
      part(0.117, rear, 0.592, 0.176, { ...at(0, -0.37), skin: 1, cap: s.solid })
      part(0.117, front, 0.581, 0.174, { ...at(0, 0.37), ...clear, cap: s.solid })
      // Draw the exposed upper ring last. Its lower glazing remains between
      // the rear and street wings even when viewing the reverse angle.
      const terrace = avenue ? 1 : 0.872
      part(0.117, simple ? terrace : side, 0.674, 0.674, { ...rim, ...glass, ...at(0) })
      if (!simple) {
        part(side, terrace, 0.675, 0.675, { ...rim, ...glass, ...at(0, 0, 2), cap: s.solid })
        part(side - 0.013, side, 0.476, 0.476, { ...planted, ...at(0, 0, 2), round: true })
        for (const sign of signs)
          part(0.115, front, 0.06, 0.071, { ...ivory, ...at(sign * 0.197, 0.447, 2) })
        belt(front - 0.061, 0.589, 0.196, { ...at(0, 0.37, 2), ...ivory })
      }
      break
    }
    case '600941.SH':
    case '0941.HK': {
      const lab = plan === '0941.HK'
      const main = lab ? at(0.244, -0.19) : at(-0.264, -0.149)
      const annex = lab ? at(-0.249, 0.055) : at(0.224, -0.219)
      const hall = lab ? at(0.164, 0.279) : at(-0.013, 0.286)
      part(0, 0.11, 0.96, 0.905, { ...planted })
      part(0.11, 1, 0.328, lab ? 0.437 : 0.561, { ...main, ...glass, cap: s.solar })
      part(0.11, lab ? 0.693 : 0.789, 0.385, lab ? 0.586 : 0.391, {
        ...annex,
        ...lattice,
        cap: s.vent,
      })
      part(0.11, lab ? 0.39 : 0.476, lab ? 0.444 : 0.709, 0.214, {
        ...hall,
        ...clear,
        cap: s.garden,
      })
      for (let i = 0; i < 2; i++) {
        const h = 0.287 + 0.347 * i
        part(h, h + 0.104, 0.219, 0.132, {
          ...at(main.x + (i - 0.5) * 0.156, lab ? 0.056 : 0.136),
          ...ivory,
        })
        if (!simple)
          for (let j = 0; j < 3; j++)
            part(h + 0.051 * j, h + 0.041 + 0.051 * j, 0.098, 0.078, {
              ...at(main.x + (i - 0.5) * 0.106 + (j - 1) * 0.082, lab ? 0.073 : 0.18, 2),
              ...metal,
            })
      }
      if (!simple)
        for (const y of [0.263, 0.582]) belt(y, 0.41, lab ? 0.608 : 0.417, { ...annex, ...ivory })
      break
    }
    case '9988.HK': {
      part(0, 0.071, 0.971, 0.949, planted)
      const garden = [
        [0.294, 0.203, 0.481, 0.239, 0.381],
        [-0.329, 0.118, 0.727, 0.217, 0.6],
        [0.139, -0.275, 1, 0.561, 0.251],
        [-0.225, -0.29, 0.852, 0.282, 0.254],
        [-0.013, 0.272, 0.36, 0.328, 0.189],
      ]
      for (const [x, z, h, w, d] of garden) {
        const group = at(x, z)
        part(0.071, h, w, d, { ...group, ...glass, cap: s.garden })
        belt(h - 0.053, w + 0.026, d + 0.031, { ...group, ...ivory })
      }
      if (!simple) {
        part(0.071, 0.18, 0.18, 0.163, { ...at(0.021, -0.035), ...planted, round: true })
        part(0.276, 0.332, 0.095, 0.369, { x: 0.265, z: -0.086, ...amber })
      }
      break
    }
    case '1810.HK': {
      const campus = at(-0.276, -0.033),
        atrium = at(0.194, 0.011)
      part(0, 0.105, 0.94, 0.89, planted)
      part(0.105, 1, 0.333, 0.69, { ...campus, ...glass, cap: s.solar })
      part(0.105, 0.638, 0.479, 0.561, { ...atrium, ...clear, cap: s.solid })
      for (const sign of signs) {
        const y = sign < 0 ? 0.22 : 0.419
        part(y, y + 0.055, 0.508, 0.66, { ...atrium, ...ivory, z: sign * 0.042 })
        if (!simple) {
          part(0.124, 0.646, 0.034, 0.597, {
            panel: 'sideBand',
            ...atrium,
            ...metal,
            x: 0.194 + sign * 0.225,
          })
          belt(0.651 + sign * 0.162, 0.369, 0.724, { ...campus, ...ivory })
          part(y + 0.035, y + 0.061, 0.189, 0.158, {
            ...at(0.12 + sign * 0.084, 0.267, 2),
            ...planted,
          })
        }
      }
      part(0.209, 0.263, 0.156, 0.173, { x: -0.061, ...amber })
      break
    }
    case '9618.HK': {
      part(0, 0.173, 0.857, 0.696, { ...clear, cap: s.solid })
      const red = { skin: s.enamel, color: { r: 0.841, g: 0.145, b: 0.107 } }
      for (let i = 0; i < 3; i++) {
        const y = 0.173 + i * 0.287
        const x = i === 1 ? -0.057 : 0.038,
          z = i === 2 ? -0.043 : 0.018
        if (i) part(y - 0.034, y, 0.577, 0.536, { ...red, x })
        part(y, i === 2 ? 1 : y + 0.253, 0.786, 0.687, {
          ...glass,
          x,
          z,
          cap: i === 2 ? s.solar : s.garden,
        })
        if (!simple) {
          belt(y + 0.018, 0.81, 0.704, { ...ivory, x, z })
          for (const sign of signs)
            part(y + 0.022, y + 0.222, 0.026, 0.727, { ...ivory, x: x + sign * 0.363, z })
        }
      }
      break
    }
    case '0939.HK': {
      part(0, 0.169, 0.958, 0.84, { ...clear, cap: s.solid })
      part(0.169, 0.979, 0.747, 0.546, { ...glass, cap: s.solar })
      for (const sign of signs) {
        const side = at(sign * 0.341, 0.06)
        part(0.169, 1, 0.118, 0.54, { panel: 'sideBand', ...side, ...stone, cap: s.vent })
        belt(0.843, 0.131, 0.567, { ...side, ...ivory })
        if (!simple)
          for (const f of [0.118, 0.263])
            part(0.202, 0.932, 0.02, 0.043, { ...metal, ...at(sign * f, 0.279, 2) })
      }
      part(0.513, 0.936, 0.389, 0.075, { ...at(0, 0.291, 1), skin: s.screen })
      part(0.148, 0.326, 0.489, 0.18, { ...at(0, 0.279), ...lattice })
      belt(0.524, 0.393, 0.098, { ...light, ...at(0, 0.291, 2) })
      break
    }
    case '0388.HK': {
      part(0, 0.164, 0.948, 0.939, { skin: s.podium, cap: s.solid })
      for (const sign of signs) {
        const tower = at(sign * 0.199, -0.186)
        part(0.164, 1, 0.345, 0.48, { ...tower, skin: 1, cap: s.solid })
        if (!simple) {
          for (const h of [0.277, 0.567, 0.872]) belt(h, 0.36, 0.511, { ...tower, ...metal })
          part(0.189, 0.969, 0.037, 0.509, { ...tower, ...ivory, x: sign * 0.343 })
        }
      }
      const hall = at(0.015, 0.24)
      part(0.164, 0.409, 0.687, 0.349, { ...hall, ...clear })
      part(0.409, 0.502, 0.701, 0.358, { ...hall, ...lattice, profile: taper(0.641, 0.509) })
      part(0.161, 0.316, 0.198, 0.211, {
        ...at(-0.337, 0.29, 2),
        ...stone,
        round: true,
        cap: s.vault,
      })
      break
    }
    case '0066.HK': {
      part(0, 0.136, 0.961, 0.94, { skin: s.podium })
      for (let i = -2; i <= 2; i++) {
        const off = at(i * 0.181, -0.018 * i)
        const end = 1 - i * i * 0.091
        part(0.136, end, 0.177, 0.741, {
          ...off,
          ...lattice,
          profile: flare(0.814, 1),
          cap: i % 2 === 0 ? s.garden : undefined,
        })
        if (!simple) {
          if (i !== 0) part(end - 0.06, end - 0.023, 0.19, 0.78, { ...off, ...ivory })
          part(0.229, end - 0.039, 0.026, 0.784, { ...off, ...ivory, x: off.x + 0.068 })
        }
      }
      if (!simple) part(0.122, 0.238, 0.509, 0.128, { ...at(0.054, 0.393, 2), ...clear })
      break
    }
    case '0002.HK': {
      part(0, 0.115, 0.933, 0.751, { ...brick, cap: s.solid })
      for (const sign of signs) {
        const wing = at(sign * 0.27, -0.037)
        part(0.115, 0.462, 0.357, 0.518, { ...wing, ...brick, cap: s.solid })
        if (!simple) {
          for (const x of [0.167, 0.267, 0.369])
            part(0.172, 0.417, 0.049, 0.048, { ...at(sign * x, 0.215, 2), ...stone })
          belt(0.405, 0.384, 0.554, { ...wing, ...ivory })
        }
      }
      const clock = at(0, 0.089, 2)
      part(0.085, 0.694, 0.282, 0.578, { ...clock, ...brick, profile: taper(0.916, 0.889) })
      part(0.694, 0.933, 0.235, 0.244, { ...clock, skin: s.clock, color: brick.color })
      part(0.933, 1, 0.246, 0.253, { ...clock, ...ivory, profile: taper(0.778, 0.812) })
      if (!simple) part(0.144, 0.627, 0.086, 0.08, { ...at(0, 0.364, 3), ...glass })
      belt(0.69, 0.286, 0.558, { ...clock, ...ivory })
      break
    }
    case '1113.HK': {
      part(0, 0.109, 0.972, 0.911, { skin: s.podium })
      part(0.109, 0.213, 0.439, 0.441, { ...clear })
      part(0.213, 1, 0.662, 0.69, { ...glass, cap: s.solid })
      part(0.109, 0.195, 0.238, 0.247, { ...at(0.264, 0.264), ...metal })
      for (const sign of signs) {
        part(0.18, 0.989, 0.049, 0.702, { panel: 'sideFrame', x: sign * 0.327, ...metal })
        if (!simple) {
          for (const f of [0.103, 0.212]) part(0.225, 0.983, 0.018, 0.71, { ...ivory, x: sign * f })
          if (sign > 0) for (const y of [0.32, 0.49, 0.63, 0.76, 0.87]) belt(y, 0.709, 0.722, metal)
        }
      }
      break
    }
    case '0006.HK': {
      part(0, 0.106, 0.966, 0.901, { skin: s.podium })
      for (const sign of signs)
        part(0.106, sign > 0 ? 0.331 : 0.246, 0.371, 0.329, {
          ...at(0.239 * sign, 0.199),
          skin: 2,
          cap: s.solar,
        })
      part(0.106, 0.944, 0.127, 0.125, {
        ...at(0.108, -0.229),
        ...ivory,
        round: true,
        profile: taper(0.519),
      })
      part(0.89, 1, 0.181, 0.099, { ...at(0.108, -0.229), ...metal, cap: s.vent })
      part(0.106, 0.523, 0.319, 0.255, { ...at(-0.261, -0.23), ...glass, cap: s.solid })
      if (!simple) {
        for (const sign of signs)
          part(0.894, 0.937, 0.278, 0.043, { ...at(0.107 + sign * 0.135, -0.161, 2), ...ivory })
        part(0.698, 0.938, 0.038, 0.048, {
          ...at(0.109, -0.163, 2),
          ...ivory,
          profile: flare(0.46),
        })
        part(0.89, 0.942, 0.091, 0.067, { ...at(0.106, -0.154, 3), ...light })
      }
      break
    }
    case '000333.SZ':
    case '0300.HK': {
      const island = plan === '0300.HK'
      const main = island ? at(0.208, -0.239) : at(-0.213, -0.189)
      const wing = island ? at(-0.322, -0.044) : at(0.296, 0.044)
      part(0, 0.09, 0.95, 0.937, pond)
      part(0.09, 1, island ? 0.439 : 0.433, island ? 0.297 : 0.349, {
        ...main,
        ...glass,
        cap: s.solar,
        profile: island ? undefined : flare(0.882),
      })
      part(0.09, island ? 0.575 : 0.426, island ? 0.177 : 0.265, island ? 0.588 : 0.388, {
        ...wing,
        skin: 1,
        cap: s.garden,
      })
      part(0.089, 0.153, 0.401, 0.241, {
        ...at(island ? 0.133 : -0.181, 0.238),
        ...planted,
        round: true,
      })
      part(0.118, 0.149, 0.594, 0.099, {
        ...ivory,
        x: island ? -0.071 : 0.018,
        z: 0.106,
        yaw: island ? -0.205 : 0.213,
      })
      part(0.093, island ? 0.287 : 0.218, 0.141, 0.168, {
        ...clear,
        ...at(island ? 0.277 : -0.206, 0.334),
      })
      if (!simple) {
        part(0.093, 0.128, 0.094, 0.348, { ...ivory, ...at(island ? 0.212 : -0.157, 0.011) })
        for (const y of [0.363, 0.596, 0.814])
          belt(y, island ? 0.459 : 0.451, island ? 0.319 : 0.367, { ...main, ...metal })
        for (const sign of signs)
          part(0.151, 0.189, 0.09, 0.077, {
            ...planted,
            round: true,
            ...at(sign * 0.107 + (island ? 0.109 : -0.125), 0.25),
          })
      }
      break
    }
    case '601601.SH':
    case '2601.HK': {
      const lane = plan === '2601.HK'
      part(0, 0.13, 0.964, 0.951, { skin: s.lobby, cap: s.garden })
      const tower = lane ? at(-0.177, -0.234) : at(0.026, -0.246)
      part(0.13, 1, lane ? 0.463 : 0.519, lane ? 0.371 : 0.316, {
        ...tower,
        ...glass,
        cap: s.vent,
        profile: lane ? flare(0.894, 0.968) : taper(0.84, 0.895),
      })
      for (const sign of signs) {
        const local = at(
          (lane ? 0.267 : 0.228) * sign,
          (lane ? 0.172 : 0.233) - sign * (lane ? 0.077 : 0.021),
        )
        part(0.13, (lane ? 0.47 : 0.504) + sign * 0.043, lane ? 0.25 : 0.338, lane ? 0.41 : 0.294, {
          ...local,
          skin: 2,
          cap: s.solar,
        })
        if (!simple) {
          part(0.187, 0.358, 0.152, 0.203, { ...local, ...clear, z: local.z + 0.118 })
          belt(0.33, 0.349, lane ? 0.436 : 0.322, { ...local, ...metal })
        }
      }
      part(0.13, 0.253, lane ? 0.201 : 0.536, 0.174, {
        ...at(lane ? -0.033 : 0.017, lane ? -0.083 : 0.029),
        ...clear,
      })
      if (!simple)
        for (const y of [0.257, 0.518, 0.765, 0.915]) belt(y, 0.494, 0.364, { ...tower, ...ivory })
      break
    }
    case '2628.HK': {
      part(0, 0.103, 0.941, 0.808, { skin: s.lobby, cap: s.solid })
      part(0.103, 1, 0.622, 0.543, { ...glass, cap: s.solar })
      for (const sign of signs) {
        const out = at(sign * 0.326, 0)
        part(0.106, 0.955, 0.11, 0.669, { ...out, ...lattice, cap: s.solid })
        if (!simple)
          for (const f of [0.062, 0.163, 0.257])
            part(0.144, 0.976, 0.021, 0.651, { ...metal, x: sign * f })
      }
      part(0.103, 0.856, 0.419, 0.054, { ...at(0, 0.299), ...clear })
      belt(0.899, 0.692, 0.664, ivory)
      break
    }
    case '600030.SH':
    case '6030.HK': {
      const flat = plan === '6030.HK'
      const office = flat ? at(0.205, -0.117) : at(-0.233, -0.066)
      const hotel = flat ? at(-0.21, 0.117) : at(0.224, 0.057)
      part(0, 0.175, 0.965, 0.888, { skin: s.lobby, cap: s.garden })
      part(0.175, 1, flat ? 0.392 : 0.36, flat ? 0.471 : 0.637, {
        ...office,
        ...glass,
        cap: s.vent,
        profile: flat ? undefined : taper(0.758, 0.92),
      })
      part(0.175, flat ? 0.637 : 0.583, flat ? 0.374 : 0.282, 0.394, {
        ...hotel,
        ...lattice,
        cap: s.garden,
      })
      part(0.163, 0.289, flat ? 0.539 : 0.711, 0.174, {
        ...at(0.068, 0.33),
        ...clear,
        profile: flare(0.757, 1),
      })
      if (flat) part(0.169, 0.367, 0.171, 0.457, { ...at(-0.321, -0.201), ...glass })
      if (!simple) {
        for (const sign of signs)
          part(0.18, 0.966, 0.024, 0.049, {
            ...metal,
            ...at(office.x + 0.129 * sign, office.z + (flat ? 0.237 : 0.286), 2),
          })
        for (const y of [0.272, 0.439]) belt(y, flat ? 0.403 : 0.31, 0.429, { ...hotel, ...ivory })
        part(0.181, 0.324, 0.153, 0.27, { ...at(0.004, 0.101, 2), ...ivory })
      }
      break
    }
    case '2888.HK': {
      const rose = { skin: 2, color: { r: 0.814, g: 0.502, b: 0.527 } }
      part(0, 0.18, 0.963, 0.896, { ...ivory, cap: s.solid })
      for (let i = 0; i < 4; i++) {
        const start = 0.18 + i * 0.205,
          end = i === 3 ? 1 : start + 0.205
        const width = 0.794 - i * 0.132,
          depth = 0.769 - i * 0.117
        const off = { x: -0.046 * i, z: -0.044 * i }
        part(start, end, width, depth, { ...rose, ...off, cap: s.solid })
        if (!simple)
          for (const sign of signs)
            part(start, end - 0.022, 0.034, depth + 0.033, {
              ...ivory,
              ...off,
              x: off.x + sign * width * 0.392,
            })
      }
      part(0, 0.217, 0.464, 0.108, { ...at(0, 0.417), ...clear, profile: taper(0.71, 1) })
      break
    }
    case '9633.HK': {
      part(0, 0.114, 0.963, 0.932, pond)
      part(0.114, 0.551, 0.71, 0.699, { ...at(-0.098, -0.045), skin: 2 })
      part(0.551, 0.761, 0.738, 0.741, {
        ...at(-0.098, -0.045),
        ...ivory,
        profile: taper(0.169, 0.946),
      })
      part(0.114, 1, 0.175, 0.175, { ...at(0.346, 0.206), round: true, ...metal, cap: s.basin })
      part(0.218, 0.258, 0.589, 0.062, { ...rail, x: 0.05, z: 0.233 })
      part(0.16, 0.427, 0.548, 0.129, { ...at(-0.098, 0.337, 2), ...glass })
      if (!simple) {
        for (const sign of signs)
          part(0.46, 0.686, 0.087, 0.733, { ...clear, ...at(sign * 0.176 - 0.099, -0.04, 2) })
        for (const y of [0.45, 0.723, 0.929])
          belt(y, 0.207, 0.209, { ...at(0.346, 0.206), ...ivory, round: true })
        part(0.114, 0.299, 0.138, 0.144, { ...at(0.35, -0.222), round: true, ...pond })
      }
      break
    }
    case '1928.HK': {
      const iron = at(-0.066, 0.074)
      part(0, 0.112, 0.939, 0.932, { skin: s.courtyard, cap: s.solid })
      part(0.112, 0.419, 0.793, 0.216, { ...at(0.017, -0.314), skin: 1, cap: s.solid })
      for (const sign of signs)
        part(0.112, 0.449, 0.205, 0.374, {
          ...at(-0.066 + sign * 0.126, 0.074),
          skin: s.truss,
          profile: taper(0.514, 0.479),
        })
      part(0.449, 0.738, 0.294, 0.187, { ...iron, skin: s.truss, profile: taper(0.279, 0.493) })
      part(0.738, 1, 0.083, 0.091, { ...iron, ...amber, profile: taper(0.291) })
      if (!simple) {
        for (const [y, d] of [
          [0.422, 0.456],
          [0.531, 0.257],
          [0.773, 0.132],
        ])
          belt(y, d, d, { ...iron, ...amber })
        part(0.441, 0.468, 0.412, 0.229, { ...iron, ...metal })
        for (const sign of signs)
          part(0.114, 0.284, 0.161, 0.559, { ...at(0.365 * sign, -0.024), skin: 2, cap: s.garden })
      }
      break
    }
    case '0101.HK': {
      part(0, 0.258, 0.939, 0.925, { skin: 2, cap: s.garden })
      part(0.061, 0.229, 0.573, 0.258, { ...clear, ...at(0.029, 0.303) })
      for (const sign of signs) {
        const off = at(sign * 0.216, sign * 0.122)
        const main = sign < 0
        const h = main ? 0.945 : 0.697
        part(0.258, h, main ? 0.375 : 0.283, 0.447, { ...off, ...glass, cap: s.solid })
        part(h, main ? 1 : 0.756, main ? 0.342 : 0.269, 0.364, {
          ...off,
          ...ivory,
          profile: taper(0.771, 0.929),
        })
        if (!simple) {
          part(0.285, h - 0.028, 0.026, 0.466, { ...off, x: off.x - 0.092, ...metal })
          for (const y of [0.341, 0.597]) belt(y, main ? 0.401 : 0.311, 0.464, { ...off, ...metal })
        }
      }
      break
    }
    case '0010.HK': {
      part(0, 0.173, 0.956, 0.885, { skin: s.lobby, cap: s.solid })
      for (const sign of signs) {
        const post = at(sign * 0.224, -0.085)
        part(0.173, 0.867, 0.356, 0.404, { ...post, ...glass, cap: s.solid })
        part(0.867, 1, 0.328, 0.371, {
          ...post,
          ...lattice,
          profile: taper(0.519, 0.561),
          round: true,
        })
        if (!simple) {
          for (const y of [0.32, 0.468, 0.611, 0.759]) belt(y, 0.384, 0.423, { ...post, ...ivory })
          part(0.239, 0.819, 0.122, 0.111, { ...post, ...clear, z: 0.124, round: true })
        }
      }
      part(0.17, 0.37, 0.597, 0.318, { ...at(0, 0.202, 2), ...clear, profile: taper(0.892, 0.689) })
      break
    }
    case '1997.HK': {
      part(0, 0.107, 0.971, 0.941, pond)
      for (let i = 0; i < 4; i++) {
        const from = 0.107 + i * 0.199,
          z = -0.063 * i,
          w = 0.868 - 0.065 * i,
          d = 0.806 - 0.14 * i
        part(from, from + 0.199, w, d, { z, ...glass, cap: s.solid })
        if (!simple) {
          part(from + 0.149, from + 0.18, w + 0.072, d + 0.059, { ...ivory, z: z + 0.027 })
          part(from + 0.181, from + 0.207, w - 0.144, 0.078, { ...planted, z: z + d / 2 - 0.014 })
        }
      }
      part(0.903, 1, 0.441, 0.203, { ...planted, z: -0.267 })
      break
    }
    case '0004.HK': {
      part(0, 0.238, 0.936, 0.887, { skin: s.lobby, cap: s.garden })
      for (const sign of signs) {
        const off = at(0.236 * sign, -0.117)
        part(0.238, sign < 0 ? 1 : 0.926, 0.289, 0.466, { ...off, skin: 1, cap: s.vent })
        part(0.238, 0.581 + sign * 0.051, 0.221, 0.178, {
          ...at(0.235 * sign, 0.201),
          ...clear,
          cap: s.garden,
        })
        if (!simple) {
          part(0.264, 0.855, 0.039, 0.478, { ...off, x: off.x - 0.121, ...metal })
          for (const y of [0.51, 0.795]) belt(y, 0.325, 0.485, { ...off, ...ivory })
        }
      }
      part(0.238, 0.316, 0.238, 0.403, { ...at(0.002, 0.071), ...lattice, round: true })
      break
    }
    case '0293.HK': {
      part(0, 0.153, 0.957, 0.879, { skin: 3, cap: s.solid })
      part(0.153, 1, 0.793, 0.23, { ...at(-0.022, -0.258), ...glass, cap: s.vent })
      part(0.153, 0.799, 0.223, 0.477, { ...at(-0.272, 0.089), skin: 2, cap: s.garden })
      part(0.153, 0.533, 0.236, 0.372, { ...at(0.262, 0.071), ...lattice, cap: s.solar })
      part(0.153, 0.294, 0.546, 0.172, { ...at(0.054, 0.291), ...clear })
      part(0.294, 0.358, 0.704, 0.274, {
        ...at(0.036, 0.287),
        ...ivory,
        profile: flare(0.65, 0.393),
      })
      if (!simple) {
        for (const y of [0.38, 0.602, 0.847])
          belt(y, 0.817, 0.261, { ...at(-0.022, -0.258), ...ivory })
        part(0.278, 0.323, 0.142, 0.449, { ...metal, x: 0.034, z: 0.003 })
        for (const sign of signs)
          part(0.174, 0.297, 0.036, 0.036, {
            ...at(0.037 + 0.279 * sign, 0.366),
            ...metal,
            round: true,
          })
      }
      break
    }
    case '3968.HK':
    case '600036.SH': {
      const sea = plan === '600036.SH'
      const main = sea ? at(0.224, -0.195) : at(-0.257, 0.011)
      const low = sea ? at(-0.263, 0.016) : at(0.231, -0.144)
      part(0, 0.111, 0.969, 0.927, { ...planted })
      part(0.111, 1, sea ? 0.347 : 0.269, sea ? 0.416 : 0.681, { ...main, ...glass, cap: s.solar })
      part(0.111, sea ? 0.621 : 0.719, sea ? 0.273 : 0.341, sea ? 0.61 : 0.456, {
        ...low,
        ...lattice,
        cap: s.garden,
        profile: sea ? taper(0.833, 0.984) : undefined,
      })
      part(0.147, 0.286, sea ? 0.348 : 0.28, 0.162, {
        ...clear,
        ...at(main.x, sea ? 0.088 : 0.291, 2),
      })
      part(0.148, 0.204, sea ? 0.274 : 0.381, sea ? 0.23 : 0.138, { ...ivory, ...at(0.016, 0.247) })
      if (!simple) {
        part(0.103, 0.152, 0.146, 0.776, { ...pond, x: 0.014 })
        for (const f of signs)
          part(0.22, 0.985, 0.031, sea ? 0.441 : 0.694, {
            ...main,
            ...ivory,
            x: main.x + (sea ? 0.143 : 0.109) * f,
          })
        for (const y of [0.261, 0.429, 0.599])
          belt(y, sea ? 0.284 : 0.373, sea ? 0.619 : 0.486, { ...low, ...metal })
      }
      break
    }
    case '600938.SH': {
      part(0, 0.099, 0.935, 0.941, { skin: s.courtyard })
      const west = at(-0.179, -0.073),
        east = at(0.173, -0.021)
      part(0.099, 0.9, 0.301, 0.647, { ...west, ...glass, yaw: -0.394, cap: s.vent })
      part(0.099, 1, 0.319, 0.655, { ...east, ...glass, yaw: 0.426, cap: s.solid })
      part(0.099, 0.359, 0.207, 0.341, { ...at(0.018, -0.291), ...lattice })
      for (const sign of signs) {
        part(0.081, 0.339, 0.08, 0.099, { ...at(sign * 0.209, 0.379, 2), ...ivory })
        if (!simple)
          for (const h of [0.278, 0.581, 0.8]) {
            const block = sign < 0 ? west : east
            belt(h, 0.333, 0.667, { ...block, ...metal, yaw: sign < 0 ? -0.394 : 0.426 })
          }
      }
      if (!simple) part(0.338, 0.378, 0.564, 0.14, { ...at(0, 0.373, 2), ...ivory })
      break
    }
    case '0019.HK':
    case '0087.HK': {
      const dock = plan === '0087.HK'
      const main = dock ? at(0.155, -0.15) : at(-0.188, -0.146)
      part(0, 0.1, 0.954, 0.935, { ...planted })
      part(0.1, 1, dock ? 0.526 : 0.452, dock ? 0.351 : 0.498, { ...main, ...glass, cap: s.solar })
      part(0.1, dock ? 0.617 : 0.407, 0.229, dock ? 0.527 : 0.413, {
        ...at(dock ? -0.283 : 0.285, -0.035),
        skin: 2,
        cap: s.garden,
      })
      part(0.094, 0.191, dock ? 0.549 : 0.728, 0.184, {
        ...at(0, 0.29),
        ...pond,
        profile: flare(0.679, 0.802),
      })
      for (const sign of signs) {
        part(0.095, 0.23, 0.046, 0.269, { ...at(sign * (dock ? 0.242 : 0.329), 0.266), ...ivory })
        if (!simple)
          part(0.148, dock ? 0.87 : 0.93, 0.036, dock ? 0.387 : 0.501, {
            ...main,
            x: main.x + sign * 0.191,
            ...metal,
          })
      }
      if (!simple) {
        for (const y of [0.214, 0.421, 0.857])
          belt(y, dock ? 0.566 : 0.485, dock ? 0.382 : 0.531, { ...main, ...ivory })
        part(0.201, 0.222, dock ? 0.461 : 0.719, 0.046, { ...ivory, ...at(0.034, 0.245, 2) })
      }
      break
    }
    default:
      plan satisfies never
  }
}
