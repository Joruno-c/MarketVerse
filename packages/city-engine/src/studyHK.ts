import { surfaces, type Piece } from './architecture'
import { glazing } from './companyShapes'
import type { Brush, TowerKey } from './studyFinish'
import { bays, beams, cells, cross, frame, inset, portals, ribs, shades } from './studyCladding'

type Material = ReturnType<typeof import('./studyFinish').studyMaterial>

// Resolve only the already selected site. Never transfer finishes to
// another exchange, currency or an alternate business model.
export function hkMaterial(t: TowerKey, p: Piece, skin: number) {
  if (t.kind !== 'stock' || p.mount !== 'body') return
  const [, , , w] = p.pos
  switch (t.id) {
    case 'HKEX:stock:3308.HK:HKD':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.ribbon) return 'opticsRow'
      if (!p.round && skin === surfaces.atrium) return 'opticsPassage'
      return
    case 'HKEX:stock:2359.HK:HKD':
      if (!t.siteStudy) return
      if (!p.round && skin === surfaces.atrium) return 'delawareGallery'
      if (!p.round && skin === glazing.ribbon) return 'delawareLabs'
      return
    case 'HKEX:stock:9999.HK:HKD':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.ribbon) return 'tianheCases'
      if (!p.round && skin === surfaces.atrium) return 'tianheBridge'
      if (!p.round && skin === surfaces.garden && p.profile && w > 1) return 'tianheBerm'
      return
    case 'HKEX:stock:9633.HK:HKD':
      if (!t.siteStudy) return
      if (!p.round && skin === 2) return 'qiandaoHall'
      if (!p.round && skin === surfaces.basin) return 'qiandaoWater'
      if (p.round && skin === surfaces.solid) return 'qiandaoIntake'
      if (!p.round && skin === surfaces.enamel && p.profile) return 'qiandaoShed'
      return
    case 'HKEX:stock:0386.HK:HKD':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.ribbon) return 'sinopecSplit'
      if (!p.round && skin === surfaces.vent) return 'sinopecPlant'
      return
    case 'HKEX:stock:0945.HK:HKD':
      if (!p.round && skin === glazing.lattice) return 'kwunTongBay'
      if (!p.round && skin === 1) return 'kwunTongHarbour'
      return
    case 'HKEX:stock:0388.HK:HKD':
      if (!t.siteStudy) return
      if (!p.round && skin === 1) return 'exchangeTowers'
      if (!p.round && skin === surfaces.atrium) return 'exchangeHall'
      if (!p.round && skin === glazing.lattice) return 'exchangeLight'
      if (!p.round && skin === surfaces.podium) return 'exchangeArcade'
      return
    case 'HKEX:stock:0998.HK:HKD':
      if (!p.round && skin === glazing.lattice) return 'qianjiangBays'
      if (!p.round && skin === glazing.ribbon) return 'qianjiangSky'
      return
    case 'HKEX:stock:3690.HK:HKD':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.ribbon) return 'yangpuGlazing'
      if (!p.round && skin === surfaces.atrium) return 'yangpuSpan'
      return
    case 'HKEX:stock:6160.HK:HKD':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.lattice) return 'hopewellCanopy'
      if (!p.round && skin === glazing.ribbon) return 'hopewellWorks'
      return
    case 'HKEX:stock:0728.HK:HKD':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.ribbon) return 'telecomGate'
      if (!p.round && skin === glazing.lattice) return 'telecomGarden'
      return
    case 'HKEX:stock:2888.HK:HKD':
      if (!t.siteStudy) return
      if (!p.round && skin === 2) return 'desVoeuxSteps'
      if (!p.round && skin === surfaces.enamel && w > 1) return 'desVoeuxArcade'
      return
    case 'HKEX:stock:2328.HK:HKD':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.ribbon) return 'jianguomenBands'
      if (!p.round && skin === glazing.lattice) return 'jianguomenLifts'
      return
    case 'HKEX:stock:0267.HK:HKD':
      if (!p.round && skin === glazing.lattice && p.profile) return 'zunWaist'
      if (!p.round && skin === surfaces.atrium) return 'zunCrown'
      return
    case 'HKEX:stock:2475.HK:HKD':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.ribbon) return 'kunshanLane'
      if (!p.round && skin === glazing.lattice) return 'kunshanQuarters'
      return
    case 'HKEX:stock:2259.HK:HKD':
      if (!t.siteStudy) return
      if (!p.round && skin === surfaces.solid && p.profile) return 'rosebelSlope'
      if (!p.round && skin === glazing.ribbon) return 'rosebelCabin'
      return
    case 'HKEX:stock:6030.HK:HKD':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.ribbon) return 'futianTowers'
      if (!p.round && skin === surfaces.lobby) return 'futianSquare'
      return
    case 'HKEX:stock:1276.HK:HKD':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.ribbon) return 'huangpuScreen'
      if (!p.round && skin === surfaces.atrium) return 'huangpuAwning'
      return
    case 'HKEX:stock:0016.HK:HKD':
      if (!p.round && skin === glazing.ribbon) return 'kowloonTaper'
      if (!p.round && skin === 2) return 'kowloonView'
      if (!p.round && skin === glazing.lattice) return 'kowloonSkirt'
      return
    case 'HKEX:stock:9618.HK:HKD':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.ribbon) return 'chengduLouvers'
      if (!p.round && skin === surfaces.atrium) return 'chengduBase'
      return
    case 'HKEX:stock:1919.HK:HKD':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.ribbon) return 'huangpuCruise'
      if (!p.round && skin === glazing.lattice) return 'huangpuBow'
      return
    case 'HKEX:stock:2601.HK:HKD':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.ribbon) return 'xintiandiTowers'
      if (!p.round && skin === surfaces.lobby) return 'xintiandiLane'
      return
    case 'HKEX:stock:0001.HK:HKD':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.ribbon) return 'cheungKongSteel'
      if (!p.round && skin === glazing.lattice) return 'cheungKongCore'
      return
    case 'HKEX:stock:0669.HK:HKD':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.ribbon) return 'andersonHall'
      if (!p.round && skin === glazing.lattice) return 'andersonLab'
      return
    case 'HKEX:stock:0992.HK:HKD':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.ribbon) return 'haidianGarden'
      if (!p.round && skin === surfaces.atrium) return 'haidianWalk'
      return
    case 'HKEX:stock:3993.HK:HKD':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.lattice) return 'luanchuanControl'
      if (!p.round && skin === glazing.ribbon) return 'luanchuanMill'
      return
  }
}

export function hkCurve(b: Brush, m: Material, day: boolean, i: number) {
  const { rect, line } = b
  const { metal, ink, lamp } = shades('slate', day)
  switch (m) {
    case 'qiandaoIntake': {
      rect(0.02, 0, 0.98, 1, day ? '#718f97' : '#3c5f7c')
      for (let j = 1; j <= 5; j++) line(0, j / 6, 1, j / 6, metal, 1)
      line(0.07, 0, 0.07, 1, i % 7 === 0 ? lamp : ink, 0.84)
      rect(0.04, 0.13, 0.96, 0.185, day ? '#b35840' : '#e37d5c')
      return true
    }
    default:
      return false
  }
}

export function hkRoof(b: Brush, m: Material, day: boolean) {
  const { rect, line } = b
  const { metal, chalk, lamp } = shades('slate', day)
  switch (m) {
    case 'qiandaoWater': {
      rect(0.03, 0.035, 0.965, 0.953, day ? '#248c9b' : '#225c7a')
      for (let j = 0; j < 10; j++) {
        const y = 0.057 + j * 0.092,
          x = 0.06 + (j % 4) * 0.047
        line(x, y, x + 0.22, y + 0.024, day ? '#9bdad5' : '#4ab3cc', 1.15)
        line(x + 0.25, y + 0.024, x + 0.51, y, day ? '#73b4c4' : '#53849e', 0.85)
      }
      rect(0.29, 0.03, 0.345, 0.79, day ? '#d1c9b1' : '#809293')
      line(0.29, 0.74, 0.77, 0.74, lamp, 1.75)
      return true
    }
    case 'exchangeLight': {
      cells(b, day, 4, 2, true)
      cross(b, 4, 2, metal, false, 1.6)
      line(0, 0.49, 1, 0.49, chalk, 2)
      return true
    }
    case 'zunCrown': {
      rect(0.01, 0.01, 0.99, 0.99, day ? '#416477' : '#1f3a60')
      for (let i = 0; i < 5; i++) {
        const t = 0.035 + i * 0.07
        rect(
          t,
          t,
          1 - t,
          1 - t,
          i % 2 === 0 ? (day ? '#d4bb84' : '#f3c373') : day ? '#8ba5ac' : '#376286',
        )
      }
      inset(b, day, 'lagoon', 0.31, 0.31, 0.69, 0.69)
      return true
    }
    default:
      return false
  }
}

export function hkWall(b: Brush, m: Material, day: boolean, w: number, h: number) {
  const { rect, line, at, fill } = b
  const { metal, ink, chalk, lamp } = shades('slate', day)
  switch (m) {
    case 'opticsRow': {
      bays(b, day, 'glacier', w, h > 2.4 ? 6 : 3, 4.1, 0.085, 0.21)
      for (let j = 0; j < 4; j++) {
        const x = 0.08 + 0.24 * j
        rect(x, 0.051, x + 0.031, 0.949, metal)
        line(x, 0.07, x, 0.29, lamp, 1.76)
      }
      rect(0.03, 0.76, 0.96, 0.794, day ? '#389696' : '#4ed3d7')
      return true
    }
    case 'opticsPassage': {
      inset(b, day, 'lagoon', 0.04, 0.08, 0.96, 0.96)
      for (let i = 1; i <= 4; i++) line(0.05, 0.17 * i, 0.95, 0.17 * i, metal, 1.05)
      rect(0, 0.735, 1, 0.808, day ? '#80caba' : '#4dfaf0')
      return true
    }
    case 'delawareGallery': {
      bays(b, day, 'lagoon', w, 3, 5.4, 0.064, 0.094)
      for (const u of [0.2, 0.51, 0.82]) {
        line(u, 0, u - 0.073, 1, metal, 1.8)
        line(u, 0, u + 0.08, 1, chalk, 1.25)
      }
      line(0.02, 0.905, 0.98, 0.905, lamp, 1.68)
      return true
    }
    case 'delawareLabs': {
      bays(b, day, 'glacier', w, 4, 2.98, 0.076, 0.31)
      rect(0.03, 0.036, 0.97, 0.126, day ? '#82a8b0' : '#557493')
      ribs(b, day, 3, metal, 0.192, 0.18, 0.961)
      return true
    }
    case 'tianheCases': {
      bays(b, day, 'spruce', w, h > 2.2 ? 5 : 3, 3.5, 0.073, 0.18)
      frame(b, day, 0.092)
      rect(0.07, 0.04, 0.26, 0.086, day ? '#b85b4a' : '#e67563')
      line(0.16, 0.89, 0.84, 0.89, lamp, 1.12)
      return true
    }
    case 'tianheBridge': {
      bays(b, day, 'olive', w, 1, 5.7, 0.075, 0.08)
      cross(b, 3, 1, day ? '#e7e7dd' : '#89d0cc', false, 1.76)
      line(0.03, 0.927, 0.97, 0.927, ink, 1.45)
      return true
    }
    case 'tianheBerm': {
      rect(0.025, 0.046, 0.975, 0.941, day ? '#467866bb' : '#254b49af')
      for (let k = 0; k < 5; k++) {
        const y = k * 0.145 + 0.09,
          left = 0.04 + 0.023 * k,
          right = 0.92 - 0.24 * (k % 3)
        rect(
          left,
          y,
          right,
          y + 0.099,
          k % 2 === 0 ? (day ? '#6a9360' : '#366150') : day ? '#95a269' : '#497556',
        )
        line(left, y + 0.099, right, y + 0.099, ink, 1.05)
      }
      inset(b, day, 'olive', 0.685, 0.526, 0.921, 0.93)
      ribs(b, day, 3, metal, 0.068, 0.57, 0.89)
      line(0.625, 0.499, 0.956, 0.499, lamp, 1.69)
      return true
    }
    case 'qiandaoHall': {
      rect(0, 0, 1, 1, day ? '#a8b5ad' : '#405971')
      ribs(b, day, Math.max(2, Math.round(w * 4.5)), metal, 0.116)
      for (let n = 0; n < 3; n++)
        inset(b, day, 'lagoon', 0.04 + n * 0.321, 0.15, 0.308 + n * 0.321, 0.51)
      rect(0, 0.84, 1, 0.91, day ? '#b34836' : '#d7675a')
      return true
    }
    case 'qiandaoShed': {
      rect(0, 0, 1, 1, day ? '#d7dfd8' : '#596f7e')
      for (let j = 0; j < 6; j++) {
        const x = (j + 0.16) / 6
        rect(x, 0.038, x + 0.069, 0.911, day ? '#8fa7ae' : '#3f5c71')
        line(x, 0.04, x, 0.916, metal, 1.28)
      }
      line(0, 0.897, 1, 0.897, day ? '#d4b692' : '#c6957b', 1.23)
      return true
    }
    case 'sinopecSplit': {
      bays(b, day, 'slate', w, 7, 4.7, 0.063, 0.196)
      for (const x of [0.12, 0.83]) {
        rect(x, 0, x + 0.042, 1, chalk + 'c4')
        line(x + 0.042, 0, x + 0.042, 1, ink, 1.18)
      }
      line(0.02, 0.105, 0.98, 0.105, lamp, 1.25)
      return true
    }
    case 'sinopecPlant': {
      rect(0, 0, 1, 1, ink)
      beams(b, 4, day ? '#8b9799' : '#546978', 0.217)
      for (const u of [0.18, 0.76]) line(u, 0.02, u, 0.96, metal, 1.24)
      return true
    }
    case 'kwunTongBay': {
      bays(b, day, 'cobalt', w, 10, 5.5, 0.038, 0.149)
      fill(day ? '#98d7ff70' : '#8ad7ff36', at(0.07, 0), at(0.39, 0), at(0.71, 1), at(0.51, 1))
      for (const x of [0.13, 0.86]) line(x, 0, x, 1, metal, 1.73)
      line(0, 0.802, 1, 0.802, lamp, 1.4)
      return true
    }
    case 'kwunTongHarbour': {
      bays(b, day, 'glacier', w, 8, 4.3, 0.057, 0.238)
      for (const v of [0.25, 0.75]) {
        rect(0, v - 0.017, 1, v + 0.016, metal)
        line(0, v + 0.017, 1, v + 0.017, ink, 1.27)
      }
      line(0.76, 0.04, 0.76, 0.97, chalk, 1.7)
      return true
    }
    case 'exchangeTowers': {
      bays(b, day, 'slate', w, 12, 3.25, 0.052, 0.17)
      ribs(b, day, Math.max(3, Math.round(w * 3.35)), day ? '#a59485' : '#8d8c93', 0.27)
      rect(0, 0.029, 1, 0.058, chalk)
      line(0.04, 0.92, 0.97, 0.92, lamp, 1.43)
      return true
    }
    case 'exchangeHall': {
      bays(b, day, 'bronze', w, 2, 4.6, 0.08, 0.124)
      rect(0.02, 0.33, 0.98, 0.53, ink)
      for (let n = 0; n < 13; n++)
        rect(0.04 + n * 0.071, 0.405, 0.081 + n * 0.071, 0.465, n % 3 === 0 ? lamp : metal)
      line(0, 0.86, 1, 0.86, lamp, 1.64)
      return true
    }
    case 'exchangeArcade': {
      rect(0, 0.045, 1, 0.991, day ? '#786b64' : '#55494b')
      portals(b, day, 'bronze', Math.max(3, Math.round(w * 2.1)))
      for (const v of [0.085, 0.93]) line(0, v, 1, v, lamp, 1.52)
      rect(0, 0.012, 1, 0.094, metal)
      return true
    }
    case 'qianjiangBays': {
      bays(b, day, 'glacier', w, 4, 4.4, 0.037, 0.153)
      cross(b, 3, 2, day ? '#e8f1f1' : '#a4dbe3', false, 1.9)
      line(0.23, 0, 0.16, 1, metal, 1.7)
      return true
    }
    case 'qianjiangSky': {
      bays(b, day, 'slate', w, 3, 4, 0.058, 0.12)
      for (let i = 0; i < 3; i++) {
        const x = i / 3
        line(x, 0.5, x + 1 / 6, 0.04, chalk, 1.41)
        line(x + 1 / 6, 0.04, (i + 1) / 3, 0.5, chalk, 1.41)
        line(x, 0.5, x + 1 / 6, 0.96, metal, 1.29)
        line(x + 1 / 6, 0.96, (i + 1) / 3, 0.5, metal, 1.29)
      }
      return true
    }
    case 'yangpuGlazing': {
      bays(b, day, 'olive', w, h > 2.5 ? 9 : 5, 4.1, 0.048, 0.191)
      for (const v of [0.14, 0.74]) {
        rect(0, v, 1, v + 0.021, day ? '#cfaa4e' : '#ffcf4e')
        line(0, v + 0.023, 1, v + 0.023, ink, 1.09)
      }
      ribs(b, day, 2, metal, 0.119)
      return true
    }
    case 'yangpuSpan': {
      inset(b, day, 'spruce', 0.024, 0.089, 0.975, 0.92)
      cross(b, 5, 1, chalk, false, 1.43)
      line(0, 0.82, 1, 0.82, day ? '#d8ae4b' : '#ffd263', 2.3)
      line(0, 0.2, 1, 0.2, metal, 1.15)
      return true
    }
    case 'hopewellCanopy': {
      bays(b, day, 'olive', w, 3, 3.8, 0.11, 0.251)
      ribs(b, day, Math.max(2, Math.round(w * 1.9)), day ? '#dbddb6' : '#8b9d99', 0.202)
      line(0, 0.12, 1, 0.12, ink, 1.25)
      rect(0, 0.845, 1, 0.91, day ? '#89a982' : '#6fb297')
      return true
    }
    case 'hopewellWorks': {
      bays(b, day, 'glacier', w, 4, 4.5, 0.1, 0.35)
      for (const u of [0.11, 0.82]) rect(u, 0, u + 0.07, 1, day ? '#e0d6be' : '#8c9e99')
      line(0.021, 0.91, 0.98, 0.91, lamp, 1.56)
      return true
    }
    case 'telecomGate': {
      bays(b, day, 'cobalt', w, h > 2.3 ? 7 : 4, 3.25, 0.081, 0.22)
      frame(b, day, 0.055)
      rect(0.419, 0.09, 0.577, 0.93, day ? '#75b2d442' : '#6695e44f')
      line(0.5, 0.08, 0.5, 0.92, metal, 1.38)
      return true
    }
    case 'telecomGarden': {
      bays(b, day, 'glacier', w, 6, 4.55, 0.09, 0.18)
      for (let j = 1; j <= 3; j++) {
        const v = (j * 2 - 1) / 6
        rect(0.045, v - 0.028, 0.97, v + 0.021, metal + 'b4')
        line(0.03, v + 0.02, 0.96, v + 0.02, ink, 0.91)
      }
      return true
    }
    case 'desVoeuxSteps': {
      bays(b, day, 'bronze', w, 3, 4.15, 0.11, 0.19)
      rect(0.018, 0, 0.982, 1, day ? '#cd7f783b' : '#95456328')
      ribs(b, day, Math.max(3, Math.round(w * 2.7)), day ? '#d29b8e' : '#ad7472', 0.217)
      line(0.02, 0.95, 0.98, 0.95, lamp, 1.39)
      return true
    }
    case 'desVoeuxArcade': {
      rect(0, 0, 1, 1, day ? '#cb9888' : '#744a49')
      portals(b, day, 'bronze', Math.max(2, Math.round(w * 2.9)), true)
      line(0, 0.059, 1, 0.059, chalk, 1.85)
      line(0, 0.92, 1, 0.92, metal, 1.74)
      return true
    }
    case 'jianguomenBands': {
      bays(b, day, 'slate', w, 6, 3.8, 0.08, 0.235)
      for (const u of [0.11, 0.85]) {
        rect(u, 0.02, u + 0.044, 0.98, day ? '#98b0c4' : '#54718b')
        line(u, 0, u, 1, chalk, 1.1)
      }
      rect(0, 0.43, 1, 0.478, metal + 'cc')
      return true
    }
    case 'jianguomenLifts': {
      bays(b, day, 'cobalt', w, 8, 2.2, 0.049, 0.135)
      rect(0.4, 0, 0.6, 1, ink + 'bf')
      for (const u of [0.14, 0.73]) {
        rect(u, 0.18, u + 0.095, 0.79, day ? '#c9e8ee' : '#89cbe6')
        line(u, 0.035, u, 0.97, lamp, 1.05)
      }
      return true
    }
    case 'zunWaist': {
      bays(b, day, 'glacier', w, h > 0.71 ? 4 : 2, 4.3, 0.027, 0.154)
      for (const u of [0.068, 0.18, 0.825, 0.943]) {
        rect(u - 0.014, 0.01, u + 0.014, 0.99, day ? '#b8d2cf' : '#86b9ca')
        line(u - 0.014, 0.01, u - 0.014, 0.99, ink, 0.96)
      }
      line(0, 0.095, 1, 0.095, day ? '#e7d7ae' : '#ffd485', 1.58)
      return true
    }
    case 'kunshanLane': {
      bays(b, day, 'glacier', w, 4, 4.18, 0.11, 0.24)
      for (let j = 0; j < 3; j++) line(j * 0.28 + 0.13, 0.03, j * 0.28 + 0.13, 0.95, chalk, 1.8)
      rect(0.04, 0.782, 0.96, 0.86, day ? '#35858e' : '#50bcbd')
      return true
    }
    case 'kunshanQuarters': {
      bays(b, day, 'slate', w, 5, 3, 0.157, 0.28)
      rect(0.46, 0.036, 0.55, 0.95, day ? '#d3c6b2' : '#8c8f84')
      for (const v of [0.225, 0.62]) line(0, v, 1, v, lamp, 1.25)
      return true
    }
    case 'rosebelSlope': {
      rect(0, 0.04, 1, 0.93, day ? '#84583796' : '#6042429e')
      for (let j = 0; j < 4; j++) {
        const v = 0.1 + 0.236 * j
        line(0.01, v, 0.37, v + 0.052, day ? '#e3b772' : '#ad8457', 1.56)
        line(0.37, v + 0.052, 0.79, v - 0.04, day ? '#b47e4f' : '#915235', 1.2)
        line(0.79, v - 0.04, 0.99, v, day ? '#764632' : '#422b34', 1.26)
      }
      line(0, 0.901, 1, 0.901, lamp, 1.26)
      return true
    }
    case 'rosebelCabin': {
      bays(b, day, 'bronze', w, 3, 4.68, 0.142, 0.22)
      rect(0.01, 0.078, 0.99, 0.156, day ? '#e4b457' : '#e8a848')
      line(0.04, 0.168, 0.96, 0.168, lamp, 1.4)
      return true
    }
    case 'futianTowers': {
      bays(b, day, 'lagoon', w, 9, 5.38, 0.071, 0.2)
      for (const u of [0.11, 0.77]) {
        rect(u, 0.02, u + 0.062, 0.98, day ? '#a4b7b1' : '#7895a6')
        line(u, 0.03, u, 0.95, chalk, 1.19)
      }
      rect(0.022, 0.6, 0.98, 0.636, day ? '#d2c5a9' : '#a9a398')
      return true
    }
    case 'futianSquare': {
      portals(b, day, 'glacier', Math.max(2, Math.round(w * 2.26)), true)
      line(0, 0.151, 1, 0.151, chalk, 1.1)
      rect(0.02, 0.774, 0.98, 0.83, day ? '#cba175' : '#cb9151')
      return true
    }
    case 'huangpuScreen': {
      bays(b, day, 'glacier', w, 7, 4.05, 0.037, 0.19)
      const n = Math.max(4, Math.round(w * 4.7))
      for (let j = 0; j < n; j++) {
        const u = (j + 0.5) / n,
          v = 0.49 + Math.cos(j * 1.3) * 0.119
        line(u, 0.06, u, v - 0.037, day ? '#ebeee9' : '#90b0c1', 2.1)
        line(u, v + 0.037, u + (u - 0.5) * 0.055, 0.94, day ? '#c4bba4' : '#668c9d', 1.95)
      }
      line(0, 0.08, 1, 0.08, lamp, 1.13)
      return true
    }
    case 'huangpuAwning': {
      inset(b, day, 'lagoon', 0.01, 0.08, 0.99, 0.91)
      for (let i = 0; i < 6; i++) line(0.17 * i, 0.13, 0.17 * i + 0.094, 0.86, metal, 1.26)
      line(0.03, 0.87, 0.97, 0.87, lamp, 1.41)
      return true
    }
    case 'kowloonTaper': {
      bays(b, day, 'glacier', w, 14, 5.05, 0.055, 0.187)
      for (const x of [0.06, 0.885]) {
        rect(x, 0, x + 0.049, 1, metal + 'c8')
        line(x + 0.049, 0, x + 0.049, 1, ink, 1.2)
      }
      for (const v of [0.285, 0.643, 0.858]) line(0, v, 1, v, day ? '#c0dddf' : '#71b7d1', 1.83)
      return true
    }
    case 'kowloonView': {
      bays(b, day, 'cobalt', w, 1, 6.4, 0.056, 0.18)
      rect(0, 0.07, 1, 0.18, day ? '#c7e8ed' : '#7feded')
      line(0.02, 0.88, 0.98, 0.88, lamp, 1.59)
      return true
    }
    case 'kowloonSkirt': {
      bays(b, day, 'slate', w, 2, 4.76, 0.058, 0.13)
      for (let j = 1; j <= 6; j++) {
        const x = j / 7
        line(0.5 + (x - 0.5) * 0.77, 0.025, x, 0.975, chalk, 1.57)
      }
      line(0, 0.09, 1, 0.09, metal, 1.57)
      return true
    }
    case 'chengduLouvers': {
      bays(b, day, 'slate', w, 3, 3.96, 0.057, 0.14)
      beams(b, 7, day ? '#d7dad7' : '#6b8e9a', 0.17)
      rect(0.023, 0.076, 0.087, 0.93, day ? '#bc523b' : '#e26159')
      line(0.087, 0.08, 0.087, 0.95, ink, 1.17)
      return true
    }
    case 'chengduBase': {
      portals(b, day, 'spruce', Math.max(2, Math.round(w * 3.4)))
      rect(0.02, 0.062, 0.98, 0.139, day ? '#dbd8c2' : '#8dbcc7')
      line(0.015, 0.29, 0.985, 0.29, metal, 1.37)
      return true
    }
    case 'huangpuCruise': {
      bays(b, day, 'cobalt', w, 6, 4.82, 0.061, 0.225)
      for (const v of [0.155, 0.832]) {
        rect(0, v - 0.035, 1, v + 0.029, day ? '#dce0d7' : '#759fae')
        line(0, v + 0.029, 1, v + 0.029, ink, 1.26)
      }
      line(0.094, 0.01, 0.21, 0.98, lamp, 1.6)
      return true
    }
    case 'huangpuBow': {
      bays(b, day, 'lagoon', w, 2, 5.5, 0.088, 0.161)
      for (let j = 0; j < 4; j++) {
        const x = 0.08 + j * 0.263
        line(x, 0.035, x + 0.081, 0.94, metal, 1.73)
      }
      rect(0, 0.11, 1, 0.166, chalk)
      return true
    }
    case 'xintiandiTowers': {
      bays(b, day, 'spruce', w, 9, 5.58, 0.048, 0.255)
      ribs(b, day, Math.max(3, Math.round(w * 2)), day ? '#cfc8bc' : '#93a6a4', 0.13)
      for (const v of [0.13, 0.799]) line(0, v, 1, v, lamp, 1.51)
      return true
    }
    case 'xintiandiLane': {
      bays(b, day, 'bronze', w, 2, 3.08, 0.087, 0.13)
      for (let n = 1; n <= 4; n++) line(n / 5, 0.03, n / 5, 0.96, day ? '#ebd9bb' : '#ffb771', 2.5)
      line(0.01, 0.93, 0.99, 0.93, ink, 1.22)
      return true
    }
    case 'cheungKongSteel': {
      bays(b, day, 'slate', w, 10, 4.07, 0.061, 0.083)
      for (let i = 0; i < 10; i++) {
        const y = (i + 0.82) / 10
        line(0, y, 1, y, day ? '#d0e4e9' : i % 3 === 0 ? '#80d5ec' : '#6a94ac', 1.32)
      }
      ribs(b, day, 3, metal, 0.059)
      return true
    }
    case 'cheungKongCore': {
      bays(b, day, 'glacier', w, 5, 3, 0.085, 0.131)
      cross(b, 2, 2, metal, true, 1.12)
      line(0, 0.033, 1, 0.033, lamp, 1.54)
      return true
    }
    case 'andersonHall': {
      bays(b, day, 'slate', w, 4, 4.39, 0.105, 0.245)
      rect(0, 0.156, 1, 0.208, day ? '#c25640' : '#cf7253')
      line(0, 0.208, 1, 0.208, ink, 1.18)
      ribs(b, day, 4, metal, 0.215, 0.26, 0.96)
      return true
    }
    case 'andersonLab': {
      bays(b, day, 'glacier', w, 3, 3.6, 0.124, 0.34)
      for (const v of [0.27, 0.625]) line(0.03, v, 0.95, v, chalk, 1.56)
      frame(b, day, 0.084)
      return true
    }
    case 'haidianGarden': {
      bays(b, day, 'olive', w, 5, 3.4, 0.092, 0.215)
      for (let j = 1; j <= 3; j++) {
        const u = j / 4
        rect(u - 0.032, 0, u + 0.023, 1, day ? '#c3c8bb' : '#619189')
        line(u + 0.02, 0.01, u + 0.02, 0.98, ink, 1.15)
      }
      rect(0.07, 0.06, 0.28, 0.114, day ? '#b74338' : '#ec7056')
      return true
    }
    case 'haidianWalk': {
      bays(b, day, 'lagoon', w, 1, 5, 0.045, 0.12)
      cross(b, Math.max(2, Math.round(w * 2.4)), 1, metal, false, 1.32)
      line(0.035, 0.145, 0.965, 0.145, lamp, 1.59)
      return true
    }
    case 'luanchuanControl': {
      bays(b, day, 'bronze', w, 4, 3.21, 0.12, 0.19)
      frame(b, day, 0.068)
      rect(0.07, 0.131, 0.93, 0.188, day ? '#d4b26f' : '#efbb5f')
      line(0.09, 0.821, 0.94, 0.821, lamp, 1.42)
      return true
    }
    case 'luanchuanMill': {
      bays(b, day, 'slate', w, 2, 2.8, 0.1, 0.31)
      cross(b, Math.max(2, Math.round(w * 2.7)), 1, day ? '#bf9b70' : '#ae7142', true, 1.4)
      rect(0.025, 0.829, 0.975, 0.913, metal)
      return true
    }
    default:
      return false
  }
}
