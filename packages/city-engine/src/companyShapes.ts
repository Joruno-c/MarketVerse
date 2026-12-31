import type { Volume } from './architecture'
import type { CompanyPlan } from './companyDesign'
import type { ShapeBuilder } from './industryShapes'
import { isSitePlan } from './sites'
import { siteShape } from './siteShapes'
import { drawStudyModel } from './studyModels'
import { siteParts } from './siteParts'

// Material codes 0–3 are the standard office walls. These three glazings
// also carry an architectural pattern in both projection paths.
export const glazing = { lattice: 4, ribbon: 5, circuit: 6 }

// Widths and offsets here are fractions of plot width. The top of the
// highest occupied part is always 1, including the simplified model.
export function companyShape(plan: CompanyPlan, b: ShapeBuilder) {
  if (typeof plan === 'object') return drawStudyModel(plan.alternate, siteParts(b, glazing))
  if (isSitePlan(plan)) return siteShape(plan, b, glazing)
  const { volume, belt, light, simple, taper, flare, surfaces: s } = b
  const { lattice, ribbon, circuit } = glazing
  const porcelain = { ...b.rail, color: b.pearl }
  const copper = { ...b.metal, color: b.bronze }
  const slate = { ...b.metal, color: b.dark }
  const vermilion = { skin: s.enamel, color: { r: 0.94, g: 0.22, b: 0.13 } }
  const amber = { skin: s.enamel, color: { r: 0.98, g: 0.59, b: 0.13 } }
  const grove = { skin: s.garden, color: b.leaf }
  const tank = { ...porcelain, skin: s.tank, round: true }
  const hall = { skin: ribbon, cap: s.edge }
  const glass = { skin: s.atrium, color: b.pearl }
  const sides = [-1, 1]
  function at(x: number, z = 0, tier = 1) {
    return { x, z, wing: simple ? undefined : ([tier, x, z] as const) }
  }
  function disk(low: number, high: number, diameter: number, opts: Volume = {}) {
    volume(low, high, diameter, diameter, { ...opts, round: true })
  }
  function deck(high: number, cap: number = s.solid) {
    volume(0, high, 0.96, 0.926, { skin: 3, cap })
  }
  function trim(y: number, width: number, depth: number, opts: Volume) {
    belt(y, width + 0.026, depth + 0.026, opts)
  }
  // A roof-mounted receiver or lens, with its own raised metal collar.
  function lens(y: number, end: number, diameter: number, x: number, z: number) {
    const seat = at(x, z)
    if (simple) return disk(y, end, diameter, { ...seat, skin: 1 })
    const h = end - y
    disk(y, y + h * 0.55, diameter, { ...seat, ...slate })
    disk(y + h * 0.55, y + h * 0.71, diameter * 1.03, { ...seat, ...porcelain })
    disk(y + h * 0.71, end, diameter * 0.85, { ...seat, ...glass, profile: taper(0.78) })
  }
  function columns(low: number, high: number, x: number, z: number, opts: Volume) {
    if (simple) return
    for (const i of sides)
      for (const j of sides) volume(low, high, 0.041, 0.041, { ...opts, x: x * i, z: z * j })
  }

  switch (plan) {
    case 'NOC': {
      deck(0.173, s.vent)
      disk(0.173, 0.721, 0.366, { ...tank, cap: s.solid })
      disk(0.721, 1, 0.411, { ...porcelain, profile: taper(0.514), cap: s.atrium })
      for (const dir of sides) {
        const arm = at(dir * 0.311)
        volume(0.307, 0.789, 0.298, 0.173, { ...arm, skin: s.solar, color: b.dark })
        if (!simple) {
          for (const k of sides)
            volume(0.307, 0.789, 0.017, 0.19, { ...at(dir * 0.311 + k * 0.143), ...copper })
          for (const y of [0.31, 0.539, 0.779]) belt(y, 0.306, 0.192, { ...arm, ...b.rail })
        }
      }
      break
    }
    case '603259.SH': {
      disk(0, 1, 0.306, { ...hall, cap: s.vent })
      for (let i = 0; i < 5; i++) {
        const yaw = (i * Math.PI) / 5
        const pos = at(
          (i % 2 === 0 ? 1 : -1) * 0.097 * Math.cos(yaw),
          -0.097 * (i % 2 === 0 ? 1 : -1) * Math.sin(yaw),
          i + 1,
        )
        const y = i * 0.192
        volume(y, y + 0.173, 0.735, 0.353, { ...pos, yaw, ...hall, round: true, cap: s.garden })
        if (!simple) belt(y + 0.058, 0.753, 0.367, { ...pos, yaw, ...porcelain, round: true })
      }
      break
    }
    case 'NVDA': {
      // The central die rises clear of the comb. Retain the two outermost
      // blade pairs at skyline distance so the fins never turn into a box.
      const start = 0.154
      deck(start, s.vent)
      volume(start, simple ? 1 : 0.898, 0.43, 0.744, {
        ...at(0),
        skin: circuit,
        cap: s.vent,
        profile: simple ? taper(0.979, 0.653) : undefined,
      })
      if (!simple) {
        volume(0.898, 1, 0.479, 0.479, { ...at(0), skin: s.enamel, color: b.dark, cap: s.chip })
        trim(0.898, 0.476, 0.725, slate)
      }
      for (const i of sides) {
        for (const k of simple ? [0, 3] : [0, 1, 2, 3]) {
          const pin = at(i * (0.264 + k * 0.067))
          const end = 0.844 - k * 0.096
          const d = 0.906 - k * 0.04
          volume(start, end, simple ? 0.083 : 0.05, d, {
            ...pin,
            ...slate,
            color: { r: 0.221, g: 0.343, b: 0.45 },
            profile: taper(0.78, 0.73),
          })
          if (!simple && (k === 0 || k === 3)) {
            volume(0.154, end, 0.048, 0.025, { ...pin, z: d * 0.36, ...porcelain })
          }
        }
      }
      break
    }
    case 'AAPL': {
      // Every band is an annular prism with a genuine inner elevation.
      // The recessed garden sits below the lip, including in the skyline.
      const ring = { round: true, ring: true as const }
      const rim = { ...ring, skin: s.enamel, color: b.pearl }
      disk(0, 0.225, 0.649, { ...ring, skin: 1 })
      disk(0.225, 0.653, 0.815, { ...ring, skin: ribbon, profile: flare(0.859) })
      disk(0.653, 0.798, 0.972, { ...ring, skin: 1, profile: flare(0.815) })
      volume(0.834, 0.871, 0.622, 0.622, grove)
      if (!simple) {
        for (const [y, d] of [
          [0.225, 0.707],
          [0.431, 0.784],
          [0.653, 0.84],
          [0.798, 0.981],
        ])
          trim(y, d, d, rim)
        volume(0.871, 0.881, 0.219, 0.155, { skin: s.enamel, color: b.dark })
        for (const i of sides) {
          volume(0.871, 0.909, 0.044, 0.272, { x: i * 0.188, ...grove })
          volume(0.871, 0.894, 0.195, 0.038, { z: i * 0.192, ...grove })
        }
      }
      // The outer parapet conceals the four corners of the garden slab.
      disk(0.798, 0.964, 0.95, { ...at(0, 0, 2), ...ring, skin: ribbon })
      disk(0.964, 1, 1.014, { ...at(0, 0, 2), ...rim })
      break
    }
    case 'TSM': {
      // Keep the wafer notch visible even in plan view. The street-level
      // service hall sits below the circular light well, not across it.
      deck(0.137, s.vent)
      const ring = { round: true, ring: true as const }
      disk(0.137, 0.91, 0.751, { ...ring, ...at(0), skin: circuit })
      for (const [k, y] of [0.265, 0.493, 0.72, 0.91].entries()) {
        const diameter = k === 3 ? 0.922 : 0.99
        const plate = { ...ring, ...at(0, 0, k === 3 ? 2 : 1) }
        disk(y, y + 0.09, diameter, { ...plate, ...porcelain, profile: taper(0.946) })
        if (!simple) {
          trim(y + 0.042, diameter - 0.033, diameter - 0.033, { ...plate, ...slate })
          trim(y, diameter - 0.024, diameter - 0.024, {
            ...plate,
            skin: s.enamel,
            color: { r: 0.21, g: 0.55, b: 0.76 },
          })
        }
      }
      if (!simple)
        for (const i of sides) {
          volume(0.137, 0.868, 0.135, 0.136, { ...at(0.339 * i, -0.331), skin: 1, cap: s.vent })
        }
      break
    }
    case 'ASML': {
      deck(0.202, s.vent)
      disk(0.202, 0.483, 0.78, { ...porcelain, profile: taper(0.695) })
      disk(0.483, 0.677, 0.455, { skin: 1 })
      disk(0.677, 0.862, 0.668, { ...slate, profile: flare(0.748) })
      disk(0.862, 0.934, 0.758, { ...porcelain })
      disk(0.934, 1, 0.546, {
        skin: s.enamel,
        color: { r: 0.18, g: 0.55, b: 0.76 },
        profile: taper(0.729),
      })
      if (!simple) {
        for (const y of [0.42, 0.483, 0.658, 0.769, 0.881]) {
          const d = y > 0.86 ? 0.757 : y < 0.46 || y > 0.72 ? 0.613 : 0.536
          trim(y, d, d, { round: true, ...(y === 0.42 || y > 0.86 ? slate : porcelain) })
        }
        for (const i of sides) {
          const p = at(i * 0.409)
          volume(0.202, 0.643, 0.101, 0.53, { ...p, skin: circuit, cap: s.edge })
          volume(0.643, 0.695, 0.256, 0.584, { ...p, x: i * 0.344, ...porcelain })
        }
      }
      break
    }
    case 'AVGO': {
      deck(0.165)
      for (const i of sides) {
        const p = at(i * 0.307, i * 0.044)
        const end = i < 0 ? 1 : 0.813
        volume(0.165, end, 0.331, 0.793, { ...p, skin: circuit, cap: s.chip })
        if (!simple) {
          for (const z of [-0.24, 0, 0.24])
            volume(0.263, end - 0.036, 0.042, 0.089, { ...p, x: i * 0.484, z, ...copper })
        }
      }
      for (const y of [0.347, 0.637]) {
        volume(y, y + 0.098, 0.285, 0.57, { ...at(0), ...glass, cap: s.edge })
      }
      break
    }
    case 'GOOG':
    case 'GOOGL': {
      const east = plan === 'GOOG'
      deck(0.32, s.garden)
      for (const i of sides) {
        const p = at(i * 0.234)
        const ridge = i < 0 ? (east ? 0.767 : 1) : east ? 1 : 0.832
        const eave = ridge - 0.207
        volume(0.32, eave, 0.351, 0.782, { ...p, skin: lattice })
        volume(eave, ridge, 0.475, 0.981, {
          ...p,
          ...slate,
          skin: s.solar,
          profile: taper(0.235, 0.387),
          cap: s.solar,
        })
        trim(eave, 0.449, 0.958, { ...p, ...porcelain })
        if (!simple)
          for (const z of [-0.333, 0.333])
            volume(0.32, eave, 0.037, 0.034, { ...p, x: i * 0.414, z, ...porcelain })
      }
      const hues = [
        { r: 0.2, g: 0.518, b: 0.955 },
        { r: 0.889, g: 0.266, b: 0.223 },
        { r: 0.998, g: 0.745, b: 0.098 },
        { r: 0.203, g: 0.701, b: 0.394 },
      ]
      const n = simple ? 1 : hues.length
      const y = east ? 0.421 : 0.478
      for (let k = 0; k < n; k++) {
        volume(y, y + 0.103, 0.728 / n, 0.166, {
          ...at(0, 0.406, 2),
          x: 0.728 * ((k + 0.5) / n - 0.5),
          skin: s.enamel,
          color: hues[k],
        })
      }
      if (!simple) trim(y + 0.104, 0.719, 0.149, { ...at(0, 0.406, 2), ...porcelain })
      break
    }
    case 'META':
    case '600050.SH': {
      const loop = plan === '600050.SH'
      deck(0.134, s.garden)
      for (const i of sides) {
        const p = at(i * 0.253, -i * 0.162)
        const end = i === 1 ? 0.788 : 1
        const form = { ...p, round: loop }
        volume(0.134, end, 0.433, 0.623, {
          ...form,
          skin: loop ? circuit : 1,
          cap: loop ? s.edge : s.garden,
        })
        for (const y of [0.593, 0.933]) trim(end * y, 0.444, 0.644, { ...form, ...porcelain })
      }
      for (const i of sides) {
        const y = i < 0 ? 0.279 : 0.617
        volume(y, y + 0.107, 0.447, loop ? 0.23 : 0.326, {
          ...at(0, i * 0.069),
          ...glass,
          yaw: loop ? 0.56 : 0,
          cap: loop ? s.edge : s.garden,
        })
      }
      break
    }
    case 'NFLX':
    case 'SHW':
    case '9999.HK': {
      const swatches = plan === 'SHW',
        audio = plan === '9999.HK'
      const heights = audio
        ? [0.488, 0.854, 1, 0.643]
        : swatches
          ? [1, 0.834, 0.681]
          : [0.685, 1, 0.845]
      const width = audio ? 0.212 : swatches ? 0.201 : 0.269
      deck(0.171, audio ? s.edge : s.vent)
      heights.forEach((end, k) => {
        const i = k - (heights.length - 1) / 2
        const yaw = swatches ? -i * 0.25 : 0
        const x = i * (audio ? 0.246 : swatches ? 0.304 : 0.315)
        const z = audio ? 0 : swatches ? 0.036 : i * 0.112
        const d = audio ? 0.747 : 0.679
        const p = { ...at(x, z), yaw }
        volume(0.171, end, width, d, {
          ...p,
          skin: audio ? ribbon : 2,
          cap: swatches ? s.solid : s.edge,
        })
        if (!simple) {
          volume(0.219, end - 0.028, width * 0.738, 0.028, {
            ...p,
            x: x + Math.sin(yaw) * d * 0.5,
            z: z + Math.cos(yaw) * d * 0.5,
            ...(audio ? light : swatches ? [copper, porcelain, slate][k] : vermilion),
          })
          trim(0.17 + (end - 0.17) * 0.73, width, d, { ...p, ...b.rail })
        }
      })
      break
    }
    case 'AMZN': {
      deck(0.17, s.garden)
      volume(0.17, 1, 0.826, 0.298, { ...at(0, -0.298), ...hall })
      const conveyor = at(0, -0.118)
      volume(0.436, 0.512, 0.931, 0.095, { ...conveyor, ...amber })
      if (!simple) {
        volume(0.454, 0.495, 0.911, 0.101, { ...conveyor, ...slate })
        volume(0.512, 0.534, 0.948, 0.133, { ...conveyor, ...porcelain })
      }
      for (const i of [-1, 0, 1]) {
        const radius = i ? 0.153 : 0.217
        const p = { ...at(i * 0.336, i ? 0.076 : 0.242), skin: lattice }
        // Trade the separate equator belt for a fourth curved band. Adjacent
        // rings have identical radii, including when the price stretches the tower.
        const end = i ? 0.405 : 0.52
        if (simple) disk(0.17, end, radius * 2, { ...p, profile: taper(0.62) })
        else {
          const r = [0.54, 0.897, 1, 0.823, 0.224]
          const z = [0, 0.206, 0.476, 0.805, 1]
          for (let k = 0; k < 4; k++) {
            const from = r[k],
              to = r[k + 1],
              widest = Math.max(from, to)
            const level = (j: number) => 0.17 + (end - 0.17) * z[j]
            disk(level(k), level(k + 1), radius * 2 * widest, {
              ...p,
              profile: from < to ? flare(from / to) : taper(to / from),
            })
          }
        }
      }
      break
    }
    case 'TSLA':
    case 'HD':
    case '601766.SH': {
      const electric = plan === 'TSLA',
        rail = plan === '601766.SH'
      const start = rail ? 0.279 : electric ? 0.411 : 0.437
      deck(start, electric ? s.edge : s.solid)
      for (const i of [-1, 1, 0]) {
        const p = at(i * 0.316, rail && !i ? 0 : -0.093)
        const end = i === (rail ? -1 : 0) ? 1 : rail ? (i ? 0.819 : 0.536) : i < 0 ? 0.781 : 0.672
        const roof: Volume = electric
          ? { cap: s.solar, profile: taper(0.934, 0.913) }
          : { profile: taper(rail ? 0.64 : 0.235, 1), cap: s.edge }
        const shape = { ...p, round: rail && !i }
        const depth = rail && !i ? 0.965 : 0.747
        const level = end - (electric ? 0.053 : 0.143)
        if (!simple) volume(start, level, 0.288, depth, { ...shape, skin: 3 })
        volume(simple ? start : level, end, 0.299, depth, {
          ...shape,
          ...roof,
          skin: electric ? (simple ? ribbon : s.solar) : s.atrium,
        })
        if (!simple) {
          const z = rail && !i ? 0.473 : 0.286
          volume(start + 0.036, level - 0.02, 0.142, 0.036, {
            ...p,
            z,
            ...(rail ? slate : electric ? vermilion : amber),
          })
        }
      }
      if (electric) {
        volume(0.599, 0.648, 0.986, 0.163, { ...at(0, 0.344, 2), ...porcelain, skin: s.truss })
        if (!simple)
          for (const i of sides)
            volume(start, 0.599, 0.041, 0.154, { ...at(i * 0.452, 0.344, 2), ...slate })
      }
      if (!rail) {
        volume(start, start + 0.105, 0.901, 0.166, {
          ...at(0, 0.379),
          round: electric,
          ...(electric ? glass : amber),
          cap: s.edge,
        })
      }
      break
    }
    case 'JPM': {
      const levels = [0, 0.181, 0.429, 0.687, 0.88, 1]
      for (let i = 1; i < levels.length; i++) {
        const w = 0.979 - (i - 1) * 0.111
        const d = 0.894 - (i - 1) * 0.095
        volume(levels[i - 1], levels[i], w, d, {
          skin: lattice,
          cap: i % 2 ? s.solid : s.edge,
        })
        if (i < levels.length - 1) trim(levels[i], w, d, copper)
      }
      columns(0, levels[1], 0.47, 0.43, copper)
      break
    }
    case 'V':
    case '3690.HK':
    case '9992.HK': {
      const card = plan === 'V',
        route = plan === '3690.HK'
      const edge = card ? copper : route ? amber : porcelain
      deck(0.156, s.edge)
      volume(0.156, 1, card ? 0.51 : 0.408, card ? 0.513 : 0.382, {
        skin: card ? circuit : 1,
        round: route,
        cap: card ? s.chip : s.edge,
      })
      for (let i = 0; i < 3; i++) {
        const sign = i === 1 ? 1 : -1
        const x = card ? 0 : sign * 0.079
        const z = card ? sign * 0.096 : 0
        const w = card ? 0.862 : 0.77,
          d = card ? 0.534 : route ? 0.614 : 0.775
        const y = 0.192 + i * 0.283
        const h = card ? 0.089 : route ? 0.11 : 0.211
        const pos = { x, z, yaw: card ? sign * 0.202 : sign * 0.095 }
        volume(y, y + h, w, d, { ...pos, skin: card ? ribbon : 3, cap: s.edge })
        trim(y + h * 0.18, w, d, { ...pos, ...edge })
        if (!simple && route) disk(y + h, y + h + 0.075, 0.177, { x: sign * 0.343, ...amber })
        if (!simple && !route) {
          volume(y + h * 0.39, y + h * 0.8, 0.205, 0.045, {
            ...pos,
            x: x + 0.1 + d * Math.sin(pos.yaw) * 0.5,
            z: z + d * Math.cos(pos.yaw) * 0.5 - Math.sin(pos.yaw) * 0.1,
            ...(card ? copper : glass),
          })
        }
      }
      break
    }
    case 'LLY':
    case 'SLB': {
      const pen = plan === 'LLY'
      deck(pen ? 0.215 : 0.386)
      const start = pen ? 0.215 : 0.386
      volume(start, pen ? 0.689 : 0.765, 0.913, 0.392, { ...at(0, -0.236), ...hall })
      for (const i of [-1, 0, 1]) {
        const p = at(i * 0.306, 0.208)
        const end = i === (pen ? 0 : -1) ? 1 : i === 1 ? 0.729 : 0.851
        const d = pen ? 0.257 : 0.168
        disk(start, simple ? end : end - 0.11, d, { ...p, skin: pen ? ribbon : 2, cap: s.edge })
        if (!simple) {
          disk(end - 0.11, end - 0.045, d, {
            ...p,
            ...(pen ? porcelain : copper),
            profile: taper(0.759),
          })
          disk(end - 0.045, end, d * 0.625, { ...p, ...(pen ? vermilion : slate) })
          trim(start + (end - start) * 0.36, d, d, {
            ...p,
            round: true,
            ...(pen ? porcelain : amber),
          })
        }
      }
      break
    }
    case 'UNH':
    case '2020.HK':
    case '9888.HK': {
      const stadium = plan === '2020.HK',
        lens = plan === '9888.HK'
      deck(0.169)
      const x = lens ? -0.102 : 0,
        z = lens ? -0.109 : stadium ? 0 : 0.111
      if (!stadium && !lens) {
        for (const i of sides)
          volume(0.169, i < 0 ? 1 : 0.776, 0.411, 0.291, {
            ...at(0.226 * i, -0.305),
            ...hall,
            cap: s.clinic,
          })
      }
      if (lens) {
        volume(0.169, 0.676, 0.235, 0.487, { ...at(0.247, 0.244), yaw: 0.785, ...hall })
      }
      const end = lens || stadium ? 1 : 0.592
      const w = stadium ? 0.986 : lens ? 0.724 : 0.855
      const d = stadium ? 0.807 : lens ? 0.724 : 0.633
      const p = { ...at(x, z), round: true }
      volume(0.169, end - 0.172, w * 0.866, d * 0.868, { ...p, skin: ribbon, cap: s.edge })
      volume(end - 0.172, end - 0.051, w, d, {
        ...p,
        skin: lattice,
        profile: flare(0.774),
        cap: s.solid,
      })
      volume(end - 0.051, simple ? end : end - 0.018, w, d, {
        ...p,
        ...(stadium ? amber : porcelain),
      })
      if (!simple) {
        // Keep the inner field, track or lens within the same roof height.
        volume(end - 0.018, end - 0.008, w * 0.874, d * 0.874, {
          ...p,
          ...(stadium ? vermilion : slate),
        })
        volume(end - 0.008, end, w * 0.711, d * 0.676, { ...p, ...(stadium ? grove : glass) })
      }
      break
    }
    case 'CVX':
    case 'PG':
    case 'SO':
    case '601088.SH': {
      const oil = plan === 'CVX',
        coal = plan === '601088.SH',
        power = plan === 'SO'
      deck(0.254)
      if (power) {
        for (const i of sides)
          disk(0.254, i === 1 ? 1 : 0.844, 0.22, {
            ...at(i * 0.27, -0.261),
            skin: s.chimney,
            color: b.pearl,
            profile: taper(0.625),
            cap: s.basin,
          })
      } else volume(0.254, 1, 0.908, oil ? 0.225 : 0.331, { ...at(0, -0.28), ...hall })
      for (const i of coal ? [-1, 0, 1] : sides) {
        const x = i * (coal ? 0.303 : 0.238)
        const p = at(x, 0.136)
        const d = coal ? 0.279 : oil ? 0.438 : 0.383
        const end = (coal ? 0.695 : power ? 0.603 : 0.706) + i * (oil ? 0.119 : 0.058)
        disk(0.254, end, d, {
          ...p,
          ...tank,
          color: coal ? b.dark : b.pearl,
          cap: power ? s.basin : s.edge,
        })
        trim(end - 0.084, d, d, { ...p, round: true, ...copper })
        if (!simple) disk(end, end + 0.048, d * 0.821, { ...p, ...b.rail, profile: taper(0.48) })
      }
      if (oil)
        for (const i of sides)
          volume(0.412, 0.566, 0.485, 0.114, { ...at(i * 0.222, -0.139), yaw: i * 0.344, ...glass })
      if (!oil) volume(0.254, 0.351, 0.922, 0.107, { ...at(0, 0.404), ...slate, cap: s.edge })
      break
    }
    case 'GE': {
      disk(0, 0.643, 0.73, { skin: ribbon, cap: s.vent })
      disk(0.643, 0.857, 0.932, { ...porcelain, profile: flare(0.782) })
      disk(0.857, 0.889, 0.864, slate)
      disk(0.889, 1, 0.248, { ...porcelain, profile: taper(0.234) })
      if (!simple)
        for (let i = 0; i < 10; i++) {
          const angle = i * Math.PI * 0.2
          volume(0.889, 0.919, 0.072, 0.288, {
            x: 0.244 * Math.sin(angle),
            z: 0.244 * Math.cos(angle),
            yaw: angle + 0.388,
            ...b.rail,
          })
        }
      for (const y of [0.31, 0.526]) trim(y, 0.746, 0.746, { ...b.rail, round: true })
      break
    }
    case 'CAT':
    case 'COST':
    case 'PLD': {
      const tracks = plan === 'CAT',
        sheds = plan === 'PLD'
      const y = tracks ? 0.388 : sheds ? 0.267 : 0.185
      deck(y, tracks ? s.vent : s.solid)
      for (const i of sides) {
        const x = i * (tracks ? 0.357 : 0.283)
        const end = tracks ? 0.644 : i === (sheds ? -1 : 1) ? 1 : sheds ? 0.602 : 0.795
        const d = tracks ? 0.248 : 0.353
        const p = { ...at(x), round: tracks }
        volume(y, end, d, 0.877, {
          ...p,
          ...(tracks ? slate : hall),
          cap: tracks ? s.vent : sheds && i < 0 ? s.solar : s.solid,
        })
        for (const level of [0.278, 0.648])
          trim(y + level * (end - y), d, 0.88, { ...p, ...(tracks ? b.rail : copper) })
        if (!simple && !tracks) {
          for (const j of sides)
            volume(y + 0.019, end - 0.025, 0.039, 0.041, {
              ...p,
              x: x + j * 0.138,
              z: 0.443,
              ...porcelain,
            })
        }
      }
      if (tracks) {
        volume(y, 0.75, 0.476, 0.75, { skin: 3, cap: s.edge })
        volume(0.75, 1, 0.414, 0.417, {
          ...at(-0.138, -0.081, 2),
          ...amber,
          profile: taper(0.832),
          cap: s.vent,
        })
        if (!simple) volume(0.804, 0.927, 0.363, 0.046, { ...at(-0.138, 0.102, 2), ...glass })
      } else {
        volume(y, sheds ? 0.369 : 0.695, 0.218, 0.838, {
          ...at(0),
          ...glass,
          profile: sheds ? undefined : taper(0.362, 1),
        })
      }
      break
    }
    case 'BA': {
      deck(0.255)
      volume(0.255, 0.667, 0.207, 0.965, { round: true, ...hall })
      volume(0.667, 1, 0.092, 0.298, {
        ...at(0, -0.289, 2),
        profile: taper(1, 0.277),
        ...porcelain,
      })
      for (const i of sides) {
        const p = { ...at(i * 0.261), yaw: i * 0.381 }
        volume(0.255, 0.567, 0.445, 0.225, { ...p, ...hall, cap: s.solid })
        if (!simple) {
          const pos = at(i * 0.274, 0.179)
          volume(0.255, 0.47, 0.107, 0.22, { ...pos, ...tank, cap: s.edge })
          trim(0.49, 0.442, 0.215, { ...p, ...porcelain })
        }
      }
      break
    }
    case 'KO': {
      const round = { round: true }
      disk(0, 0.309, 0.835, { skin: ribbon, profile: taper(0.806) })
      disk(0.309, 0.625, 0.843, { skin: 1, profile: flare(0.798) })
      disk(0.625, 0.804, 0.843, { skin: ribbon, profile: taper(0.468) })
      disk(0.804, 0.948, 0.394, { skin: 1, cap: s.edge })
      disk(0.948, 1, 0.453, vermilion)
      if (!simple) {
        disk(0.421, 0.565, 0.851, { ...vermilion, profile: flare(0.91) })
        for (const y of [0.425, 0.555])
          trim(y, y > 0.5 ? 0.84 : 0.775, y > 0.5 ? 0.84 : 0.775, { ...porcelain, ...round })
        for (const y of [0.043, 0.089, 0.135]) {
          const size = 0.84 - 0.466 * y
          trim(y, size, size, { ...b.rail, ...round })
        }
      }
      break
    }
    case '0700.HK':
    case '0939.HK':
    case 'BABA':
    case '9988.HK': {
      const seaside = plan === '0700.HK'
      const cloud = plan === '9988.HK' || plan === 'BABA'
      const x = seaside ? 0.293 : plan === 'BABA' ? 0.307 : 0.334
      const width = seaside ? 0.33 : 0.284
      for (const i of sides) {
        const end = seaside ? (i < 0 ? 1 : 0.846) : cloud ? 0.734 : 0.755
        const p = at(i * x, seaside ? -i * 0.046 : 0)
        const depth = seaside ? 0.731 : 0.824
        volume(0, seaside && !simple ? end - 0.052 : end, width, depth, {
          ...p,
          skin: cloud ? 3 : 1,
          cap: s.edge,
        })
        if (seaside && !simple)
          volume(end - 0.052, end, width, depth, {
            ...p,
            skin: ribbon,
            profile: taper(0.873, 0.783),
          })
        if (!simple) {
          for (const j of sides) {
            volume(0.016, end - 0.013, 0.031, 0.046, {
              ...p,
              x: p.x + j * width * 0.5,
              z: p.z + depth * 0.461,
              ...(seaside ? porcelain : copper),
            })
          }
        }
      }
      // Bridge ends meet the inner faces exactly. A ray through any of the
      // gaps reaches the street behind the building, even at far LOD.
      const gap = x * 2 - width
      if (seaside) {
        for (const [k, y] of [0.123, 0.401, 0.702].entries()) {
          const p = at(0, k === 1 ? -0.098 : 0.082)
          const depth = 0.532 - k * 0.076
          volume(y, y + 0.091, gap, depth, { ...p, ...copper })
          if (!simple) {
            volume(y + 0.021, y + 0.069, gap, depth + 0.01, { ...p, ...glass })
            trim(y + 0.089, gap, depth, { ...p, ...copper })
          }
        }
      } else if (cloud) {
        for (const i of sides) {
          const y = i === 1 ? 0.257 : plan === 'BABA' ? 0.481 : 0.527
          const p = at(0, i * 0.289)
          volume(y, y + 0.091, gap, 0.219, { ...p, ...amber, cap: s.garden })
          if (!simple) volume(y + 0.024, y + 0.068, gap, 0.23, { ...p, skin: ribbon })
        }
        volume(0.734, 0.824, 0.995, 0.967, { ...at(0, 0, 2), ...amber, profile: flare(0.893) })
        volume(0.824, 1, 0.731, 0.574, { ...at(0.096, -0.13, 3), skin: circuit, cap: s.solar })
        trim(0.824, 0.986, 0.957, { ...at(0, 0, 2), ...porcelain })
      } else {
        volume(0.755, 0.921, 0.958, 0.871, { ...at(0, 0, 2), skin: lattice, cap: s.solid })
        disk(0.921, 1, 0.511, { ...at(0, 0, 2), ...copper, cap: s.vault })
      }
      break
    }
    case '0941.HK':
    case '600941.SH':
    case '600309.SH':
    case '601857.SH': {
      const signal = plan === '0941.HK' || plan === '600941.SH'
      const mast = plan === '600941.SH'
      const refinery = plan === '601857.SH'
      const base = mast ? 0.156 : refinery ? 0.379 : 0.219
      deck(base, s.edge)
      if (mast || !signal) {
        volume(base, 1, refinery ? 0.197 : 0.205, refinery ? 0.897 : 0.205, {
          ...at(refinery ? -0.126 : 0),
          round: !refinery,
          skin: circuit,
          cap: s.solid,
        })
        if (!simple && !refinery)
          disk(0.834, 0.934, 0.413, {
            ...at(0),
            ...porcelain,
            profile: flare(0.61),
            cap: s.edge,
          })
      }
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI * 2) / 3 + (mast ? 0.51 : -0.24)
        const r = mast || !signal ? 0.317 : 0.265
        const x = refinery ? (i ? 0.244 : -0.349) : r * Math.sin(a)
        const z = refinery ? (i ? (i === 1 ? 0.241 : -0.241) : 0.176) : r * Math.cos(a)
        const p = at(x, z)
        const end = signal && !mast ? [0.616, 0.789, 1][i] : [0.647, 0.753, 0.839][i]
        const d = mast ? 0.277 : refinery && i ? 0.413 : signal ? 0.389 : 0.291
        disk(base, end, d, { ...p, ...(signal ? hall : tank), cap: s.edge })
        if (!simple) {
          const top = end - 0.122
          disk(top, top + 0.046, d + 0.06, {
            ...p,
            ...(signal ? porcelain : copper),
            profile: flare(0.79),
          })
          if (signal || refinery) trim(end - 0.023, d, d, { ...p, ...b.rail, round: true })
          if (!signal) disk(end, end + 0.048, d * 0.65, { ...p, ...copper, profile: taper(0.41) })
        }
      }
      break
    }
    case '1024.HK':
    case '0992.HK': {
      const screen = plan === '1024.HK'
      const y = screen ? 0.217 : 0.319
      deck(y, screen ? s.edge : s.vent)
      const x = screen ? -0.172 : 0
      const w = screen ? 0.555 : 0.885
      const z = screen ? -0.113 : -0.309
      const d = screen ? 0.624 : 0.201
      const p = at(x, z)
      volume(y, 1, w, d, { ...p, skin: 1, cap: s.edge })
      if (screen) {
        const seat = at(0.293, 0.206)
        disk(y, 0.611, 0.332, { ...seat, ...hall })
        lens(0.611, 0.721, 0.356, seat.x, seat.z)
      } else {
        volume(y, y + 0.066, 0.871, 0.465, { ...at(0, 0.095), ...slate, cap: s.chip })
        volume(y, y + 0.079, 0.91, 0.111, { ...at(0, -0.171), ...porcelain })
      }
      if (!simple) {
        volume(y + 0.064, 0.958, w * 0.821, 0.024, {
          ...p,
          z: z + d * 0.5,
          skin: s.screen,
        })
        for (const i of sides)
          volume(y + 0.012, 0.979, 0.041, d * 1.037, { ...p, x: x + i * w * 0.486, ...porcelain })
        if (!screen)
          for (const i of [-1, 0, 1])
            volume(y + 0.066, y + 0.081, 0.781, 0.061, { ...at(0, 0.073 + i * 0.134), ...b.rail })
      }
      break
    }
    case '9618.HK': {
      deck(0.161, s.vent)
      for (const i of sides) {
        const p = at(i * 0.306)
        volume(0.161, i < 0 ? 1 : 0.861, 0.329, 0.865, { ...p, skin: circuit, cap: s.solar })
        if (!simple)
          for (const j of sides)
            volume(0.161, 0.824, 0.039, 0.033, { ...p, x: p.x + j * 0.103, z: 0.439, ...vermilion })
      }
      for (let i = 0; i < 3; i++) {
        const y = 0.218 + i * 0.237
        volume(y, y + 0.103, 0.288, 0.505 + i * 0.178, { ...at(0), ...glass, cap: s.edge })
        if (!simple) volume(y - 0.026, y, 0.288, 0.517 + i * 0.178, { ...at(0), ...copper })
      }
      break
    }
    case '1810.HK':
    case '603501.SH':
    case '688256.SH':
    case '9868.HK': {
      const camera = plan === '1810.HK',
        die = plan === '688256.SH',
        flight = plan === '9868.HK'
      const y = camera ? 0.715 : die ? 0.426 : flight ? 0.461 : 0.776
      if (flight) {
        deck(y, s.edge)
        volume(y, 1, 0.384, 0.818, { ...at(0), round: true, ...hall, profile: taper(0.464, 0.701) })
      } else if (camera) {
        volume(0, y, 0.886, 0.762, { skin: ribbon, cap: s.solid })
        volume(y, y + 0.071, 0.659, 0.642, { x: -0.09, z: -0.04, ...slate })
        trim(0.119, 0.895, 0.765, porcelain)
        if (!simple) volume(0.399, y, 0.039, 0.086, { x: 0.441, ...amber })
      } else {
        deck(y, s.chip)
        for (const h of [0.186, 0.311]) trim(h, 0.96, 0.926, b.rail)
      }
      for (let i = 0; i < (camera ? 3 : 4); i++) {
        const r = flight ? 0.326 : camera ? 0.148 : 0.229
        const x = (i % 2 ? r : -r) - (camera ? 0.09 : 0)
        const z = (i < 2 ? -r : r) - (camera ? 0.04 : 0)
        if (die) {
          const p = at(x, z)
          volume(y, [0.794, 1, 0.625, 0.817][i], 0.393, 0.392, { ...p, skin: circuit, cap: s.chip })
          if (!simple)
            volume(y, 0.592, 0.273, 0.044, { ...p, z: z + Math.sign(z) * 0.197, ...copper })
        } else if (flight) {
          const p = at(x, z)
          disk(y, 0.649, 0.219, { ...p, ...slate, cap: s.solid })
          if (!simple) volume(0.649, 0.675, 0.372, 0.068, { ...p, yaw: 0.74, ...porcelain })
        } else
          lens(camera ? y + 0.071 : y, camera ? 1 - i * 0.043 : 1, camera ? 0.262 : 0.403, x, z)
      }
      break
    }
    case '0005.HK': {
      // Structural masts on both sides, with the diagonal bracing carried
      // by the glass pattern and the spanning beams instead of extra meshes.
      volume(0, 0.811, 0.827, 0.691, { ...at(0), skin: lattice, cap: s.edge })
      volume(0.811, 0.948, 0.627, 0.667, { ...at(0), skin: lattice, cap: s.edge })
      for (const i of sides) {
        for (const j of sides) {
          const x = i * 0.364
          volume(0, i < 0 ? 1 : 0.909, 0.109, 0.105, { ...at(x, j * 0.37), ...porcelain })
        }
        if (!simple)
          for (const y of [0.184, 0.461, 0.751]) {
            volume(y, y + 0.058, 0.831, 0.065, {
              ...at(0, i * 0.378),
              skin: s.truss,
              color: b.pearl,
            })
          }
      }
      break
    }
    case '1398.HK':
    case '601398.SH': {
      const high = plan === '601398.SH'
      deck(0.182)
      for (const i of sides) {
        const p = at(0, i * 0.31)
        const end = i < 0 ? 1 : high ? 0.741 : 0.937
        volume(0.182, end, 0.893, 0.267, { ...p, skin: 1, cap: s.solid })
        trim(end - 0.066, 0.901, 0.271, { ...p, ...copper })
        if (!simple)
          for (const x of [-0.337, 0, 0.337])
            volume(0.182, end - 0.02, 0.047, 0.049, { ...p, x, z: i * 0.447, ...porcelain })
      }
      volume(0.182, high ? 0.834 : 0.859, high ? 0.371 : 0.246, 0.356, {
        ...at(0),
        skin: 3,
        cap: high ? s.vault : s.edge,
      })
      break
    }
    case '2318.HK':
    case '601318.SH': {
      const sh = plan === '601318.SH'
      const rise = sh ? 0.162 : 0.253
      deck(rise)
      const top = sh ? 0.863 : 0.786
      // A continuous façade. Each silver fin runs up the centre of the
      // same face and follows its slope instead of stepping out at each tier.
      const widths = sh ? [0.508, 0.491, 0.44, 0.353] : [0.591, 0.557, 0.488, 0.374]
      const step = (top - rise) / 3
      for (let i = 0; i < 3; i++) {
        const w = widths[i],
          end = widths[i + 1]
        const y = rise + step * i
        volume(y, y + step, w, w, { skin: 1, profile: taper(end / w) })
        if (!simple) {
          const slope = (end + 0.013) / (w + 0.013)
          volume(y, y + step, w + 0.013, 0.029, { ...porcelain, profile: taper(slope, 1) })
          volume(y, y + step, 0.029, w + 0.013, { ...porcelain, profile: taper(1, slope) })
        }
      }
      volume(top, 1, widths[3], widths[3], {
        skin: lattice,
        profile: taper(sh ? 0.231 : 0.17),
      })
      break
    }
    case '2628.HK':
    case '0003.HK':
    case '000538.SZ': {
      const herbs = plan === '000538.SZ',
        gas = plan === '0003.HK'
      deck(0.211, s.garden)
      const count = gas ? 2 : 3
      for (let i = 0; i < count; i++) {
        const y = 0.211 + (gas ? 0.312 : 0.211) * i
        const d = (gas ? 0.714 : 0.901) - i * (herbs ? 0.135 : 0.073)
        const end = 0.211 + (gas ? 0.312 : 0.211) * (i + 1)
        volume(y, end, d, d, {
          round: !herbs,
          ...(gas ? tank : hall),
          profile: herbs ? taper(0.781) : undefined,
          cap: s.edge,
        })
        trim(y, d + 0.017, d + 0.017, { round: !herbs, ...copper })
        if (!simple && herbs)
          volume(y, y + 0.037, d + 0.025, d + 0.025, { ...copper, profile: taper(0.869) })
      }
      if (gas) {
        columns(0.211, 0.835, 0.258, 0.258, b.rail)
        disk(0.835, 1, 0.643, { skin: ribbon, profile: taper(0.465), cap: s.basin })
      } else
        disk(0.844, 1, herbs ? 0.576 : 0.541, {
          ...(herbs ? copper : glass),
          profile: herbs ? flare(0.423) : taper(0.593),
          cap: herbs ? s.basin : s.vault,
        })
      break
    }
    case '2601.HK':
    case '600036.SH': {
      const sail = plan === '600036.SH'
      volume(0, 0.211, 0.96, 0.84, { ...hall, round: sail, profile: flare(0.817) })
      for (const i of sides) {
        const p = { ...at(i * 0.215, i * 0.058), round: sail, yaw: i * (sail ? 0.244 : 0.13) }
        const end = i === (sail ? -1 : 1) ? 1 : 0.749
        volume(0.211, end, 0.353, 0.79, {
          ...p,
          skin: lattice,
          profile: taper(0.661, 0.173),
          cap: s.edge,
        })
        if (!simple) {
          volume(0.211, end - 0.014, 0.036, 0.057, {
            ...p,
            x: p.x + i * 0.142,
            ...porcelain,
          })
          for (const u of [0.321, 0.609])
            trim(0.211 + u * (end - 0.211), 0.353 * (1 - u * 0.339), 0.79 * (1 - u * 0.827), {
              ...p,
              ...b.rail,
            })
        }
      }
      break
    }
    case '1211.HK':
    case '002594.SZ': {
      const electric = plan === '002594.SZ'
      deck(0.244, s.vent)
      if (electric) volume(0.244, 1, 0.253, 0.903, { ...at(-0.331), skin: circuit, cap: s.solar })
      const arc = electric ? 0.811 : 0.926
      for (let i = 0; i < 4; i++) {
        const x = electric ? 0.131 : (i - 1.5) * 0.238
        const z = electric ? (i - 1.5) * 0.223 : 0
        const p = { ...at(x, z), yaw: electric ? Math.PI * 0.5 : 0 }
        const end = electric ? arc - 0.087 * i : i < 2 ? arc : 0.686
        const d = electric ? 0.627 : 0.846
        volume(0.244, end, 0.164, d, {
          ...p,
          skin: ribbon,
          profile: taper(0.874, 0.97),
          cap: s.solid,
        })
        if (!simple)
          volume(0.263, end - 0.021, 0.096, 0.049, {
            ...p,
            x: electric ? x + d / 2 : x,
            z: electric ? z : d / 2,
            ...copper,
          })
      }
      if (!electric || !simple) {
        volume(arc, electric ? 0.87 : 1, electric ? 0.731 : 0.533, electric ? 0.357 : 0.948, {
          ...at(electric ? 0.121 : -0.236, electric ? -0.307 : 0, 2),
          round: true,
          ...porcelain,
          profile: taper(0.921, 0.769),
        })
      }
      if (!simple)
        for (const i of sides) {
          const x = electric ? 0.467 : i * 0.236
          const z = electric ? 0.216 * i : 0.455
          volume(
            electric ? 0.432 : 0.616,
            electric ? 0.478 : 0.663,
            electric ? 0.047 : 0.452,
            electric ? 0.412 : 0.073,
            { ...at(x, z), ...copper },
          )
        }
      break
    }
    case '600519.SH': {
      // A pair of broad, pitched roofs with narrow hip ridges. The side
      // walls are stepped back, leaving a shadow line below each eave.
      const white = { skin: s.courtyard, color: { r: 0.948, g: 0.925, b: 0.823 } }
      volume(0, 0.356, 0.793, 0.674, white)
      volume(0.356, 0.518, 0.988, 0.947, { ...slate, profile: taper(0.58, 0.29) })
      volume(0.481, 0.769, 0.577, 0.464, white)
      volume(0.769, 0.923, 0.856, 0.716, { ...slate, profile: taper(0.528, 0.213) })
      volume(0.923, 0.955, 0.504, 0.167, slate)
      volume(0.917, 1, 0.196, 0.196, { ...at(0, 0, 2), ...vermilion })
      if (!simple) {
        trim(0.356, 0.977, 0.934, copper)
        trim(0.769, 0.85, 0.707, copper)
        columns(0.005, 0.356, 0.405, 0.363, vermilion)
        columns(0.481, 0.769, 0.294, 0.259, vermilion)
        for (const i of sides) {
          volume(0.936, 0.981, 0.049, 0.174, {
            x: i * 0.243,
            ...slate,
            profile: flare(0.529, 0.764),
          })
        }
        trim(0.935, 0.207, 0.202, { ...at(0, 0, 2), ...copper })
      }
      break
    }
    case '688981.SH': {
      deck(0.311)
      for (const i of sides) {
        const p = at(i * 0.384)
        volume(0.311, i < 0 ? 0.906 : 0.722, 0.184, 0.865, { ...p, ...hall, cap: s.solar })
        if (!simple)
          for (const z of [-0.292, 0, 0.292])
            volume(0.381, 0.674, 0.039, 0.122, { ...p, x: i * 0.476, z, ...b.rail })
      }
      disk(0.311, 0.881, 0.479, { ...at(0, -0.103), skin: circuit, cap: s.edge })
      disk(0.881, 1, 0.641, {
        ...at(0, -0.103, 2),
        ...porcelain,
        profile: flare(0.694),
        cap: s.chip,
      })
      volume(0.311, 0.591, 0.441, 0.201, { ...at(0, 0.321), ...slate, cap: s.chip })
      break
    }
    case '300274.SZ':
    case '000651.SZ':
    case '600690.SH': {
      const cooling = plan === '000651.SZ'
      const doors = plan === '600690.SH'
      const x = cooling ? 0 : doors ? 0.229 : 0.324
      const w = doors ? 0.418 : cooling ? 0.363 : 0.281
      deck(0.195)
      for (const i of sides) {
        const p = { ...at(i * x, cooling ? i * 0.253 : 0), yaw: cooling ? Math.PI / 2 : 0 }
        const end = i < 0 ? 1 : doors ? 0.886 : cooling ? 0.687 : 0.817
        volume(0.195, end, w, 0.819, {
          ...p,
          skin: doors ? ribbon : 1,
          cap: doors ? s.solid : s.cooler,
        })
        if (!simple) {
          for (const j of sides)
            volume(0.201, end - 0.026, 0.037, 0.064, {
              ...p,
              x: cooling ? 0.387 : p.x + (j * w) / 2,
              z: cooling ? p.z + (j * w) / 2 : 0.387,
              ...porcelain,
            })
          if (!cooling)
            volume(0.327, 0.724, 0.048, 0.075, { ...p, x: i * (x - w * 0.34), z: 0.425, ...light })
        }
      }
      if (!doors && !cooling)
        for (const i of [-1, 0, 1])
          volume(0.195, 0.683, 0.075, 0.685, { ...at(i * 0.119), ...b.rail, cap: s.vent })
      break
    }
    case '600028.SH':
    case '000333.SZ': {
      const appliance = plan === '000333.SZ'
      deck(appliance ? 0.418 : 0.292)
      if (appliance) {
        disk(0.418, 0.612, 0.712, { skin: ribbon, cap: s.edge })
        volume(0.612, 0.693, 0.896, 0.855, { ...porcelain, cap: s.vent })
        disk(0.693, 0.902, 0.753, { skin: 1, cap: s.edge })
        volume(0.902, 1, 0.873, 0.829, { ...porcelain, cap: s.cooler })
        columns(0.418, 0.902, 0.398, 0.381, porcelain)
      } else {
        volume(0.292, 0.634, 0.211, 0.786, { ...at(0), ...hall })
        for (const i of sides) {
          const p = at(i * 0.29)
          const end = i < 0 ? 1 : 0.822
          disk(0.292, end, 0.321, { ...p, ...tank, cap: s.basin })
          if (!simple) {
            for (const y of [0.426, 0.567, 0.746])
              trim(y, 0.333, 0.333, { ...p, round: true, ...copper })
            volume(0.292, end - 0.021, 0.061, 0.099, { ...p, z: 0.184, ...b.rail })
          }
        }
      }
      break
    }
    case '600938.SH': {
      for (const i of sides) {
        if (simple) volume(0, 0.335, 0.221, 0.776, { x: i * 0.311, skin: 3 })
        else
          for (const j of sides)
            disk(0, 0.335, 0.199, {
              ...at(i * 0.311, j * 0.311, 0),
              ...tank,
              profile: taper(0.784),
            })
      }
      volume(0.335, 0.457, 0.979, 0.915, { ...at(0, 0, 1), ...amber, cap: s.edge })
      volume(0.457, 1, 0.322, 0.325, {
        ...at(-0.217, -0.154, 2),
        profile: taper(0.34),
        skin: s.truss,
        color: b.bronze,
      })
      volume(0.457, 0.687, 0.435, 0.712, { ...at(0.227, 0, 2), skin: 1, cap: s.vent })
      if (!simple) {
        disk(0.457, 0.585, 0.313, { ...at(-0.217, 0.234, 2), ...tank, cap: s.basin })
        volume(0.787, 0.836, 0.234, 0.25, { ...at(-0.217, -0.154, 2), ...amber })
      }
      break
    }
    case '600886.SH': {
      for (const i of sides)
        volume(0, i < 0 ? 1 : 0.85, 0.252, 0.894, {
          ...at(i * 0.358),
          skin: 2,
          profile: taper(0.87, 0.573),
          cap: s.edge,
        })
      volume(0, 0.756, 0.534, 0.787, { ...at(0, -0.077), ...b.rail, profile: taper(1, 0.377) })
      volume(0, 0.251, 0.731, 0.316, { ...at(0, 0.314), ...hall, cap: s.solar })
      if (!simple)
        for (const i of [-1, 0, 1]) {
          const p = at(i * 0.164, 0.144)
          volume(0.251, 0.711, 0.073, 0.298, { ...p, skin: 3, profile: taper(1, 0.145) })
          volume(0.251, 0.28, 0.119, 0.119, { ...p, z: 0.353, ...porcelain })
        }
      break
    }
    case '601985.SH': {
      deck(0.191)
      const core = at(-0.226)
      const tower = at(0.261)
      disk(0.191, 0.627, 0.491, { ...core, ...hall })
      disk(0.627, 0.802, 0.491, { ...core, ...porcelain, profile: taper(0.361) })
      disk(0.191, 0.719, 0.431, { ...tower, ...tank, profile: taper(0.621) })
      disk(0.719, 1, 0.382, { ...tower, ...tank, profile: flare(0.701), cap: s.basin })
      volume(0.191, 0.374, 0.733, 0.133, { ...at(0, 0.226), ...glass, cap: s.solid })
      trim(0.635, 0.498, 0.498, { ...core, ...b.rail, round: true })
      trim(0.935, 0.358, 0.358, { ...tower, ...b.rail, round: true })
      break
    }
    default:
      plan satisfies never
  }
}
