import { surfaces, type Piece } from './architecture'
import { glazing } from './companyShapes'
import type { Brush, TowerKey } from './studyFinish'
import { bays, beams, cells, cross, frame, inset, portals, ribs, shades } from './studyCladding'

type Material = ReturnType<typeof import('./studyFinish').studyMaterial>

// Resolve only the already selected site. Never transfer finishes to
// another exchange, currency or an alternate business model.
export function cnMaterial(t: TowerKey, p: Piece, skin: number) {
  if (t.kind !== 'stock' || p.mount !== 'body') return
  const [, , , w, h] = p.pos
  switch (t.id) {
    case 'SSE:stock:600028.SH:CNY':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.ribbon) return 'chaoyangTower'
      if (!p.round && skin === surfaces.lobby) return 'chaoyangHall'
      return
    case 'SSE:stock:601728.SH:CNY':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.lattice) return 'beijingDispatch'
      if (!p.round && skin === glazing.ribbon) return 'beijingRelays'
      return
    case 'SSE:stock:688256.SH:CNY':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.lattice) return 'zhizhenWindows'
      if (!p.round && skin === glazing.ribbon) return 'zhizhenStrip'
      return
    case 'SZSE:stock:300308.SZ:CNY':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.ribbon) return 'suzhouOptics'
      if (!p.round && skin === glazing.lattice) return 'suzhouFibre'
      return
    case 'SSE:stock:601998.SH:CNY':
      if (!p.round && skin === glazing.lattice) return 'qianjiangFold'
      if (!p.round && skin === surfaces.atrium) return 'qianjiangGate'
      return
    case 'SSE:stock:603259.SH:CNY':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.ribbon) return 'middletownLabs'
      if (!p.round && skin === glazing.lattice) return 'middletownPress'
      return
    case 'SSE:stock:688041.SH:CNY':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.ribbon) return 'zhongguancunCore'
      if (!p.round && skin === surfaces.atrium) return 'zhongguancunLobby'
      return
    case 'SSE:stock:688235.SH:CNY':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.ribbon) return 'hopewellTrees'
      if (!p.round && skin === surfaces.solar) return 'hopewellArray'
      return
    case 'SSE:stock:601166.SH:CNY':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.ribbon) return 'minRiverOffice'
      if (!p.round && skin === surfaces.lobby) return 'minRiverBank'
      return
    case 'SZSE:stock:002371.SZ:CNY':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.ribbon) return 'yizhuangHall'
      if (!p.round && skin === surfaces.atrium && p.profile) return 'yizhuangLights'
      return
    case 'SSE:stock:600030.SH:CNY':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.ribbon && p.profile) return 'shenzhenOffice'
      if (!p.round && skin === glazing.lattice) return 'shenzhenHotel'
      return
    case 'SSE:stock:688347.SH:CNY':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.ribbon) return 'jinqiaoRoof'
      if (!p.round && skin === glazing.lattice) return 'jinqiaoWafer'
      return
    case 'SZSE:stock:002475.SZ:CNY':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.ribbon) return 'kunshanWorks'
      if (!p.round && skin === surfaces.atrium) return 'kunshanFoyer'
      return
    case 'SSE:stock:600000.SH:CNY':
      if (!p.round && skin === 0) return 'bundStone'
      if (p.round && skin === 1) return 'bundRotunda'
      if (p.round && skin === surfaces.vault) return 'bundCopper'
      return
    case 'SZSE:stock:002415.SZ:CNY':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.ribbon) return 'hangzhouLabs'
      if (!p.round && skin === surfaces.atrium) return 'hangzhouLink'
      return
    case 'SSE:stock:600276.SH:CNY':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.lattice) return 'pudongFins'
      if (!p.round && skin === surfaces.atrium) return 'pudongLobby'
      return
    case 'SSE:stock:601319.SH:CNY':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.ribbon) return 'jianguomenGlass'
      if (!p.round && skin === surfaces.atrium) return 'jianguomenHall'
      return
    case 'SSE:stock:688836.SH:CNY':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.lattice) return 'valleyStudio'
      if (!p.round && skin === surfaces.atrium) return 'valleyShowroom'
      return
    case 'SSE:stock:601601.SH:CNY':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.ribbon) return 'xintiandiTop'
      if (!p.round && skin === 2) return 'xintiandiWing'
      return
    case 'SZSE:stock:000858.SZ:CNY':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.ribbon) return 'yibinOffice'
      if (p.round && skin === glazing.lattice) return 'yibinDrums'
      return
    case 'SZSE:stock:300059.SZ:CNY':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.ribbon) return 'shanghaiCourt'
      if (!p.round && skin === surfaces.atrium) return 'shanghaiShops'
      return
    case 'SSE:stock:601225.SH:CNY':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.lattice) return 'xianResearch'
      if (!p.round && skin === glazing.ribbon) return 'xianBench'
      return
    case 'SZSE:stock:300502.SZ:CNY':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.ribbon) return 'chengduOptic'
      if (!p.round && skin === surfaces.atrium) return 'chengduLink'
      return
    case 'SSE:stock:688820.SH:CNY':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.lattice) return 'jiangyinCore'
      if (!p.round && skin === surfaces.solar) return 'jiangyinService'
      return
    case 'SSE:stock:600150.SH:CNY':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.ribbon) return 'jiangnanYard'
      if (!p.round && skin === surfaces.enamel && p.profile) return 'jiangnanGantry'
      return
    case 'SSE:stock:603993.SH:CNY':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.ribbon) return 'luanchuanCab'
      if (!p.round && skin === surfaces.solar) return 'luanchuanCabTop'
      if (!p.round && skin === surfaces.solid && w > 1.09 && h > 0.21) return 'luanchuanShelf'
      return
    case 'SSE:stock:601211.SH:CNY':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.ribbon) return 'bohuaSteps'
      if (!p.round && skin === surfaces.atrium) return 'bohuaSky'
      return
    case 'SSE:stock:601919.SH:CNY':
      if (!t.siteStudy) return
      if (!p.round && skin === glazing.lattice) return 'hongkouBow'
      if (!p.round && skin === glazing.ribbon) return 'hongkouDeck'
      return
  }
}

export function cnCurve(b: Brush, m: Material, day: boolean, i: number) {
  const { rect, line } = b
  const { metal, ink, chalk, lamp } = shades('slate', day)
  switch (m) {
    case 'bundRotunda': {
      rect(0, 0, 1, 1, day ? '#bcb6a2' : '#887867')
      inset(b, day, 'bronze', 0.17, 0.22, 0.83, 0.86)
      line(0, 0.12, 1, 0.12, i % 2 === 0 ? lamp : chalk, 1.35)
      line(0.02, 0.04, 0.02, 0.98, metal, 1.42)
      return true
    }
    case 'bundCopper': {
      rect(0, 0.03, 1, 0.99, day ? '#52837c' : '#304f55')
      line(0.03, 0, 0.03, 1, i % 2 === 0 ? chalk : metal, 1.35)
      line(0, 0.46, 1, 0.46, ink, 1.12)
      line(0, 0.5, 1, 0.5, day ? '#81b4a3' : '#63908c', 1.37)
      line(0, 0.89, 1, 0.89, lamp, 0.84)
      return true
    }
    case 'yibinDrums': {
      rect(0, 0.01, 1, 0.99, day ? '#2d5887d2' : '#224473de')
      for (let j = 0; j < 8; j++) {
        const y = j / 8
        line(0, y, 1, y, metal, 1.12)
        rect(0.02, y + 0.024, 0.95, y + 0.046, i % 4 === 1 ? lamp : day ? '#88bfd8' : '#5488aa')
      }
      line(0.05, 0.02, 0.05, 0.98, ink, 0.78)
      return true
    }
    default:
      return false
  }
}

export function cnRoof(b: Brush, m: Material, day: boolean) {
  const { rect, line } = b
  const { metal, ink, lamp } = shades('slate', day)
  switch (m) {
    case 'hopewellArray': {
      cells(b, day, 3, 3)
      rect(0.31, 0, 0.36, 1, metal)
      rect(0, 0.64, 1, 0.69, day ? '#abc2ab' : '#598984')
      line(0, 0.68, 1, 0.68, lamp, 0.92)
      return true
    }
    case 'jiangyinService': {
      cells(b, day, 3, 3, true)
      for (const y of [0.265, 0.608]) {
        rect(0.025, y, 0.975, y + 0.084, metal)
        line(0.05, y + 0.081, 0.95, y + 0.081, ink, 1.25)
      }
      return true
    }
    case 'luanchuanCabTop': {
      cells(b, day, 2, 2)
      for (let j = 0; j < 6; j++) {
        const u = 0.06 + j * 0.145
        line(u, 0.86, u + 0.08, 0.96, j % 2 === 0 ? lamp : ink, 1.6)
      }
      return true
    }
    default:
      return false
  }
}

export function cnWall(b: Brush, m: Material, day: boolean, w: number, h: number) {
  const { rect, line, at, fill } = b
  const { metal, ink, chalk, lamp } = shades('slate', day)
  switch (m) {
    case 'chaoyangTower': {
      bays(b, day, 'slate', w, 10, 4, 0.081, 0.22)
      ribs(b, day, Math.max(2, Math.round(w * 2.5)), day ? '#d6c6aa' : '#717f91', 0.165)
      for (const v of [0.21, 0.78]) line(0, v, 1, v, lamp, 1.5)
      return true
    }
    case 'chaoyangHall': {
      bays(b, day, 'bronze', w, 3, 2.2, 0.1, 0.16)
      for (let j = 1; j <= 3; j++) rect(0, j / 3 - 0.07, 1, j / 3, chalk)
      line(0.42, 0, 0.42, 1, ink, 1.35)
      return true
    }
    case 'beijingDispatch': {
      bays(b, day, 'cobalt', w, 8, 5, 0.05, 0.19)
      frame(b, day, 0.038)
      for (const x of [0.18, 0.82]) line(x, 0, x, 1, day ? '#a4bfdb' : '#85d7f6', 1.8)
      return true
    }
    case 'beijingRelays': {
      bays(b, day, 'glacier', w, 5, 2.95, 0.14, 0.31)
      for (const v of [0.31, 0.72]) {
        rect(0.01, v, 0.99, v + 0.08, ink)
        for (let i = 1; i < 9; i++) line(i / 9, v, i / 9, v + 0.08, metal, 1)
      }
      return true
    }
    case 'zhizhenWindows': {
      bays(b, day, 'slate', w, 9, 5, 0.067, 0.25)
      ribs(b, day, 3, day ? '#d5d4ce' : '#8da4b0', 0.091)
      line(0.08, 0.035, 0.93, 0.035, lamp, 1.7)
      return true
    }
    case 'zhizhenStrip': {
      bays(b, day, 'cobalt', w, 1, 5.7, 0.092, 0.17)
      rect(0.01, 0.16, 0.99, 0.26, day ? '#97d8f8' : '#66f5ff')
      line(0, 0.81, 1, 0.81, day ? '#8bc5e6' : '#91cfff', 1.6)
      return true
    }
    case 'suzhouOptics': {
      bays(b, day, 'glacier', w, 6, 5, 0.056, 0.31)
      for (const v of [0.21, 0.47, 0.713]) {
        line(0.04, v, 0.61, v, metal, 1.1)
        line(0.61, v, 0.78, v - 0.096, day ? '#7fd9cb' : '#68f9f0', 1.45)
        line(0.78, v - 0.096, 0.96, v - 0.096, metal, 1.1)
      }
      return true
    }
    case 'suzhouFibre': {
      bays(b, day, 'lagoon', w, 4, 4.2, 0.08, 0.18)
      ribs(b, day, 4, metal, 0.15)
      rect(0.03, 0.81, 0.96, 0.86, day ? '#6baea2' : '#6bddcc')
      return true
    }
    case 'qianjiangFold': {
      bays(b, day, 'glacier', w, 9, 4.3, 0.054, 0.14)
      for (let j = 1; j < 5; j++) {
        line(j / 5, 0, 0, j / 5, day ? '#e5f4ed' : '#a6def5', 1.3)
        line(j / 5, 1, 1, j / 5, day ? '#426883' : '#6084ae', 1.5)
      }
      line(0, 1, 1, 0, chalk, 2.35)
      return true
    }
    case 'qianjiangGate': {
      inset(b, day, 'lagoon', 0.05, 0.04, 0.95, 0.96)
      line(0.08, 0.95, 0.5, 0.05, chalk, 2.45)
      line(0.92, 0.95, 0.5, 0.05, chalk, 2.45)
      line(0.5, 0.04, 0.5, 0.98, lamp, 1.1)
      return true
    }
    case 'middletownLabs': {
      bays(b, day, 'lagoon', w, 5, 4.7, 0.063, 0.28)
      for (const y of [0.16, 0.39, 0.77]) {
        rect(0.02, y, 0.73, y + 0.032, metal)
        line(0.76, y, 0.96, y, day ? '#267b83' : '#68cabb', 2.3)
      }
      return true
    }
    case 'middletownPress': {
      bays(b, day, 'slate', w, 3, 2.4, 0.16, 0.32)
      ribs(b, day, Math.max(2, Math.round(w * 3)), chalk, 0.21)
      rect(0, 0.04, 1, 0.12, day ? '#599895' : '#448c92')
      return true
    }
    case 'zhongguancunCore': {
      bays(b, day, 'cobalt', w, 2, 5, 0.05, 0.13)
      frame(b, day, 0.063)
      for (let j = 0; j < 4; j++) line(0.14 + j * 0.22, 0.12, 0.14 + j * 0.22, 0.27, lamp, 1.35)
      return true
    }
    case 'zhongguancunLobby': {
      bays(b, day, 'glacier', w, 5, 3.25, 0.09, 0.21)
      ribs(b, day, 2, chalk, 0.16)
      rect(0.02, 0.84, 0.98, 0.89, day ? '#26597b' : '#4688b6')
      return true
    }
    case 'hopewellTrees': {
      bays(b, day, 'olive', w, 4, 4.3, 0.04, 0.24)
      ribs(b, day, Math.max(3, Math.round(w * 3.1)), day ? '#b89a77' : '#8e896f', 0.13, 0.08, 0.96)
      rect(0, 0.041, 1, 0.098, chalk)
      line(0, 0.1, 1, 0.1, ink, 1.3)
      return true
    }
    case 'minRiverOffice': {
      bays(b, day, 'lagoon', w, 12, 3.8, 0.065, 0.22)
      for (let i = 1; i < 4; i++) {
        const y = i * 0.25
        rect(0, y - 0.022, 1, y + 0.004, metal)
        line(0, y, 1, y, lamp, 1.35)
      }
      line(0.92, 0.025, 0.92, 0.975, chalk, 1.9)
      return true
    }
    case 'minRiverBank': {
      rect(0, 0.01, 1, 0.99, day ? '#d3cfb8' : '#596979')
      portals(b, day, 'lagoon', Math.max(1, Math.round(w * 3.65)))
      line(0.08, 0.11, 0.92, 0.11, lamp, 1.61)
      return true
    }
    case 'yizhuangHall': {
      bays(b, day, 'spruce', w, 4, 3, 0.19, 0.26)
      rect(0, 0.071, 1, 0.135, day ? '#536579' : '#445990')
      ribs(b, day, Math.max(3, Math.round(w * 3)), chalk, 0.098, 0.15, 0.98)
      return true
    }
    case 'yizhuangLights': {
      inset(b, day, 'glacier', 0.045, 0.08, 0.955, 0.92)
      cross(b, 4, 1, metal, false, 1.65)
      line(0.07, 0.82, 0.93, 0.82, lamp, 1.3)
      return true
    }
    case 'shenzhenOffice': {
      bays(b, day, 'glacier', w, 13, 5, 0.039, 0.184)
      line(0.09, 0.04, 0.21, 0.97, chalk, 2.24)
      line(0.91, 0.04, 0.79, 0.97, chalk, 2.24)
      for (const v of [0.305, 0.695]) rect(0, v - 0.015, 1, v + 0.012, metal)
      return true
    }
    case 'shenzhenHotel': {
      bays(b, day, 'bronze', w, 8, 3.7, 0.106, 0.29)
      ribs(b, day, Math.max(2, Math.round(w * 3.7)), day ? '#cfb49a' : '#977f75', 0.2, 0.07, 0.94)
      line(0.02, 0.94, 0.98, 0.94, lamp, 1.4)
      return true
    }
    case 'jinqiaoRoof': {
      inset(b, day, 'glacier', 0.02, 0.05, 0.98, 0.94)
      ribs(b, day, Math.max(2, Math.round(w * 5.45)), metal, 0.18)
      line(0, 0.53, 1, 0.53, chalk, 1.64)
      return true
    }
    case 'jinqiaoWafer': {
      bays(b, day, 'violet', w, 3, 4.2, 0.067, 0.39)
      for (const v of [0.07, 0.69]) {
        rect(0, v, 1, v + 0.082, metal)
        line(0.04, v + 0.084, 0.96, v + 0.084, ink, 1.48)
      }
      return true
    }
    case 'kunshanWorks': {
      bays(b, day, 'slate', w, 4, 4.6, 0.064, 0.29)
      rect(0, 0.22, 1, 0.29, day ? '#bec4c5' : '#627f9a')
      ribs(b, day, 3, day ? '#9aaeb6' : '#547381', 0.084)
      line(0.035, 0.9, 0.96, 0.9, day ? '#7bc9d3' : '#77f4ff', 1.85)
      return true
    }
    case 'kunshanFoyer': {
      portals(b, day, 'glacier', Math.max(1, Math.round(w * 3)), true)
      line(0, 0.043, 1, 0.043, lamp, 1.7)
      line(0, 0.97, 1, 0.97, ink, 1.3)
      return true
    }
    case 'bundStone': {
      rect(0, 0, 1, 1, day ? '#cdbda3' : '#9a8879')
      for (let i = 1; i < 9; i++) line(0, i / 9, 1, i / 9, day ? '#af9980' : '#715e55', 0.98)
      portals(b, day, 'slate', Math.max(2, Math.round(w * 3.5)), true)
      rect(0, 0.935, 1, 1, chalk)
      line(0, 0.92, 1, 0.92, ink, 1.38)
      return true
    }
    case 'hangzhouLabs': {
      bays(b, day, 'slate', w, 8, 4.5, 0.043, 0.22)
      ribs(b, day, Math.max(2, Math.round(w * 1.9)), metal, 0.076)
      line(0.04, 0.105, 0.96, 0.105, lamp, 1.38)
      rect(0, 0.887, 1, 0.919, day ? '#c9644e' : '#cc7358')
      return true
    }
    case 'hangzhouLink': {
      inset(b, day, 'glacier', 0.015, 0.13, 0.985, 0.87)
      cross(b, Math.max(2, Math.round(w * 3)), 1, lamp, false, 1.45)
      line(0, 0.88, 1, 0.88, metal, 1.7)
      return true
    }
    case 'pudongFins': {
      bays(b, day, 'spruce', w, 7, 3, 0.048, 0.22)
      const n = Math.max(3, Math.round(w * 4.5))
      for (let j = 0; j < n; j++) {
        const u = (j + 0.5) / n
        const y = (1 + Math.sin(j * 1.63)) * 0.078 + 0.026
        rect(u - 0.084 / n, y, u + 0.084 / n, 0.818 + y * 0.82, metal)
        line(u - 0.083 / n, y, u - 0.083 / n, 0.818 + y * 0.82, chalk, 1.2)
      }
      return true
    }
    case 'pudongLobby': {
      bays(b, day, 'glacier', w, 2, 4.4, 0.04, 0.105)
      for (let i = 1; i <= 3; i++) line(i / 4, 0.09, i / 4, 0.93, lamp, 1.54)
      rect(0, 0.87, 1, 0.91, ink + 'ae')
      return true
    }
    case 'jianguomenGlass': {
      bays(b, day, 'cobalt', w, 11, 5.2, 0.067, 0.21)
      ribs(b, day, 2, day ? '#adb7b3' : '#6e95a8', 0.105)
      rect(0.017, 0.036, 0.983, 0.074, metal)
      line(0, 0.08, 1, 0.08, lamp, 1.2)
      return true
    }
    case 'jianguomenHall': {
      bays(b, day, 'spruce', w, 2, 2.7, 0.11, 0.135)
      cross(b, 2, 1, day ? '#e7e2cc' : '#afc1bf', false, 1.93)
      frame(b, day, 0.058)
      return true
    }
    case 'valleyStudio': {
      bays(b, day, 'violet', w, 6, 4.7, 0.069, 0.205)
      for (let i = 0; i < 4; i++) {
        const x = 0.09 + 0.22 * i
        rect(x, 0.075, x + 0.045, 0.86, metal + 'ce')
        line(x, 0.86, x + 0.092, 0.91, lamp, 1.9)
      }
      return true
    }
    case 'valleyShowroom': {
      inset(b, day, 'cobalt', 0.03, 0.06, 0.97, 0.93)
      for (let j = 0; j < 4; j++) line(0.07 + 0.24 * j, 0.08, 0.15 + 0.24 * j, 0.92, chalk, 1.4)
      rect(0.03, 0.81, 0.97, 0.895, day ? '#76c6c7' : '#7de1fc')
      return true
    }
    case 'xintiandiTop': {
      bays(b, day, 'lagoon', w, 10, 5.5, 0.046, 0.19)
      for (const x of [0.17, 0.44, 0.81]) {
        line(x, 0.03, x, 0.96, metal, 1.4)
        line(x + 0.013, 0.03, x + 0.013, 0.96, ink, 0.9)
      }
      rect(0, 0.461, 1, 0.5, chalk + 'b0')
      return true
    }
    case 'xintiandiWing': {
      bays(b, day, 'slate', w, 5, 3.05, 0.18, 0.26)
      ribs(b, day, 3, day ? '#d9cbb7' : '#8b8e9c', 0.2)
      line(0.027, 0.034, 0.971, 0.034, lamp, 1.85)
      return true
    }
    case 'yibinOffice': {
      bays(b, day, 'cobalt', w, 9, 4.2, 0.058, 0.26)
      for (const y of [0.09, 0.52, 0.918]) {
        rect(0.02, y - 0.012, 0.98, y + 0.014, metal)
        line(0.02, y + 0.014, 0.98, y + 0.014, chalk, 1.4)
      }
      rect(0.385, 0.902, 0.615, 0.93, day ? '#b52c2e' : '#f4604e')
      return true
    }
    case 'shanghaiCourt': {
      bays(b, day, 'spruce', w, h > 2.7 ? 8 : 5, 4.9, 0.06, 0.28)
      frame(b, day, 0.041)
      for (const x of [0.14, 0.78]) {
        rect(x, 0.04, x + 0.052, 0.95, day ? '#b89371' : '#af7856')
        line(x, 0.06, x, 0.941, lamp, 1.1)
      }
      return true
    }
    case 'shanghaiShops': {
      portals(b, day, 'bronze', Math.max(2, Math.round(w * 3.55)))
      beams(b, 1, day ? '#bb9767' : '#8e643f', 0.132)
      return true
    }
    case 'xianResearch': {
      bays(b, day, 'slate', w, 8, 4.6, 0.046, 0.27)
      const stone = day ? '#c5b49c' : '#837e72'
      for (let j = 0; j < 4; j++) {
        const x = 0.074 + j * 0.246
        rect(x, 0.05, x + 0.057, 0.64 + j * 0.095, stone)
        line(x, 0.06, x, 0.64 + j * 0.095, chalk, 1.23)
      }
      return true
    }
    case 'xianBench': {
      bays(b, day, 'glacier', w, 3, 2.3, 0.078, 0.28)
      rect(0, 0.05, 1, 0.17, metal)
      line(0.41, 0.05, 0.41, 0.98, ink, 1.6)
      line(0.58, 0.05, 0.58, 0.98, metal, 1.65)
      return true
    }
    case 'chengduOptic': {
      bays(b, day, 'violet', w, 4, 5, 0.09, 0.17)
      for (let k = 0; k < 3; k++) {
        const v = k * 0.25 + 0.18
        line(0.05, v, 0.48, v, metal, 0.9)
        line(0.48, v, 0.66, v - 0.087, lamp, 1.25)
        line(0.66, v - 0.087, 0.943, v - 0.087, metal, 1.3)
        rect(0.902, v - 0.111, 0.959, v - 0.049, day ? '#a1bed5' : '#82eeff')
      }
      return true
    }
    case 'chengduLink': {
      bays(b, day, 'cobalt', w, 1, 3.5, 0.11, 0.15)
      rect(0.02, 0.14, 0.98, 0.23, day ? '#8ed1cf' : '#77f8ff')
      line(0, 0.81, 1, 0.81, metal, 1.73)
      return true
    }
    case 'jiangyinCore': {
      bays(b, day, 'slate', w, 3, 2.1, 0.12, 0.41)
      ribs(
        b,
        day,
        Math.max(3, Math.round(w * 3.5)),
        day ? '#b8c6ca' : '#678390',
        0.292,
        0.055,
        0.957,
      )
      line(0, 0.889, 1, 0.889, lamp, 1.53)
      return true
    }
    case 'jiangnanYard': {
      bays(b, day, 'glacier', w, 3, 3.4, 0.09, 0.31)
      cross(b, 3, 2, day ? '#d09a60' : '#be8050', false, 1.75)
      rect(0.04, 0.81, 0.96, 0.87, day ? '#9e5c38' : '#c8774a')
      return true
    }
    case 'jiangnanGantry': {
      rect(0, 0, 1, 1, day ? '#bd573a' : '#a85747')
      cross(b, Math.max(1, Math.round(w * 3.5)), 1, day ? '#efac70' : '#f6be7b', true, 1.28)
      line(0, 0.035, 1, 0.035, lamp, 1.54)
      line(0, 0.96, 1, 0.96, ink, 1.78)
      return true
    }
    case 'luanchuanCab': {
      bays(b, day, 'bronze', w, 2, 3.7, 0.092, 0.19)
      rect(0.015, 0.79, 0.985, 0.93, day ? '#d8993c' : '#bb8036')
      frame(b, day, 0.07)
      return true
    }
    case 'luanchuanShelf': {
      rect(0, 0.01, 1, 0.988, day ? '#8b715cc4' : '#514343d1')
      for (let j = 0; j < 4; j++) {
        const v = 0.151 + j * 0.212
        line(0.02, v, 0.27, v - 0.071, day ? '#d9b280' : '#8b6e61', 1.63)
        line(0.27, v - 0.071, 0.79, v + 0.062, day ? '#c89971' : '#847368', 1.53)
        line(0.79, v + 0.062, 0.979, v - 0.011, day ? '#694838' : '#ad805c', 1.26)
      }
      line(0.034, 0.808, 0.85, 0.12, day ? '#ede0bc' : '#dcb67f', 2.6)
      for (let j = 0; j < 4; j++) {
        const v = 0.791 - j * 0.174
        rect(0.045 + j * 0.203, v - 0.049, 0.082 + j * 0.203, v + 0.022, j % 2 ? lamp : ink)
      }
      return true
    }
    case 'bohuaSteps': {
      bays(b, day, 'glacier', w, h > 1.5 ? 9 : 6, 5, 0.039, 0.16)
      ribs(b, day, Math.max(2, Math.round(w * 3)), metal, 0.097)
      line(0, 0.93, 1, 0.93, day ? '#f3e6d4' : '#ffd9a4', 1.65)
      return true
    }
    case 'bohuaSky': {
      bays(b, day, 'bronze', w, 2, 4.5, 0.055, 0.12)
      for (let j = 0; j < 5; j++) {
        const u = j * 0.158 + 0.085
        rect(u, 0.755 - j * 0.13, u + 0.153, 0.82 - j * 0.13, lamp)
      }
      line(0.08, 0.06, 0.93, 0.06, metal, 1.1)
      return true
    }
    case 'hongkouBow': {
      bays(b, day, 'glacier', w, 8, 3.9, 0.043, 0.135)
      fill(
        day ? '#5f98b18c' : '#4585a276',
        at(0.11, 0.09),
        at(0.43, 0.23),
        at(0.66, 0.88),
        at(0.52, 0.92),
      )
      line(0.14, 0.018, 0.61, 0.98, chalk, 1.95)
      line(0.78, 0.012, 0.85, 0.982, lamp, 1.45)
      return true
    }
    case 'hongkouDeck': {
      bays(b, day, 'spruce', w, 2, 6.4, 0.12, 0.29)
      rect(0, 0, 1, 0.134, chalk)
      for (let j = 1; j < 8; j++) line(j / 8, 0.81, j / 8, 0.96, metal, 0.95)
      line(0, 0.905, 1, 0.905, metal, 1.72)
      return true
    }
    default:
      return false
  }
}
