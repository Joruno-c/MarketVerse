import { surfaces, type Piece } from './architecture'
import { glazing } from './companyShapes'
import type { Brush, TowerKey } from './studyFinish'

export function campusMaterial(t: TowerKey, p: Piece, skin: number) {
  if (t.kind !== 'stock' || p.mount !== 'body' || p.round) return
  const [x, y, , w, h, d] = p.pos
  switch (t.id) {
    case 'NYSE:stock:JPM:USD':
      if (skin === glazing.lattice) return y < t.height * 0.24 ? 'parkFan' : 'parkBrace'
      return
    case 'NYSE:stock:BRK.A:USD':
      if (skin === 2) return 'omahaPiers'
      if (skin === surfaces.lobby) return 'omahaShops'
      return
    case 'NYSE:stock:BRK.B:USD':
      if (skin === 1) return 'omahaWindow'
      if (skin === surfaces.lobby) return 'omahaShops'
      return
    case 'NASDAQ:stock:AMD:USD':
      if (skin === glazing.ribbon || skin === glazing.lattice) return 'austinOffice'
      if (skin === surfaces.atrium) return 'austinWalk'
      return
  }
  if (!t.siteStudy) return
  switch (t.id) {
    case 'NASDAQ:stock:ANT:USD':
      if (skin === glazing.ribbon && w > 0.5 * d && w < d && h > w) return 'howardTower'
      if (skin === surfaces.enamel && h > w * 0.6 && d > w) return 'howardBrick'
      break
    case 'NASDAQ:stock:WMT:USD':
      if (skin === glazing.ribbon) return 'bentonWood'
      if (skin === surfaces.enamel && w < d * 0.2 && h > w) return 'bentonGable'
      break
    case 'NASDAQ:stock:MU:USD':
      if (skin === glazing.lattice) return 'boiseSeven'
      if (skin === surfaces.atrium && Math.abs(x) > 0) return 'boiseSpan'
      break
    case 'NASDAQ:stock:SKHY:USD':
      if (skin === glazing.lattice) return 'icheonClean'
      if (skin === surfaces.solid && w > d * 1.7 && h > d * 0.25 && y < t.height * 0.25)
        return 'icheonDock'
      break
    case 'NYSE:stock:V:USD':
      if ((skin === glazing.lattice || skin === glazing.ribbon) && p.profile) return 'missionPrism'
      if (skin === glazing.ribbon) return w > d ? 'missionTerrace' : 'missionPrism'
      break
    case 'NYSE:stock:JNJ:USD':
      if (skin === glazing.ribbon) return 'brunswickWing'
      if (skin === surfaces.atrium) return 'brunswickWalk'
      break
  }
}

type Material = ReturnType<typeof import('./studyFinish').studyMaterial>

// One line of lights follows the floor below. Rows are fixed on the
// surface, including during a full turn and the change to night lighting.
function park({ line, rect, at, fill }: Brush, day: boolean, base: boolean, wide: number) {
  const bronze = day ? '#a07248' : '#a77b49',
    gold = day ? '#f6dfb9' : '#ffd88d'
  const panes = wide > 2.2 ? 10 : 8
  rect(0, 0, 1, 1, day ? '#335569' : '#152538')
  for (let i = 0; i < panes; i++) {
    const x = i / panes
    rect(
      x,
      0.035,
      x + 0.96 / panes,
      0.966,
      day ? (i % 4 === 0 ? '#7d9eaf' : '#49677e') : i % 4 === 0 ? '#41647a' : '#293e54',
    )
    line(x + 0.04 / panes, 0, x + 0.04 / panes, 1, day ? '#e4f3e980' : '#9dc9ef44')
  }
  fill(day ? '#c5e3ef40' : '#a9e6ff14', at(0, 0.05), at(0.62, 0.05), at(0.34, 0.92), at(0, 0.92))
  for (const v of [0.28, 0.53, 0.78]) {
    rect(0, v, 1, v + 0.032, day ? '#182e3c96' : '#182334')
    for (let x = 1; x < panes; x += 3) {
      rect(
        (x + 0.06) / panes,
        v - 0.13,
        (x + 0.88) / panes,
        v - 0.03,
        day ? '#bedcea55' : '#ffe3ac',
      )
    }
  }
  const strut = (u: number, v: number, s: number, t: number) => {
    line(u, v, s, t, '#202638ba', 8)
    line(u, v, s, t, bronze, 5.5)
    line(u, v, s, t, gold, 1.7)
  }
  if (base) {
    for (const start of [0.04, 0.24, 0.76, 0.96]) {
      for (const sign of [-1, 1])
        strut(start < 0.5 ? 0.28 : 0.72, 0.97, start + sign * 0.026, 0.035)
    }
    for (const x of [0.28, 0.72]) {
      rect(x - 0.06, 0.89, x + 0.06, 1, '#492f25')
      rect(x - 0.047, 0.9, x + 0.047, 0.99, bronze)
    }
  } else {
    for (const x of [0.03, 0.97]) {
      const mid = x === 0.03 ? 0.3 : 0.7
      strut(x, 0, mid, 0.5)
      strut(mid, 0.5, x, 1)
      strut(mid, 0.5, 0.5, 0)
      strut(mid, 0.5, 0.5, 1)
    }
  }
  for (const x of [0.015, 0.985]) strut(x, 0, x, 1)
  line(0, 0.05, 1, 0.05, gold, 2)
}

function howard({ line, rect, fill, at }: Brush, day: boolean, brick: boolean, wide: number) {
  if (brick) {
    const count = wide > 0.9 ? 5 : 3
    rect(0, 0, 1, 1, day ? '#ad6047' : '#673d37')
    for (let i = 0; i < 14; i++) line(0, i / 14, 1, i / 14, day ? '#69342655' : '#270e115e')
    for (let i = 0; i < count; i++) {
      const center = (i + 0.5) / count,
        dx = 0.32 / count
      for (const [u, v] of [
        [0.18, 0.53],
        [0.6, 0.953],
      ]) {
        const left = center - dx,
          right = center + dx
        fill(
          day ? '#edc2a0' : '#a86d53',
          at(left - 0.01, v),
          at(left - 0.01, u + 0.07),
          at(center, u - 0.033),
          at(right + 0.01, u + 0.07),
          at(right + 0.01, v),
        )
        rect(left, u + 0.082, right, v - 0.02, day ? '#344859' : i % 2 ? '#7b7677' : '#efbd7f')
        line(center, u + 0.08, center, v, '#734c40', 1.7)
        line(left, u + 0.15, right, u + 0.15, '#5c3e34', 2)
      }
    }
    rect(0, 0.035, 1, 0.105, day ? '#e8c5a7' : '#b68662')
    line(0, 0.125, 1, 0.125, '#482e26b0', 2)
    return
  }
  rect(0, 0, 1, 1, day ? '#4e7389' : '#162d44')
  for (let k = 0; k < 5; k++) {
    const y = k / 5
    rect(0, y, 1, y + 0.039, day ? '#aec8d2' : '#45667c')
    for (let r = 1; r < 5; r++) {
      const v = y + r / 25
      line(0, v, 1, v, day ? '#cde2e6aa' : '#6083a8a4', 1.1)
      const x = ((k + r * 2) % 6) / 7
      rect(
        x,
        v + 0.006,
        x + 0.12,
        v + 0.031,
        day ? '#f1ffff4d' : (r + k) % 3 ? '#8dcaf0' : '#fee4ba',
      )
    }
  }
  for (let i = 0; i <= 7; i++)
    line(i / 7, 0, i / 7, 1, day ? '#eef2ed' : '#9eaebd', i % 3 ? 1.4 : 3)
  fill(day ? '#c8f5ff24' : '#d3ebfb13', at(0.27, 0), at(0.78, 0), at(0.43, 1), at(0.12, 1))
}

function omaha({ line, rect }: Brush, day: boolean, m: Material, wide: number) {
  const shops = m === 'omahaShops',
    piers = m === 'omahaPiers'
  const count = shops ? 8 : Math.min(8, Math.max(3, Math.ceil(wide * 3.1)))
  const trim = day ? (piers ? '#e4e4da' : '#adb9c3') : piers ? '#a89e93' : '#788eaa'
  if (shops) {
    rect(0, 0, 1, 1, day ? '#38454f' : '#293447')
    for (let i = 0; i < count; i++) {
      const x = i / count
      rect(x + 0.008, 0.26, x + 0.115, 0.89, day ? '#86a2ac' : i % 3 ? '#e8ae70' : '#c8e4e4')
      rect(x, 0.21, x + 0.012, 1, trim)
      line(x + 0.062, 0.25, x + 0.062, 0.88, '#344455', 2)
      rect(x, 0.13, x + 0.122, 0.305, day ? '#395968' : '#67584d')
      line(x, 0.27, x + 0.12, 0.27, day ? '#b6caca' : '#ffe3ae', 2)
    }
    return
  }
  rect(0, 0, 1, 1, trim)
  for (let i = 0; i < count; i++) {
    const x = (i + (piers ? 0.12 : 0.055)) / count,
      right = (i + (piers ? 0.88 : 0.945)) / count
    rect(x, 0, right, 1, day ? '#243949' : '#101d30')
    for (let j = 0; j < 11; j++) {
      const v = (j + 0.11) / 11
      const lit = (i * 7 + j * 13) % 11 < 3
      rect(
        x + 0.006,
        v,
        right - 0.006,
        (j + 0.86) / 11,
        day ? (lit ? '#708ba0' : '#455f78') : lit ? '#f8d199' : '#3b546a',
      )
    }
    line((x + right) / 2, 0, (x + right) / 2, 1, '#25394ab0', 1.4)
    line(x - 0.002, 0, x - 0.002, 1, day ? '#f8f9ed' : '#b9b9aa', piers ? 2.6 : 1.5)
  }
  if (!piers) for (let j = 1; j < 11; j++) line(0, j / 11, 1, j / 11, trim, 2.1)
}

// Keep the paths in normalised wall coordinates. Slim gables, corridor
// joints and shaded glass share the depth mask of their own volume.
function wood({ line, rect }: Brush, day: boolean, gable: boolean, wide: number, height: number) {
  const amber = day ? '#f3bf7e' : '#f9af5f',
    oak = day ? '#aa693c' : '#a25934'
  const floors = Math.min(7, Math.max(2, Math.round(height * 2)))
  if (gable) {
    rect(0, 0, 1, 1, oak)
    for (let i = 1; i < 10; i++) line(i / 10, 0, i / 10, 1, i % 2 ? amber : '#683a27', 1.6)
    for (let r = 0; r < floors; r++) {
      const v = r / floors
      line(0.045, v, 0.955, (r + 1) / floors, '#543321', 5)
      line(0.04, v, 0.95, (r + 1) / floors, amber, 2.5)
    }
    return
  }
  const bays = wide > 0.72 ? 3 : 2
  rect(0, 0, 1, 1, day ? '#304e4c' : '#18283a')
  for (let r = 0; r < floors; r++) {
    const top = r / floors,
      bottom = (r + 1) / floors
    rect(0, top, 1, top + 0.17 / floors, oak)
    for (let col = 0; col < bays; col++) {
      const x = (col + 0.05) / bays,
        u = (col + 0.95) / bays
      rect(
        x,
        top + 0.24 / floors,
        u,
        bottom - 0.07 / floors,
        day ? ((col + r) % 3 ? '#658786' : '#a3bcb4') : (r * 3 + col) % 4 ? '#446172' : '#ffcf87',
      )
      line(x, top + 0.18 / floors, x + 0.075, bottom - 0.52 / floors, amber, 2.3)
      line(u, top + 0.18 / floors, u - 0.075, bottom - 0.52 / floors, amber, 2.3)
      line((x + u) / 2, top + 0.18 / floors, (x + u) / 2, bottom, '#2e4545', 1.65)
    }
    line(0, top + 0.09 / floors, 1, top + 0.09 / floors, amber, 2.1)
  }
  for (let i = 0; i <= bays; i++) {
    line(i / bays, 0, i / bays, 1, oak, 6)
    line(i / bays, 0, i / bays, 1, amber, 2)
  }
}

function tech({ line, rect, fill, at }: Brush, m: Material, day: boolean, wide: number) {
  const snow = day ? '#ece8dd' : '#869ab4'
  if (m === 'icheonDock') {
    rect(0, 0, 1, 1, day ? '#667889' : '#243447')
    for (let i = 0; i < 6; i++) {
      const x = i / 6
      rect(x + 0.02, 0.24, x + 0.148, 0.96, '#172938')
      rect(x + 0.035, 0.3, x + 0.135, 0.85, day ? '#a8b4bc' : '#465a6d')
      for (const v of [0.44, 0.58, 0.72]) line(x + 0.036, v, x + 0.132, v, '#132b3f8c', 1)
      rect(x + 0.06, 0.105, x + 0.111, 0.19, day ? '#c9d4cf' : '#ffbf6f')
    }
    return
  }
  if (m === 'icheonClean') {
    rect(0, 0, 1, 1, day ? '#dde3e6' : '#637684')
    const n = wide > 1.5 ? 12 : 6
    for (let i = 0; i < n; i++) {
      const x = i / n
      line(x, 0, x, 1, day ? '#66788b8f' : '#a6cdff6f', 1.4)
      if (i % 4 === 0) rect(x + 0.005, 0.3, x + 0.64 / n, 0.965, day ? '#285575' : '#284967')
    }
    for (const v of [0.065, 0.19, 0.32, 0.58, 0.84]) {
      rect(0, v, 1, v + 0.052, day ? '#506a86' : '#2c475a')
      for (let i = 0; i < n; i++)
        rect(
          (i + 0.08) / n,
          v + 0.01,
          (i + 0.75) / n,
          v + 0.04,
          day ? (i % 3 ? '#a4c1d5' : '#82a0b2') : i % 3 ? '#73bde7' : '#ffd5a8',
        )
    }
    line(0, 0.935, 1, 0.935, day ? '#b33733' : '#eb8964', 3.2)
    return
  }
  const span = m === 'boiseSpan'
  rect(0, 0, 1, 1, day ? '#346888' : '#203d58')
  if (span) {
    for (let j = 0; j < 3; j++) {
      const x = j / 3
      line(x, 0.89, (j + 1) / 3, 0.08, snow, 2)
      line(x, 0.08, (j + 1) / 3, 0.89, snow, 2)
    }
    line(0, 0.94, 1, 0.94, day ? '#d0e8ea' : '#a4e3f4', 3)
    return
  }
  for (let j = 0; j < 7; j++) {
    const v = j / 7
    for (let i = 0; i < 6; i++) {
      const x = i / 6
      rect(
        x + 0.005,
        v + 0.025,
        x + 0.16,
        v + 0.127,
        day ? ((j + i) % 3 ? '#6396b1' : '#87b5ce') : (i + 3 * j) % 4 ? '#4d7695' : '#fce9b9',
      )
    }
    rect(0, v, 1, v + 0.026, snow)
    line(0, v + 0.026, 1, v + 0.026, '#1c4464', 2)
  }
  fill(day ? '#d4edfc4b' : '#b2e1ff29', at(0.2, 0), at(0.62, 0), at(0.92, 1), at(0.53, 1))
  for (const x of [0.04, 0.96]) line(x, 0, x, 1, snow, 4)
}

function mission({ line, rect, fill, at }: Brush, day: boolean, terrace: boolean, wide: number) {
  const n = wide > 1.8 ? 6 : 4
  const trim = day ? '#e1edf0' : '#829eae'
  rect(0, 0, 1, 1, day ? '#658598' : '#152e45')
  for (let i = 0; i < n; i++) {
    const x = i / n,
      end = (i + 1) / n,
      mid = (i + 0.5) / n
    fill(day ? '#43778e' : '#294762', at(x, 0), at(mid, 0), at(end, 1), at(x, 1))
    fill(day ? '#9cc7cb' : '#47758c', at(mid, 0), at(end, 0), at(end, 1))
    line(mid, 0, end, 1, trim, 1.65)
    for (let j = 0; j < 3; j++) {
      const y = (j + 0.18) / 3
      rect(
        x + 0.02,
        y,
        mid - 0.009,
        y + 0.13,
        day ? '#d5f4f844' : (i + j) % 3 ? '#72bdcf88' : '#f6e9bd',
      )
    }
    line(x, 0, x, 1, trim, 1.8)
  }
  for (const v of [0, 0.333, 0.667, 0.96]) line(0, v, 1, v, trim, 2)
  if (terrace) {
    rect(0, 0, 1, 0.13, day ? '#6a7054' : '#423f39')
    for (let i = 0; i < 11; i++)
      rect(
        i / 11,
        0.015,
        (i + 0.96) / 11,
        0.1 + (i % 3) * 0.025,
        day ? (i % 3 ? '#578247' : '#95b466') : i % 3 ? '#337964' : '#499175',
      )
    line(0, 0.14, 1, 0.14, day ? '#f4f3e1' : '#dff4b3', 2.5)
  }
}

function walk({ rect, line }: Brush, m: Material, day: boolean) {
  const pale = m === 'brunswickWing' || m === 'brunswickWalk'
  const bridge = m === 'brunswickWalk' || m === 'austinWalk'
  const trim = day ? (pale ? '#f5f5ed' : '#d9b694') : pale ? '#b7cada' : '#977f6b'
  const n = bridge ? 2 : pale ? 12 : 6
  rect(0, 0, 1, 1, day ? (pale ? '#6389a3' : '#43606a') : '#273f52')
  for (let j = 0; j < n; j++) {
    const top = j / n
    rect(0, top, 1, top + (pale ? 0.38 : 0.19) / n, trim)
    for (let i = 0; i < 5; i++) {
      const x = i / 5
      rect(
        x + 0.014,
        top + 0.43 / n,
        x + 0.191,
        top + 0.91 / n,
        day ? ((i + j) % 5 ? '#d1edfa47' : '#2a455280') : (2 * j + i) % 4 ? '#415b73' : '#ffdfa0',
      )
    }
    line(0, top + (pale ? 0.4 : 0.29) / n, 1, top + (pale ? 0.4 : 0.29) / n, '#102b3c91', 1.5)
  }
  for (let j = 0; j <= 5; j++) {
    line(j / 5, 0, j / 5, 1, trim, pale ? 1.7 : 3.7)
  }
  if (!pale && !bridge)
    for (const x of [0.13, 0.33, 0.53, 0.73, 0.93]) {
      rect(x - 0.047, 0, x + 0.012, 1, '#19212e6e')
      line(x, 0, x, 1, day ? '#ede0c9' : '#f4cf83', 3)
    }
  for (const x of [0.026, 0.974]) line(x, 0, x, 1, trim, 4.5)
}

export function campusWall(b: Brush, m: Material, day: boolean, wide: number, height: number) {
  switch (m) {
    case 'parkFan':
    case 'parkBrace':
      return park(b, day, m === 'parkFan', wide)
    case 'howardTower':
    case 'howardBrick':
      return howard(b, day, m === 'howardBrick', wide)
    case 'omahaWindow':
    case 'omahaPiers':
    case 'omahaShops':
      return omaha(b, day, m, wide)
    case 'bentonWood':
    case 'bentonGable':
      return wood(b, day, m === 'bentonGable', wide, height)
    case 'icheonClean':
    case 'icheonDock':
    case 'boiseSeven':
    case 'boiseSpan':
      return tech(b, m, day, wide)
    case 'missionPrism':
    case 'missionTerrace':
      return mission(b, day, m === 'missionTerrace', wide)
    case 'brunswickWing':
    case 'brunswickWalk':
    case 'austinOffice':
    case 'austinWalk':
      return walk(b, m, day)
  }
}
