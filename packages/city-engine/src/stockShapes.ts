import type { Volume } from './architecture'
import type { ShapeBuilder } from './industryShapes'
import { glazing } from './companyShapes'
import { stockParameters, stockSection, type StockTheme } from './stockThemes'

type Feature = { name: StockTheme; variant: number }

// Each stock selects a ground plan and an upper structure. Both account
// for a substantial part of the height. Reserve three prisms apiece for the
// distant view. At street level roofs, ribs and equipment share the remaining
// thirteen slots. Windows still use the same shader and instance batches.
export function stockShape({ name, variant }: Feature, b: ShapeBuilder) {
  const { simple, surfaces: s, taper, flare } = b
  const { lattice, ribbon, circuit } = glazing
  const section = stockSection(name)
  const { base, shoulder, equipment, turn, front } = stockParameters(variant)
  const left = (equipment & 1) === 0 ? -1 : 1
  const ring = (equipment & 2) === 0
  const side = (equipment & 4) === 0 ? -1 : 1
  const joint = 0.279 + shoulder * 0.049 + section.lower
  const split = 0.457 + equipment * 0.049
  const crown = 0.564 + (equipment % 4) * 0.098
  const glass = { skin: front, cap: s.edge }
  const atrium = { skin: s.atrium, color: b.pearl }
  const pale = { skin: s.enamel, color: b.pearl }
  const [red, green, blue] = section.copper
  const bronze = { skin: s.solid, color: { r: red, g: green, b: blue } }
  const dark = { skin: s.solid, color: b.dark }
  const tank = { skin: s.tank, round: true, color: b.pearl }
  const truss = { skin: s.truss, color: b.bronze }
  const leaf = { skin: s.garden, color: b.leaf }
  const pair = [-1, 1]
  const angle = ((turn % 4) * Math.PI) / 2 + (turn >= 4 ? 0.148 : 0)
  const sin = Math.sin(angle),
    cos = Math.cos(angle)
  const scale = turn >= 4 ? 0.891 : 1
  // A narrower mechanical floor makes the setback visible at skyline scale.
  // Each entire assembly scales together, including the rails across the gap.
  const span = (0.72 + ((equipment + base * 3) & 7) * 0.031) * scale * section.width

  // Attach each part to the same local axes, including the software
  // painter's depth key. A quarter turn changes the street-facing side,
  // not the centre of the parcel or the camera's picking target.
  function place(
    lo: number,
    hi: number,
    w: number,
    d: number,
    v: Volume,
    size: number,
    tier: number,
  ) {
    const x = v.x ?? 0,
      z = v.z ?? 0
    const dx = (x * cos + z * sin) * size,
      dz = (z * cos - x * sin) * size
    b.volume(lo, hi, w * size, d * size, {
      ...v,
      x: dx,
      z: dz,
      yaw: angle + (v.yaw ?? 0),
      wing: simple ? undefined : [tier, dx, dz],
    })
  }
  function foundation(lo: number, hi: number, w: number, d: number, v: Volume, tier = 0.45) {
    place(lo * joint, hi * joint, w, d, v, scale, tier)
  }
  const table = { skin: (front + 2) % 4, cap: ring ? s.garden : s.solid }
  switch (base) {
    case 0:
      for (const sign of pair) {
        const x = sign * 0.321
        foundation(0, 0.832, 0.285, 0.809, { x, skin: front, round: !ring })
        if (!simple) foundation(0.04, 0.791, 0.039, 0.057, { x, z: 0.391, ...bronze })
      }
      foundation(0.832, 1, 0.971, 0.894, table, 1.15)
      break
    case 1:
      foundation(0, split * 0.74, 0.969, 0.932, { ...glass, z: 0.036 })
      foundation(split * 0.74, split, 0.911, 0.774, { skin: lattice, cap: s.garden })
      foundation(split, 1, 0.856, 0.674, { ...table, z: -0.076 }, 1.15)
      if (!simple) foundation(split, split + 0.045, 0.794, 0.079, { ...leaf, z: 0.343 })
      break
    case 2:
      foundation(0, 0.236, 0.95, 0.91, { ...table, round: ring })
      foundation(0.236, 0.804, 0.577, 0.561, { ...glass, round: !ring, profile: taper(0.818) })
      foundation(0.804, 1, 0.946, 0.918, { ...glass, profile: flare(0.51) }, 1.15)
      if (!simple) foundation(0.402, 0.479, 0.591, 0.573, { round: !ring, ...pale })
      break
    case 3:
      foundation(0, 0.54, 0.841, 0.711, { ...glass, round: true, profile: flare(0.718) })
      foundation(0.54, 0.765, 0.94, 0.862, { ...table, round: true, profile: flare(0.85) })
      foundation(0.765, 1, 0.991, 0.944, { ...glass, round: true })
      if (!simple) foundation(0.763, 0.793, 1.01, 0.97, { ...pale, round: true })
      break
    case 4: {
      const x = left * 0.171
      foundation(0, 0.87, 0.597, 0.886, { ...glass, x })
      foundation(0, split, 0.293, 0.582, {
        ...table,
        x: -left * 0.303,
        z: side * 0.117,
        round: ring,
      })
      foundation(0.87, 1, 0.871, 0.897, { ...table, x: x * 0.21 }, 1.15)
      if (!simple) foundation(0.077, 0.815, 0.046, 0.047, { x, z: 0.451, ...pale })
      break
    }
    case 5:
      for (let i = 0; i < 3; i++) {
        const sign = i === 1 ? -1 : 1
        foundation(
          i / 3,
          (i + 1) / 3,
          0.783,
          0.749,
          { ...glass, x: left * 0.041 * sign, yaw: sign * 0.163, round: ring },
          0.409 + i * 0.327,
        )
      }
      if (!simple)
        foundation(
          0.63,
          0.661,
          0.795,
          0.76,
          { x: -left * 0.041, yaw: -0.163, round: ring, ...bronze },
          0.751,
        )
      break
    case 6:
      for (const sign of pair) {
        const x = sign * 0.239,
          z = sign * side * 0.135
        foundation(0, 0.841, 0.418, 0.658, { skin: front, x, z, profile: flare(0.788, 0.902) })
        if (!simple) foundation(0.082, 0.796, 0.043, 0.047, { x, z: z + 0.319, ...pale })
      }
      foundation(0.841, 1, 0.906, 0.818, table, 1.15)
      break
    case 7:
      foundation(0, split * 0.75, 0.914, 0.888, { ...glass, profile: taper(0.678), round: ring })
      foundation(split * 0.75, 0.856, 0.916, 0.887, {
        ...glass,
        profile: flare(0.678),
        round: ring,
      })
      foundation(0.856, 1, 0.975, 0.925, table, 1.15)
      if (!simple)
        foundation(split * 0.75 - 0.046, split * 0.75, 0.69, 0.666, { ...bronze, round: ring })
      break
  }

  // Redistribute space between tower and crown as a unit. This keeps
  // bridges attached at all heights and gives even a rotationally symmetric
  // workshop a distinct section at each of the eight orientations.
  const bias = (turn - 3.5) * 0.147
  const level = (y: number) => joint + y * (1 + (1 - y) * bias) * (1 - joint)
  function wing(lo: number, hi: number, w: number, d: number, v: Volume, tier = 2) {
    place(level(lo), level(hi), w, d, v, span, tier)
  }
  function detail(lo: number, hi: number, w: number, d: number, v: Volume, tier = 2) {
    if (!simple) wing(lo, hi, w, d, v, tier)
  }
  function drum(lo: number, hi: number, diameter: number, v: Volume, tier = 2) {
    wing(lo, hi, diameter, diameter, { ...v, round: true }, tier)
  }
  // Use a single cross-section through the bands and the service pipes.
  function vessel(x: number, z: number, w: number, end: number, v: Volume) {
    drum(0, end, w, { ...tank, x, z, cap: s.edge, ...v })
    detail(end * 0.694, end * 0.731, w + 0.035, w + 0.035, { x, z, round: true, ...bronze })
    detail(end * 0.169, end * 0.204, w + 0.024, w + 0.024, { x, z, round: true, ...pale })
  }
  function centreWall(width: number, depth: number, end: number, v: Volume) {
    wing(0, end, width, depth, { ...glass, ...v })
    for (const sign of pair)
      detail(0.06, end - 0.05, 0.037, 0.061, {
        x: (v.x ?? 0) + width * sign * 0.394,
        z: (v.z ?? 0) + depth / 2,
        ...pale,
      })
  }
  const inset = (split - 0.627) * 0.431
  const shoulderCap = ring ? s.solar : s.garden
  switch (name) {
    case '银行':
    case '交通':
    case '航运': {
      const bank = name === '银行',
        freight = name === '航运'
      const width = bank ? (side === left ? 0.329 : 0.23) : freight ? 0.149 : 0.202
      const distance = bank ? (ring ? 0.285 : 0.311) : 0.354
      const top = bank ? 0.507 + split * 0.442 : 0.683 + split * 0.264
      for (const sign of pair) {
        const x = sign * distance
        const depth = bank ? (side === 1 ? 0.837 : 0.631) : 0.45
        wing(0, top, width, depth, {
          x,
          ...(freight ? truss : glass),
          round: !freight && ring,
        })
        if (bank) {
          for (const k of pair)
            detail(0.03, top - 0.046, 0.044, 0.048, {
              x: x + k * width * 0.264,
              z: depth * (ring ? 0.423 : 0.5),
              ...bronze,
            })
        } else detail(0.03, 0.104, width + 0.091, 0.574, { x, ...dark })
      }
      if (bank) {
        drum(
          top,
          1,
          0.862,
          { ...bronze, profile: left === 1 ? flare(0.836) : taper(0.791), cap: s.vault },
          2.57,
        )
        detail(top - 0.06, top, 0.946, 0.82, pale, 2.319)
      } else {
        wing(
          top,
          1,
          0.971,
          freight ? 0.285 : 0.537,
          { ...(freight ? truss : pale), cap: s.edge },
          2.59,
        )
        if (freight) {
          detail(top - 0.27, top, 0.038, 0.038, { x: inset, ...dark })
          detail(top - 0.355, top - 0.27, 0.31, 0.174, { x: inset, ...bronze })
        } else
          for (const i of pair) detail(top - 0.043, top, 0.965, 0.052, { z: i * 0.189, ...bronze })
      }
      break
    }
    case '证券':
    case '综合': {
      const finance = name === '证券'
      const low = finance ? 0.307 : 0.201
      wing(
        0,
        low,
        0.956,
        0.898,
        { round: finance, skin: finance ? s.screen : ribbon, cap: finance ? s.edge : s.garden },
        1.63,
      )
      for (const i of pair) {
        const x = i * 0.209,
          z = side * i * 0.117
        const end = i === left ? 1 : 0.427 + 0.442 * split
        wing(low, end, 0.346, finance ? 0.457 : 0.602, {
          x,
          z,
          skin: finance ? lattice : front,
          cap: i === left && finance ? s.coin : shoulderCap,
          round: !finance && ring && i === left,
        })
        for (const k of pair)
          detail(low + 0.024, end - 0.043, 0.034, 0.039, {
            x: x + 0.142 * k,
            z: z + (finance ? 0.229 : ring && i === left ? 0.174 : 0.301),
            ...(finance ? bronze : pale),
          })
      }
      break
    }
    case '保险':
    case '网络安全': {
      const secure = name === '网络安全'
      centreWall(secure ? 0.616 : 0.445, secure ? 0.484 : 0.768, 1, {
        z: secure ? -0.166 : 0,
        skin: secure ? circuit : 1,
        cap: secure ? s.chip : s.edge,
      })
      for (const i of pair) {
        const x = secure ? i * 0.223 : i * 0.357
        const z = secure ? 0.277 : i * inset
        const yaw = secure ? i * 0.419 : 0
        const top = i === left ? 0.922 : crown
        wing(0, top, secure ? 0.46 : 0.218, secure ? 0.188 : 0.65, {
          x,
          z,
          yaw,
          round: !secure && ring,
          skin: lattice,
          profile: secure ? flare(0.568, 1) : taper(0.624, 0.907),
          cap: s.solid,
        })
        detail(top * 0.222, top * 0.74, 0.053, 0.059, {
          x,
          z: z + (secure ? 0.086 : 0.304),
          ...bronze,
        })
      }
      break
    }
    case '资管':
    case '服饰':
    case '电子':
    case '光伏': {
      const file = name === '资管',
        cloth = name === '服饰',
        board = name === '电子'
      const w = cloth ? 0.176 : board ? 0.141 : file ? 0.268 : 0.291
      const d = cloth ? 0.596 : board ? 0.822 : 0.744
      for (const i of [-1, 0, 1]) {
        const x = i * (cloth ? 0.298 : 0.314),
          z = i * side * (board ? 0.034 : 0.085)
        const end =
          cloth || board
            ? !i
              ? 1
              : i === left
                ? crown
                : 0.826
            : i === left
              ? 1
              : i === 0
                ? 0.761
                : split * 0.696
        const yaw = cloth ? i * 0.306 : 0
        wing(0, end, w, d, {
          x,
          z,
          yaw,
          skin: board ? circuit : cloth ? ribbon : front,
          cap: file ? s.coin : board ? s.chip : cloth ? s.edge : s.solar,
          profile: cloth ? (i === 0 ? flare(0.679) : taper(0.655)) : undefined,
        })
        if (board) {
          for (const sign of pair)
            detail(end * 0.693, end - 0.024, w + 0.027, 0.141, {
              x,
              z: z + sign * 0.221,
              ...bronze,
            })
        } else {
          const trim = file ? bronze : pale
          detail(0.025, end - 0.039, 0.05, 0.068, {
            x: x + Math.sin(yaw) * d * 0.46,
            z: z + Math.cos(yaw) * d * 0.46,
            yaw,
            ...trim,
          })
          detail(end * 0.759, end * 0.809, w + 0.019, d + 0.014, { x, z, yaw, ...trim })
        }
      }
      break
    }
    case '地产':
    case '商务': {
      const home = name === '地产'
      const x = left * 0.195
      centreWall(0.502, 0.813, 1, { x, skin: home ? ribbon : front, cap: shoulderCap })
      if (home) {
        wing(0, crown, 0.309, 0.658, { x: -left * 0.289, z: inset, skin: 1, cap: s.solid })
        wing(0, split * 0.535, 0.292, 0.713, { x: -left * 0.042, skin: ribbon, cap: s.garden })
        for (const y of [0.27, 0.421, 0.597, 0.813])
          detail(y, y + 0.019, 0.536, 0.85, { x, ...pale })
      } else
        for (const i of pair) {
          const z = i * 0.202,
            high = i === side ? 0.711 : split * 0.728
          wing(0, high, 0.391, 0.361, { x: -left * 0.259, z, ...glass, round: i === left && ring })
          detail(high * 0.679, high * 0.752, 0.416, 0.38, {
            x: -left * 0.259,
            z,
            ...bronze,
            round: i === left && ring,
          })
        }
      break
    }
    case '购物':
    case '软件':
    case '教育': {
      const mall = name === '购物',
        software = name === '软件'
      const x = mall ? 0.376 : software ? 0.348 : 0.323
      for (const i of pair) {
        const end = software && i === left ? 1 : i === side ? 0.724 : crown * 0.81
        const p = { x: i * x, z: i * inset }
        const width = mall ? 0.179 : 0.236
        wing(0, end, width, 0.764, {
          ...p,
          skin: software ? 1 : ribbon,
          cap: mall ? s.garden : s.edge,
        })
        if (software) {
          detail(0.033, end - 0.029, 0.035, 0.639, {
            ...p,
            x: p.x + i * width * 0.5,
            skin: s.editor,
            color: b.pearl,
          })
          detail(end - 0.068, end - 0.034, width + 0.101, 0.796, {
            ...p,
            x: p.x - i * 0.036,
            ...pale,
          })
        } else detail(end * 0.61, end * 0.66, width + 0.02, 0.791, { ...p, ...bronze })
      }
      const h = software ? 0.681 : 1
      wing(0, h, mall ? 0.519 : 0.375, mall ? 0.691 : software ? 0.56 : 0.367, {
        round: mall,
        skin: mall ? lattice : software ? circuit : front,
        cap: software ? s.chip : mall ? s.edge : s.coin,
        profile: mall ? taper(0.628) : software ? undefined : taper(0.74),
      })
      if (!software) {
        for (const sign of pair)
          detail(0.69, 0.8, 0.112, 0.048, {
            z: sign * (mall ? 0.252 : 0.155),
            ...bronze,
          })
      }
      break
    }
    case '酒店':
    case '互联网':
    case '电商': {
      const hotel = name === '酒店',
        electronic = name === '电商'
      const x = hotel ? 0.33 : 0.307,
        width = hotel ? 0.272 : 0.302
      for (const i of pair) {
        const h = i === left ? 1 : 0.807 + inset
        const z = i * side * 0.063
        const round = !hotel && !electronic
        wing(0, h, width, hotel ? 0.826 : 0.714, {
          x: i * x,
          z,
          skin: hotel ? ribbon : electronic ? lattice : circuit,
          cap: hotel ? s.garden : s.edge,
          round,
        })
        for (const f of [0.358, 0.735])
          detail(f * h, (f + 0.047) * h, width + 0.034, hotel ? 0.839 : 0.736, {
            x: i * x,
            z,
            round,
            ...(hotel ? bronze : pale),
          })
      }
      const height = (hotel ? 0.48 : electronic ? 0.124 : 0.301) + 0.267 * split
      const gap = x * 2 - width
      wing(height, height + 0.109, gap + (electronic ? 0.195 : 0.037), electronic ? 0.901 : 0.366, {
        ...atrium,
        cap: s.edge,
      })
      for (const sign of pair)
        detail(height - 0.041, height, gap, 0.059, { z: sign * 0.154, ...bronze })
      break
    }
    case '芯片': {
      const d = 0.526 + 0.093 * split
      centreWall(0.51, d, 1, { x: -left * 0.163, z: -side * 0.132, skin: circuit, cap: s.chip })
      drum(0, crown, 0.369, { x: left * 0.287, z: side * 0.262, skin: 1, cap: s.chip })
      wing(0, 0.589 + inset, 0.297, 0.464, {
        x: left * 0.284,
        z: -side * 0.21,
        skin: 2,
        cap: s.vent,
      })
      for (const z of [-0.139, 0, 0.139])
        detail(0.024, 0.522 + inset, 0.056, 0.072, {
          x: left * 0.437,
          z: z - side * 0.204,
          ...pale,
        })
      break
    }
    case '云计算':
    case '数据中心': {
      const cloud = name === '云计算'
      const dz = cloud ? 0.048 : 0.177
      for (const i of pair) {
        const h = i === left ? 1 : crown,
          x = i * (cloud ? 0.31 : 0.228)
        const z = cloud ? i * 0.133 : side * dz
        const width = cloud ? 0.292 : 0.385
        const d = cloud ? 0.571 : 0.518
        wing(0, h, width, d, { x, z, skin: cloud ? circuit : 1, cap: cloud ? s.solar : s.cooler })
        for (const k of pair)
          detail(0.038, h - 0.042, width * 0.634, 0.031, {
            x,
            z: z + (k * d) / 2,
            skin: s.rack,
            color: b.pearl,
          })
      }
      wing(0, 0.413 + split * 0.394, cloud ? 0.234 : 0.866, cloud ? 0.368 : 0.246, {
        z: cloud ? side * 0.163 : -side * 0.267,
        skin: 3,
        cap: cloud ? s.vent : s.solid,
      })
      break
    }
    case '光学':
    case '医疗器械':
    case '餐饮':
    case '文娱':
    case '汽车': {
      const lens = name === '光学',
        scan = name === '医疗器械',
        eat = name === '餐饮',
        sports = name === '文娱'
      const low = scan ? 0.271 + split * 0.284 : sports ? 0.283 : eat ? 0.534 : lens ? 0.446 : 0.59
      const high = scan ? low + 0.18 : sports ? 0.675 : eat ? 0.823 : lens ? 0.749 : 0.921
      const w = lens ? 0.565 : scan ? 0.504 : sports ? 0.924 : eat ? 0.636 : 0.949
      const d = lens || scan ? w : sports ? 0.716 : eat ? 0.521 : 0.555
      const radius = lens ? 0.766 : scan ? 0.875 : sports ? 0.952 : eat ? 0.926 : 0.747
      const depth = lens || scan ? radius : sports ? 0.772 : eat ? 0.82 : 0.499
      const core = { round: true }
      wing(0, low, w, d, { ...core, skin: lens ? 2 : ribbon, cap: s.edge })
      wing(low, high, radius, depth, {
        ...core,
        ...(lens ? dark : eat ? bronze : scan ? pale : glass),
        profile: eat ? flare(0.574) : sports ? flare(0.767) : undefined,
      })
      const top = scan ? 0.537 : radius * (0.61 + split * 0.213)
      wing(high, 1, top, (top * depth) / radius, {
        ...core,
        skin: lens ? lattice : scan ? 1 : s.atrium,
        profile: scan ? undefined : taper(lens ? 0.77 : eat ? 0.394 : sports ? 0.575 : 0.831),
        cap: scan ? s.clinic : lens ? s.solid : s.edge,
      })
      for (const y of [0.281, 0.49, 0.786])
        detail(y * low, (y + 0.086) * low, w + 0.038, d + 0.038, {
          ...core,
          ...(eat ? bronze : pale),
        })
      detail(high - 0.057, high - 0.016, radius + 0.021, depth + 0.021, {
        ...core,
        ...(scan ? b.light : bronze),
      })
      break
    }
    case '通信': {
      const x = -left * 0.158
      centreWall(0.235, 0.632, 0.498 + split * 0.456, {
        x: left * 0.349,
        z: inset,
        skin: 2,
        cap: s.vent,
      })
      drum(0, crown * 0.691, 0.316, { x, skin: 1, profile: taper(0.56), cap: s.solid })
      drum(crown * 0.691, 1, 0.618, { x, ...pale, profile: flare(0.268), cap: s.basin })
      for (const sign of pair)
        detail(0.018, crown * 0.42, 0.06, 0.075, { x: x + sign * 0.156, ...bronze })
      break
    }
    case '传媒':
    case '广告': {
      const ad = name === '广告'
      centreWall(ad ? 0.32 : 0.859, ad ? 0.587 : 0.368, ad ? 1 : 0.518, {
        z: -0.212,
        skin: ad ? circuit : ribbon,
      })
      for (const i of pair) {
        const x = i * (ad ? 0.213 : 0.226)
        const end = i === left && !ad ? 1 : i === left ? 0.823 : crown
        const yaw = ad ? i * 0.423 : 0
        const z = ad ? 0.166 : 0.239
        wing(0, end, 0.396, ad ? 0.21 : 0.336, { x, z, yaw, skin: 1, cap: s.edge })
        const offset = ad ? 0.106 : 0.17
        detail(0.123, end - 0.059, 0.309, 0.028, {
          x: x + Math.sin(yaw) * offset,
          z: z + Math.cos(yaw) * offset,
          yaw,
          skin: s.screen,
        })
      }
      break
    }
    case '制药':
    case '生物':
    case '珠宝': {
      if (name === '珠宝') {
        const angle = ring ? Math.PI / 4 : 0
        drum(0, 0.376, 0.701, { skin: 1, cap: s.coin })
        const width = ring ? 0.682 : 0.831
        wing(0.376, 0.738, width, width, {
          yaw: angle,
          skin: lattice,
          profile: flare(0.426),
          cap: s.edge,
        })
        wing(0.738, 1, width, width, {
          yaw: angle,
          skin: lattice,
          profile: taper(0.364 + split * 0.407),
        })
        for (const y of [0.123, 0.246])
          detail(y, y + 0.037, 0.766, 0.766, { round: true, ...bronze })
        break
      }
      const bio = name === '生物'
      centreWall(bio ? 0.318 : 0.863, bio ? 0.294 : 0.236, 0.418 + split * 0.336, {
        x: bio ? left * 0.159 : 0,
        z: -side * 0.302,
        cap: s.clinic,
      })
      for (const i of pair) {
        const x = i * 0.225,
          z = side * (bio ? 0.165 : 0.102)
        const h = i === left ? 1 : crown
        const w = bio ? (i === left ? 0.431 : 0.363) : 0.329
        const d = bio ? w : 0.546
        wing(0, h, w, d, {
          x,
          z,
          round: true,
          skin: bio ? 1 : ribbon,
          profile: bio ? undefined : taper(0.798),
          cap: s.clinic,
        })
        for (const y of [0.221, 0.746])
          detail(y * h, (y + 0.061) * h, w + 0.019, d + 0.024, { x, z, round: true, ...pale })
      }
      break
    }
    case '医疗服务': {
      const y = 0.596 + split * 0.24
      wing(0, 0.411 + inset, 0.937, 0.397, { skin: ribbon, cap: s.solid })
      wing(0, y, 0.411, 0.939, { skin: 1, cap: s.edge }, 2.16)
      drum(y, 1, 0.449, { ...pale, profile: flare(0.798), cap: s.clinic }, 2.481)
      for (const i of pair)
        for (const k of pair)
          detail(0.021, 0.357 + inset, 0.037, 0.049, { x: i * 0.435, z: k * 0.198, ...bronze })
      break
    }
    case '食品':
    case '农业':
    case '造纸':
    case '烟草': {
      const farm = name === '农业',
        food = name === '食品',
        paper = name === '造纸'
      const line = farm ? 0.327 : paper ? 0.897 : food ? 0.825 : 0.936
      const h = food || farm ? 1 : 0.369 + split * 0.278
      centreWall(line, farm ? 0.329 : 0.281, h, {
        z: -side * 0.303,
        skin: farm ? lattice : 2,
        cap: paper ? s.vent : s.solid,
      })
      for (const i of pair) {
        const x = i * 0.221,
          z = side * (0.122 + i * inset)
        const end = food || farm ? (i === left ? crown : 0.608) : i === left ? 1 : crown
        const w = paper ? 0.415 : food ? 0.37 : farm ? 0.399 : 0.381
        const d = paper || farm ? w : 0.467
        wing(0, end, w, d, {
          x,
          z,
          round: paper || farm || (food && ring),
          skin: food ? 1 : paper ? s.enamel : farm ? s.tank : ribbon,
          profile: food ? flare(0.295) : farm ? taper(0.837) : undefined,
          color: paper || farm ? b.pearl : undefined,
          cap: paper ? s.basin : food ? s.solid : s.edge,
        })
        if (paper || farm) {
          detail(end * 0.194, end * 0.233, w + 0.017, w + 0.017, { x, z, round: true, ...bronze })
          detail(end * 0.741, end * 0.794, w + 0.018, w + 0.018, {
            x,
            z,
            round: true,
            ...(farm ? bronze : b.rail),
          })
        } else
          for (const sign of pair)
            detail(food ? 0 : end * 0.07, end * 0.946, 0.051, 0.051, {
              x: x + sign * 0.153,
              z: z + 0.203,
              ...bronze,
            })
      }
      break
    }
    case '饮料': {
      const x = left * 0.199
      const h = 0.55 + 0.314 * split
      centreWall(0.329, 0.77, crown, { x: -left * 0.283, z: inset, cap: s.vent })
      drum(0, h, 0.527, { x, skin: ribbon, cap: s.solid })
      drum(h, 1, 0.527, { x, skin: 1, profile: taper(0.398), cap: s.solid })
      detail(0.969, 0.993, 0.255, 0.255, { x, round: true, ...bronze })
      for (const y of [0.243, 0.571, 0.709])
        detail(h * y, h * (y + 0.06), 0.553, 0.553, { x, round: true, ...pale })
      break
    }
    case '酿造': {
      const h = 0.324 + 0.29 * split
      drum(0, h, 0.694, { skin: ribbon, cap: s.edge })
      wing(h, 0.781, 0.958, 0.893, { ...bronze, profile: taper(0.512), cap: s.solid })
      wing(0.781, 1, 0.726, 0.679, { ...bronze, profile: taper(ring ? 0.197 : 0.309), cap: s.coin })
      for (const i of pair)
        for (const k of pair) detail(0, h, 0.056, 0.056, { x: i * 0.31, z: k * 0.31, ...bronze })
      detail(h, h + 0.034, 0.964, 0.907, dark)
      detail(0.778, 0.796, 0.743, 0.692, dark)
      break
    }
    case '机械':
    case '矿冶':
    case '船舶': {
      const ship = name === '船舶',
        mill = name === '矿冶'
      const h = ship ? 0.322 : mill ? 0.219 : 0.393
      wing(
        0,
        h,
        0.926,
        ship ? 0.669 : 0.868,
        {
          round: ship,
          skin: front,
          cap: ship ? s.solid : s.edge,
          profile: ship ? flare(0.822, 0.491) : mill ? taper(0.873) : undefined,
        },
        1.577,
      )
      const x = left * (ship ? 0.177 : 0.198)
      const high = ship ? 1 : 0.521 + split * 0.449
      wing(h, high, ship ? 0.326 : 0.428, ship ? 0.438 : 0.457, {
        x,
        z: inset,
        skin: mill ? s.tank : ribbon,
        cap: mill ? s.basin : ship ? s.edge : s.vent,
        round: mill,
        profile: ship ? flare(0.734) : mill ? taper(0.578) : undefined,
      })
      const top = ship ? 0.73 : 1
      const rad = ship ? 0.214 : mill ? 0.379 : 0.396
      const axis = { x: -left * 0.242, round: true }
      drum(h, top, rad, {
        ...axis,
        skin: ship ? s.chimney : s.tank,
        color: b.pearl,
        cap: ship ? s.basin : s.vent,
      })
      for (const y of [0.261, 0.653])
        detail(h + (top - h) * y, h + (top - h) * (y + 0.117), rad + 0.056, rad + 0.056, {
          ...axis,
          ...bronze,
        })
      if (ship)
        for (const sign of pair)
          detail(h, h + 0.168, 0.122, 0.126, { x: -left * 0.092, z: sign * 0.167, ...pale })
      if (!mill && !ship) detail(0.861, 0.942, 0.472, 0.472, { ...axis, ...pale })
      break
    }
    case '电气':
    case '能源设备':
    case '家电':
    case '电池': {
      const battery = name === '电池',
        turbine = name === '能源设备',
        coil = name === '电气'
      if (battery) {
        const x = left * 0.314
        centreWall(0.253, 0.846, 1, { x, skin: circuit, cap: s.solar })
        for (const i of pair) {
          const z = i * 0.217,
            h = i === side ? 0.897 : crown
          const p = { x: -left * 0.12, z, round: ring }
          wing(0, h, 0.506, 0.368, { ...p, ...glass, cap: s.solid })
          for (const sign of pair)
            detail(h * 0.816, h - 0.025, 0.074, 0.077, {
              ...p,
              x: p.x + sign * 0.136,
              z: z + 0.158,
              ...bronze,
            })
        }
      } else {
        const width = coil ? 0.216 : turbine ? 0.242 : 0.159
        const height = coil ? 1 : turbine ? crown : 0.519
        centreWall(width, 0.851, height, { skin: coil ? circuit : 2, cap: coil ? s.edge : s.vent })
        for (const i of pair) {
          const end = i === left ? (coil ? 0.757 : 1) : crown * 0.868
          const x = i * (coil ? 0.29 : turbine ? 0.293 : 0.281),
            z = i * inset
          const w = coil ? 0.29 : turbine ? 0.329 : 0.303
          const d = coil ? w : turbine ? 0.479 : 0.73
          const p = { x, z, round: coil || turbine }
          wing(0, end, w, d, {
            ...p,
            skin: coil ? 1 : turbine ? s.tank : lattice,
            color: turbine ? b.pearl : undefined,
            cap: coil ? s.coin : turbine ? s.basin : s.cooler,
          })
          for (const y of [0.365, 0.705])
            detail(y * end, (y + 0.105) * end, w + 0.039, d + 0.031, {
              ...p,
              ...(coil ? bronze : pale),
            })
        }
      }
      break
    }
    case '工程':
    case '机器人': {
      const robot = name === '机器人'
      const x = left * 0.331
      const y = 0.788 + split * 0.136
      if (robot) drum(0, 0.278, 0.703, { skin: circuit, cap: s.edge }, 1.643)
      else centreWall(0.496, 0.68, crown * 0.839, { x: -left * 0.155, z: inset, cap: s.solid })
      const pivot = robot ? left * 0.191 : x
      wing(robot ? 0.278 : 0, y, robot ? 0.202 : 0.113, robot ? 0.238 : 0.125, {
        x: pivot,
        ...(robot ? dark : truss),
        profile: robot ? undefined : taper(0.737),
      })
      wing(
        y,
        1,
        robot ? 0.726 : 0.944,
        robot ? 0.158 : 0.109,
        {
          x: robot ? 0 : left * 0.011,
          ...(robot ? bronze : truss),
        },
        2.563,
      )
      const reach = -left * (robot ? 0.293 : 0.389)
      const end = robot ? 0.446 : 0.744
      detail(end, y, robot ? 0.087 : 0.021, robot ? 0.086 : 0.021, { x: reach, ...dark })
      detail(end - 0.079, end, robot ? 0.161 : 0.091, 0.142, { x: reach, ...bronze })
      detail(y - 0.061, y, 0.211, 0.23, { x: pivot, ...pale, round: robot })
      break
    }
    case '轨道':
    case '物流':
    case '零售': {
      const rail = name === '轨道',
        retail = name === '零售'
      const h = 0.287 + split * 0.289
      if (retail) wing(0, h, 0.944, 0.876, { ...glass, cap: s.solid }, 1.47)
      else
        centreWall(rail ? 0.261 : 0.907, rail ? 0.879 : 0.301, 1, {
          x: rail ? left * 0.321 : 0,
          z: rail ? 0 : -side * 0.286,
          cap: s.edge,
        })
      for (const i of pair) {
        const x = rail ? -left * 0.129 + i * 0.157 : i * 0.223
        const z = rail || retail ? 0 : side * 0.126
        const w = rail ? 0.291 : 0.399
        const d = rail ? 0.892 : retail ? 0.728 : 0.527
        const end = retail ? (i === left ? 1 : 0.791) : h + 0.156 + inset * i
        const sill = retail ? h : 0
        const start = retail ? h : end * 0.721
        if (!retail) detail(sill, start, w, d, { x, z, skin: front })
        wing(simple ? sill : start, end, w, d, {
          x,
          z,
          skin: rail ? 1 : s.atrium,
          profile: taper(rail ? 0.606 : 0.195, 1),
          cap: rail ? s.edge : s.solid,
        })
        if (!retail) detail(0.031, start * 0.56, w * 0.611, 0.037, { x, z: z + d * 0.499, ...dark })
        else
          for (const k of pair)
            detail(h - 0.168, h - 0.099, 0.095, 0.109, { x: x + k * 0.081, z: 0.429, ...bronze })
      }
      break
    }
    case '航空': {
      wing(0, 1, 0.233, 0.949, { ...glass, round: true, profile: taper(0.647, 0.857) })
      const a = 0.218 + split * 0.339
      for (const i of pair) {
        const p = { x: i * 0.264, z: side * 0.019, yaw: i * a * side }
        wing(0, crown, 0.431, 0.224, {
          ...p,
          skin: ribbon,
          profile: taper(0.947, 0.693),
          cap: s.solid,
        })
        detail(0, crown * 0.721, 0.121, 0.274, {
          x: i * 0.279,
          z: side * 0.152,
          round: true,
          ...pale,
        })
        detail(crown * 0.587, crown * 0.659, 0.433, 0.243, { ...p, ...bronze })
      }
      break
    }
    case '汽配': {
      wing(0, 1, 0.892, 0.269, { z: -side * 0.297, skin: ribbon, cap: s.vent })
      for (const i of pair) {
        const x = i * 0.219,
          z = side * 0.147,
          h = i === left ? 0.789 : crown * 0.775
        drum(0, h, 0.389, { x, z, ...dark, cap: s.edge })
        for (const j of [0, 1])
          detail(h, h + 0.031 + j * 0.005, 0.34, 0.052, {
            x,
            z,
            yaw: Math.PI * 0.5 * j + split,
            ...pale,
          })
        detail(h + 0.035, h + 0.087, 0.109, 0.109, { x, z, round: true, ...bronze })
      }
      break
    }
    case '石油': {
      wing(0, 1, 0.313, 0.399, { ...truss, profile: taper(0.249) })
      vessel(left * 0.303, 0.131, 0.307, crown * 0.807, {})
      centreWall(0.28, 0.599, 0.437 + 0.367 * split, { x: -left * 0.316, z: -0.091, cap: s.vent })
      detail(0.749, 0.776, 0.199, 0.227, { ...bronze })
      break
    }
    case '化工':
    case '燃气': {
      const gas = name === '燃气'
      const x = left * (gas ? 0.171 : 0.214)
      if (gas) {
        wing(0, 0.198, 0.934, 0.84, { ...glass }, 1.526)
        drum(0.198, crown, 0.544, { x, ...tank, cap: s.basin })
        drum(0.198, 1, 0.268, { x: -left * 0.246, ...tank, cap: s.vent })
        for (const i of [0.297, 0.467, 0.738]) {
          const y = 0.198 + (crown - 0.198) * i
          detail(y, y + 0.022, 0.586, 0.586, { x, round: true, ...bronze })
        }
      } else {
        vessel(x, 0.161, 0.442, 0.415 + inset, {})
        vessel(-x, 0.145, 0.278, 1, { skin: 1 })
        vessel(0, -0.249, 0.313, crown, {})
      }
      break
    }
    case '采矿': {
      const x = left * 0.142
      const y = 0.277 + split * 0.258
      wing(0, y, 0.935, 0.813, { ...glass, profile: taper(0.768) }, 1.58)
      wing(y, 0.842, 0.339, 0.434, { x, ...truss, profile: taper(0.628, 0.771) })
      wing(0.842, 1, 0.604, 0.433, { x, skin: 1, cap: s.vent })
      for (const i of pair) {
        detail(y, 0.842, 0.046, 0.05, { x: x + i * 0.157, z: 0.196, ...bronze })
        detail(0.067, y * 0.64, 0.078, 0.699, { x: i * 0.414, ...dark })
      }
      break
    }
    case '钢铁':
    case '火电': {
      const furnace = name === '钢铁'
      centreWall(0.877, furnace ? 0.348 : 0.428, 0.226 + split * 0.411, {
        z: side * 0.203,
        cap: s.vent,
      })
      for (const i of pair) {
        const x = i * (furnace ? 0.222 : 0.271),
          z = -side * 0.234
        const end = i === left ? 1 : crown
        const d = furnace ? 0.359 : 0.207
        drum(0, end, d, {
          x,
          z,
          skin: furnace ? s.tank : s.chimney,
          color: b.pearl,
          profile: taper(furnace ? 0.809 : 0.553),
          cap: s.basin,
        })
        for (const u of [0.239, 0.659]) {
          const w = d * (1 - u * (furnace ? 0.191 : 0.447)) + 0.036
          detail(end * u, end * (u + 0.045), w, w, {
            x,
            z,
            round: true,
            ...(furnace ? bronze : pale),
          })
        }
      }
      break
    }
    case '水电': {
      const h = 0.414 + split * 0.351
      centreWall(0.877, 0.28, 1, { z: -0.31, cap: s.edge })
      wing(0, h, 0.938, 0.549, { z: 0.089, skin: 2, profile: taper(1, 0.298), cap: s.solid })
      wing(0, 0.215, 0.953, 0.191, { z: 0.333, skin: 3, cap: s.solar })
      for (const i of [-1, 0, 1])
        detail(0.215, h, 0.095, 0.241, {
          x: i * 0.236,
          z: 0.217,
          ...pale,
          profile: taper(1, 0.273),
        })
      break
    }
    case '风电': {
      wing(0, 0.289 + split * 0.41, 0.794, 0.281, { z: -side * 0.305, skin: front, cap: s.solar })
      for (const i of pair) {
        const x = 0.222 * i,
          z = side * 0.143,
          h = i === left ? 1 : 0.619 + split * 0.393
        drum(0, h, simple ? 0.183 : 0.092, { x, z, skin: 1, cap: s.edge })
        for (const j of pair)
          detail(h * 0.53, h * 0.968, 0.082, 0.211, {
            x: x + j * 0.118,
            z,
            yaw: j * 0.365,
            profile: flare(0.638),
            ...pale,
          })
        detail(h * 0.677, h * 0.731, 0.32, 0.071, { x, z, ...bronze })
      }
      break
    }
    case '公用': {
      centreWall(0.356, 0.838, 1, { x: left * 0.284, cap: s.solar })
      const x = -left * 0.187,
        d = 0.529
      const h = 0.739 + split * 0.196
      const y = h * 0.662
      drum(0, y, d, { x, ...tank, profile: taper(0.633) })
      drum(y, h, d * 0.851, { x, ...tank, profile: flare(0.633 / 0.851), cap: s.basin })
      for (const z of [0.112, 0.911])
        detail(h * z, h * (z + 0.038), d * 0.939, d * 0.939, { x, round: true, ...bronze })
      break
    }
    case '材料':
    case '建筑材料':
    case '支付': {
      const crystal = name === '材料',
        slabs = name === '建筑材料'
      const layers = crystal || slabs ? 3 : 2
      const top = crystal || slabs ? 1 : 0.586 + split * 0.261
      for (let i = 0; i < layers; i++) {
        const sign = i === 1 ? -1 : 1
        const x = slabs ? sign * left * 0.057 : 0
        const z = crystal ? 0 : sign * side * 0.059
        const yaw = crystal ? i * left * 0.358 : slabs ? 0 : sign * 0.247
        const w = crystal ? 0.706 - i * 0.064 : slabs ? 0.791 : 0.772
        const d = crystal ? w : slabs ? 0.598 : 0.476
        const h = top / layers
        wing(
          h * i,
          h * (i + 1),
          w,
          d,
          {
            x,
            z,
            yaw,
            skin: crystal ? lattice : slabs ? ribbon : circuit,
            profile: crystal ? (i === 1 ? flare(0.743) : taper(0.798)) : undefined,
            cap: slabs ? s.solid : s.edge,
          },
          1.526 + i * 0.37,
        )
        detail(
          h * (i + 0.649),
          h * (i + 0.736),
          w + 0.025,
          d + 0.026,
          { x, z, yaw, ...(slabs ? pale : bronze) },
          1.526 + i * 0.37,
        )
      }
      if (!slabs && !crystal) drum(top, 1, 0.461, { skin: 1, cap: s.vault }, 2.471)
      break
    }
    case '环保': {
      const x = left * 0.137,
        y = 0.233 + split * 0.289
      centreWall(0.281, 0.777, 1, { x: -left * 0.303, z: inset, cap: s.garden })
      drum(0, y, 0.619, { x, skin: 1, cap: s.basin })
      wing(y, y + 0.088, 0.708, 0.092, { x, yaw: 0.309 * side, ...truss })
      detail(y + 0.088, y + 0.151, 0.137, 0.137, { x, round: true, ...bronze })
      break
    }
    default:
      name satisfies never
  }
}
