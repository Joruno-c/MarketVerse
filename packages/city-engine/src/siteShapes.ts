import type { ShapeBuilder } from './industryShapes'
import type { SitePlan } from './sites'

// Original miniature studies, not measured replicas. The highest occupied
// volume always ends at 1 and the far silhouette fits six instanced primitives.
export function siteShape(
  plan: SitePlan,
  b: ShapeBuilder,
  glazing: typeof import('./companyShapes').glazing,
) {
  const { volume: part, simple, surfaces: s, rail, metal, taper, flare, belt } = b
  const ivory = { skin: s.enamel, color: b.pearl }
  const stone = { ...metal, color: b.dark }
  const amber = { ...metal, color: b.bronze }
  const planted = { skin: s.garden, color: b.leaf }
  const clear = { skin: s.atrium, color: b.pearl }
  const glass = { skin: glazing.ribbon }
  const lattice = { skin: glazing.lattice }
  const signs = [-1, 1]
  const at = (x: number, z = 0, tier = 1) => ({
    x,
    z,
    wing: simple ? undefined : ([tier, x, z] as const),
  })
  switch (plan) {
    case 'XOM': {
      part(0, 0.108, 0.953, 0.893, { skin: s.basin, color: b.dark })
      for (const sign of signs) {
        const pier = at(sign * 0.366, -0.062)
        part(0.108, 0.823, 0.219, 0.764, { ...pier, ...glass, cap: s.garden })
        if (!simple) {
          part(0.301, 0.854, 0.089, 0.739, { ...pier, ...clear })
          part(0.14, 0.79, 0.028, 0.052, { ...at(sign * 0.441, 0.302), ...ivory })
        }
      }
      part(0.466, 1, 0.574, 0.561, { ...at(0, 0.14, 2), ...lattice, cap: s.solar })
      part(0.108, 0.699, 0.582, 0.122, { ...at(0, -0.258), skin: 2 })
      if (!simple) {
        for (const x of signs)
          part(0.478, 1, 0.028, 0.585, { ...at(x * 0.286, 0.139, 2), ...amber })
        for (const y of [0.48, 0.97]) belt(y, 0.603, 0.599, { ...at(0, 0.139, 2), ...amber })
      }
      break
    }
    case 'TRV': {
      part(0, 0.151, 0.915, 0.804, { skin: 1, cap: s.solid })
      part(0.151, 0.295, 0.698, 0.704, { skin: 3, cap: s.solid })
      part(0.295, 0.839, 0.455, 0.466, { skin: 1, cap: s.solid })
      part(0.839, 0.924, 0.384, 0.391, { ...clear, cap: s.edge })
      part(0.924, 1, 0.422, 0.424, { ...amber, profile: taper(0.181) })
      if (!simple) {
        for (const a of signs)
          for (const d of signs)
            part(0.301, 0.918, 0.049, 0.049, { x: a * 0.201, z: d * 0.203, ...ivory })
        for (const y of [0.302, 0.783, 0.832]) belt(y, 0.519, 0.528, ivory)
        b.antenna(0, 0, 0.241)
      }
      break
    }
    case 'CRM': {
      const tube = { round: true, ...glass }
      part(0, 0.15, 0.91, 0.91, { ...tube, profile: taper(0.973) })
      part(0.15, 0.67, 0.885, 0.885, { ...tube, profile: taper(0.887) })
      part(0.67, 0.888, 0.785, 0.785, { ...tube, profile: taper(0.844) })
      part(0.888, 1, 0.66, 0.66, { ...clear, round: true, profile: taper(0.842), cap: s.edge })
      if (!simple) {
        for (const [level, w] of [
          [0.15, 0.905],
          [0.67, 0.817],
          [0.888, 0.684],
          [0.929, 0.646],
          [0.963, 0.609],
        ])
          belt(level, w, w, { ...rail, round: true })
        for (let i = 0; i < 6; i++) {
          const r = (i * Math.PI) / 3
          part(0.888, 0.977, 0.021, 0.021, {
            ...ivory,
            x: 0.282 * Math.sin(r),
            z: 0.282 * Math.cos(r),
          })
        }
      }
      break
    }
    case 'CMCSA': {
      part(0, 0.12, 0.94, 0.87, { skin: 2 })
      part(0.12, 0.932, 0.175, 0.411, { ...at(-0.34), skin: s.truss, color: b.bronze })
      part(0.932, 1, 0.161, 0.302, { ...at(-0.34), ...clear, cap: s.edge })
      for (let i = 0; i < 3; i++) {
        const z = (i - 1) * 0.033
        const level = 0.12 + i * 0.248
        part(level, level + 0.248, 0.69 - i * 0.033, 0.737, {
          ...at(0.068, z),
          ...glass,
          cap: s.solid,
        })
        if (!simple) {
          part(level, level + 0.194, 0.099, 0.057, { ...at(-0.202, 0.371 + z), ...clear })
          for (const x of [-0.072, 0.244])
            part(level, level + 0.242, 0.017, 0.75, { x, z, ...rail })
        }
      }
      break
    }
    case 'ORCL': {
      part(0, 0.093, 0.954, 0.914, { ...planted })
      part(0.093, 0.116, 0.814, 0.448, { ...clear, round: true, z: 0.211 })
      const towers = [
        [-0.296, 0.09, 0.336, 0.722],
        [0.002, -0.183, 0.416, 1],
        [0.303, 0.078, 0.353, 0.869],
      ]
      for (const [x, z, w, h] of towers) {
        const pos = at(x, z)
        part(0.093, h, w, w, { ...pos, round: true, ...glass, cap: s.vent })
        if (!simple) {
          for (const y of [0.191, h - 0.049])
            belt(y, w + 0.016, w + 0.016, { ...pos, ...rail, round: true })
          part(h - 0.042, h, 0.281 * w, 0.436 * w, { ...pos, ...stone })
        }
      }
      break
    }
    case 'IBM': {
      part(0, 0.096, 0.945, 0.856, { ...planted })
      for (let i = -2; i <= 2; i++) {
        const yaw = i * 0.358
        const x = Math.sin(yaw) * 0.494,
          z = Math.cos(yaw) * 0.494 - 0.408
        const section = { ...at(x, z), yaw }
        part(0.096, 1, 0.224, 0.257, { ...section, ...glass, cap: s.solid })
        if (!simple) belt(0.486, 0.229, 0.274, { ...section, ...ivory })
      }
      break
    }
    case 'C': {
      // Four mid-side legs, represented by a pair of blades at distance.
      for (const side of signs) {
        if (!simple) part(0, 0.202, 0.099, 0.17, { ...at(0, side * 0.303), ...ivory })
        part(0, 0.202, 0.168, simple ? 0.602 : 0.115, { ...at(side * 0.295), ...ivory })
      }
      part(0.202, 0.809, 0.787, 0.787, { ...glass, cap: s.solid })
      const count = simple ? 3 : 8
      for (let i = 0; i < count; i++) {
        const width = 0.786 / count
        part(0.809, 0.809 + (0.191 * (i + 1)) / count, width, 0.787, {
          x: width * (i + 0.5) - 0.393,
          ...ivory,
        })
      }
      if (!simple) for (const y of [0.215, 0.478, 0.72]) belt(y, 0.805, 0.805, rail)
      break
    }
    case 'T': {
      const granite = { skin: s.enamel, color: { r: 0.71, g: 0.53, b: 0.46 } }
      for (const side of signs) {
        part(0, 0.229, 0.263, 0.71, { ...at(0.303 * side), ...granite })
        part(0.863, 1, 0.356, 0.734, { ...at(0.251 * side), ...granite, profile: taper(0.46, 1) })
        if (!simple) {
          part(0.238, 0.854, 0.066, 0.734, { x: 0.33 * side, ...granite })
          part(0.917, 0.986, 0.168, 0.749, {
            ...at(0.13 * side),
            ...granite,
            profile: taper(0.75, 1),
          })
        }
      }
      part(0.229, 0.863, 0.868, 0.713, { ...glass, cap: s.solid })
      if (!simple) {
        part(0, 0.229, 0.344, 0.328, { ...clear, round: true })
        for (const y of [0.259, 0.796, 0.87]) belt(y, 0.901, 0.741, granite)
      }
      break
    }
    case 'NKE': {
      part(0, 0.108, 0.963, 0.939, { ...planted })
      for (let i = 0; i < 3; i++) {
        const yaw = (i * 2 * Math.PI) / 3 + 0.24
        const x = 0.257 * Math.cos(yaw),
          z = -0.257 * Math.sin(yaw)
        const pos = { ...at(x, z), yaw }
        part(0.108, 0.756, 0.39, 0.226, { ...pos, ...glass, profile: flare(0.91, 0.74) })
        if (!simple) {
          part(0.756, 0.794, 0.408, 0.242, { ...pos, ...ivory, profile: taper(0.982, 0.93) })
          belt(0.598, 0.394, 0.218, { ...pos, ...rail })
        }
      }
      part(0.108, 0.894, 0.336, 0.336, { ...clear, round: true })
      part(0.894, 1, 0.356, 0.356, { ...ivory, round: true, profile: taper(0.568), cap: s.atrium })
      break
    }
    case 'SPCX': {
      part(0, 0.124, 0.927, 0.859, { ...stone, cap: s.vent })
      part(0.124, 1, 0.256, 0.337, { ...at(-0.248), skin: s.truss, color: b.dark, cap: s.solid })
      const body = at(0.164)
      part(0.124, 0.799, 0.238, 0.238, { ...body, ...rail, skin: s.tank, round: true })
      part(0.799, 0.961, 0.238, 0.238, { ...body, ...ivory, round: true, profile: taper(0.084) })
      for (const side of signs) {
        part(0.673, 0.718, 0.653, 0.081, { ...at(0.072, 0.155 * side), ...amber })
        if (!simple) {
          part(0.127, 0.926, 0.04, 0.038, { x: -0.121, z: 0.166 * side, ...rail })
          part(0.151, 0.269, 0.036, 0.099, {
            x: 0.164,
            z: 0.119 * side,
            ...stone,
            profile: taper(1, 0.342),
          })
        }
      }
      if (!simple)
        for (const level of [0.24, 0.559, 0.805])
          belt(level, 0.249, 0.249, { ...body, ...stone, round: true })
      break
    }
    case 'HSBC': {
      for (const sign of signs) {
        part(0, 1, 0.092, 0.797, { ...at(sign * 0.358), skin: s.truss, color: b.pearl })
        if (!simple)
          for (const z of [-0.381, 0.381]) part(0, 1, 0.107, 0.066, { x: sign * 0.358, z, ...rail })
      }
      for (let i = 0; i < 3; i++) {
        const y = 0.208 + i * 0.242
        part(y, y + 0.217, 0.665 - i * 0.035, 0.702 - i * 0.046, { ...glass, cap: s.truss })
        if (!simple) part(y - 0.014, y + 0.028, 0.846, 0.763, { skin: s.truss, color: b.pearl })
      }
      break
    }
    case '601988.SH': {
      for (const side of signs) {
        part(0, 0.698, 0.205, 0.899, { ...at(side * 0.351), skin: 1, cap: s.solid })
        part(0, side === 1 ? 0.578 : 0.699, 0.505, 0.196, {
          ...at(0, side * 0.351),
          skin: 3,
          cap: s.solid,
        })
        if (!simple) part(0, 0.575, 0.039, 0.933, { ...at(side * 0.258), ...ivory })
      }
      part(0, 0.736, 0.438, 0.438, { ...clear })
      part(0.736, 1, 0.48, 0.48, { ...clear, profile: taper(0.04) })
      if (!simple) {
        part(0.02, 0.258, 0.242, 0.099, { ...at(0, 0.416), ...clear })
        for (const y of [0.198, 0.544]) belt(y, 0.928, 0.919, { ...ivory })
      }
      break
    }
    case '3988.HK':
    case '2388.HK': {
      const north = plan === '2388.HK'
      const sides = north ? [0.56, 0.812, 1, 0.426] : [0.678, 0.481, 0.86, 1]
      const yaw = north ? Math.PI / 4 : 0
      const w = north ? 0.32 : 0.412
      part(0, 0.12, 0.886, 0.886, { ...stone, cap: s.garden })
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4 + yaw
        const x = Math.sin(a) * w * 0.703,
          z = Math.cos(a) * w * 0.703
        const seat = { ...at(x, z), yaw }
        const peak = sides[i]
        part(0.12, peak, w, w, { ...seat, ...lattice, cap: s.edge })
        if (!simple) {
          part(0.12, peak - 0.01, 0.019, 0.019, { x: 2 * x, z: 2 * z, ...ivory })
          if (peak === 1) {
            b.antenna(x - 0.034, z, 0.4)
            b.antenna(x + 0.034, z, 0.31)
          }
        }
      }
      break
    }
    case '0267.HK': {
      const drum = lattice
      part(0, 0.126, 0.906, 0.906, { ...drum, profile: taper(0.93) })
      part(0.126, 0.388, 0.843, 0.843, { ...drum, profile: taper(0.787) })
      part(0.388, 0.658, 0.663, 0.663, { ...drum, profile: taper(0.91) })
      part(0.658, 0.864, 0.681, 0.681, { ...drum, profile: flare(0.886) })
      part(0.864, 0.952, 0.796, 0.796, { ...drum, profile: flare(0.855) })
      part(0.952, 1, 0.836, 0.836, { ...clear, profile: flare(0.95), cap: s.edge })
      if (!simple) {
        for (const [y, w] of [
          [0.124, 0.862],
          [0.388, 0.69],
          [0.662, 0.628],
          [0.862, 0.697],
          [0.951, 0.811],
        ])
          belt(y, w, w, rail)
        for (const x of [-0.341, 0.341])
          part(0.006, 0.089, 0.125, 0.918, { x, ...ivory, profile: taper(0.784, 0.876) })
      }
      break
    }
    case '000002.SZ':
    case '2202.HK': {
      const reverse = plan === '2202.HK'
      const under = reverse ? 0.539 : 0.474
      const axis = (x: number, z: number) => (reverse ? at(z, -x) : at(x, z))
      const yaw = reverse ? Math.PI / 2 : 0
      for (const dir of signs) {
        const side = axis(dir * 0.276, dir * 0.123)
        part(0, under, 0.154, 0.244, { ...side, yaw, ...lattice, profile: flare(0.771, 0.722) })
        part(under, dir > 0 ? 0.857 : 0.93, 0.268, reverse ? 0.632 : 0.581, {
          ...side,
          yaw,
          ...glass,
          cap: s.garden,
        })
        if (!simple) {
          part(0.159, under, 0.193, 0.046, { ...axis(dir * 0.276, dir * 0.216), yaw, ...ivory })
          part(under - 0.021, under, 0.287, 0.642, { ...side, yaw, ...rail })
        }
      }
      part(0, under, 0.141, 0.199, { ...clear })
      part(under, 1, 0.954, 0.197, { ...glass, yaw, cap: s.garden })
      if (!simple)
        for (const z of [-0.087, 0.087]) {
          part(0.956, 0.995, 0.911, 0.026, { ...axis(0, z), ...ivory, yaw })
        }
      break
    }
    case '600600.SH':
    case '0168.HK': {
      const south = plan === '0168.HK'
      const ochre = { skin: s.enamel, color: { r: 0.706, g: 0.238, b: 0.157 } }
      for (const dir of signs) {
        const pos = at(dir * 0.225, south ? -0.073 : 0.078)
        const h = dir === 1 ? (south ? 0.591 : 0.528) : 0.482
        part(0, h, 0.405, 0.668, { ...pos, skin: 2, cap: s.solid })
        part(h, h + 0.184, 0.427, 0.696, { ...pos, ...ochre, profile: taper(0.048, 1) })
        if (!simple) {
          part(0.035, h, 0.271, 0.061, { ...at(dir * 0.225, south ? 0.26 : 0.421), ...ochre })
          for (const k of signs)
            part(0.187, h - 0.073, 0.058, 0.061, {
              x: dir * 0.225 + k * 0.072,
              z: south ? 0.286 : 0.449,
              ...clear,
            })
        }
      }
      for (const dir of signs) {
        const pos = at(dir * 0.137, south ? 0.371 : -0.369)
        const high = dir === 1 ? 1 : south ? 0.79 : 0.807
        part(0, high, 0.207, 0.207, {
          ...pos,
          round: true,
          skin: s.tank,
          color: b.bronze,
          cap: s.solid,
        })
        if (!simple) belt(high * 0.713, 0.216, 0.216, { ...pos, round: true, ...rail })
      }
      break
    }
    default:
      plan satisfies never
  }
}
