import type { Color, Finish, Profile, Volume, surfaces } from './architecture'
import type { Specialty } from './industry'

export interface ShapeBuilder {
  volume(low: number, high: number, width: number, depth: number, options?: Volume): void
  belt(level: number, width: number, depth: number, options?: Finish): void
  antenna(x: number, z: number, height?: number): void
  taper(x: number, z?: number): Profile
  flare(x: number, z?: number): Profile
  light: Finish
  metal: Finish
  rail: Finish
  bronze: Color
  dark: Color
  leaf: Color
  pearl: Color
  surfaces: typeof surfaces
  simple: boolean
  mirror: number
  variant: number
  drift: number
}

// Volumes, including the distant model, use the same normalized parcel and
// price-controlled height. Small installations disappear before the main
// silhouette. The shape construction never depends on price, volume or time.
export function industryShape(design: Specialty, builder: ShapeBuilder) {
  const {
    volume,
    belt,
    antenna,
    light,
    metal,
    rail,
    bronze,
    dark,
    leaf,
    pearl,
    surfaces,
    simple,
    mirror,
    variant,
    drift,
    taper,
    flare,
  } = builder
  const {
    edge,
    tank,
    vent,
    atrium,
    screen,
    solid,
    garden,
    vault,
    clinic,
    chimney,
    basin,
    solar,
    chip,
  } = surfaces
  const round = { round: true }
  const stone = { ...rail, color: pearl }
  const copper = { ...metal, color: bronze }
  // Keep each wing's fins, contacts and trim together in a still software
  // view. Silhouette-only models need no additional ordering metadata.
  function wing(x: number, z = 0, tier = 1) {
    return simple ? undefined : ([tier, x, z] as const)
  }
  switch (design) {
    case '汽车零部件': {
      // Twin test cells sit diagonally on the assembly hall. The dark
      // tyres have recessed steel rims, split spokes and bronze hubs.
      volume(0, 0.296, 0.944, 0.898, { skin: 2, cap: vent })
      for (const side of [-1, 1]) {
        const x = 0.208 * side * mirror,
          z = 0.196 * side
        const at = { x, z, wing: wing(x, z) }
        const wheel = { ...at, ...round }
        const top = side < 0 ? 1 : 0.746 + drift
        volume(0.296, top - 0.161, 0.432, 0.432, { ...wheel, skin: 1, cap: edge })
        volume(top - 0.161, simple ? top : top - 0.074, 0.558, 0.558, {
          ...wheel,
          ...metal,
          color: dark,
          profile: flare(0.85),
        })
        if (!simple) {
          volume(top - 0.074, top - 0.046, 0.421, 0.421, { ...wheel, ...rail })
          for (const angle of [0, 1]) {
            volume(top - 0.046, top - 0.022 + angle * 0.001, 0.407, 0.056, {
              ...at,
              yaw: (variant + side) * 0.287 + (angle * Math.PI) / 2,
              ...stone,
            })
          }
          volume(top - 0.021, top, 0.168, 0.168, { ...wheel, ...copper })
          belt(0.39, 0.452, 0.452, { ...wheel, ...rail })
        }
      }
      belt(0.172, 0.964, 0.92)
      break
    }
    case '通信设备': {
      // The receiver rests above a flared parabolic test dish, with a
      // narrow transceiver rack on the opposite side of the roof.
      const x = -mirror * 0.113,
        side = mirror * 0.364
      const base = 0.591 + drift
      const core = { x, wing: wing(x) },
        dish = { ...core, ...round }
      const relay = { x: side, z: -0.076, wing: wing(side, -0.076) }
      volume(0, 0.185, 0.964, 0.882, { skin: 0, cap: solid })
      volume(0.185, base, 0.637, 0.763, { ...core, skin: 1, cap: vent })
      volume(base, 0.738, 0.375, 0.375, { ...dish, ...rail, profile: taper(0.41) })
      volume(0.738, 0.897, 0.743, 0.743, { ...dish, ...stone, profile: flare(0.198) })
      const rod = simple ? 0.114 : 0.052
      volume(simple ? 0.897 : 0.914, 1, rod, rod, { ...dish, ...copper })
      volume(0.185, 0.701, 0.212, 0.542, { ...relay, skin: 2, cap: edge })
      if (!simple) {
        volume(0.897, 0.914, 0.644, 0.644, { ...dish, skin: solar, color: dark })
        volume(0.965, 0.989, 0.148, 0.148, { ...dish, ...light, profile: taper(0.774) })
        for (const s of [-1, 1]) {
          volume(0.21, base, 0.05, 0.786, { ...core, x: x + s * 0.269, ...rail })
          volume(0.384, 0.708, 0.049, 0.098, {
            ...relay,
            x: side + mirror * 0.103,
            z: -0.076 + s * 0.172,
            ...stone,
          })
        }
        belt(0.371, 0.66, 0.785, { ...core, ...light })
        belt(0.593, 0.228, 0.56, { ...relay, ...copper })
      }
      break
    }
    case '食品加工': {
      // Two inverted hoppers feed a mixer beside a vaulted bakehouse.
      // The loading belt carries three batches under the front windows.
      const x = 0.278 * mirror,
        z = -0.103
      const oven = { x: -0.198 * mirror, z, wing: wing(-0.198 * mirror, z) }
      volume(0, 0.222, 0.947, 0.896, { skin: 1, cap: solid })
      volume(0.222, 0.817, 0.493, 0.603, { ...oven, skin: 3, cap: edge })
      volume(0.817, 1, 0.548, 0.681, { ...oven, ...stone, profile: taper(0.419, 0.912) })
      volume(0.222, 0.423, 0.334, 0.652, { x, z, skin: 2, wing: wing(x, z) })
      for (const side of [-1, 1]) {
        const dz = z + 0.17 * side
        const hopper = { x, z: dz, ...round, wing: wing(x, dz) }
        const high = 0.715 + drift - 0.066 * side
        volume(0.423, simple ? high : 0.55, 0.304, 0.304, {
          ...hopper,
          ...copper,
          profile: flare(0.368),
        })
        if (!simple)
          volume(0.55, high, 0.304, 0.304, { ...hopper, skin: tank, color: pearl, cap: vent })
      }
      if (!simple) {
        for (const y of [0.431, 0.642]) belt(y, 0.526, 0.643, { ...oven, ...copper })
        const line = { z: 0.324, wing: wing(0, 0.324) }
        volume(0.222, 0.309, 0.854, 0.17, { ...line, ...metal, color: dark })
        for (const i of [-1, 0, 1])
          volume(0.309, 0.389, 0.21, 0.147, {
            ...line,
            x: i * 0.266,
            ...copper,
            profile: taper(0.765),
          })
      }
      break
    }
    case '电力供应': {
      // A tapering transmission tower with two pairs of suspended
      // insulators. The mast uses the same lattice material as the crane.
      const z = -0.122 + drift
      const mast = { z, wing: wing(0, z), skin: simple ? solid : surfaces.truss, color: pearl }
      volume(0, 0.33, 0.912, 0.838, { skin: 1, cap: vent })
      volume(0.33, 1, 0.388, 0.381, { ...mast, profile: taper(0.253) })
      for (const [top, width] of [
        [0.679, 0.978],
        [0.892, 0.734],
      ]) {
        volume(top - 0.058, top, width, 0.134, { ...mast, profile: taper(0.862, 1) })
        if (simple) continue
        for (const side of [-1, 1]) {
          const x = side * (width * 0.5 - 0.067)
          volume(top - 0.159, top - 0.058, 0.066, 0.066, { ...mast, x, ...round, skin: tank })
          volume(top - 0.176, top - 0.157, 0.093, 0.093, { ...mast, x, ...round, ...copper })
        }
      }
      const bay = { z: 0.255, wing: wing(0, 0.255) }
      volume(0.33, 0.481, 0.695, 0.214, { ...bay, skin: 3, cap: solar })
      if (!simple) {
        for (const side of [-1, 1])
          volume(0.33, 0.452, 0.079, 0.222, { ...bay, x: 0.248 * side, ...rail })
        belt(0.195, 0.936, 0.86)
        belt(0.962, 0.124, 0.121, { ...mast, ...light })
      }
      break
    }
    case '地产信托': {
      // A pair of full-depth wings support two sky galleries. Leave the
      // crown open in the middle so the planted courtyard can be seen.
      const gap = 0.837 + drift
      volume(0, 0.197, 0.969, 0.866, { skin: 3, cap: garden })
      for (const side of [-1, 1]) {
        const x = 0.333 * side
        const column = { x, wing: wing(x) }
        volume(0.197, simple ? 1 : gap, 0.233, 0.719, { ...column, skin: 1 })
        if (!simple) {
          volume(gap, 1, 0.291, 0.832, { ...column, skin: 2, cap: garden, wing: wing(x, 0, 2) })
          for (const sign of [-1, 1])
            volume(0.197, gap, 0.052, 0.066, {
              ...column,
              x: x + side * 0.11,
              z: sign * 0.321,
              ...copper,
            })
          belt(0.496 + side * mirror * 0.121, 0.254, 0.754, { ...column, ...light })
        }
      }
      for (const side of [-1, 1]) {
        const z = 0.321 * side
        const gallery = { z, skin: atrium, wing: wing(0, z, 2) }
        if (simple) {
          volume(gap, 1, 0.433, 0.164, gallery)
          continue
        }
        volume(gap + 0.014, 0.983, 0.375, 0.164, gallery)
        volume(gap - 0.008, gap + 0.014, 0.378, 0.179, { ...gallery, ...copper })
      }
      if (!simple)
        volume(0.197, 0.254, 0.34, 0.492, {
          ...round,
          skin: atrium,
          profile: taper(0.66),
          wing: wing(0),
        })
      break
    }
    case '油气田': {
      // The derrick is set apart from the plant on a raised deck.
      // Keep the tapered frame and its overhanging crown in both LODs.
      const x = -mirror * 0.192
      const rig = { x, z: -0.083, wing: wing(x, -0.083) }
      const paint = { r: 0.954, g: 0.509, b: 0.19 }
      const cap = { ...rig, ...rail, color: paint }
      const z = 0.214 + drift
      const office = { x: -x, z: -0.198, wing: wing(-x, -0.198) }
      const depot = { x: -x, z, ...round, wing: wing(-x, z) }
      volume(0, 0.213, 0.868, 0.777, { skin: 2 })
      volume(0.213, 0.277, 0.975, 0.926, { ...rail, color: paint })
      volume(0.277, 0.938, 0.447, 0.456, {
        ...rig,
        skin: simple ? solid : surfaces.truss,
        color: pearl,
        profile: taper(0.245),
      })
      volume(0.938, 1, 0.204, 0.204, cap)
      volume(0.277, 0.57, 0.328, 0.36, { ...office, skin: 1, cap: edge })
      volume(0.277, 0.481, 0.339, 0.339, { ...depot, skin: tank, color: pearl, cap: vent })
      if (!simple) {
        volume(0.687, 0.731, 0.343, 0.353, cap)
        volume(0.707, 0.792, 0.118, 0.157, { ...rig, x: x * 1.709, skin: atrium })
        belt(0.432, 0.404, 0.424, { ...rig, ...rail })
        belt(0.931, 0.224, 0.224, { ...rig, ...light })
        const pipe = { ...copper, z: 0.289, wing: wing(x, 0.289) }
        for (const s of [-1, 1])
          volume(0.277, 0.418, 0.055, 0.055, { ...pipe, x: x + s * 0.157, ...round })
        volume(0.418, 0.445, 0.365, 0.061, { ...pipe, x })
        volume(0.57, 0.602, 0.249, 0.243, { ...office, skin: solar })
      }
      break
    }
    case '环境服务': {
      // Planted terraces shelter the process hall. A diametral scraper
      // crosses a blue settling basin, distinct from a cooling tower.
      const x = mirror * 0.115
      const z = 0.175
      const control = { z: -0.273, wing: wing(0, -0.273) }
      const pool = { x, z, ...round, wing: wing(x, z) }
      const h = 0.444 + drift
      volume(0, 0.198, 0.951, 0.936, { skin: 2, cap: garden })
      for (let i = 0; i < 3; i++) {
        const center = mirror * (0.041 - i * 0.126)
        const low = 0.198 + i * 0.268
        const w = 0.796 - i * 0.203
        volume(low, i === 2 ? 1 : low + 0.268, w, 0.342, {
          ...control,
          x: center,
          skin: i === 1 ? 3 : 1,
          cap: garden,
        })
        if (!simple)
          volume(low + 0.19, low + 0.246, w + 0.029, 0.373, {
            ...control,
            x: center,
            skin: garden,
            color: leaf,
          })
      }
      volume(0.198, h, 0.529, 0.529, { ...pool, ...stone, profile: flare(0.692) })
      volume(h, h + 0.061, 0.524, 0.524, {
        ...pool,
        skin: basin,
        color: { r: 0.184, g: 0.648, b: 0.805 },
      })
      if (!simple) {
        const yaw = mirror * (0.304 + variant * 0.427)
        volume(h + 0.061, h + 0.098, 0.523, 0.047, { x, z, yaw, ...copper, wing: pool.wing })
        volume(h + 0.098, h + 0.156, 0.112, 0.112, { ...pool, ...rail, cap: edge })
        const annex = { x: -mirror * 0.311, z, wing: wing(-mirror * 0.311, z) }
        volume(0.198, 0.334, 0.217, 0.421, { ...annex, skin: 2, cap: solar })
        belt(0.149, 0.968, 0.955)
      }
      break
    }
    case '建筑工程': {
      // A stepped concrete frame with a freestanding golden tower crane.
      // The load and counterweight are separate from the glass office.
      const x = mirror * 0.181,
        mast = -mirror * 0.309
      const h = 0.68 + drift
      const podium = wing(0, 0, 0)
      const centre = wing(x),
        crane = wing(mast, -0.051, 3)
      const ochre = { skin: solid, color: { r: 0.96, g: 0.604, b: 0.185 }, wing: crane }
      const girder = simple ? ochre : { ...ochre, skin: surfaces.truss }
      volume(0, 0.249, 0.924, 0.825, { skin: 1, cap: vent, wing: podium })
      volume(0.249, h, 0.517, 0.753, { x, skin: 2, cap: solid, wing: centre })
      volume(h, 0.795, 0.287, 0.436, {
        x: x + mirror * 0.088,
        z: -0.139,
        skin: 3,
        cap: atrium,
        wing: centre,
      })
      volume(0.249, 0.93, 0.103, 0.112, { x: mast, z: -0.051, ...girder, profile: taper(0.77) })
      volume(0.9, 0.939, 0.985, 0.096, { z: -0.051, ...girder })
      volume(0.939, 1, 0.112, 0.114, { x: mast, z: -0.051, ...ochre, profile: taper(0.41) })
      if (!simple) {
        const hanging = mirror * (0.034 + 0.037 * variant)
        for (const s of [-1, 1]) {
          const z = 0.341 * s
          volume(h, 0.8, 0.04, 0.048, { x: x - mirror * 0.215, z, ...metal, wing: centre })
        }
        volume(0.792, 0.809, 0.519, 0.752, { x, ...rail, wing: centre })
        belt(0.425, 0.531, 0.769, { x, wing: centre, ...light })
        volume(0.847, 0.907, 0.116, 0.136, {
          x: mast + mirror * 0.078,
          z: 0.004,
          skin: atrium,
          wing: crane,
        })
        volume(0.828, 0.908, 0.118, 0.132, { x: -mirror * 0.421, z: -0.051, ...metal, wing: crane })
        volume(0.842, 0.904, 0.012, 0.019, { x: hanging, z: -0.051, ...rail, wing: crane })
        volume(0.826, 0.844, 0.083, 0.082, { x: hanging, z: -0.051, ...ochre })
        volume(0.935, 0.947, 0.044, 0.058, { x: 0.467 * mirror, z: -0.051, ...light, wing: crane })
      }
      break
    }
    case '通用机械': {
      // A press house with two fluted rotary heads. Teeth stay on the
      // lower disc, leaving a raised central shaft and a visible bearing.
      const x = mirror * 0.146
      const central = wing(x)
      const left = wing(-mirror * 0.315)
      const h = 0.515 + drift
      volume(0, 0.222, 0.906, 0.897, { skin: 1, cap: vent })
      volume(0.222, 0.799, 0.538, 0.552, { x, ...round, skin: 3, wing: central, cap: edge })
      volume(0.799, 0.87, 0.674, 0.674, {
        x,
        ...round,
        ...metal,
        wing: central,
        profile: flare(0.81),
      })
      volume(0.87, 1, 0.282, 0.282, { x, ...round, ...copper, cap: vent, wing: central })
      volume(0.222, h, 0.266, 0.756, { x: -mirror * 0.315, skin: 2, cap: solid, wing: left })
      if (!simple) {
        for (let i = 0; i < 4; i++) {
          volume(0.839, 0.89, 0.728, 0.111, { x, yaw: (i * Math.PI) / 4, ...rail, wing: central })
        }
        volume(0.89, 0.913, 0.48, 0.48, { x, ...round, skin: vent, color: pearl, wing: central })
        for (const top of [0.441, 0.718])
          belt(top, 0.571, 0.571, { x, ...round, ...copper, wing: central })
        for (const s of [-1, 1])
          volume(h, h + 0.069, 0.205, 0.205, {
            ...round,
            x: -mirror * 0.315,
            z: 0.21 * s,
            skin: vent,
            color: pearl,
            wing: left,
          })
        volume(h, h + 0.027, 0.142, 0.146, { x: -mirror * 0.315, skin: solar, wing: left })
      }
      break
    }
    case '商务服务': {
      // Offset glazed office slabs flank an open-air meeting terrace.
      const x = 0.292 * mirror,
        z = 0.113 * mirror
      const short = 0.668 + drift
      const tall = wing(x, -z),
        low = wing(-x, z)
      volume(0, 0.163, 0.925, 0.892, { skin: 1, cap: garden })
      volume(0.163, 1, 0.347, 0.654, {
        x,
        z: -z,
        skin: 2,
        profile: taper(0.932, 0.852),
        cap: atrium,
        wing: tall,
      })
      volume(0.163, short, 0.347, 0.654, {
        x: -x,
        z,
        skin: 3,
        profile: taper(0.9, 1),
        cap: garden,
        wing: low,
      })
      volume(0.163, 0.457, 0.32, 0.338, { z: -0.075, skin: 0, cap: vent, wing: wing(0, -0.075) })
      volume(short - 0.14, short - 0.032, 0.33, 0.294, {
        z: 0.074,
        skin: atrium,
        cap: edge,
        wing: wing(0, 0.074, 2),
      })
      if (!simple) {
        for (const side of [-1, 1]) {
          const a = side * x,
            b = -side * z,
            top = side > 0 ? 1 : short
          const order = side > 0 ? tall : low
          for (const fin of [-1, 1]) {
            volume(0.163, top, 0.043, 0.053, {
              x: a + side * mirror * 0.165,
              z: b + fin * 0.21,
              ...stone,
              profile: taper(0.77, 0.82),
              wing: order,
            })
          }
          volume(0.163, top, 0.042, 0.035, {
            x: a - side * mirror * 0.153,
            z: b + 0.279,
            ...light,
            wing: order,
          })
        }
        volume(short, short + 0.061, 0.221, 0.226, {
          x: -x,
          z: z - 0.115,
          skin: atrium,
          profile: taper(0.87),
          wing: low,
        })
        volume(short, short + 0.024, 0.23, 0.14, { x: -x, z: z + 0.186, skin: solar, wing: low })
        belt(0.858, 0.344, 0.605, { x, z: -z, ...light, wing: tall })
      }
      break
    }
    case '连锁零售': {
      // A long retail gallery with a striped street canopy, connected to
      // the taller sign tower by a series of rooflight bays.
      const x = mirror * 0.312
      const h = 0.532 + drift
      const main = wing(-0.14 * mirror)
      const pylon = wing(x)
      volume(0, 0.245, 0.965, 0.94, { skin: 0, cap: solid })
      volume(0.245, h, 0.632, 0.79, {
        x: -0.144 * mirror,
        z: -0.036,
        skin: 2,
        cap: edge,
        wing: main,
      })
      volume(0.245, 1, 0.275, 0.614, { x, z: -0.106, skin: 3, cap: atrium, wing: pylon })
      for (let i = 0; i < 3; i++) {
        volume(h, h + 0.111, 0.17, 0.634, {
          x: (i * 0.19 - 0.337) * mirror,
          z: -0.046,
          skin: atrium,
          profile: taper(0.51, 0.95),
          wing: main,
        })
      }
      if (!simple) {
        for (let i = 0; i < 6; i++)
          volume(0.367, 0.416, 0.144, 0.161, {
            x: (i - 2.5) * 0.15,
            z: 0.393,
            skin: solid,
            color: i % 2 ? pearl : bronze,
            profile: taper(0.978, 0.63),
            wing: wing(0, 0.393, 2),
          })
        volume(0.545, 0.843, 0.234, 0.035, { x, z: 0.215, skin: screen, wing: pylon })
        belt(0.885, 0.287, 0.641, { x, z: -0.106, ...copper, wing: pylon })
        volume(0.245, 0.298, 0.915, 0.101, { z: 0.401, ...metal, wing: wing(0, 0.401) })
      }
      break
    }
    case '医药流通': {
      // Cold storage with a glazed distribution stem and split capsule roof.
      const z = -0.198 * mirror
      const stage = wing(0, z),
        roof = wing(0, z, 2)
      volume(0, 0.362, 0.94, 0.867, { skin: 3, cap: vent })
      volume(0.362, 0.857, 0.723, 0.45, { z, skin: 1, cap: solid, wing: stage })
      volume(0.362, 0.607 + drift, 0.457, 0.349, {
        z: -z * 1.048,
        skin: 0,
        cap: garden,
        wing: wing(0, -z),
      })
      volume(0.857, 1, 0.393, 0.217, { z, skin: atrium, wing: roof })
      for (const s of [-1, 1]) {
        volume(0.857, 0.995, 0.217, 0.217, {
          ...round,
          x: 0.195 * s,
          z,
          ...(s === mirror ? stone : light),
          wing: roof,
        })
      }
      if (!simple) {
        for (const end of [-1, 1]) {
          volume(0.362, 0.841, 0.036, 0.371, { x: 0.372 * end, z, ...stone, wing: stage })
          volume(0.42, 0.827, 0.021, 0.039, { x: 0.399 * end, z, ...light, wing: stage })
          volume(0.087, 0.257, 0.171, 0.04, {
            x: 0.291 * end,
            z: 0.443,
            skin: vent,
            wing: wing(0, 0.443),
          })
        }
        belt(0.756, 0.749, 0.466, { z, ...light, wing: stage })
        volume(0.857, 0.99, 0.038, 0.226, { z, ...copper, wing: roof })
        volume(0.113, 0.244, 0.209, 0.054, { z: 0.445, skin: atrium, wing: wing(0, 0.445) })
        belt(0.262, 0.951, 0.965, metal)
      }
      break
    }
    case '信贷服务': {
      // Staggered, curved floors clasp a bronze central spine. Each quarter
      // turn exposes a different planted balcony around the smaller block.
      const side = mirror * 0.134
      const podium = wing(0, 0, 0)
      volume(0, 0.2, 0.91, 0.859, { skin: 0, cap: solid, wing: podium })
      for (let i = 0; i < 4; i++) {
        const x = side * (i % 2 ? 1 : -1),
          z = side * (i < 2 ? 1 : -1) * 0.63
        const group = wing(x, z, i + 1)
        const top = 0.2 + 0.184 * (i + 1)
        volume(top - 0.184, top, 0.666, 0.659, {
          ...round,
          x,
          z,
          skin: i % 2 ? 3 : 1,
          profile: taper(0.97),
          cap: garden,
          wing: group,
        })
        if (!simple) {
          if (i === 0)
            volume(top - 0.184, top - 0.151, 0.678, 0.676, {
              ...round,
              x,
              z,
              ...copper,
              wing: group,
            })
          belt(top - 0.041, 0.658, 0.668, { x, z, ...round, wing: group })
        }
      }
      volume(0.936, 1, 0.314, 0.319, {
        x: side,
        z: -side * 0.63,
        ...round,
        ...stone,
        cap: vault,
        profile: taper(0.83),
        wing: wing(side, -side * 0.63, 5),
      })
      if (!simple) {
        for (const d of [-1, 1])
          volume(0.2, 0.929, 0.058, 0.112, {
            x: -mirror * 0.004,
            z: d * 0.251,
            ...copper,
            wing: wing(0, d * 0.251, 1),
          })
      }
      break
    }
    case '商业银行': {
      // The buried central hall sits between two wings, under a deep
      // lintel and a single circular vault. Keep the opening in both LODs.
      const lintel = 0.738 + drift
      const drum = 0.601 + variant * 0.06
      const start = simple ? 0 : 0.071
      const crown = wing(0, 0, 2)
      volume(start, lintel, 0.479, 0.399, { skin: 1, wing: wing(0) })
      for (const side of [-1, 1]) {
        const x = 0.351 * side
        const at = wing(x)
        volume(start, lintel, 0.224, 0.773, { x, skin: 3, wing: at })
        if (simple) continue
        for (const wall of [-1, 1]) {
          volume(start, lintel, 0.182, 0.061, {
            x,
            z: wall * 0.397,
            ...stone,
            profile: taper(0.848, 1),
            wing: at,
          })
          volume(start, lintel, 0.025, 0.053, {
            x: x - side * 0.103,
            z: wall * 0.389,
            ...copper,
            wing: at,
          })
        }
      }
      volume(lintel, 0.871, 0.978, 0.884, { ...stone, profile: taper(0.942, 0.917), wing: crown })
      volume(0.871, 1, drum, drum, {
        ...round,
        ...copper,
        profile: taper(0.87 - drift),
        cap: vault,
        wing: crown,
      })
      if (!simple) {
        belt(lintel, 0.989, 0.896, { ...copper, wing: crown })
        belt(0.86, 0.952, 0.85, { ...metal, wing: crown })
        volume(0, 0.071, 0.944, 0.899, stone)
        for (const wall of [-1, 1])
          volume(0.129, 0.201, 0.484, 0.146, {
            z: wall * 0.272,
            skin: atrium,
            wing: wing(0, wall * 0.272),
          })
      }
      break
    }
    case '半导体': {
      // A wafer overhangs the clean room. Its grid is drawn into one
      // existing atlas cell, never tessellated into separate dies.
      const base = 0.279 + drift
      const wafer = 0.776 + variant * 0.008
      const core = wing(0)
      const plate = wing(0, 0, 2)
      volume(0, base, 0.927, 0.916, { skin: 2, cap: solid })
      volume(base, wafer, 0.561, 0.561, { skin: 1, wing: core })
      volume(wafer, 0.855, 0.955, 0.955, { ...round, skin: chip, color: dark, wing: plate })
      const die = 0.407 + variant * 0.024
      volume(0.855, 1, die, die, { skin: 3, cap: chip, wing: plate })
      if (!simple) {
        belt(wafer, 0.97, 0.97, { ...round, ...light, wing: plate })
        belt(0.83, 0.962, 0.962, { ...round, ...rail, wing: plate })
        belt(wafer - 0.094, 0.61, 0.61, { ...rail, wing: core })
        for (const side of [-1, 1]) {
          const x = side * 0.355
          const at = wing(x)
          const top = side === mirror ? 0.592 : 0.454
          volume(base, top, 0.127, 0.541, { x, skin: 3, cap: vent, wing: at })
          volume(base, top - 0.022, 0.034, 0.048, { x, z: 0.271, ...copper, wing: at })
          for (const z of [-0.285, 0.285])
            volume(base, wafer, 0.038, 0.042, { x: side * 0.209, z, ...light, wing: core })
        }
      }
      break
    }
    case '电子仪器': {
      // Three slotted boards stand edge-on in the same socket. Group
      // their gold terminals into bars so the skyline survives a long zoom.
      const base = 0.222 + drift
      volume(0, base, 0.945, 0.857, { skin: 2, cap: solid })
      for (const side of [-1, 1, 0]) {
        const x = side * 0.316,
          z = side * mirror * 0.052
        const at = { x, z, wing: wing(x, z) }
        const top = side === 0 ? 1 : side === mirror ? 0.802 + drift : 0.634 + drift
        const shoulder = simple ? top : top - 0.096
        volume(base, shoulder, 0.218, 0.689, { ...at, skin: side ? 1 : 3 })
        if (simple) continue
        volume(shoulder, top, 0.177, 0.587, { ...at, ...copper, skin: surfaces.coin })
        belt(shoulder - 0.014, 0.241, 0.721, { ...at, ...light })
        for (const wall of [-1, 1]) {
          volume(base, shoulder, 0.039, 0.038, { ...at, z: z + wall * 0.349, ...stone })
        }
      }
      break
    }
    case '生物制品': {
      // Short-necked round pavilions flank a lower glazed gallery.
      // The shared podium and the unequal diameters distinguish them from
      // the narrow oval skylights on the pharmaceutical building.
      const base = 0.214 + drift
      volume(0, base, 0.954, 0.921, { skin: 2, cap: solid })
      volume(base, 0.574, 0.512, 0.279, { z: -0.27, skin: 1, wing: wing(0, -0.27) })
      for (const major of [true, false]) {
        const top = major ? 1 : 0.724 + drift
        const w = major ? 0.506 : 0.347
        const x = (major ? -0.19 : 0.286) * mirror,
          z = major ? 0.017 : 0.18
        const at = { x, z, ...round, wing: wing(x, z) }
        const neck = top * 0.863
        volume(base, simple ? neck : top * 0.767, w, w, { ...at, skin: major ? 1 : 3 })
        if (!simple) {
          volume(top * 0.767, neck, w, w, { ...at, ...stone, profile: taper(0.598) })
          belt((base + top * 0.767) * 0.5, w + 0.032, w + 0.032, { ...at, ...light })
          belt(top * 0.748, w + 0.028, w + 0.028, { ...at, ...stone })
          belt(top * 0.912, w * 0.792, w * 0.792, { ...at, ...rail })
        }
        volume(neck, top, w * 0.665, w * 0.665, { ...at, skin: 3, cap: clinic })
      }
      break
    }
    case '资产支持证券': {
      // Four narrow piers under a single transfer slab. The three stepped
      // galleries collapse to one tapered lantern in the distant model.
      const deck = 0.392 + drift
      for (const z of [-0.241, 0.241])
        for (const x of [-0.241, 0.241]) {
          volume(0, deck, 0.342, 0.342, { x, z, skin: 1, profile: taper(0.68) })
          belt(deck * 0.149, 0.344, 0.344, { x, z, ...copper })
        }
      volume(deck, deck + 0.112, 0.964, 0.964, { ...stone, profile: flare(0.728), cap: vault })
      const level = deck + 0.112
      if (simple) volume(level, 1, 0.883, 0.883, { skin: 3, profile: taper(0.646) })
      else
        for (let i = 0; i < 3; i++) {
          const w = 0.887 - i * 0.148
          const y = level + ((1 - level) * i) / 3
          volume(y, level + ((1 - level) * (i + 1)) / 3, w, w, {
            skin: i === 1 ? 1 : 3,
            cap: i === 2 ? vault : edge,
          })
          belt(y + 0.024, w + 0.062, w + 0.062, i === 1 ? stone : copper)
        }
      break
    }
    case '制剂生产': {
      // A pair of elongated glazed halls with rounded capsule skylights.
      // Their opaque end bands share one roof treatment at every height.
      for (const side of [-1, 1]) {
        const x = 0.242 * side,
          z = 0.054 * side * mirror
        const top = side === mirror ? 0.735 + drift : 1
        volume(0, top * 0.772, 0.41, 0.815, { x, z, ...round, skin: 2, cap: solid })
        volume(top * 0.772, top * 0.925, 0.425, 0.827, {
          x,
          z,
          ...round,
          ...stone,
          profile: taper(0.882),
        })
        volume(top * 0.925, top, 0.375, 0.73, {
          x,
          z,
          ...round,
          skin: atrium,
          profile: taper(0.538),
          cap: edge,
        })
        if (!simple) {
          belt(top * 0.454, 0.432, 0.831, { x, z, ...round, ...stone })
          belt(top * 0.741, 0.435, 0.844, { x, z, ...round, ...light })
          volume(0.031, top * 0.437, 0.047, 0.059, { x, z: z + 0.399, ...stone })
        }
      }
      if (!simple) {
        volume(0, 0.196, 0.331, 0.646, { skin: 1, cap: clinic })
        volume(0.391, 0.465, 0.281, 0.223, { skin: atrium })
      }
      break
    }
    case '电气设备': {
      // A copper winding tower and two ribbed isolator towers on a shared
      // service floor. Only the foreground model carries individual fins.
      const x = -0.162 * mirror
      volume(0, 0.261, 0.943, 0.922, { skin: 1, cap: solid })
      volume(0.261, 0.748, 0.582, 0.582, { x, ...round, skin: 3, cap: edge })
      volume(0.748, 0.812, 0.632, 0.632, { x, ...round, ...stone, profile: taper(0.554) })
      volume(0.812, 1, 0.259, 0.259, { x, ...round, skin: 1, cap: vault })
      for (const side of [-1, 1]) {
        const at = { x: 0.302 * mirror, z: 0.214 * side, ...round }
        const top = side === mirror ? 0.66 + drift : 0.826 + drift
        volume(0.261, top, 0.196, 0.196, { ...at, skin: 1, cap: edge })
        for (const step of [0.052, 0.12]) belt(top - step, 0.26, 0.26, { ...at, ...stone })
      }
      if (!simple)
        for (let i = 0; i < 4; i++) {
          const y = 0.29 + i * 0.115
          volume(y, y + 0.064, 0.636, 0.636, { x, ...round, ...copper })
        }
      break
    }
    case '地产开发': {
      // Alternating sky gardens retreat to an open penthouse pavilion.
      const pavilion = 0.828 + drift
      for (let i = 0; i < 3; i++) {
        const w = 0.897 - i * 0.143,
          d = 0.884 - i * 0.126
        const x = 0.066 * (i === 1 ? -1 : 0) * mirror,
          z = -0.057 * i
        const low = (pavilion * i) / 3,
          top = (pavilion * (i + 1)) / 3
        volume(low, top, w, d, { x, z, skin: 1, cap: garden })
        if (!simple) {
          belt(low + 0.028, w + 0.059, d + 0.061, { x, z, ...stone })
          volume(top - 0.074, top - 0.033, w * 0.837, 0.093, {
            x,
            z: z + d / 2,
            skin: garden,
            color: leaf,
          })
        }
      }
      for (const side of [-1, 1]) {
        const x = side * 0.239
        if (simple) volume(pavilion, 0.949, 0.054, 0.421, { x, z: -0.114, ...stone })
        else
          for (const z of [-0.318, 0.09]) volume(pavilion, 0.949, 0.047, 0.047, { x, z, ...stone })
      }
      volume(0.949, 1, 0.649, 0.618, { z: -0.114, skin: atrium, cap: edge })
      if (!simple) volume(pavilion, 0.949, 0.215, 0.224, { z: -0.168, skin: 2 })
      break
    }
    case '可转债': {
      // At the shared transfer floor the round wing becomes square and
      // the square wing becomes round. The upper bridge spans the gap.
      const split = 0.394 + drift
      const start = simple ? 0 : 0.083
      if (!simple) volume(0, start, 0.952, 0.758, metal)
      for (const side of [-1, 1]) {
        const x = side * 0.282
        const curved = side === mirror
        const depth = curved ? 0.71 : 0.621
        volume(start, split, 0.396, depth, {
          x,
          round: curved,
          skin: curved ? 1 : 3,
          profile: taper(0.74, 0.86),
        })
        belt(start + 0.024, 0.406, depth + 0.017, { x, round: curved, ...copper })
      }
      volume(split, split + 0.124, 0.971, 0.792, { skin: 2, cap: edge })
      // Split the near towers at the bridge floor so that a turn of the
      // software camera also puts the nearer tower in front of the bridge.
      const bridge = 0.652
      volume(bridge, 0.727, 0.371, 0.283, { skin: atrium })
      for (const side of [-1, 1]) {
        const x = side * 0.282
        const curved = side !== mirror
        const top = curved ? 1 : 0.868 + drift
        const finish = { x, round: curved, skin: curved ? 1 : 3 }
        const cap = curved ? vault : edge
        volume(split + 0.124, simple ? top : bridge, 0.407, 0.697, {
          ...finish,
          profile: flare(0.7, 0.84),
        })
        if (!simple) volume(bridge, top, 0.407, 0.697, { ...finish, cap })
        belt(top - 0.065, 0.431, 0.731, { x, round: curved, ...copper })
      }
      if (!simple) {
        belt(split, 0.981, 0.814, stone)
        volume(split + 0.026, split + 0.08, 0.642, 0.034, { z: 0.392, skin: screen })
        volume(bridge, bridge + 0.018, 0.261, 0.022, { z: 0.143, ...light })
      }
      break
    }
    case '政府及政策性债': {
      // A stone arcade supports a circular chamber and two-stage copper
      // dome. The columns and cornices disappear before the hall or crown.
      const hall = 0.395 + drift
      const diameter = 0.682 + variant * 0.022
      volume(0, hall, 0.891, 0.592, { skin: 1 })
      volume(hall, hall + 0.094, 0.985, 0.918, {
        ...stone,
        profile: taper(0.856, 0.85),
        cap: solid,
      })
      volume(hall + 0.094, 0.76, diameter, diameter, { ...round, skin: 2, cap: edge })
      volume(0.76, 0.863, diameter, diameter, { ...round, ...copper, profile: taper(0.824) })
      volume(0.863, 0.953, diameter * 0.824, diameter * 0.824, {
        ...round,
        ...copper,
        profile: taper(0.418),
      })
      volume(0.953, 1, 0.191, 0.191, { ...round, skin: atrium, cap: vault })
      if (!simple) {
        for (const x of [-0.401, -0.249, -0.096, 0.096, 0.249, 0.401])
          volume(0.044, hall, 0.071, 0.093, { x, z: 0.364, ...stone, profile: taper(0.8) })
        volume(0, 0.046, 0.946, 0.23, { z: 0.341, ...stone })
        belt(hall, 0.999, 0.944, copper)
        belt(0.76, diameter + 0.072, diameter + 0.072, { ...round, ...stone })
        belt(0.863, diameter * 0.892, diameter * 0.892, { ...round, skin: edge, color: bronze })
      }
      break
    }
    case '公司及企业债': {
      // Upright certificate leaves sit behind a broad brass binding. A
      // single raised edge and a ribbon per leaf avoid per-floor geometry.
      const binding = -0.363 * mirror
      volume(0, 0.204, 0.939, 0.921, { skin: 2, cap: solid })
      volume(0.204, 0.73 + drift, 0.143, 0.826, {
        x: binding,
        skin: surfaces.portal,
        color: bronze,
      })
      for (let i = 0; i < 3; i++) {
        const z = (i - 1) * 0.277
        const top = i === 0 ? 1 : i === 1 ? 0.758 + drift : 0.524 + drift
        const x = (0.033 + i * 0.017) * mirror
        volume(0.204, top, 0.742, 0.232, { x, z, skin: i === 1 ? 3 : 1, cap: edge })
        if (!simple) {
          volume(0.204, top - 0.026, 0.068, 0.25, { x: x + 0.273 * mirror, z, ...copper })
          belt(top - 0.071, 0.776, 0.259, { x, z, ...stone })
        }
      }
      if (!simple) {
        volume(0.266, 0.328, 0.694, 0.027, { x: 0.057 * mirror, z: 0.398, skin: screen })
        volume(0.204, 0.278, 0.174, 0.174, { x: binding, z: 0.367, ...round, ...metal, cap: vault })
      }
      break
    }
    case '租赁住宅': {
      // Five offset residential wings share a lift spine. Terrace edges are
      // continuous slabs so increasing the floor count adds no draw calls.
      volume(0, 0.852, 0.242, 0.536, { x: -0.323 * mirror, z: -0.082, skin: 3, cap: vent })
      for (let i = 0; i < 5; i++) {
        const y = i / 5,
          side = i % 2 ? 1 : -1
        const x = (0.055 + side * 0.085) * mirror,
          z = side * 0.049
        volume(y, (i + 1) / 5, 0.638, 0.624, { x, z, skin: 1, cap: i === 4 ? garden : edge })
        belt(y + 0.028, 0.71, 0.789, { x, z, ...stone })
        if (!simple && i % 2)
          volume(y + 0.039, y + 0.077, 0.286, 0.081, {
            x: x + 0.117 * mirror,
            z: z + 0.353,
            skin: garden,
            color: leaf,
          })
      }
      break
    }
    case '商业街区': {
      // Two rooftop promenades frame an oval shopping gallery. Its lantern
      // tapers in two stages, keeping the skylight legible at district scale.
      volume(0, 0.37, 0.942, 0.926, { skin: 2, cap: edge })
      for (const side of [-1, 1]) {
        const x = side * 0.368
        volume(0.37, 0.624 + drift * side, 0.189, 0.75, { x, z: -0.036, skin: 1, cap: garden })
        if (!simple)
          for (const sign of [-1, 1]) {
            volume(0.057, 0.344, 0.04, 0.041, { x: x + sign * 0.064, z: 0.463, ...copper })
          }
      }
      volume(0.37, 0.663, 0.516, 0.827, { ...round, skin: 3 })
      volume(0.663, 0.865, 0.54, 0.854, { ...round, skin: atrium, profile: taper(0.78) })
      volume(0.865, 1, 0.4212, 0.66612, { ...round, skin: atrium, profile: taper(0.24), cap: edge })
      belt(0.662, 0.566, 0.877, { ...round, ...copper })
      belt(0.865, 0.443, 0.694, { ...round, ...light })
      if (!simple) {
        volume(0.111, 0.292, 0.558, 0.058, { z: 0.452, skin: screen })
        volume(0.086, 0.111, 0.608, 0.092, { z: 0.443, ...copper })
        belt(0.195, 0.957, 0.939, { ...stone })
      }
      break
    }
    case '高速公路': {
      // The roadway is an elevated miniature, entirely inside the plot.
      // A flared control room overlooks three lanes below a wide toll roof.
      const x = -0.234 * mirror,
        z = -0.233
      volume(0, 0.157, 0.941, 0.936, { skin: solid, color: dark })
      volume(0.157, 0.794, 0.226, 0.29, { x, z, skin: 1 })
      volume(0.794, 1, 0.439, 0.392, { x, z, skin: 3, profile: flare(0.59, 0.7), cap: edge })
      for (const side of [-1, 1])
        volume(0.157, 0.414, 0.091, 0.296, { x: side * 0.415, z: 0.146, ...stone })
      volume(0.414, 0.497, 0.966, 0.451, {
        z: 0.151,
        skin: 2,
        profile: flare(0.919, 0.823),
        cap: edge,
      })
      if (!simple) {
        for (const side of [-1, 1]) {
          const x = side * 0.132
          volume(0.157, 0.168, 0.023, 0.911, { x, ...stone })
          volume(0.168, 0.277, 0.071, 0.211, { x, z: 0.193, skin: 1, cap: solid })
        }
        for (const lane of [-1, 0, 1])
          volume(0.368, 0.414, 0.121, 0.044, { x: lane * 0.258, z: 0.321, ...light })
        volume(0.497, 0.519, 0.683, 0.241, { z: 0.15, skin: solar })
        belt(0.765, 0.267, 0.342, { x, z, ...copper })
      }
      break
    }
    case '航空枢纽': {
      // A split terminal, runway lights and an elevated, flared control cab.
      const x = -0.115 * mirror
      volume(0, 0.31, 0.964, 0.665, { skin: 1, profile: flare(0.92, 0.61), cap: edge })
      volume(0, 0.22, 0.261, 0.98, { x: 0.24 * mirror, skin: 2, cap: atrium })
      volume(0.31, 0.78, 0.322, 0.333, { x, skin: 2, profile: taper(0.73) })
      volume(0.78, 0.88, 0.665, 0.62, { x, ...round, ...stone, profile: flare(0.38) })
      volume(0.88, 0.974, 0.665, 0.62, { x, ...round, skin: 3, cap: edge })
      volume(0.974, 1, 0.38, 0.34, { x, ...round, ...metal, cap: vent })
      belt(0.884, 0.68, 0.64, { x, ...round, ...rail })
      if (!simple) {
        for (const s of [-1, 1]) {
          volume(0.32, 0.8, 0.027, 0.032, { x: x + s * 0.105, z: 0.114, ...light })
          volume(0.3, 0.327, 0.865, 0.031, { z: s * 0.286, ...stone })
        }
        antenna(x + 0.107, -0.081, 0.48)
        antenna(x - 0.107, -0.081, 0.36)
      }
      break
    }
    case '医药研发': {
      // Two staggered clean rooms with mechanical bridges and fume stacks.
      const x = 0.213 * mirror
      volume(0, 1, 0.517, 0.62, { x, z: -0.114, skin: 1, cap: clinic })
      volume(0, 0.72 + drift, 0.391, 0.87, { x: -0.265 * mirror, skin: 3, cap: vent })
      volume(0, 0.39, 0.513, 0.208, { x, z: 0.325, skin: 2, cap: garden })
      volume(0.39, 0.803, 0.24, 0.152, {
        x,
        z: 0.288,
        ...stone,
        profile: taper(0.61, 1),
        cap: vent,
      })
      belt(0.845, 0.53, 0.642, { x, z: -0.114, ...stone })
      if (!simple) {
        for (const s of [-1, 1]) {
          volume(0.72 + drift, 0.832 + drift, 0.094, 0.094, {
            x: -0.271 * mirror,
            z: s * 0.263,
            ...round,
            ...rail,
            cap: solid,
          })
          volume(0.1, 0.844, 0.035, 0.05, { x: x + s * 0.21, z: 0.205, ...light })
        }
        for (const y of [0.12, 0.5])
          volume(y, y + 0.046, 0.19, 0.61, { x: -0.058 * mirror, ...stone })
      }
      break
    }
    case '生物科技': {
      // Alternating elliptical labs sit around a central service spine.
      volume(0, 1, 0.318, 0.328, { ...round, skin: 1, cap: clinic })
      for (let i = 0; i < 5; i++) {
        const yaw = (i * 0.69 + drift) * mirror
        const h = i * 0.187
        volume(h, h + 0.183, 0.81, 0.459, {
          yaw,
          ...round,
          skin: i % 2 ? 3 : 1,
          cap: edge,
          profile: flare(0.88, 0.72),
        })
        if (!simple) belt(h + 0.033, 0.762, 0.373, { yaw, ...round, ...stone })
      }
      antenna(0, 0, 0.32)
      break
    }
    case '医疗器械': {
      // A tall side rail supports the scanner's segmented lens assembly.
      const x = -0.126 * mirror
      const railX = 0.346 * mirror
      volume(0, 1, 0.233, 0.693, { x: railX, skin: 1, cap: clinic })
      volume(0, 0.849, 0.562, 0.786, { x, skin: 3, profile: taper(0.89), cap: vent })
      for (let i = 0; i < 3; i++) {
        const y = 0.152 + i * 0.29 + drift
        volume(y, y + 0.139, 0.711, 0.918, { x, ...round, skin: 1, cap: edge, profile: flare(0.9) })
        belt(y + 0.02, 0.683, 0.89, { x, ...round, ...stone })
      }
      volume(0.849, 0.935, 0.461, 0.512, {
        x,
        ...round,
        ...stone,
        profile: taper(0.65),
        cap: atrium,
      })
      if (!simple) {
        for (const z of [-0.355, 0.355])
          volume(0.12, 0.957, 0.047, 0.049, { x: railX, z, ...light })
      }
      break
    }
    case '证券交易': {
      // The glazed exchange floor is encircled by a continuous ticker.
      const z = -0.204 * mirror
      volume(0, 0.224, 0.968, 0.968, { ...round, skin: 2, cap: vault })
      volume(0.224, 0.287, 0.913, 0.913, { ...round, skin: screen, cap: edge })
      volume(0.287, 1, 0.725, 0.395, { z, skin: 1, profile: taper(0.64, 1), cap: vault })
      volume(0.287, 0.585, 0.532, 0.272, { z: -z * 0.84, skin: 3, cap: atrium })
      volume(0.287, 0.735, 0.22, 0.318, { z: -z * 0.59, skin: 2, cap: edge })
      if (!simple) {
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3
          volume(0.01, 0.223, 0.047, 0.056, {
            x: 0.481 * Math.sin(a),
            z: 0.481 * Math.cos(a),
            yaw: a,
            ...copper,
          })
        }
        antenna(0, z, 0.415)
      }
      break
    }
    case '软件园区': {
      // Brackets around an open courtyard. The two cantilevers and
      // the elevated glass walkway stay visible at district scale.
      const crossing = 0.431 + drift
      volume(0, 0.137, 0.964, 0.844, { skin: 3, cap: garden, wing: wing(0, 0, 0.5) })
      for (const side of [-1, 1]) {
        const x = side * 0.346
        const z = side * (0.027 + variant * 0.012)
        const top = side === mirror ? 1 : 0.879 + drift
        const corner = top - 0.159
        const frame = wing(x, 0)
        const crown = { x: side * 0.272, z, wing: frame }
        volume(0.137, corner, 0.228, 0.586, { x, z, wing: frame, skin: 1 })
        volume(corner, top, 0.406, 0.648, {
          ...crown,
          skin: 3,
          cap: side === mirror ? chip : solar,
        })
        if (!simple) {
          volume(0.137, corner, 0.034, 0.618, {
            x: side * 0.459,
            z,
            wing: frame,
            skin: surfaces.editor,
            color: pearl,
          })
          belt(corner, 0.414, 0.661, { ...crown, skin: edge, color: pearl })
          belt(0.137, 0.414, 0.661, { ...crown, skin: edge, color: pearl })
        }
      }
      const bridge = { wing: wing(0) }
      volume(crossing, crossing + 0.107, 0.464, 0.218, { ...bridge, skin: atrium, cap: edge })
      belt(crossing, 0.464, 0.246, { ...bridge, ...copper })
      break
    }
    case '风电': {
      // A vertical-axis turbine with tapered fins and two generator rings.
      volume(0, 0.205, 0.882, 0.69, { skin: 3, profile: taper(0.7, 0.83), cap: solar })
      volume(0.205, 1, 0.283, 0.283, { ...round, skin: 1, profile: taper(0.64), cap: edge })
      for (let i = 0; i < 3; i++) {
        const yaw = (i * Math.PI * 2) / 3 + variant * 0.37
        const x = 0.322 * Math.sin(yaw),
          z = 0.322 * Math.cos(yaw)
        volume(0.365, 0.925, 0.182, 0.057, {
          x,
          z,
          yaw: yaw + 0.34,
          ...stone,
          profile: taper(0.245, 1),
        })
        if (!simple) {
          for (const y of [0.38, 0.886])
            volume(y, y + 0.018, 0.038, 0.358, { x: x * 0.5, z: z * 0.5, yaw, ...rail })
        }
      }
      volume(0.865, 0.912, 0.704, 0.704, { ...round, skin: 1, cap: edge })
      belt(0.342, 0.349, 0.349, { ...round, ...light })
      break
    }
    case '采矿': {
      // Benches of an open pit ascend to an inclined hoist headframe.
      const x = -0.157 * mirror
      for (let i = 0; i < 3; i++) {
        const w = 0.962 - 0.144 * i
        volume(i * 0.172, (i + 1) * 0.172, w, w, {
          x: i * x * 0.36,
          skin: i === 1 ? 3 : 2,
          profile: taper(0.86),
          cap: i === 2 ? edge : solid,
        })
      }
      for (const s of [-1, 1])
        volume(0.516, 0.932, 0.121, 0.459, {
          x: x + s * 0.158,
          ...rail,
          profile: taper(0.85, 0.368),
        })
      volume(0.932, 1, 0.56, 0.315, { x, skin: 1, cap: vent })
      if (!simple) {
        for (const y of [0.59, 0.72, 0.85]) volume(y, y + 0.024, 0.432, 0.109, { x, ...light })
        for (const z of [-0.112, 0.112]) volume(0.516, 0.932, 0.041, 0.017, { x, z, ...copper })
      }
      break
    }
    case '钢铁': {
      // Two furnace stacks, a service platform and a rolling hall.
      volume(0, 0.275, 0.948, 0.811, { skin: 2, cap: vent })
      for (const s of [-1, 1]) {
        const x = s * 0.219,
          h = s === mirror ? 1 : 0.828 + drift
        volume(0.275, h - 0.154, 0.375, 0.403, {
          x,
          z: -0.061,
          ...round,
          ...rail,
          skin: tank,
          profile: taper(0.73),
        })
        volume(h - 0.154, h, 0.206, 0.206, {
          x,
          z: -0.061,
          ...round,
          ...metal,
          skin: chimney,
          cap: edge,
        })
        belt(h - 0.154, 0.345, 0.34, { x, z: -0.061, ...round, ...copper })
      }
      volume(0.556, 0.623, 0.783, 0.149, { z: 0.165, skin: 1, cap: edge })
      if (!simple) {
        for (const x of [-0.311, 0, 0.311])
          volume(0.275, 0.556, 0.041, 0.055, { x, z: 0.176, ...copper })
        for (const z of [-0.215, 0.243]) volume(0.267, 0.322, 0.769, 0.081, { z, ...light })
      }
      break
    }
    case '化工': {
      // Distillation column with access gantries and a paired tank farm.
      const x = -0.238 * mirror
      volume(0, 0.281, 0.94, 0.945, { skin: 1, cap: solid })
      volume(0.281, 0.94, 0.329, 0.329, { x, ...round, ...rail, skin: tank })
      volume(0.94, 1, 0.329, 0.329, { x, ...round, ...stone, profile: taper(0.47), cap: vent })
      for (const s of [-1, 1]) {
        const h = 0.613 + s * 0.08
        const tankX = 0.216 * mirror,
          z = 0.219 * s
        volume(0.281, h, 0.402, 0.402, { x: tankX, z, ...round, ...metal, skin: tank, cap: basin })
        if (!simple) {
          volume(h, h + 0.046, 0.326, 0.326, {
            x: tankX,
            z,
            ...round,
            ...rail,
            profile: taper(0.249),
            cap: edge,
          })
          volume(0.281, 0.817, 0.036, 0.036, { x: x + 0.169 * mirror, z: s * 0.119, ...copper })
        }
      }
      volume(0.338, 0.378, 0.702, 0.734, { skin: 3, cap: edge })
      for (const y of [0.598, 0.81]) belt(y, 0.429, 0.429, { x, ...round, ...light })
      break
    }
    case '航运': {
      // Keep the loading yard clear of the suspended container at every
      // price-controlled height. All moving parts share the same hoist axis.
      for (let i = 0; i < 3; i++) {
        const h = i === 1 ? 0.425 : 0.312 + (i === 0 ? drift : 0.049)
        const z = (i - 1) * 0.24
        const bay = { z, wing: wing(0, z) }
        volume(0, h, 0.677, 0.213, { ...bay, skin: i === 0 ? 3 : 2, cap: edge })
        if (i === 2) belt(h * 0.5, 0.679, 0.23, { ...bay, ...copper })
      }
      const frame = {
        skin: simple ? solid : surfaces.truss,
        color: { r: 1, g: 0.627, b: 0.215 },
      }
      for (const s of [-1, 1])
        volume(0, 0.892, 0.102, 0.656, {
          ...frame,
          x: s * 0.406,
          wing: wing(s * 0.406),
          profile: taper(0.92, 0.352),
        })
      volume(0.892, 1, 0.969, 0.246, { ...frame, wing: wing(0, 0, 2) })
      if (!simple) {
        const x = mirror * (0.042 + 0.026 * variant)
        const lift = { x, wing: wing(x) }
        const cab = { x: -mirror * 0.268, z: 0.104, wing: wing(-mirror * 0.268, 0.104) }
        volume(0.779, 0.869, 0.139, 0.151, { ...cab, skin: atrium, profile: flare(0.78) })
        volume(0.869, 0.892, 0.159, 0.174, { ...cab, ...stone })
        volume(0.831, 0.892, 0.263, 0.194, { ...lift, ...rail, profile: flare(0.81) })
        for (const s of [-1, 1])
          volume(0.704, 0.831, 0.014, 0.016, { ...lift, x: x + s * 0.092, ...stone })
        volume(0.677, 0.704, 0.354, 0.177, { ...lift, ...copper })
        volume(0.57, 0.677, 0.324, 0.154, {
          ...lift,
          skin: surfaces.portal,
          color: { r: 0.217, g: 0.62, b: 0.98 },
        })
        for (const s of [-1, 1])
          volume(0.57, 0.677, 0.018, 0.162, { ...lift, x: x + s * 0.16, ...stone })
      }
      break
    }
    case '农业': {
      // Three grain silos with pointed hoppers beside a glazed elevator.
      const z = -0.221 * mirror
      volume(0, 1, 0.755, 0.334, { z, skin: 2, cap: garden })
      for (const i of [-1, 0, 1]) {
        const h = i === 0 ? 0.754 : 0.591 + drift
        const x = i * 0.311
        volume(0, h, 0.283, 0.394, { x, z: -z, ...round, skin: 1, cap: solid })
        if (!simple) {
          volume(h, h + 0.075, 0.293, 0.389, { x, z: -z, ...round, ...rail, profile: taper(0.147) })
          belt(h * 0.91, 0.296, 0.403, { x, z: -z, ...round, ...copper })
          volume(h + 0.061, 0.859, 0.046, 0.235, { x, z: -z * 0.64, ...rail })
        }
      }
      volume(0.858, 0.902, 0.774, 0.297, { z: 0, skin: 3, cap: edge })
      break
    }
    case '餐饮': {
      // A flared restaurant with a copper canopy and a glass skylight.
      volume(0, 0.319, 0.929, 0.863, { skin: 3, cap: garden })
      volume(0.319, 0.697, 0.493, 0.466, { ...round, skin: 1, profile: taper(0.855) })
      volume(0.697, 0.808, 0.918, 0.852, { ...round, ...copper, profile: flare(0.476) })
      volume(0.808, 0.944, 0.918, 0.852, { ...round, skin: 3, cap: edge })
      volume(0.944, 1, 0.541, 0.511, { ...round, skin: atrium, profile: taper(0.596) })
      belt(0.817, 0.966, 0.906, { ...round, ...copper })
      belt(0.683, 0.493, 0.473, { ...round, ...light })
      if (!simple) {
        for (let i = 0; i < 7; i++) {
          const yaw = (i * 2 * Math.PI) / 7
          volume(0.808, 0.938, 0.027, 0.043, {
            x: 0.451 * Math.sin(yaw),
            z: 0.419 * Math.cos(yaw),
            yaw,
            ...stone,
          })
        }
      }
      break
    }
    case '酒店': {
      // Two suites flank a recessed atrium and terrace pool.
      volume(0, 0.22, 0.953, 0.931, { skin: 3, cap: garden })
      for (const s of [-1, 1]) {
        const x = 0.32 * s,
          h = s === mirror ? 1 : 0.793 + drift
        volume(0.22, h, 0.278, 0.745, { x, z: -0.059, skin: 2, cap: edge })
        if (!simple)
          for (let i = 1; i <= 4; i++)
            belt(0.22 + i * (h - 0.22) * 0.2, 0.308, 0.77, { x, z: -0.059, ...stone })
      }
      volume(0.22, 0.923, 0.351, 0.337, { z: -0.26, skin: 1, cap: atrium })
      volume(0.22, 0.271, 0.314, 0.49, { z: 0.168, ...metal, cap: basin })
      if (!simple) volume(0.331, 0.364, 0.398, 0.129, { z: 0.099, ...copper })
      break
    }
    case '服饰': {
      // Folded glass ribbons stitched together by a brass seam.
      volume(0, 0.185, 0.892, 0.86, { skin: 3, cap: edge })
      for (let i = -1; i <= 1; i++) {
        const h = i === 0 ? 1 : 0.809 + i * 0.072 * mirror
        const x = 0.269 * i,
          yaw = mirror * i * 0.27,
          z = 0.13 * i * mirror
        volume(0.185, h, 0.237, 0.616, {
          x,
          z,
          yaw,
          skin: i === 0 ? 3 : 1,
          profile: i === 0 ? flare(0.72, 0.86) : taper(0.69, 0.89),
          cap: i === 0 ? atrium : edge,
        })
        if (!simple)
          for (const s of [-1, 1])
            volume(0.192, h - 0.083, 0.026, 0.038, {
              x: x + s * 0.278 * Math.sin(yaw),
              z: z + s * 0.278 * Math.cos(yaw),
              yaw,
              ...copper,
            })
      }
      volume(0.297, 0.365, 0.807, 0.248, { skin: 2, cap: edge })
      volume(0.611, 0.686, 0.826, 0.279, { skin: 3, cap: garden })
      break
    }
    case '教育': {
      // The reading room faces an open quadrangle, framed by arcades.
      volume(0, 0.232, 0.923, 0.901, { skin: 3, cap: garden })
      volume(0.232, 0.749, 0.896, 0.317, { z: -0.281, skin: 1, cap: edge })
      for (const s of [-1, 1])
        volume(0.232, 0.513 + s * drift, 0.235, 0.541, {
          x: 0.331 * s,
          z: 0.16,
          skin: 2,
          cap: solid,
        })
      volume(0.749, 0.89, 0.309, 0.259, { z: -0.281, skin: 3, cap: edge })
      volume(0.89, 1, 0.355, 0.316, { z: -0.281, ...copper, profile: taper(0.15) })
      if (!simple) {
        for (const i of [-2, -1, 0, 1, 2])
          volume(0.017, 0.206, 0.036, 0.042, { x: i * 0.187, z: 0.461, ...stone })
        belt(0.206, 0.957, 0.968, { ...copper })
      }
      break
    }
    case '文娱': {
      // An oval arena with a ribbon screen and a ring of raked buttresses.
      volume(0, 0.354, 0.777, 0.668, { ...round, skin: 1, cap: edge })
      volume(0.354, 0.691, 0.972, 0.852, { ...round, skin: 2, profile: flare(0.715), cap: solid })
      volume(0.691, 0.824, 0.967, 0.844, { ...round, skin: screen, cap: edge })
      volume(0.824, 0.926, 0.95, 0.824, { ...round, ...stone, profile: taper(0.81) })
      volume(0.926, 1, 0.608, 0.557, { ...round, skin: atrium, profile: taper(0.76) })
      if (!simple) {
        for (let i = 0; i < 9; i++) {
          const yaw = (i * Math.PI * 2) / 9
          volume(0.333, 0.708, 0.064, 0.087, {
            x: 0.428 * Math.sin(yaw),
            z: 0.38 * Math.cos(yaw),
            yaw,
            ...rail,
            profile: flare(0.27, 0.82),
          })
        }
      }
      break
    }
    case '光学': {
      // A stepped lens barrel, machined focus rings and coated glass dome.
      volume(0, 0.281, 0.91, 0.876, { skin: 2, cap: chip })
      volume(0.281, 0.662, 0.519, 0.519, { ...round, skin: 1, cap: vent })
      volume(0.662, 0.805, 0.835, 0.835, { ...round, skin: 1, profile: flare(0.653) })
      volume(0.805, 0.928, 0.835, 0.835, { ...round, skin: 2, cap: edge })
      volume(0.928, 1, 0.62, 0.62, { ...round, skin: atrium, profile: taper(0.632) })
      for (const y of [0.375, 0.426, 0.487, 0.611])
        belt(y, 0.592, 0.592, { ...round, ...(y === 0.611 ? light : rail) })
      belt(0.822, 0.873, 0.873, { ...round, ...copper })
      if (!simple)
        for (const x of [-0.292, 0.292])
          volume(0.281, 0.407, 0.193, 0.416, { x, ...metal, cap: vent })
      break
    }
    case '其他加密资产': {
      // Rotated ledger blocks share a dark core with a metallic seam.
      volume(0, 1, 0.27, 0.282, { skin: 1, cap: chip })
      for (let i = 0; i < 4; i++) {
        const yaw = mirror * (i * 0.362 + variant * 0.13)
        const y = i * 0.244
        volume(y, y + 0.215, 0.669, 0.69, {
          yaw,
          skin: i % 2 ? 3 : 1,
          profile: taper(0.862),
          cap: edge,
        })
        if (!simple) belt(y + 0.041, 0.673, 0.703, { yaw, ...copper })
      }
      break
    }
    case '综合办公': {
      // Unknown issuers stay neutral. Vary the setbacks without suggesting
      // a purpose-built industry or inventing absent classification data.
      const y = 0.671 + drift
      volume(0, y, 0.902, 0.845, { skin: 1, cap: edge })
      volume(y, 1, 0.57, 0.629, { x: mirror * 0.136, z: drift, skin: variant, cap: vent })
      volume(y, y + 0.142, 0.237, 0.518, { x: -mirror * 0.287, skin: 3, cap: garden })
      belt(y * 0.69, 0.922, 0.861, { ...metal, color: dark })
      if (!simple) {
        volume(0.055, y - 0.054, 0.071, 0.047, { x: mirror * 0.287, z: 0.421, ...light })
        volume(0.11, y - 0.063, 0.61, 0.087, { z: -0.413, skin: garden, color: leaf })
      }
      break
    }
  }
}
