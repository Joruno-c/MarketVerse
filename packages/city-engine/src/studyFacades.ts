import { surfaces, type Piece } from './architecture'
import { glazing } from './companyShapes'
import { curtainMaterial, curtainWall } from './studyCurtain'
import { factoryMaterial, factoryWall, factoryRoof } from './studyFactory'
import { civicMaterial, civicWall } from './studyCivic'
import { campusMaterial, campusWall } from './studyCampuses'
import { usMaterial, usCurve, usRoof, usWall } from './studyUS'
import { cnMaterial, cnCurve, cnRoof, cnWall } from './studyCN'
import { hkMaterial, hkCurve, hkRoof, hkWall } from './studyHK'
import type { Brush, TowerKey } from './studyFinish'

// These are details on the existing parts of each real-site model. Do not
// paint the same symbol's alternate street design, planters or flagpoles.
export function facadeMaterial(t: TowerKey, p: Piece, skin: number) {
  if (t.kind !== 'stock') return
  const detail = usMaterial(t, p, skin) ?? cnMaterial(t, p, skin) ?? hkMaterial(t, p, skin)
  if (detail) return detail
  const civic = civicMaterial(t, p, skin)
  if (civic) return civic
  if (p.round) return
  const [, , , w, h, d] = p.pos
  if (t.id === 'HKEX:stock:3988.HK:HKD' || t.id === 'HKEX:stock:2388.HK:HKD') {
    if (skin === glazing.lattice) return 'bankPrism'
    if (skin === surfaces.solid && Math.min(w, d) > 1.8) return 'bankBase'
    return
  }
  const curtain = curtainMaterial(t, p, skin)
  if (curtain) return curtain
  const factory = factoryMaterial(t, p, skin)
  if (factory) return factory
  const campus = campusMaterial(t, p, skin)
  if (campus) return campus
  if (!t.siteStudy) return
  switch (t.id) {
    case 'NASDAQ:stock:TSLA:USD':
      if (skin === surfaces.solar) return 'nevadaArray'
      if (skin === 3) return 'nevadaHall'
      if (skin === surfaces.enamel && Math.min(w, d) > 2) return 'nevadaDock'
      break
    case 'NASDAQ:stock:META:USD':
      if (skin === surfaces.garden && !p.profile && Math.max(w, d) > 0.9) return 'mpkPark'
      if (skin === surfaces.solar) return 'mpkArray'
      if (skin === surfaces.atrium) return 'mpkStairs'
      break
    case 'HKEX:stock:1810.HK:HKD':
      if (skin === surfaces.atrium) return 'miCube'
      if (skin === surfaces.solid && w < 0.14 && d > 1.3 && h > 0.6) return 'miFin'
      if (skin === surfaces.garden && Math.min(w, d) > 2) return 'miBase'
      break
    case 'HKEX:stock:1211.HK:HKD':
    case 'SZSE:stock:002594.SZ:CNY':
      if (skin === glazing.lattice || skin === glazing.ribbon) return 'hexOffice'
      if (skin === surfaces.garden && w > d * 2) return 'hexPark'
      break
    case 'SZSE:stock:300750.SZ:CNY':
      // The narrow paired enamel caps sit above the vent. The slim
      // solid belt below the vent is trim and must not receive photovoltaics.
      if (skin === surfaces.enamel && d > w * 5 && w < 0.35 && p.profile) return 'cellRoof'
      if (skin === surfaces.solid && d > w * 2 && w > 0.35 && h >= 0.12) return 'cellVent'
      if (skin === surfaces.enamel && w > 0.4 && d > w * 2) return 'cellWall'
      break
  }
}
type Material = ReturnType<typeof import('./studyFinish').studyMaterial>

// Draw a handful of panel groups, never one mesh per cell. The two factories
// run long ways down the plot. MPK's wing has the opposite orientation.
export function curvedFacade(m: Material) {
  switch (m) {
    case 'atlantaGlass':
    case 'louisianaWalk':
    case 'peeblesIntake':
    case 'redwoodLakes':
    case 'redwoodRim':
    case 'baselMesh':
    case 'baselGlass':
    case 'baselBase':
    case 'oaksForum':
      return usCurve
    case 'bundRotunda':
    case 'bundCopper':
    case 'yibinDrums':
      return cnCurve
    case 'qiandaoIntake':
      return hkCurve
  }
}

export function facadeRoof(b: Brush, material: Material, day: boolean) {
  if (usRoof(b, material, day) || cnRoof(b, material, day) || hkRoof(b, material, day)) return true
  if (factoryRoof(b, material, day)) return true
  const { rect, line, at, fill } = b
  if (material === 'nevadaArray' || material === 'mpkArray' || material === 'cellRoof') {
    const cells = material === 'cellRoof',
      cross = material === 'mpkArray'
    rect(0, 0, 1, 1, day ? (cells ? '#b2cac6' : '#d2dee1') : '#465a66')
    const panel = (x: number, y: number, x1: number, y1: number, c: string) => {
      if (cross) rect(y, x, y1, x1, c)
      else rect(x, y, x1, y1, c)
    }
    const banks = cross ? 3 : cells ? 1 : 4
    for (let i = 0; i < banks; i++) {
      const x = (i + 0.13) / banks,
        r = (i + 0.97) / banks
      for (let row = 0; row < 3; row++) {
        const v = 0.04 + row * 0.32
        const tint = day ? (cells ? '#166778' : i % 2 ? '#255989' : '#174574') : '#102f58'
        panel(x, v, r, v + 0.277, tint)
        panel(x, v, r, v + 0.042, day ? '#467da4' : '#2e506b')
        for (let j = 1; j < 5; j++) {
          const y = v + j * 0.054
          panel(x, y, r, y + 0.005, day ? '#9fc9d5' : '#457696')
        }
      }
    }
    // Warm lights trace the service walk in the evening.
    if (!day)
      for (const v of [0.335, 0.655]) {
        if (cross) line(v, 0.02, v, 0.98, '#ffc877', 1.7)
        else line(0.02, v, 0.98, v, '#ffc877', 1.7)
      }
    return true
  }
  if (material === 'hexPark') {
    // Keep the walkway continuous around all six clipped sides of the ring.
    rect(0, 0, 1, 1, day ? '#3c7662' : '#183c38')
    rect(0, 0.46, 1, 0.66, day ? '#cdd6bd' : '#5b726c')
    line(0, 0.64, 1, 0.64, day ? '#a9c4b1' : '#caa760', 1.8)
    for (let i = 0; i < 4; i++) {
      const u = 0.032 + i * 0.24
      rect(u, 0.04, u + 0.21, 0.434, day ? '#255951' : '#092d35')
      rect(u + 0.01, 0.05, u + 0.205, 0.341, day ? (i % 2 ? '#75a65d' : '#9ebc64') : '#367955')
      rect(u, 0.72, u + 0.22, 0.97, day ? '#6d9f57' : '#235646')
      rect(u + 0.195, 0.465, u + 0.22, 0.635, day ? '#789483' : '#f7d98f')
    }
    return true
  }
  if (material === 'mpkPark') {
    rect(0, 0, 1, 1, day ? '#668d61' : '#265447')
    rect(0.07, 0.07, 0.93, 0.93, day ? '#8bb467' : '#3e7457')
    // A curved path around the planters, following the roof plane.
    const x = (v: number) => 0.5 + 0.18 * Math.sin(v * Math.PI * 2)
    for (let i = 0; i < 12; i++) {
      const a = i / 12,
        c = (i + 1) / 12
      fill(
        day ? '#e6ce98' : '#e2ae6a',
        at(x(a) - 0.068, a),
        at(x(c) - 0.068, c),
        at(x(c) + 0.068, c),
        at(x(a) + 0.068, a),
      )
    }
    for (const [u, v] of [
      [0.23, 0.21],
      [0.73, 0.73],
      [0.27, 0.37],
      [0.7, 0.54],
      [0.81, 0.87],
    ]) {
      rect(u - 0.1, v - 0.082, u + 0.1, v + 0.082, day ? '#44794f' : '#163e3a')
      rect(u - 0.09, v - 0.081, u + 0.09, v + 0.02, day ? '#568f52' : '#22504b')
      line(u - 0.067, v + 0.08, u + 0.067, v + 0.08, day ? '#b9c681' : '#ffce90', 1.8)
    }
    return true
  }
  return false
}

// Only paint the front-facing quad provided by finishStudy, after its
// silhouette has been clipped against neighbouring building parts.
export function facadeWall(b: Brush, m: Material, day: boolean, wide: number, height: number) {
  const { line, rect, at, fill } = b
  if (m === 'nevadaDock' || m === 'bankBase' || m === 'miBase') {
    const dock = m === 'nevadaDock',
      bank = m === 'bankBase'
    const count = dock ? 6 : bank ? 9 : 7
    const lintel = day ? (dock ? '#bfcdd4' : bank ? '#7c919b' : '#527062') : '#253d52'
    const accent = day
      ? bank
        ? '#bdcec9'
        : dock
          ? '#bf2d40'
          : '#fa802d'
      : bank
        ? '#91d0e8'
        : dock
          ? '#ff756b'
          : '#ffb45c'
    rect(0, 0, 1, 1, day ? (bank ? '#40586a' : dock ? '#a4b4b8' : '#36505d') : '#142336')
    rect(0, 0.015, 1, 0.163, lintel)
    line(0, 0.171, 1, 0.171, accent, 2.1)
    for (let i = 0; i < count; i++) {
      const a = (i + 0.096) / count,
        c = (i + 0.908) / count
      const light = !day && (i % 3 !== 1 || i === Math.floor(count / 2))
      rect(a, 0.235, c, 0.995, day ? '#172e45' : '#0b1826')
      rect(
        a + 0.008,
        0.279,
        c - 0.008,
        0.936,
        day ? (dock ? '#516876' : '#397899') : light ? '#ad7049' : '#193b53',
      )
      if (dock) {
        rect(a + 0.008, 0.286, c - 0.008, 0.443, light ? '#fee2a4' : day ? '#84bed8' : '#176082')
        for (let j = 0; j < 4; j++)
          line(
            a + 0.008,
            0.5 + j * 0.121,
            c - 0.008,
            0.5 + j * 0.121,
            day ? '#a2bbc6' : '#435669',
            1.4,
          )
        for (const x of [a + 0.003, c - 0.003])
          line(x, 0.716, x, 0.997, day ? '#f3b459' : '#f8d08b', 2.25)
      } else {
        line(a, 0.502, c, 0.502, lintel, 2)
        line((a + c) / 2, 0.278, (a + c) / 2, 0.966, day ? '#a7bfc6' : '#314c5c', 1.65)
        rect(a, 0.24, c, 0.291, light ? '#fff3b9' : day ? '#77b1bf' : '#1a5364')
        const x = i / count
        rect(x, 0.16, x + 0.014, 0.999, day ? '#a7b7bf' : '#436375')
        line(x, 0.166, x, 0.998, day ? '#dae4e7' : '#779bac', 1.6)
      }
    }
    line(0, 0.977, 1, 0.977, day ? '#647986' : '#c88c55', 2.1)
    return
  }
  if (m === 'bankPrism') {
    // Reflective planes and the diagonal load paths of the four shafts.
    const count = Math.max(1, Math.min(4, Math.round(height / Math.max(0.1, wide))))
    rect(0, 0, 1, 1, day ? '#327092' : '#112f53')
    for (let i = 0; i < count; i++) {
      const a = i / count,
        c = (i + 1) / count
      const x = i % 2 === 0 ? 0 : 1
      const dark = day ? '#235478' : '#13345a'
      fill(dark, at(x, a), at(1 - x, a), at(x, c))
      fill(day ? '#5b9cb5' : '#204c70', at(1 - x, c), at(1 - x, a), at(x, c))
      for (let j = 1; j < 7; j++) {
        const y = (i + j / 7) / count
        line(
          0,
          y,
          1,
          y,
          !day && (i + j) % 4 === 0 ? '#f8c376b8' : day ? '#bae8ff75' : '#6395ba84',
          1.15,
        )
      }
      line(x, a, 1 - x, c, day ? '#143b54' : '#031527', 4.7)
      line(x, a, 1 - x, c, day ? '#e8f3f4' : '#8cddff', 2.65)
      line(0, c, 1, c, day ? '#d5e4e7' : '#70b3d3', 1.9)
    }
    for (const u of [0.012, 0.988]) line(u, 0, u, 1, day ? '#dae4e6' : '#77c4de', 2)
    return
  }
  if (m === 'hexOffice') {
    // Exactly six courses across the six inner and outer façades.
    rect(0, 0, 1, 1, day ? '#d3d8d4' : '#526075')
    const bays = wide < 0.6 ? 2 : 5
    for (let floor = 0; floor < 6; floor++) {
      const top = (floor + 0.145) / 6,
        bottom = (floor + 0.825) / 6
      rect(0.025, top, 0.975, bottom, day ? '#23516b' : '#112a46')
      for (let i = 0; i < bays; i++) {
        const a = 0.038 + (0.928 * i) / bays
        const lit = !day && (floor * 3 + i) % 5 < 2
        rect(
          a,
          top + 0.006,
          a + 0.88 / bays,
          bottom - 0.006,
          lit ? '#ffce8a' : day ? '#5089a4' : '#1d4259',
        )
        line(a, top, a, bottom, day ? '#cee1e4' : '#52758d', 1)
      }
      line(0, bottom, 1, bottom, day ? '#36536b' : '#081931', 1.6)
      if (floor === 0 || floor === 5) line(0, top, 1, top, day ? '#cc4742' : '#fc6c62', 2)
    }
    return
  }
  if (m === 'mpkStairs') {
    rect(0, 0, 1, 1, day ? '#326179' : '#10283b')
    for (let i = 1; i < 7; i++) line(i / 7, 0, i / 7, 1, day ? '#a4cbd9' : '#31526a', 1.5)
    for (let i = 0; i < 7; i++) {
      const u = 0.06 + i * 0.12,
        v = 0.86 - i * 0.102
      rect(u, v, u + 0.125, 1, day ? '#9c6e47' : '#5a4541')
      line(u + 0.022, v + 0.028, u + 0.022, 1, day ? '#644831' : '#322e34', 1.55)
      if (i > 1) {
        rect(u + 0.023, v + 0.126, u + 0.113, 0.968, day ? '#24445f' : '#624339')
        rect(u + 0.028, v + 0.15, u + 0.088, 0.909, day ? '#578795' : i % 2 ? '#8b6658' : '#ffbf79')
      }
      line(u, v, u + 0.125, v, day ? '#ebc58b' : '#ffbb75', 2.2)
      line(u, v - 0.09, u + 0.12, v - 0.192, day ? '#bee0d9' : '#93d2d1', 1.3)
      line(u, v, u, v - 0.09, day ? '#bfd8d8' : '#698ea2', 1.1)
    }
    line(0.055, 0.08, 0.945, 0.08, day ? '#d1e5de' : '#fece85', 1.8)
    return
  }
  if (m === 'miCube' || m === 'miFin') {
    if (m === 'miFin' && wide < 0.24) {
      rect(0, 0, 1, 1, day ? '#b1c6cc' : '#416578')
      rect(0.16, 0, 0.46, 1, day ? '#e0eaef' : '#85a6b0')
      line(0.5, 0, 0.5, 1, day ? '#597694' : '#365060', 1.4)
      return
    }
    rect(0, 0, 1, 1, day ? '#244d63' : '#122a43')
    for (let i = 0; i < 4; i++) {
      const v = 0.024 + i * 0.24,
        u = i % 2 ? 0.44 : 0.054
      rect(u, v, u + 0.5, v + 0.19, day ? '#adc6bf' : '#dea772')
      rect(u + 0.03, v + 0.028, u + 0.47, v + 0.143, day ? '#398097' : '#583c39')
      for (const p of [0.11, 0.22, 0.33])
        line(u + p, v + 0.03, u + p, v + 0.14, day ? '#8ec1cd' : '#f6c499', 1.7)
      rect(0.01, v + 0.198, 0.99, v + 0.23, day ? '#6d9556' : '#367363')
      const x = i % 2 ? 0.195 : 0.754
      rect(x, v + 0.09, x + 0.14, v + 0.195, day ? '#79ae62' : '#41755f')
    }
    fill('#d6fcff24', at(0, 0), at(0.84, 0), at(0.33, 1), at(0, 1))
    for (let i = 0; i <= 6; i++) line(i / 6, 0, i / 6, 1, day ? '#a8c8d2' : '#52869a', 1.2)
    for (const v of [0.015, 0.98]) line(0, v, 1, v, day ? '#ff792b' : '#ffa45c', 2.8)
    return
  }
  if (m === 'nevadaHall' || m === 'cellWall') {
    const white = day ? '#d6e1e2' : '#5a738a'
    const trim = m === 'nevadaHall' ? (day ? '#c82738' : '#ff6372') : day ? '#167c84' : '#71e7ce'
    const bands = m === 'nevadaHall' ? 3 : 4
    const doors = Math.max(1, Math.min(6, Math.round(wide / 0.4)))
    rect(0, 0, 1, 1, white)
    for (let i = 0; i < bands; i++) {
      const v = (i + 0.2) / bands
      rect(0.025, v, 0.975, v + 0.25 / bands, day ? '#264965' : '#102a42')
      for (let j = 0; j < doors; j++) {
        const u = (j + 0.12) / doors
        rect(
          u,
          v + 0.02 / bands,
          u + 0.66 / doors,
          v + 0.18 / bands,
          day ? '#5797b6' : (i + j) % 3 ? '#245876' : '#ffd58b',
        )
      }
      line(0, v + 0.26 / bands, 1, v + 0.26 / bands, trim, 1.4)
    }
    for (let j = 1; j < doors; j++)
      line(j / doors, 0, j / doors, 1, day ? '#839baa' : '#2b495e', 1.1)
    for (let j = 0; j < doors; j++) {
      const u = (j + 0.13) / doors
      rect(u, 0.864, u + 0.74 / doors, 1, day ? '#425867' : '#1d3040')
      for (let z = 0; z < 3; z++)
        line(
          u,
          0.885 + z * 0.04,
          u + 0.74 / doors,
          0.885 + z * 0.04,
          day ? '#8d9ca4' : '#415f6d',
          1.4,
        )
    }
    line(0, 0.012, 1, 0.012, trim, 3.4)
    return
  }
  if (
    usWall(b, m, day, wide, height) ||
    cnWall(b, m, day, wide, height) ||
    hkWall(b, m, day, wide, height)
  )
    return
  curtainWall(b, m, day, wide, height)
  factoryWall(b, m, day, wide, height)
  civicWall(b, m, day, wide, height)
  campusWall(b, m, day, wide, height)
  if (m === 'cellVent') {
    rect(0, 0, 1, 1, day ? '#3f6974' : '#163348')
    for (let j = 1; j < 5; j++) line(0, j / 5, 1, j / 5, day ? '#9dc8c4' : '#49a9ae', 1)
    for (let i = 1; i < 4; i++) line(i / 4, 0, i / 4, 1, day ? '#c7d9d2' : '#80ced3', 1.4)
  }
}
