import { surfaces, type Piece } from './architecture'
import { glazing } from './companyShapes'
import type { Brush, TowerKey } from './studyFinish'

export function civicMaterial(t: TowerKey, p: Piece, skin: number) {
  if (t.kind !== 'stock' || p.mount !== 'body') return
  const [, , , w, h, d] = p.pos
  if (t.id === 'HKEX:stock:1299.HK:HKD') {
    if (!p.ring && skin === glazing.ribbon) return p.round ? 'hillsideCurve' : 'hillsideLobby'
    if (!p.ring && p.round && skin === 1) return 'hillsideCrown'
    return
  }
  if (p.round) return
  switch (t.id) {
    case 'SSE:stock:601988.SH:CNY':
      if (skin === surfaces.atrium && p.profile) return 'xidanTruss'
      if (skin === 1 || skin === 3) return 'xidanStone'
      if (skin === surfaces.atrium && h > w) return 'xidanGarden'
      return
    case 'SSE:stock:601328.SH:CNY':
    case 'HKEX:stock:3328.HK:HKD':
      if (skin === surfaces.lobby) return 'bundLobby'
      if (skin === 0 || skin === glazing.ribbon) return 'bundPiers'
      return
    case 'SSE:stock:601628.SH:CNY':
      if (skin === glazing.lattice) return 'lifeFins'
      if (skin === glazing.ribbon) return 'lifeGlazing'
      return
  }
  if (!t.siteStudy) return
  switch (t.id) {
    case 'HKEX:stock:2628.HK:HKD':
      if (skin === glazing.ribbon) return 'lifeGlazing'
      if (skin === glazing.lattice || skin === surfaces.atrium) return 'lifeFins'
      break
    case 'SSE:stock:601288.SH:CNY':
      if (skin === glazing.lattice) return 'dongdanLobby'
      if (skin === glazing.ribbon) return 'dongdanCornice'
      if (skin === surfaces.enamel && w < 0.22 * d && h > d) return 'dongdanScreen'
      break
    case 'SSE:stock:601088.SH:CNY':
    case 'HKEX:stock:1088.HK:HKD':
      if (skin === glazing.lattice || skin === glazing.ribbon || skin === surfaces.atrium)
        return h > w ? 'energyLace' : 'energyBridge'
      break
    case 'SSE:stock:601658.SH:CNY':
    case 'HKEX:stock:1658.HK:HKD':
      if (skin === glazing.lattice || skin === glazing.ribbon)
        return h > d ? 'postalTower' : 'postalArcade'
      break
    case 'SSE:stock:601899.SH:CNY':
      if (skin === glazing.ribbon) return 'zijinBand'
      break
    case 'HKEX:stock:2899.HK:HKD':
      if (skin === glazing.lattice) return 'zijinTower'
      if (p.profile && skin === surfaces.solid && h > w) return 'zijinSail'
      break
    case 'SSE:stock:600036.SH:CNY':
    case 'HKEX:stock:3968.HK:HKD':
      if (skin === glazing.ribbon || skin === glazing.lattice) return 'bayTower'
      if (skin === surfaces.atrium) return 'baySpan'
      break
  }
}

type Material = ReturnType<typeof import('./studyFinish').studyMaterial>

// Follow the curved model a segment at a time. The strips stay on the
// front half of the tower. Their lighting follows the world, not the camera.
export function hillside({ rect, line }: Brush, day: boolean, i: number, crown: boolean) {
  const stone = day ? '#d7dce2' : '#8ea4b6'
  rect(0, 0, 1, 1, day ? (i % 3 ? '#648ca2' : '#78a1bb') : i % 3 ? '#223b57' : '#446988')
  const count = crown ? 2 : 10
  for (let row = 0; row < count; row++) {
    const v = row / count
    rect(0, v, 1, v + 0.19 / count, stone)
    rect(
      0.055,
      v + 0.26 / count,
      0.95,
      v + 0.91 / count,
      day ? (i % 4 ? '#c6ebef40' : '#39839c66') : (i + row * 7) % 5 ? '#8398c034' : '#fcd691',
    )
  }
  line(0.04, 0, 0.04, 1, stone, 1.5)
  if (crown) {
    rect(0, 0, 1, 0.25, day ? '#687984' : '#354054')
    line(0, 0.26, 1, 0.26, day ? '#ffffff' : '#ffefd1', 3)
  }
}

function xidan({ at, rect, line, fill }: Brush, m: Material, day: boolean, wide: number) {
  const ivory = day ? '#efe8d8' : '#a59f97',
    shadow = day ? '#9a938a' : '#545769'
  if (m === 'xidanTruss' || m === 'xidanGarden') {
    const truss = m === 'xidanTruss'
    rect(0, 0, 1, 1, day ? '#749bb3' : '#234764')
    for (let i = 0; i < 6; i++) {
      const x = i / 6
      fill(
        day ? '#e1fafe73' : i % 2 ? '#8cccff75' : '#ffe9b4ad',
        at(x, 1),
        at(x + 1 / 12, 0),
        at((i + 1) / 6, 1),
      )
      line(x, 0, x, 1, ivory, 2)
      if (truss) {
        line(x, 0.96, x + 1 / 12, 0.02, ivory, 1.55)
        line(x + 1 / 12, 0.02, (i + 1) / 6, 0.96, ivory, 1.55)
      }
    }
    for (let i = 0; i <= 4; i++) line(0, i / 4, 1, i / 4, ivory, 2.5)
    return
  }
  const n = Math.max(2, Math.min(7, Math.round(wide * 3)))
  rect(0, 0, 1, 1, ivory)
  for (let r = 0; r < 7; r++) {
    const y = r / 7
    line(0, y, 1, y, shadow)
    for (let c = 0; c < n; c++) {
      const x = (c + 0.17) / n,
        u = (c + 0.83) / n
      rect(x, y + 0.028, u, y + 0.119, '#3b4754')
      rect(
        x + 0.011,
        y + 0.041,
        u - 0.002,
        y + 0.116,
        day ? ((r + c) % 3 ? '#6b8795' : '#4c6369') : (r + 3 * c) % 4 ? '#404e69' : '#f7daa7',
      )
    }
  }
  for (let i = 1; i < n; i++) line(i / n, 0, i / n, 1, shadow)
  line(0, 0.018, 1, 0.018, day ? '#fffbee' : '#ffde91', 3)
}

function bund({ line, rect }: Brush, m: Material, day: boolean, wide: number, height: number) {
  const ash = day ? '#b8afa1' : '#786e64',
    light = day ? '#ede4cb' : '#cbaf85'
  const lobby = m === 'bundLobby',
    n = Math.max(1, Math.min(7, Math.round(wide * 3)))
  rect(0, 0, 1, 1, ash)
  if (lobby) {
    for (let i = 0; i < 4; i++) line(0, 0.23 + i * 0.19, 1, 0.23 + i * 0.19, '#493b3277')
    for (let i = 0; i < n; i++) {
      const x = (i + 0.15) / n,
        u = (i + 0.85) / n
      rect(x, 0.24, u, 0.935, '#292e35')
      rect(x + 0.016, 0.32, u - 0.016, 0.75, day ? '#415062' : '#d49654')
      line((x + u) / 2, 0.27, (x + u) / 2, 0.93, '#1c2531', 2)
      line(x, 0.24, x, 0.99, light, 2.6)
    }
    line(0, 0.085, 1, 0.085, light, 4.5)
    return
  }
  const rows = height > 1.3 ? 7 : 3
  for (let i = 0; i < n; i++) {
    const x = (i + 0.19) / n,
      u = (i + 0.81) / n
    rect(x, 0, u, 1, day ? '#413e37' : '#171d2a')
    for (let j = 0; j < rows; j++) {
      rect(
        x + 0.007,
        (j + 0.14) / rows,
        u - 0.007,
        (j + 0.87) / rows,
        day ? ((i + j) % 3 ? '#405266' : '#596b76') : (2 * i + j) % 5 ? '#243548' : '#f3ba7c',
      )
      line(x, (j + 0.74) / rows, u, (j + 0.74) / rows, '#1b1c2477')
    }
    line((i + 0.09) / n, 0.04, (i + 0.09) / n, 1, light, 4)
    line(u + 0.012, 0, u + 0.012, 0.98, '#564533b3', 2.4)
    line(x, 0.065, u, 0.065, light, 2.5)
  }
}

function life({ line, rect, at, fill }: Brush, day: boolean, fins: boolean, wide: number) {
  const n = Math.min(12, Math.max(3, Math.round(wide * 5)))
  const ice = day ? '#c7e5df' : '#76909f'
  rect(0, 0, 1, 1, day ? '#406d73' : '#193650')
  for (let r = 0; r < 11; r++) {
    const y = r / 11
    rect(0, y, 1, y + 0.018, day ? '#94abac' : '#415e75')
    for (let i = 0; i < 3; i++) {
      const x = (i + (r % 3) * 0.12) / 3
      rect(
        x + 0.01,
        y + 0.028,
        x + 0.201,
        y + 0.08,
        day ? '#c3e7e75d' : (i + r) % 3 ? '#629eb8aa' : '#ffdfac',
      )
    }
  }
  fill(day ? '#e8ffff3d' : '#b5d6e329', at(0, 0), at(0.81, 0), at(0.29, 1), at(0, 1))
  for (let i = 0; i < n; i++) {
    const x = i / n
    rect(x, 0, x + 0.3 / n, 1, '#12354b7f')
    line(x + 0.24 / n, 0, x + 0.24 / n, 1, ice, fins ? 4.1 : 2.1)
    if (fins) line(x + 0.075 / n, 0, x + 0.075 / n, 1, day ? '#eefbfa' : '#bde0fb', 2)
  }
}

function dongdan({ line, rect, at, fill }: Brush, m: Material, day: boolean) {
  const jade = day ? '#3f756c' : '#1d3c4e',
    leaf = day ? '#b8cb94' : '#e0e8a0',
    stone = day ? '#d4ccc0' : '#8a8b86'
  if (m === 'dongdanScreen') {
    rect(0, 0, 1, 1, jade)
    for (let j = 0; j < 6; j++) {
      const top = j / 6
      fill(
        leaf,
        at(0.1, top + 0.028),
        at(0.48, top + 0.072),
        at(0.48, top + 0.133),
        at(0.21, top + 0.086),
      )
      fill(
        leaf,
        at(0.9, top + 0.028),
        at(0.52, top + 0.072),
        at(0.52, top + 0.133),
        at(0.79, top + 0.086),
      )
    }
    line(0.5, 0, 0.5, 1, day ? '#e7d5b3' : '#fde8a9', 2)
    return
  }
  const lobby = m === 'dongdanLobby'
  const rows = lobby ? 2 : 15
  rect(0, 0, 1, 1, jade)
  for (let i = 0; i < rows; i++) {
    const v = i / rows
    rect(0, v, 1, v + 0.27 / rows, stone)
    line(0, v + 0.28 / rows, 1, v + 0.28 / rows, '#123d40be', 1.6)
    for (let j = 0; j < 4; j++) {
      const x = j * 0.25
      rect(
        x + 0.015,
        v + 0.4 / rows,
        x + 0.234,
        v + 0.9 / rows,
        day ? ((i + j) % 2 ? '#c0d8cb61' : '#99bcb57d') : (i + 2 * j) % 7 ? '#54716c' : '#ffedb2',
      )
    }
  }
  for (let i = 0; i < 8; i++) line((i + 0.5) / 8, 0, (i + 0.5) / 8, 1, stone, lobby ? 6 : 1.3)
  line(0, 0.018, 1, 0.018, day ? '#fffbe3' : '#ffda89', 3)
}

function energy(
  { rect, line, fill, at }: Brush,
  day: boolean,
  bridge: boolean,
  wide: number,
  height: number,
) {
  const n = wide > 1.7 ? 4 : 2,
    rows = bridge ? 1 : Math.min(6, Math.max(2, Math.round(height * 1.4)))
  const joint = day ? '#dfebe7' : '#90bfd7'
  rect(0, 0, 1, 1, day ? '#3b6c7e' : '#19354b')
  for (let y = 0; y < rows; y++) {
    const a = y / rows,
      b = (y + 0.5) / rows,
      c = (y + 1) / rows
    line(0, b, 1, b, day ? '#18354078' : '#153047', 2)
    for (let x = 0; x < n; x++) {
      const u = x / n,
        v = (x + 0.5) / n,
        w = (x + 1) / n
      fill(
        day ? ((x + y) % 2 ? '#6796ac' : '#92b6c4') : (2 * x + y) % 6 ? '#39667f' : '#e5c991',
        at(u, b),
        at(v, a),
        at(w, b),
        at(v, c),
      )
      for (const start of [a, c]) {
        line(u, b, v, start, joint, 2.3)
        line(v, start, w, b, joint, 2.3)
      }
    }
  }
  if (bridge) for (const v of [0.065, 0.935]) line(0, v, 1, v, day ? '#dad9ca' : '#f0d39e', 4.6)
}

function postal({ rect, line, at, fill }: Brush, day: boolean, tower: boolean) {
  const trim = day ? '#ddceac' : '#aa8e61',
    forest = day ? '#3e7467' : '#184644'
  rect(0, 0, 1, 1, day ? '#1c3c4e' : '#0b2739')
  const count = tower ? 6 : 8,
    rows = tower ? 9 : 2
  for (let i = 0; i < count; i++) {
    const x = i / count,
      u = (i + 1) / count
    rect(x + 0.01, 0, u - 0.01, 1, forest)
    for (let j = 0; j < rows; j++) {
      rect(
        x + 0.024,
        (j + 0.16) / rows,
        u - 0.024,
        (j + 0.89) / rows,
        day ? (j % 3 ? '#74a3a0' : '#96b5aa') : (i + 3 * j) % 4 ? '#345863' : '#edd19d',
      )
    }
    line(x + 0.01, 0.01, x + 0.01, 0.99, trim, tower ? 2.5 : 6)
  }
  if (tower) {
    for (let i = 3; i < 9; i += 3) line(0, i / 9, 1, i / 9, trim, 2.5)
  } else {
    fill(day ? '#e3f5df5f' : '#ffd38d57', at(0.25, 0.17), at(0.75, 0.17), at(0.5, 0.55))
    for (const x of [0.25, 0.75]) line(x, 0.17, 0.5, 0.55, trim, 2)
  }
  line(0, 0.05, 1, 0.05, day ? '#e7dcc2' : '#ffe3a0', 3)
}

function zijin({ rect, line, at, fill }: Brush, m: Material, day: boolean) {
  const gold = day ? '#d0a04e' : '#ffce77'
  if (m === 'zijinSail') {
    rect(0, 0, 1, 1, day ? '#b48045' : '#765b4b')
    for (let k = 0; k < 6; k++) line(k / 6, 0, (k + 1) / 6, 1, gold, 2)
    line(0.025, 0, 0.025, 1, day ? '#f7e5be' : '#ffe4a0', 3.2)
    return
  }
  const floors = m === 'zijinBand' ? 7 : 21
  rect(0, 0, 1, 1, day ? '#3a495b' : '#1b2737')
  for (let j = 0; j < floors; j++) {
    const v = j / floors
    rect(0.012, v + 0.1 / floors, 0.988, v + 0.86 / floors, day ? '#718da4' : '#354961')
    for (let k = 0; k < 3; k++) {
      const x = (k + (j % 3) * 0.21) / 3
      rect(
        x + 0.02,
        v + 0.14 / floors,
        x + 0.156,
        v + 0.69 / floors,
        day ? '#c3dbe458' : (k + j) % 3 ? '#8ab8dc72' : '#f3c385',
      )
    }
  }
  fill(day ? '#ffe4b735' : '#ffcd6f14', at(0.1, 0), at(0.47, 0), at(0.75, 1), at(0.32, 1))
  for (let j = 1; j <= floors; j += 7)
    line(0, (j - 0.85) / floors, 1, (j - 0.85) / floors, gold, 3.3)
  for (const x of [0.03, 0.96]) line(x, 0, x, 1, gold, 2.8)
}

function bay({ line, rect, fill, at }: Brush, m: Material, day: boolean, wide: number) {
  const low = m === 'baySpan' || m === 'hillsideLobby'
  const color = day ? '#6996aa' : '#335571',
    silver = day ? '#dfe8e8' : '#8ba6ba'
  const n = low ? 2 : 10
  rect(0, 0, 1, 1, color)
  for (let i = 0; i < n; i++) {
    const v = i / n
    rect(0, v, 1, v + 0.19 / n, day ? '#a5c2ce' : '#466886')
    for (let j = 0; j < 5; j++) {
      const x = j / 5
      rect(
        x + 0.009,
        v + 0.25 / n,
        x + 0.192,
        v + 0.9 / n,
        day ? ((j + i) % 4 ? '#aeccdf70' : '#367193') : (2 * i + j) % 4 ? '#4d7a94' : '#d3e6f0',
      )
    }
  }
  fill(day ? '#e0f0ea59' : '#9dd6fd40', at(0, 0), at(0.57, 0), at(0.12, 1), at(0, 1))
  const count = wide > 1 ? 9 : 5
  for (let i = 0; i < count; i++) line((i + 0.5) / count, 0, (i + 0.5) / count, 1, silver, 1.5)
  if (m === 'baySpan') {
    for (let i = 0; i < 4; i++)
      line(i / 4, i % 2 ? 0.9 : 0.1, (i + 1) / 4, i % 2 ? 0.1 : 0.9, silver, 3)
  }
  for (const v of [0.03, 0.97]) line(0, v, 1, v, day ? '#f7fbfc' : '#b6efff', 3.1)
}

export function civicWall(b: Brush, m: Material, day: boolean, wide: number, height: number) {
  switch (m) {
    case 'xidanGarden':
    case 'xidanTruss':
    case 'xidanStone':
      return xidan(b, m, day, wide)
    case 'bundPiers':
    case 'bundLobby':
      return bund(b, m, day, wide, height)
    case 'lifeGlazing':
    case 'lifeFins':
      return life(b, day, m === 'lifeFins', wide)
    case 'dongdanScreen':
    case 'dongdanLobby':
    case 'dongdanCornice':
      return dongdan(b, m, day)
    case 'energyLace':
    case 'energyBridge':
      return energy(b, day, m === 'energyBridge', wide, height)
    case 'postalTower':
    case 'postalArcade':
      return postal(b, day, m === 'postalTower')
    case 'zijinTower':
    case 'zijinBand':
    case 'zijinSail':
      return zijin(b, m, day)
    case 'bayTower':
    case 'baySpan':
    case 'hillsideLobby':
      return bay(b, m, day, wide)
  }
}
