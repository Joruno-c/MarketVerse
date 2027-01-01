import { surfaces, type Piece } from './architecture'
import { glazing } from './companyShapes'
import type { Brush, TowerKey } from './studyFinish'

export function factoryMaterial(t: TowerKey, p: Piece, skin: number) {
  if (t.kind !== 'stock' || p.mount !== 'body' || p.round) return
  const [, , , w, h, d] = p.pos
  if (t.id === 'SSE:stock:600900.SH:CNY') {
    if (skin === 1) return 'gorgesCrest'
    if (skin === 0 && p.profile) return 'gorgesSill'
    if (skin === 3) return 'gorgesHall'
    if (p.profile && skin === surfaces.solid && h > d) return 'gorgesDrop'
    return
  }
  if (!t.siteStudy) return
  switch (t.id) {
    case 'SSE:stock:600941.SH:CNY':
    case 'HKEX:stock:0941.HK:HKD':
      if (skin === surfaces.atrium) return 'mobileSteps'
      if (skin === glazing.ribbon || skin === glazing.lattice) return 'mobileGlass'
      break
    case 'SZSE:stock:000333.SZ:CNY':
    case 'HKEX:stock:0300.HK:HKD':
      if (skin === surfaces.basin) return 'foshanPond'
      if (skin === glazing.ribbon || skin === 1) return 'foshanShade'
      break
    case 'SSE:stock:688981.SH:CNY':
    case 'HKEX:stock:0981.HK:HKD':
      if (skin === surfaces.enamel && h > 0.55 * d) return 'pudongPanels'
      if (skin === glazing.ribbon) return h > d * 1.55 ? 'pudongHall' : 'pudongGlass'
      break
    case 'SSE:stock:601138.SH:CNY':
      if (skin === surfaces.solid && h > d && w < d) return 'longhuaBays'
      if (skin === glazing.ribbon) return w > d ? 'longhuaLine' : 'longhuaRibbon'
      if (skin === surfaces.atrium) return 'longhuaLink'
      break
    case 'HKEX:stock:3750.HK:HKD':
      if (skin === surfaces.enamel && p.profile) return 'thuringiaSolar'
      if (skin === surfaces.enamel && h > d) return 'thuringiaCells'
      if (skin === glazing.ribbon) return 'thuringiaBase'
  }
}

type Material = ReturnType<typeof import('./studyFinish').studyMaterial>
export function factoryRoof({ line, rect, at, fill }: Brush, m: Material, day: boolean) {
  if (m === 'foshanPond') {
    const grass = day ? '#689466' : '#345a4f',
      bank = day ? '#c6d495' : '#6dac86'
    rect(0, 0, 1, 1, day ? '#325d63' : '#153740')
    for (let i = 0; i < 4; i++) {
      const x = i / 4
      rect(x, 0, x + 0.038, 1, grass)
      line(x + 0.038, 0.01, x + 0.038, 0.99, bank, 2)
      for (let j = 0; j < 3; j++) {
        const y = j / 3
        rect(x + 0.049, y + 0.024, x + 0.238, y + 0.325, day ? '#77b0aa' : '#285c6a')
        rect(x + 0.048, y + 0.017, x + 0.238, y + 0.042, grass)
        for (let r = 0; r < 4; r++) {
          const u = x + 0.064 + ((j * 3 + r + i) % 4) * 0.025,
            v = y + 0.08 + 0.066 * r
          line(u, v, u + 0.065, v - 0.005, day ? '#cce8d5ad' : '#90e2d976', 2)
        }
      }
    }
    fill(grass, at(0.07, 0.05), at(0.3, 0.06), at(0.18, 0.31), at(0.06, 0.17))
    for (const x of [0.12, 0.16, 0.826, 0.87])
      for (const y of [0.13, 0.835]) {
        rect(x - 0.012, y - 0.012, x + 0.012, y + 0.012, day ? '#8eb865' : '#54a05e')
      }
    for (const [x, y, u, v] of [
      [0.03, 0.09, 0.91, 0.09],
      [0.91, 0.09, 0.91, 0.91],
      [0.91, 0.91, 0.48, 0.91],
    ]) {
      line(x, y, u, v, '#293c38', 12)
      line(x, y, u, v, day ? '#cd9764' : '#9d7358', 8)
      line(x, y, u, v, day ? '#ffddad' : '#ffcb74', 1.6)
    }
    return true
  }
  if (m === 'thuringiaSolar') {
    rect(0, 0, 1, 1, day ? '#acb9c3' : '#4b6074')
    for (let r = 0; r < 5; r++) {
      const y = r / 5
      rect(0.04, y + 0.033, 0.96, y + 0.187, day ? '#164970' : '#0e2847')
      for (let i = 0; i < 9; i++) {
        const x = 0.05 + 0.1 * i
        fill(
          day ? '#2f6b9b' : '#284466',
          at(x, y + 0.042),
          at(x + 0.092, y + 0.042),
          at(x + 0.092, y + 0.102),
          at(x + 0.06, y + 0.171),
          at(x, y + 0.171),
        )
        line(x, y + 0.038, x, y + 0.176, day ? '#bfdaeb' : '#639bc7', 1.4)
      }
      line(0.04, y + 0.105, 0.96, y + 0.105, '#a4cfea90')
      line(0.04, y + 0.027, 0.96, y + 0.027, day ? '#ffffff' : '#749fc7', 2.5)
    }
    for (const v of [0.06, 0.94])
      line(0.987, v - 0.021, 0.987, v + 0.021, day ? '#284664' : '#f9c16c', 4)
    return true
  }
  return false
}

function gorges({ line, rect, fill, at }: Brush, m: Material, day: boolean, wide: number) {
  const cement = day ? '#c8c8c1' : '#687e91',
    shadow = day ? '#6d7f84' : '#314354',
    blue = day ? '#678c9b' : '#254e6d'
  const beacon = day ? '#c44538' : '#ff9059'
  if (m === 'gorgesDrop') {
    rect(0, 0, 1, 1, shadow)
    rect(0.09, 0, 0.91, 1, cement)
    for (const x of [0.24, 0.76]) {
      rect(x - 0.088, 0.06, x + 0.092, 0.98, blue)
      line(x - 0.086, 0.04, x - 0.086, 0.93, '#274960', 3)
      line(x + 0.067, 0.13, x + 0.067, 1, day ? '#c8e9eb' : '#75bad9', 1.6)
    }
    rect(0.16, 0.025, 0.84, 0.125, beacon)
    return
  }
  const n = wide > 1.4 ? 8 : 3
  if (m === 'gorgesHall') {
    rect(0, 0, 1, 1, cement)
    for (let i = 0; i < n; i++) {
      const x = i / n
      rect(x + 0.11 / n, 0.28, x + 0.86 / n, 0.92, '#2f4758')
      for (let j = 0; j < 4; j++) {
        const y = 0.33 + 0.135 * j
        rect(
          x + 0.2 / n,
          y,
          x + 0.8 / n,
          y + 0.096,
          day ? '#7091a6' : (i + j) % 3 ? '#618dac' : '#ffcf93',
        )
      }
    }
    line(0, 0.16, 1, 0.16, beacon, 4)
    return
  }
  const crest = m === 'gorgesCrest'
  rect(0, 0, 1, 1, cement)
  for (let i = 0; i < n; i++) {
    const x = i / n,
      u = (i + 1) / n
    rect(x, 0.01, x + 0.12 / n, 0.995, shadow)
    rect(x + 0.18 / n, 0.054, u - 0.08 / n, crest ? 0.295 : 0.47, blue)
    fill(
      day ? '#87969b' : '#425d6e',
      at(x + 0.23 / n, 0.42),
      at(u - 0.22 / n, 0.42),
      at(u - 0.095 / n, 0.995),
      at(x + 0.11 / n, 0.995),
    )
    for (let j = 0; j < 4; j++) {
      const y = 0.1 + j * (crest ? 0.048 : 0.1)
      line(
        x + 0.19 / n,
        y,
        u - 0.077 / n,
        y,
        day ? '#a9c7cc' : j === 0 ? '#ffdba1' : '#97bcc9',
        1.8,
      )
    }
    if (crest) rect(x + 0.045 / n, 0.02, u - 0.044 / n, 0.045, beacon)
  }
  for (const y of [0.5, 0.625, 0.75, 0.875]) line(0, y, 1, y, '#334e6759', 1.55)
}

function campus({ rect, line }: Brush, m: Material, day: boolean, height: number) {
  const walk = m === 'mobileSteps',
    pond = m === 'foshanShade',
    n = walk ? 3 : Math.min(10, Math.max(4, Math.round(height * 2.4)))
  const trim = day ? (pond ? '#efeae2' : '#d5e3ed') : pond ? '#8ac7bc' : '#6b99b5'
  rect(0, 0, 1, 1, day ? (pond ? '#4e8e8d' : '#638aa5') : '#294360')
  for (let j = 0; j < n; j++) {
    const y = j / n
    rect(0, y, 1, y + (pond ? 0.26 : 0.15) / n, trim)
    for (let i = 0; i < 5; i++) {
      const x = i / 5
      rect(
        x + 0.01,
        y + 0.3 / n,
        x + 0.188,
        y + 0.91 / n,
        day ? ((i + j) % 3 ? '#afd7eb59' : '#2851737a') : (j + 3 * i) % 5 ? '#7097ba9d' : '#ffd98c',
      )
    }
    line(0, y + 0.28 / n, 1, y + 0.28 / n, '#14395d9f', 1.6)
    if (walk) {
      const a = j % 2 ? 0.87 : 0.13,
        b = 1 - a
      line(a, y + 0.89 / n, b, y + 0.09 / n, day ? '#765443' : '#452c2c', 8)
      line(a, y + 0.86 / n, b, y + 0.06 / n, day ? '#e5aa73' : '#ffda88', 4)
      for (let k = 0; k < 8; k++) {
        const u = a + ((b - a) * k) / 8
        line(u, y + (0.86 - 0.1 * k) / n, u + (b - a) / 8, y + (0.86 - 0.1 * k) / n, trim, 1.8)
      }
    }
  }
  for (const x of [0.015, 0.985]) line(x, 0, x, 1, trim, 3)
  if (!pond && !walk) {
    for (const x of [0.17, 0.86]) rect(x - 0.024, 0, x + 0.014, 1, '#334860a3')
    for (let i = 0; i < 6; i++)
      line(0.16, i / 6, 0.86, (i + 1) / 6, day ? '#c4deda93' : '#a7e0e9a2', 2)
  }
}

function fab(
  { rect, line, fill, at }: Brush,
  m: Material,
  day: boolean,
  wide: number,
  height: number,
) {
  const band = m === 'pudongGlass',
    glass = m === 'pudongHall',
    cells = m === 'thuringiaCells'
  const trim = day ? '#dfe3e6' : '#8595a4'
  if (band || glass || m === 'thuringiaBase') {
    const count = Math.min(12, Math.max(4, Math.ceil(wide * 5)))
    const rows = glass ? 5 : band ? 1 : 2
    rect(0, 0, 1, 1, day ? '#245e94' : '#203653')
    for (let k = 0; k < rows; k++) {
      const y = k / rows
      for (let i = 0; i < count; i++) {
        rect(
          (i + 0.04) / count,
          y + 0.09 / rows,
          (i + 0.96) / count,
          y + 0.93 / rows,
          day ? ((i + 2 * k) % 4 ? '#3d86bd' : '#699dbe') : (i + 2 * k) % 3 ? '#5078a7' : '#b5defd',
        )
      }
      line(0, y, 1, y, trim, 2.5)
    }
    fill(
      day ? '#c5e5fa40' : '#c2efff21',
      at(0.015, 0.01),
      at(0.52, 0.01),
      at(0.22, 0.96),
      at(0.015, 0.96),
    )
    for (const x of [0.0, 1]) line(x, 0, x, 1, trim, 3)
    line(0, 0.965, 1, 0.965, day ? '#d5dfe2' : '#a7ddfc', 2.5)
    return
  }
  const n = Math.min(9, Math.max(3, Math.round(wide * 3))),
    rows = Math.min(8, Math.max(4, Math.round(height * 2)))
  rect(0, 0, 1, 1, day ? '#d2d9dd' : '#465c72')
  for (let i = 0; i < n; i++) {
    const x = i / n
    line(x, 0, x, 1, day ? '#8699a8' : '#6b8197', 1.6)
    rect(x, 0.1, x + 0.085 / n, 0.94, day ? '#e6edf0' : '#627c91')
    for (let j = 1; j < rows; j++) line(x, j / rows, (i + 1) / n, j / rows, '#27394d5d', 1.1)
    if (i % 2 === 0) {
      rect(x + 0.12 / n, 0.67, x + 0.88 / n, 0.79, '#324961')
      for (let k = 0; k < 4; k++)
        line(
          x + 0.13 / n,
          0.688 + k * 0.029,
          x + 0.88 / n,
          0.688 + k * 0.029,
          day ? '#97afc1' : '#8eb4cf',
        )
    }
  }
  const blue = day ? (cells ? '#1f6aa4' : '#3165a1') : cells ? '#62cbff' : '#65a4eb'
  for (const y of [0.044, 0.092]) line(0, y, 1, y, blue, 3)
  if (cells)
    for (const x of [0.2, 0.7]) {
      rect(x, 0.1, x + 0.076, 0.65, '#28405e')
      for (let j = 0; j < 6; j++)
        rect(x + 0.012, 0.12 + 0.09 * j, x + 0.062, 0.173 + 0.09 * j, day ? '#709ac3' : '#a6eafb')
    }
}

function longhua({ rect, line, at, fill }: Brush, m: Material, day: boolean, wide: number) {
  const ice = day ? '#cad7dc' : '#94adba',
    lit = day ? '#2f71ac' : '#73e0fc'
  if (m === 'longhuaLink' || m === 'longhuaRibbon') {
    rect(0, 0, 1, 1, '#234865')
    const count = wide > 1.1 ? 10 : 5
    for (let i = 0; i < count; i++) {
      const x = i / count
      rect(
        x + 0.026,
        0.14,
        x + 0.92 / count,
        0.83,
        day ? (i % 4 ? '#6594b7' : '#8faebc') : i % 3 ? '#4887b5' : '#b6e9ff',
      )
      if (m === 'longhuaLink') line(x, 0.93, (i + 1) / count, 0.08, ice, 1.8)
    }
    line(0, 0.085, 1, 0.085, ice, 3)
    line(0, 0.94, 1, 0.94, day ? '#c5e4e9' : '#99f6ff', 3.8)
    return
  }
  const hall = m === 'longhuaBays'
  rect(0, 0, 1, 1, hall ? (day ? '#bbc8ca' : '#55677d') : day ? '#416e8e' : '#102e51')
  const floors = hall ? 6 : 5
  for (let j = 0; j < floors; j++) {
    const y = j / floors
    rect(0, y, 1, y + 0.037, ice)
    line(0, y + 0.041, 1, y + 0.041, '#27394eb5', 2.2)
    if (hall) {
      rect(0.08, y + 0.064, 0.92, y + 0.121, '#1d436a')
      for (let i = 0; i < 5; i++) {
        const x = 0.09 + i * 0.17
        rect(
          x,
          y + 0.072,
          x + 0.136,
          y + 0.116,
          day ? '#3979a9' : (i + j) % 3 ? '#599cc3' : '#99eff4',
        )
      }
    } else {
      line(0.06, y + 0.168, 0.94, y + 0.168, lit, 3)
      for (let i = 0; i < 3; i++) {
        const x = 0.16 + 0.31 * i
        rect(x - 0.085, y + 0.07, x + 0.087, y + 0.143, day ? '#254663' : '#244764')
        fill(
          day ? '#82aeca' : '#79d2f2',
          at(x - 0.07, y + 0.13),
          at(x - 0.015, y + 0.081),
          at(x + 0.068, y + 0.081),
          at(x + 0.06, y + 0.13),
        )
        line(x - 0.018, y + 0.147, x + 0.03, y + 0.102, day ? '#ffad55' : '#ffc87f', 3.8)
      }
    }
  }
  for (const x of [0.035, 0.96]) line(x, 0, x, 1, lit, 3.5)
}

export function factoryWall(b: Brush, m: Material, day: boolean, wide: number, height: number) {
  switch (m) {
    case 'gorgesCrest':
    case 'gorgesDrop':
    case 'gorgesHall':
    case 'gorgesSill':
      return gorges(b, m, day, wide)
    case 'mobileGlass':
    case 'mobileSteps':
    case 'foshanShade':
      return campus(b, m, day, height)
    case 'pudongHall':
    case 'pudongPanels':
    case 'pudongGlass':
    case 'thuringiaBase':
    case 'thuringiaCells':
      return fab(b, m, day, wide, height)
    case 'longhuaLink':
    case 'longhuaLine':
    case 'longhuaRibbon':
    case 'longhuaBays':
      return longhua(b, m, day, wide)
  }
}
