import { surfaces, type Piece } from './architecture'
import { glazing } from './companyShapes'
import type { Brush, TowerKey } from './studyFinish'
import { bays, beams, cells, cross, frame, inset, portals, ribs, shades } from './studyCladding'

type Material = ReturnType<typeof import('./studyFinish').studyMaterial>

// Resolve only the already selected site. Never transfer finishes to
// another exchange, currency or an alternate business model.
export function usMaterial(t: TowerKey, p: Piece, skin: number) {
  if (t.kind !== 'stock' || p.mount !== 'body') return
  const [, , , w, h] = p.pos
  switch (t.id) {
    case 'NYSE:stock:XOM:USD':
      if (!p.round && skin === glazing.lattice) return 'houstonVeil'
      if (!p.round && skin === surfaces.basin) return 'houstonPool'
      return
    case 'NYSE:stock:MA:USD':
      if (!p.round && skin === glazing.ribbon) return 'purchaseEaves'
      if (!p.round && skin === surfaces.atrium) return 'purchaseEntry'
      return
    case 'NYSE:stock:ABBV:USD':
      if (!t.siteStudy) return
      if (!p.round && skin === surfaces.atrium) return 'bayLabHall'
      if (!p.round && skin === glazing.lattice) return 'bayLabWing'
      return
    case 'NASDAQ:stock:ASML:USD':
      if (!t.siteStudy) return
      if (!p.round && skin === surfaces.atrium) return 'veldhovenForum'
      if (!p.round && (skin === glazing.ribbon || skin === glazing.lattice)) return 'veldhovenLab'
      return
    case 'NASDAQ:stock:CSCO:USD':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.ribbon) return 'sanJoseSlab'
      if (!p.round && skin === surfaces.lobby) return 'sanJoseLobby'
      return
    case 'NASDAQ:stock:COST:USD':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.ribbon) return 'issaquahWing'
      if (!p.round && skin === surfaces.solar) return 'issaquahSky'
      if (!p.round && skin === surfaces.atrium) return 'issaquahLink'
      return
    case 'NASDAQ:stock:PLTR:USD':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.ribbon) return 'blakeBrick'
      if (!p.round && skin === glazing.lattice) return 'blakeSteel'
      return
    case 'NYSE:stock:KO:USD':
      if (!t.siteStudy) return
      if (!p.round && skin === surfaces.atrium) return 'atlantaIce'
      if (p.round && skin === surfaces.enamel && w > 0.3 && p.color.r > p.color.b * 1.5)
        return 'atlantaGlass'
      if (!p.round && skin === glazing.ribbon && w > 1) return 'atlantaEntrance'
      return
    case 'NYSE:stock:PG:USD':
      if (!t.siteStudy) return
      if (!p.round && skin === 1) return 'ohioColumns'
      if (!p.round && skin === surfaces.solid && p.profile) return 'ohioHip'
      return
    case 'NYSE:stock:CVX:USD':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.ribbon) return 'louisianaGlazing'
      if (p.round && skin === surfaces.atrium) return 'louisianaWalk'
      return
    case 'NASDAQ:stock:PANW:USD':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.ribbon) return 'santaClaraWings'
      if (!p.round && skin === surfaces.atrium) return 'santaClaraCourt'
      return
    case 'NYSE:stock:GE:USD':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.lattice) return 'peeblesRig'
      if (p.round && skin === glazing.ribbon) return 'peeblesIntake'
      if (!p.round && skin === surfaces.solid && w > 1 && h > 0.22) return 'peeblesDeck'
      return
    case 'NYSE:stock:ORCL:USD':
      if (p.round && skin === glazing.ribbon) return 'redwoodLakes'
      if (p.round && skin === surfaces.vent) return 'redwoodRim'
      return
    case 'NYSE:stock:MRK:USD':
      if (!t.siteStudy) return
      if (!p.round && skin === surfaces.solar) return 'rahwayCells'
      if (!p.round && skin === glazing.ribbon) return 'rahwayLab'
      return
    case 'NYSE:stock:HD:USD':
      if (!t.siteStudy) return
      if (!p.round && skin === 1) return 'atlantaDepot'
      if (!p.round && skin === surfaces.atrium) return 'atlantaPorch'
      return
    case 'NYSE:stock:BAC:USD':
      if (!t.siteStudy) return
      if (!p.round && (skin === glazing.lattice || skin === glazing.ribbon)) return 'bryantFold'
      if (!p.round && skin === surfaces.atrium && !p.profile) return 'bryantHall'
      return
    case 'NYSE:stock:UNH:USD':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.ribbon && p.profile) return 'edenCore'
      if (!p.round && skin === glazing.ribbon) return 'edenWings'
      return
    case 'NYSE:stock:NVS:USD':
      if (p.round && skin === glazing.lattice) return 'baselMesh'
      if (p.round && skin === surfaces.atrium) return 'baselGlass'
      if (p.round && skin === surfaces.solid && w > 1.8) return 'baselBase'
      return
    case 'NYSE:stock:PM:USD':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.ribbon) return 'neuchatelCourt'
      if (!p.round && skin === surfaces.atrium && w > 1) return 'neuchatelCanopy'
      return
    case 'NYSE:stock:AZN:USD':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.ribbon) return 'cambridgeAtrium'
      if (!p.round && skin === surfaces.atrium && p.profile) return 'cambridgeSaw'
      if (!p.round && skin === surfaces.solid && w > 1 && h > 0.3) return 'cambridgeAccess'
      return
    case 'NASDAQ:stock:INTC:USD':
      if (!p.round && skin === glazing.ribbon) return 'noyceGlass'
      if (!p.round && skin === surfaces.screen) return 'noyceDie'
      return
    case 'NYSE:stock:RTX:USD':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.lattice) return 'hartfordWing'
      if (!p.round && skin === surfaces.atrium && p.profile) return 'hartfordAwning'
      return
    case 'NYSE:stock:SHEL:USD':
      if (!p.round && skin === 2) return 'thamesStone'
      if (!p.round && skin === surfaces.lobby) return 'thamesArcade'
      return
    case 'NYSE:stock:IBM:USD':
      if (!p.round && skin === glazing.ribbon) return 'yorktownCurve'
      return
    case 'NASDAQ:stock:AMGN:USD':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.ribbon) return 'oaksOffice'
      if (p.round && skin === glazing.lattice) return 'oaksForum'
      return
    case 'NYSE:stock:MS:USD':
      if (!p.round && skin === glazing.ribbon) return 'broadwayFin'
      if (!p.round && skin === surfaces.screen) return 'broadwayTicker'
      return
    case 'NYSE:stock:TMO:USD':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.ribbon) return 'walthamFrame'
      if (!p.round && skin === glazing.lattice) return 'walthamTruss'
      return
    case 'NYSE:stock:TM:USD':
      if (!p.round && skin === glazing.ribbon) return 'nagoyaLoom'
      if (!p.round && skin === glazing.lattice) return 'nagoyaBelfry'
      if (!p.round && skin === surfaces.enamel && w > 2) return 'nagoyaGround'
      return
    case 'NYSE:stock:RY:USD':
      if (!p.round && skin === 2) return 'torontoGold'
      if (!p.round && skin === surfaces.atrium && !p.profile) return 'torontoArcade'
      return
  }
}

export function usCurve(b: Brush, m: Material, day: boolean, i: number) {
  const { rect, line, at, fill } = b
  const { metal, ink, chalk, lamp } = shades('slate', day)
  switch (m) {
    case 'atlantaGlass': {
      rect(0.02, 0.08, 0.98, 0.88, day ? '#b50e21b0' : '#b91b36bd')
      line(0.18, 0.14, 0.18, 0.92, i % 3 === 0 ? '#fff4db' : '#f76554', 1.1)
      line(0, 0.16, 1, 0.16, day ? '#ff8a70' : '#f64440', 1)
      line(0, 0.84, 1, 0.84, day ? '#6b1629' : '#ed464b', 1)
      return true
    }
    case 'louisianaWalk': {
      rect(0, 0.05, 1, 0.94, i % 4 === 0 ? metal : day ? '#507889' : '#30668b')
      line(0.03, 0.09, 0.03, 0.93, ink, 1)
      line(0, 0.15, 1, 0.15, chalk, 1)
      line(0, 0.78, 1, 0.78, lamp, 1.5)
      return true
    }
    case 'peeblesIntake': {
      rect(0, 0.05, 1, 0.95, day ? '#394955' : '#152b43')
      line(0.02, 0.15, 0.98, 0.76, metal, 1.5)
      line(0.08, 0.12, 0.08, 0.92, ink, 1.4)
      line(0, 0.08, 1, 0.08, i % 4 === 1 ? lamp : chalk, 1.7)
      line(0, 0.91, 1, 0.91, day ? '#da794a' : '#ff975b', 1.8)
      return true
    }
    case 'redwoodLakes': {
      rect(0, 0, 1, 1, day ? '#28628bbb' : '#123259d9')
      for (let r = 0; r < 8; r++) {
        const y = (r + 0.35) / 8
        rect(
          0.055,
          y,
          0.96,
          y + 0.065,
          (i + 2 * r) % 7 === 0 ? lamp : day ? '#73adcd90' : '#5686b07d',
        )
        line(0, r / 8, 1, r / 8, day ? '#203d5c' : '#447696', 1.25)
      }
      line(0.07, 0, 0.07, 1, i % 3 === 0 ? chalk : metal, 0.88)
      return true
    }
    case 'redwoodRim': {
      rect(0, 0, 1, 1, day ? '#385a74' : '#1a3b5e')
      line(0, 0.08, 1, 0.08, metal, 1.3)
      line(0.11, 0.1, 0.11, 0.95, i % 3 === 0 ? chalk : ink, 0.92)
      line(0, 0.86, 1, 0.86, day ? '#c7e1ec' : '#5bd5fb', 1.65)
      return true
    }
    case 'baselMesh': {
      rect(0, 0.01, 1, 0.99, day ? '#708486ac' : '#214054e4')
      for (let r = 0; r < 5; r++) {
        const k = (i + r) % 3,
          u = r / 5,
          v = (r + 1) / 5
        fill(
          day
            ? ['#eeefdc6d', '#99b9bf82', '#c6ac7c63'][k]!
            : ['#68b9ffb9', '#e38d73ab', '#57eddaab'][k]!,
          at(0.5, u),
          at(0.98, (u + v) / 2),
          at(0.5, v),
          at(0.02, (u + v) / 2),
        )
        line(0, u, 1, v, day ? '#f2ecda' : '#7ac2cf', 1.25)
        line(1, u, 0, v, day ? '#47616b' : '#205388', 0.93)
      }
      line(0.05, 0, 0.05, 1, metal, 0.72)
      return true
    }
    case 'baselGlass': {
      rect(0, 0.02, 1, 0.99, day ? '#6e97a488' : '#2e6a97d1')
      rect(0.08, 0.23, 0.94, 0.44, i % 4 === 0 ? lamp : metal + '6d')
      line(0.06, 0.02, 0.06, 0.97, chalk, 1.07)
      line(0, 0.02, 1, 0.02, ink, 1.4)
      line(0, 0.93, 1, 0.93, lamp, 1.4)
      return true
    }
    case 'baselBase': {
      rect(0, 0.026, 1, 0.99, day ? '#466674' : '#293d5c')
      rect(0.062, 0.2, 0.96, 0.625, i % 5 === 0 ? lamp : day ? '#7a9a9e' : '#567590')
      line(0.09, 0.17, 0.09, 0.813, ink, 0.9)
      line(0, 0.772, 1, 0.772, metal, 1.32)
      line(0, 0.89, 1, 0.89, chalk, 1.26)
      return true
    }
    case 'oaksForum': {
      rect(0, 0.18, 1, 0.96, day ? '#446377c7' : '#264968c7')
      rect(0.08, 0.27, 0.95, 0.71, i % 5 === 0 ? lamp : day ? '#7399ae' : '#37668c')
      line(0.065, 0.02, 0.065, 0.98, metal, 1.15)
      line(0, 0.19, 1, 0.19, chalk, 1.4)
      line(0, 0.82, 1, 0.82, ink, 1.25)
      return true
    }
    default:
      return false
  }
}

export function usRoof(b: Brush, m: Material, day: boolean) {
  const { rect, line } = b
  const { metal, ink, chalk, lamp } = shades('slate', day)
  switch (m) {
    case 'houstonPool': {
      rect(0.08, 0.08, 0.92, 0.92, day ? '#5198a1' : '#265572')
      for (let i = 0; i < 9; i++) {
        const v = 0.14 + i * 0.085
        line(0.15 + (i % 3) * 0.08, v, 0.85, v + 0.025, day ? '#d0ecf399' : '#73cdc9a3', 1)
      }
      rect(0.095, 0.75, 0.91, 0.82, day ? '#c5b8a2' : '#627584')
      line(0.095, 0.82, 0.91, 0.82, lamp, 1.45)
      return true
    }
    case 'issaquahSky': {
      cells(b, day, 2, 2, true)
      rect(0.36, 0.025, 0.64, 0.975, day ? '#6dadaf' : '#2c6177')
      ribs(b, day, 3, metal, 0.052)
      for (let i = 1; i < 7; i++) line(0.36, i / 7, 0.64, i / 7, lamp, 0.95)
      return true
    }
    case 'rahwayCells': {
      cells(b, day, 2, 4)
      rect(0.465, 0, 0.535, 1, metal)
      line(0.475, 0, 0.475, 1, chalk, 0.84)
      return true
    }
    case 'neuchatelCanopy': {
      cells(b, day, 3, 4, true)
      for (const v of [0.283, 0.686]) {
        rect(v, 0.01, v + 0.048, 0.99, metal)
        line(v, 0.01, v, 0.99, ink, 1.45)
      }
      return true
    }
    default:
      return false
  }
}

export function usWall(b: Brush, m: Material, day: boolean, w: number, h: number) {
  const { rect, line, at, fill } = b
  const { metal, ink, chalk, lamp } = shades('slate', day)
  switch (m) {
    case 'houstonVeil': {
      bays(b, day, 'spruce', w, 5, 3)
      cross(b, 4, 4, day ? '#ecac73' : '#f2a771', true, 1.65)
      frame(b, day, 0.045)
      return true
    }
    case 'purchaseEaves': {
      bays(b, day, 'olive', w, 2, 4.1, 0.048, 0.14)
      rect(0, 0, 1, 0.105, ink + 'b4')
      rect(0, 0.893, 1, 1, day ? '#e5dcbd' : '#8fada9')
      line(0, 0.89, 1, 0.89, lamp, 1.2)
      return true
    }
    case 'purchaseEntry': {
      portals(b, day, 'olive', 3)
      beams(b, 1, day ? '#c8c6b1' : '#677f89', 0.085)
      return true
    }
    case 'bayLabHall': {
      bays(b, day, 'glacier', w, 5, 3, 0.043, 0.09)
      cross(b, 1, 5, metal, false, 2.1)
      ribs(b, day, 2, metal, 0.09, 0.02, 0.98)
      return true
    }
    case 'bayLabWing': {
      bays(b, day, 'violet', w, 5, 4, 0.045, 0.31)
      ribs(b, day, Math.max(2, Math.round(w * 2.9)), day ? '#ebdcc0' : '#82a1ba', 0.14)
      return true
    }
    case 'veldhovenForum': {
      bays(b, day, 'cobalt', w, 3, 5.6, 0.032, 0.08)
      cross(b, 3, 1, metal, false, 2.4)
      line(0, 0.98, 1, 0.98, day ? '#cbd1da' : '#5ad8fc', 2.25)
      return true
    }
    case 'veldhovenLab': {
      bays(b, day, 'glacier', w, 3, 3.4, 0.04, 0.22)
      for (const v of [0.325, 0.66]) {
        rect(0, v - 0.025, 1, v + 0.025, day ? '#f1f0e9' : '#718ea0')
        line(0, v + 0.03, 1, v + 0.03, ink, 0.94)
      }
      rect(0, 0.88, 1, 0.925, day ? '#2d619e' : '#58ace9')
      return true
    }
    case 'sanJoseSlab': {
      bays(b, day, 'lagoon', w, 2, 3.7, 0.06, 0.19)
      rect(0.05, 0.07, 0.1, 0.96, day ? '#92cbd9' : '#69dffa')
      for (let n = 0; n < 5; n++) line(0.03, 0.2 + n * 0.142, 0.18, 0.2 + n * 0.142, metal, 1.4)
      rect(0, 0.92, 1, 1, chalk)
      return true
    }
    case 'sanJoseLobby': {
      portals(b, day, 'lagoon', Math.max(1, Math.round(w * 2)))
      rect(0, 0.08, 1, 0.16, day ? '#167a9a' : '#51c7da')
      return true
    }
    case 'issaquahWing': {
      bays(b, day, 'slate', w, 9, 3.1, 0.062, 0.32)
      for (const x of [0.07, 0.88]) {
        rect(x, 0, x + 0.05, 1, day ? '#a07963' : '#815f59')
        line(x, 0, x, 1, lamp, 1.1)
      }
      rect(0.1, 0.02, 0.88, 0.044, day ? '#a9523a' : '#d4755a')
      return true
    }
    case 'issaquahLink': {
      rect(0, 0.13, 1, 0.89, day ? '#6c99a0' : '#24435b')
      cross(b, 5, 1, lamp, false, 1.5)
      line(0, 0.12, 1, 0.12, metal, 1.2)
      line(0, 0.9, 1, 0.9, chalk, 1.45)
      return true
    }
    case 'blakeBrick': {
      rect(0, 0, 1, 1, day ? '#955e49' : '#5e3e40')
      for (let i = 1; i < 6; i++) line(0, i / 6, 1, i / 6, day ? '#c08461' : '#79595a', 0.8)
      portals(b, day, 'slate', Math.max(2, Math.round(w * 2.8)), true)
      line(0, 0.04, 1, 0.04, metal, 1.5)
      return true
    }
    case 'blakeSteel': {
      bays(b, day, 'slate', w, 1, 4.9, 0.14, 0.18)
      rect(0, 0.84, 1, 1, day ? '#747b81' : '#40506b')
      line(0, 0.85, 1, 0.85, chalk, 1.15)
      return true
    }
    case 'atlantaIce': {
      bays(b, day, 'lagoon', w, 4, 4, 0.025, 0.06)
      fill(day ? '#cbf9ff50' : '#6fd1f441', at(0, 0.26), at(1, 0.07), at(1, 0.17), at(0, 0.45))
      line(0.08, 0, 0.08, 1, chalk, 1.6)
      line(0.86, 0, 0.86, 1, metal, 1.3)
      return true
    }
    case 'atlantaEntrance': {
      bays(b, day, 'lagoon', w, 2, 3.48, 0.058, 0.152)
      rect(0, 0.39, 1, 0.521, day ? '#cf3c38' : '#d13b46')
      line(0, 0.391, 1, 0.391, chalk, 1.08)
      inset(b, day, 'spruce', 0.39, 0.53, 0.61, 0.966)
      line(0.5, 0.557, 0.5, 0.955, lamp, 1.08)
      return true
    }
    case 'ohioColumns': {
      bays(b, day, 'slate', w, 7, 5.5, 0.05, 0.21)
      ribs(b, day, Math.max(2, Math.round(4.7 * w)), day ? '#d8cebd' : '#9ca0ac', 0.34)
      rect(0, 0, 1, 0.08, chalk)
      line(0, 0.085, 1, 0.085, ink, 1.2)
      return true
    }
    case 'ohioHip': {
      rect(0, 0, 1, 1, day ? '#627d81d9' : '#364858d7')
      ribs(b, day, 6, day ? '#7b9e98' : '#446878', 0.064)
      line(0.01, 0, 0.01, 1, lamp, 1.3)
      line(0.99, 0, 0.99, 1, lamp, 1.3)
      return true
    }
    case 'louisianaGlazing': {
      bays(b, day, 'glacier', w, 11, 5.3, 0.042, 0.15)
      for (const v of [0.18, 0.54, 0.82]) {
        rect(0, v - 0.014, 1, v + 0.013, day ? '#60869e' : '#3287a3')
        line(0, v - 0.016, 1, v - 0.016, metal, 1.15)
      }
      return true
    }
    case 'santaClaraWings': {
      bays(b, day, 'spruce', w, 7, 3.8, 0.06, 0.22)
      ribs(b, day, Math.max(2, Math.round(w * 2.5)), day ? '#cac5b3' : '#a89982', 0.16, 0.03, 0.965)
      for (let i = 0; i < 3; i++)
        rect(0.043, 0.053 + i * 0.29, 0.104, 0.18 + i * 0.29, day ? '#c8724c' : '#ee9760')
      return true
    }
    case 'santaClaraCourt': {
      portals(b, day, 'spruce', Math.max(2, Math.round(w * 2.3)))
      cross(b, 3, 1, chalk, false, 1.9)
      return true
    }
    case 'peeblesRig': {
      inset(b, day, 'slate', 0.16, 0.055, 0.84, 0.96)
      cross(b, 1, 6, day ? '#cdd8de' : '#9cb4be', true, 1.6)
      for (let i = 1; i <= 5; i++) line(0, i / 6, 1, i / 6, lamp, 1)
      return true
    }
    case 'peeblesDeck': {
      rect(0.01, 0.09, 0.99, 0.951, day ? '#515e71' : '#27374f')
      for (let j = 0; j < 6; j++)
        inset(b, day, 'slate', 0.046 + j * 0.155, 0.29, 0.163 + j * 0.155, 0.813)
      line(0, 0.117, 1, 0.117, day ? '#edaf5c' : '#ffc26a', 1.65)
      for (let j = 0; j < 6; j++) rect(0.048 + 0.155 * j, 0.895, 0.082 + 0.155 * j, 0.962, lamp)
      return true
    }
    case 'rahwayLab': {
      bays(b, day, 'lagoon', w, h > 2 ? 6 : 3, 3.1, 0.1, 0.28)
      rect(0.08, 0, 0.165, 1, day ? '#91ad9b' : '#2e8684')
      ribs(b, day, 2, metal, 0.075)
      return true
    }
    case 'atlantaDepot': {
      rect(0, 0, 1, 1, day ? '#a3a7a2' : '#415068')
      ribs(b, day, Math.max(4, Math.round(w * 5)), day ? '#c5c8bd' : '#576777', 0.17)
      rect(0, 0.115, 1, 0.22, day ? '#da7135' : '#e37541')
      line(0, 0.22, 1, 0.22, lamp, 1.5)
      inset(b, day, 'slate', 0.13, 0.62, 0.87, 0.945)
      for (let i = 1; i < 4; i++) line(0.13, 0.62 + 0.08 * i, 0.87, 0.62 + 0.08 * i, metal, 1)
      return true
    }
    case 'atlantaPorch': {
      rect(0, 0, 1, 1, day ? '#ef7726' : '#c55c35')
      portals(b, day, 'slate', w > 0.4 ? 2 : 1)
      line(0.03, 0.095, 0.97, 0.095, lamp, 1.7)
      return true
    }
    case 'bryantFold': {
      bays(b, day, 'glacier', w, h > 1.5 ? 6 : 4, 5.3, 0.04, 0.13)
      fill(day ? '#e4f8ff41' : '#68c7ff23', at(0, 0), at(0.86, 0), at(0.34, 1), at(0, 1))
      line(0.86, 0, 0.34, 1, day ? '#f7f5e9' : '#9adcf6', 2.45)
      line(0.84, 0, 0.32, 1, ink, 0.92)
      line(0.97, 0, 0.97, 1, metal, 1.6)
      return true
    }
    case 'bryantHall': {
      bays(b, day, 'slate', w, 1, 5.7, 0.025, 0.08)
      cross(b, Math.max(2, Math.round(w * 2)), 1, chalk, false, 1.9)
      line(0, 0.92, 1, 0.92, lamp, 1.8)
      return true
    }
    case 'edenCore': {
      bays(b, day, 'spruce', w, 15, 4.4, 0.06, 0.19)
      rect(0.062, 0, 0.13, 1, day ? '#e4d6b9' : '#8299a4')
      for (const v of [0.335, 0.668]) line(0.07, v, 0.976, v, lamp, 2.1)
      return true
    }
    case 'edenWings': {
      bays(b, day, 'olive', w, 6, 5, 0.075, 0.3)
      rect(0.84, 0, 0.98, 1, day ? '#c7b79e' : '#707b89')
      ribs(b, day, 2, metal, 0.042)
      line(0, 0.831, 1, 0.831, lamp, 1.45)
      return true
    }
    case 'neuchatelCourt': {
      bays(b, day, 'olive', w, 6, 4.8, 0.04, 0.12)
      ribs(b, day, Math.max(2, Math.round(w * 4.3)), day ? '#bd9271' : '#ab7659', 0.19)
      rect(0, 0.915, 1, 1, ink + '87')
      return true
    }
    case 'cambridgeAtrium': {
      bays(b, day, 'lagoon', w, 4, 4.4, 0.036, 0.135)
      cross(b, Math.max(1, Math.round(2.8 * w)), 2, day ? '#f6f2dd' : '#a9dae1', false, 2.3)
      rect(0, 0.89, 1, 0.98, day ? '#c8c9b0' : '#618ca0')
      line(0, 0.9, 1, 0.9, lamp, 1.25)
      return true
    }
    case 'cambridgeSaw': {
      rect(0.06, 0.12, 0.94, 0.87, day ? '#98caca' : '#335f7c')
      for (let i = 1; i < 4; i++) line(i / 4, 0.1, i / 4, 0.89, metal, 1.06)
      line(0.04, 0.14, 0.96, 0.14, lamp, 1.55)
      line(0.03, 0.86, 0.97, 0.86, ink, 1.15)
      return true
    }
    case 'cambridgeAccess': {
      rect(0, 0.09, 1, 0.977, day ? '#7d9390' : '#3f636d')
      portals(b, day, 'lagoon', Math.max(1, Math.round(w * 3.3)))
      line(0.04, 0.094, 0.97, 0.094, lamp, 1.28)
      line(0.04, 0.821, 0.96, 0.821, metal, 1.3)
      return true
    }
    case 'noyceGlass': {
      bays(b, day, 'cobalt', w, h > 2.8 ? 8 : 5, 4.7, 0.035, 0.071)
      for (const u of [0.12, 0.81]) {
        line(u, 0, u, 1, day ? '#acc9e5' : '#448ee5', 2.1)
        line(u + 0.028, 0, u + 0.028, 1, ink, 1.15)
      }
      rect(0, 0.04, 1, 0.06, day ? '#bbd3d7' : '#87d9f6')
      return true
    }
    case 'noyceDie': {
      rect(0.09, 0.11, 0.91, 0.88, day ? '#114a83' : '#144283')
      for (let n = 0; n < 4; n++) {
        const x = 0.2 + n * 0.2
        line(x, 0.05, x, 0.93, metal, 1.2)
        line(0.07, x, 0.93, x, metal, 1.2)
      }
      rect(0.35, 0.34, 0.65, 0.66, day ? '#c0d6e4' : '#89f4fa')
      line(0.18, 0.95, 0.82, 0.95, lamp, 1.3)
      return true
    }
    case 'hartfordWing': {
      bays(b, day, 'slate', w, 5, 3.7, 0.057, 0.33)
      beams(b, 5, day ? '#a3adb0a8' : '#647f92b2', 0.092)
      for (const x of [0.14, 0.82]) rect(x, 0.07, x + 0.03, 0.94, metal)
      return true
    }
    case 'hartfordAwning': {
      inset(b, day, 'glacier', 0.02, 0.065, 0.98, 0.945)
      cross(b, 5, 1, metal, false, 1.65)
      line(0.02, 0.925, 0.98, 0.925, lamp, 1.65)
      return true
    }
    case 'thamesStone': {
      bays(b, day, 'spruce', w, 12, 3.6, 0.185, 0.35)
      ribs(b, day, Math.max(2, Math.round(w * 3.6)), day ? '#e5d8b7' : '#85949b', 0.155)
      rect(0, 0, 1, 0.056, chalk)
      line(0, 0.057, 1, 0.057, ink, 1.25)
      return true
    }
    case 'thamesArcade': {
      portals(b, day, 'spruce', Math.max(2, Math.round(w * 3.3)))
      rect(0, 0.025, 1, 0.09, day ? '#e4d5b2' : '#7c888e')
      line(0, 0.105, 1, 0.105, lamp, 1.14)
      return true
    }
    case 'yorktownCurve': {
      bays(b, day, 'spruce', w, 3, 5.2, 0.055, 0.147)
      for (const v of [0.324, 0.657]) {
        rect(0, v, 1, v + 0.037, day ? '#d7d8c8' : '#8ba5af')
        line(0, v + 0.037, 1, v + 0.037, ink, 1.3)
      }
      line(0.26, 0, 0.26, 1, day ? '#c7eced' : '#88bfbf', 1.2)
      rect(0.87, 0, 0.98, 1, day ? '#9b9e8a' : '#697579')
      return true
    }
    case 'oaksOffice': {
      bays(b, day, 'olive', w, 5, 5, 0.06, 0.242)
      for (let n = 0; n < 5; n++) {
        const v = (n + 0.79) / 5
        rect(0, v, 1, v + 0.037, day ? '#e1d7c4' : '#9da09d')
        line(0, v, 1, v, chalk, 1.5)
      }
      ribs(b, day, 2, metal, 0.053)
      return true
    }
    case 'broadwayFin': {
      bays(b, day, 'slate', w, 9, 4, 0.047, 0.32)
      ribs(b, day, Math.max(2, Math.round(2.3 * w)), day ? '#b7a998' : '#8198b1', 0.147)
      rect(0.45, 0, 0.55, 1, ink + '6b')
      return true
    }
    case 'broadwayTicker': {
      rect(0, 0.04, 1, 0.96, day ? '#18384e' : '#092338')
      const horizontal = w > h
      for (let i = 0; i < 16; i++) {
        const a = (i + 0.15) / 16,
          z = (i + 0.8) / 16
        const top = 0.23 + ((i * 7) % 5) * 0.07
        const color = (i + 2) % 6 < 3 ? (day ? '#75bbb5' : '#79f7df') : day ? '#d99563' : '#ffb575'
        if (horizontal) rect(a, top, z, 0.73, color)
        else rect(1 - 0.73, a, 1 - top, z, color)
      }
      frame(b, day, 0.04)
      return true
    }
    case 'walthamFrame': {
      bays(b, day, 'glacier', w, 5, 4.35, 0.066, 0.19)
      cross(b, Math.max(1, Math.round(w)), 2, metal, true, 1.35)
      frame(b, day, 0.045)
      return true
    }
    case 'walthamTruss': {
      inset(b, day, 'spruce', 0.04, 0.09, 0.96, 0.91)
      cross(b, 6, 1, chalk, false, 1.85)
      line(0, 0.92, 1, 0.92, day ? '#bc6658' : '#ee7460', 2.15)
      return true
    }
    case 'nagoyaLoom': {
      rect(0, 0, 1, 1, day ? '#994e37' : '#592e35')
      for (let j = 1; j < 9; j++) line(0.01, j / 9, 0.99, j / 9, day ? '#cf8d6b' : '#834548', 0.65)
      portals(b, day, 'bronze', Math.max(1, Math.round(w * 3.5)), true)
      line(0, 0.951, 1, 0.951, chalk, 1.27)
      return true
    }
    case 'nagoyaBelfry': {
      rect(0, 0, 1, 1, day ? '#a65a3f' : '#723c3d')
      ribs(b, day, 2, day ? '#ce8663' : '#89494d', 0.135)
      for (const y of [0.12, 0.41, 0.7]) inset(b, day, 'slate', 0.31, y, 0.69, y + 0.18)
      line(0, 0.05, 1, 0.05, chalk, 1.48)
      return true
    }
    case 'nagoyaGround': {
      rect(0, 0.04, 1, 0.912, day ? '#92452e' : '#62373c')
      for (let j = 1; j <= 5; j++) line(0, j / 6, 1, j / 6, day ? '#bc714b' : '#774c47', 0.91)
      portals(b, day, 'slate', Math.max(3, Math.round(w * 2.6)), true)
      line(0, 0.037, 1, 0.037, lamp, 1.44)
      return true
    }
    case 'torontoGold': {
      bays(b, day, 'honey', w, h > 2.8 ? 11 : 7, 5.7, 0.025, 0.12)
      const gold = day ? '#f8de8a' : '#e7a658'
      for (let i = 0; i < 5; i++) {
        const x = (i + 0.42) / 5
        fill(
          i % 2 === 0 ? '#fff0a84b' : '#9c51233b',
          at(x - 0.06, 0),
          at(x + 0.037, 0),
          at(x + 0.098, 1),
          at(x - 0.03, 1),
        )
        line(x, 0, x + 0.04, 1, gold, 1.24)
      }
      rect(0, 0, 1, 0.045, gold)
      return true
    }
    case 'torontoArcade': {
      portals(b, day, 'bronze', Math.max(1, Math.round(w * 3.15)))
      rect(0.012, 0.038, 0.988, 0.125, day ? '#edc575' : '#c58043')
      line(0, 0.128, 1, 0.128, lamp, 1.54)
      return true
    }
    default:
      return false
  }
}
