import { surfaces, type Piece } from './architecture'
import { glazing } from './companyShapes'
import type { Brush, TowerKey, studyMaterial } from './studyFinish'

// Match the existing volumes, never a symbol in isolation. The three
// primary site models below have no alternate industrial street design.
export function curtainMaterial(t: TowerKey, p: Piece, skin: number) {
  if (t.kind !== 'stock' || p.round || p.mount !== 'body') return
  const [x, , z, w, h, d] = p.pos
  const base = skin === surfaces.solid && x === 0 && z === 0 && w > d
  // The side core sometimes sits outside the glazing. Rely on ratios of
  // actual volumes, never the apparent side at the current camera angle.
  const core = skin === surfaces.solid && w < d * 0.3
  switch (t.id) {
    case 'SSE:stock:601939.SH:CNY':
      if (core) return 'harbourCore'
      if (skin === surfaces.screen) return 'harbourPanel'
      if (skin === glazing.lattice || skin === 1) return 'harbourGlass'
      return
    case 'HKEX:stock:0883.HK:HKD':
      if (skin === surfaces.basin) return 'bowLobby'
      if (skin === glazing.ribbon) return 'bowGlass'
      if (skin === glazing.lattice) return 'bowGarden'
      return
    case 'NASDAQ:stock:SPCX:USD':
      if (base && w < d * 1.25) return 'launchDeck'
      if (skin === surfaces.truss) return 'catchTower'
      return
  }
  if (!t.siteStudy) return
  switch (t.id) {
    case 'HKEX:stock:0939.HK:HKD':
      if (core) return 'harbourCore'
      if (skin === surfaces.screen) return 'harbourPanel'
      if (skin === glazing.ribbon) return 'harbourGlass'
      if (skin === surfaces.atrium) return 'pierLobby'
      break
    case 'HKEX:stock:1288.HK:HKD':
      if (skin === surfaces.enamel && w < d * 0.12 && Math.abs(x) > d * 0.25) {
        const [floor, roof] = p.rest ?? [0, t.height]
        return h > (roof - floor) * 0.5 ? 'stoneReturn' : 'stonePortal'
      }
      if (skin === glazing.ribbon) return 'stoneBays'
      if (skin === surfaces.atrium) return 'stoneEntrance'
      break
    case 'SSE:stock:600938.SH:CNY':
      if (skin === glazing.ribbon) return 'bowGlass'
      if (skin === glazing.lattice) return 'bowGarden'
      break
    case 'SSE:stock:601857.SH:CNY':
      if (skin === glazing.ribbon || skin === surfaces.enamel) return 'sandstone'
      if (skin === surfaces.atrium) return 'cableBridge'
      break
    case 'HKEX:stock:0857.HK:HKD':
      if (skin === glazing.ribbon && w < d) return 'cableBridge'
      if (skin === glazing.ribbon || skin === surfaces.enamel) return 'sandstone'
      break
    case 'SSE:stock:688825.SH:CNY':
      if (skin === surfaces.solid && w < d) return 'labColumn'
      if (skin === glazing.ribbon) return 'labGardens'
      if (skin === glazing.lattice) return 'labBraces'
      break
    case 'NASDAQ:stock:AVGO:USD':
      if (skin === glazing.ribbon) {
        const [floor, roof] = p.rest ?? [0, t.height]
        return h > (roof - floor) * 0.88 ? 'irvineFive' : 'irvineFour'
      }
      break
    // The read-only ADR has a different asset class in its canonical ID.
    case 'NYSE:security:TSM:USD':
      if (base) return 'fabDock'
      if (skin === glazing.lattice) return 'fabCore'
      if (skin === surfaces.enamel && h > t.height * 0.38) return 'fabHall'
      if (skin === glazing.ribbon) return 'fabWindows'
      break
    case 'NYSE:stock:LLY:USD':
      if (skin === glazing.ribbon) return 'lillySteps'
      if (skin === glazing.lattice) return 'lillyLobby'
      break
  }
}

type Material = ReturnType<typeof studyMaterial>

// A static ribbon of light. It never implies a live price or an alert.
// Draw it on the long faces only so the end caps read as a thin reveal.
function screen({ rect, at, fill, line }: Brush, day: boolean, wide: number) {
  const edge = day ? '#9cb9ce' : '#9ed9ed'
  rect(0, 0, 1, 1, day ? '#183951' : '#061329')
  rect(0.04, 0.055, 0.96, 0.945, day ? '#205882' : '#093d80')
  line(0.02, 0.016, 0.98, 0.016, edge, 1.6)
  line(0.02, 0.978, 0.98, 0.978, edge, 1.6)
  if (wide < 0.44) return
  for (let i = 0; i < 9; i++) {
    const u = 0.058 + i * 0.099
    rect(u, 0.07, u + 0.085, 0.927, day ? '#28679b' : i % 2 ? '#0752b2' : '#0647a8')
  }
  for (let j = 0; j < 2; j++) {
    const y = (v: number) => 0.345 + j * 0.216 + 0.145 * Math.sin(2 * Math.PI * v - 0.66)
    const tint = day ? (j ? '#97ecf7' : '#e8f9ff') : j ? '#65e6ff' : '#fcffff'
    for (let i = 0; i < 16; i++) {
      const a = i / 16,
        c = (i + 1) / 16
      fill(
        tint,
        at(0.054 + 0.892 * a, y(a)),
        at(0.054 + 0.892 * c, y(c)),
        at(0.054 + 0.892 * c, y(c) + 0.091),
        at(0.054 + 0.892 * a, y(a) + 0.091),
      )
    }
  }
  for (let i = 1; i < 8; i++) line(0.045, i / 8, 0.955, i / 8, '#0c244b55', 0.75)
}

// Pale stone piers frame groups of three floors. Keep the base and the
// shaft aligned with the existing recesses, including on the narrow sides.
function stone({ rect, line, at, fill }: Brush, day: boolean, wide: number, base: boolean) {
  const face = day ? '#dbd5bf' : '#897760',
    lip = day ? '#fff7df' : '#ffdc96'
  const recess = day ? '#634f45' : '#2b2330',
    sky = day ? '#386075' : '#19354b'
  const bays = base ? 3 : wide > 1.1 ? 5 : 3
  const rows = base ? 1 : 4
  rect(0, 0, 1, 1, face)
  for (let i = 0; i < bays; i++) {
    const mid = (i + 0.5) / bays,
      span = (i === 1 && base ? 0.45 : base ? 0.38 : 0.358) / bays
    const x = mid - span,
      r = mid + span
    for (let j = 0; j < rows; j++) {
      const t = (j + (base ? 0.115 : 0.076)) / rows,
        b = (j + (base ? 1 : 0.932)) / rows
      rect(x, t, r, b, recess)
      // Slanted reveals behind the street pilasters.
      fill(
        day ? '#988b76' : '#665344',
        at(x, b),
        at(x, t),
        at(x + 0.1 * span, t + 0.019 / rows),
        at(x + 0.1 * span, b),
      )
      rect(
        x + 0.13 * span,
        t + 0.051 / rows,
        r - 0.06 * span,
        b - 0.025 / rows,
        day ? sky : (i + 2 * j) % 4 === 1 ? '#d89b52' : sky,
      )
      for (let k = 1; k < 3; k++) {
        const v = t + ((b - t) * k) / 3
        line(x, v, r, v, day ? '#b3b1a8' : '#846747', 1.15)
      }
      line(mid, t, mid, b, recess, 1.15)
      line(x, b, r, b, lip, 1.5)
      if (base) {
        rect(x, 0.61, r, 0.685, day ? '#6a5036' : '#ce8b48')
        line(x, 0.633, r, 0.633, lip, 1.4)
        line(x + 0.34 * span, 0.685, x + 0.34 * span, 1, lip, 1)
        line(r - 0.34 * span, 0.685, r - 0.34 * span, 1, lip, 1)
      }
    }
  }
  line(0, 0.013, 1, 0.013, lip, 2)
  line(0, 0.042, 1, 0.042, day ? '#96876b' : '#624739', 1.3)
}

// The bank's screen and lobby are detached volumes. Keep the same
// reflection crossing the two rows of glass set behind them.
function harbour({ rect, line, at, fill }: Brush, day: boolean, wide: number, lobby: boolean) {
  const n = Math.max(3, Math.min(12, Math.round(wide * 6)))
  const layers = lobby ? 2 : 12
  rect(0, 0, 1, 1, day ? '#327889' : '#102538')
  for (let j = 0; j < layers; j++) {
    const y = j / layers
    rect(0, y, 1, y + 0.85 / layers, day ? (j < layers / 3 ? '#60acbf' : '#4695ab') : '#174968')
    for (let i = 0; i < 2; i++) {
      const u = (3 * j + i * 2) % n
      rect(
        (u + 0.07) / n,
        y + 0.18 / layers,
        (u + 0.9) / n,
        y + 0.74 / layers,
        day ? '#8abfc7' : (j + i) % 3 ? '#8ddcef' : '#efd09a',
      )
    }
    line(0, y + 0.92 / layers, 1, y + 0.92 / layers, day ? '#214556' : '#071c33', 1.25)
  }
  fill(day ? '#d6f4ff3b' : '#6bf7ff24', at(0.035, 0), at(0.39, 0), at(0.946, 1), at(0.612, 1))
  for (let j = 0; j <= n; j++) {
    const x = j / n
    line(
      x,
      0,
      x,
      1,
      j % 3 ? (day ? '#2b6273' : '#0b2538') : day ? '#1d3f51' : '#061625',
      j % 3 ? 1 : 2.7,
    )
  }
  line(0, 0.009, 1, 0.009, day ? '#c7f6ff' : '#67c9ed', 2.1)
}

// Honed stone fins around both L-shaped wings; leave the cable-supported
// glazing between them free of deep piers.
function petroleum({ rect, line }: Brush, day: boolean, wide: number, link: boolean) {
  const count = Math.min(12, Math.max(3, Math.round(wide * 5)))
  const face = day ? '#d5cebd' : '#816e5f',
    steel = day ? '#5a6c71' : '#496071'
  rect(0, 0, 1, 1, day ? (link ? '#5c9aaa' : '#31586b') : '#0d2439')
  if (link) {
    for (let i = 0; i < count; i++) {
      const x = (i + 0.5) / count
      line(x, 0, x, 1, steel, 1)
      for (let j = 1; j < 4; j++) {
        const v = j / 4
        if (i === 0) line(0, v, 1, v, steel, 0.8)
        rect(x - 0.013, v - 0.022, x + 0.013, v + 0.022, day ? '#d7e2df' : '#fbda96')
      }
    }
    line(0, 0.929, 1, 0.929, day ? '#e8e9d8' : '#ffc377', 2.5)
    return
  }
  for (let j = 0; j < 9; j++) {
    const v = (j + 0.12) / 9
    rect(0, v, 1, v + 0.07, day ? (j < 3 ? '#7e9ca3' : '#557787') : '#22516a')
    const i = (j * 5 + 1) % count
    rect(
      (i + 0.26) / count,
      v,
      (i + 0.9) / count,
      v + 0.062,
      day ? '#95b2b0' : j % 3 ? '#ffdf9c' : '#72abba',
    )
  }
  for (let i = 0; i < count; i++) {
    const x = i / count
    rect(x, 0, x + 0.36 / count, 1, face)
    rect(x + 0.36 / count, 0, x + 0.45 / count, 1, day ? '#87796d' : '#3e3533')
    line(x, 0, x, 1, day ? '#fff4de' : '#c39f72', 1.15)
  }
  for (const y of [0.02, 0.975]) line(0, y, 1, y, face, 2.2)
}

// A turned glass flank and the darker garden wall at the back of the
// triangular court. Facets follow the taper, not the camera angle.
function bow({ rect, line, at, fill }: Brush, day: boolean, wide: number, garden: boolean) {
  const facets = Math.min(10, Math.max(3, Math.round(wide * 4)))
  const frame = day ? '#abd3d9' : '#467891'
  rect(0, 0, 1, 1, day ? '#255475' : '#071f36')
  for (let i = 0; i < facets; i++) {
    const a = i / facets,
      b = (i + 1) / facets
    const light = i % 5 === 2 || i === facets - 1
    const c = day
      ? light
        ? '#7fbfd0'
        : i % 3
          ? '#4683a2'
          : '#326882'
      : light
        ? '#17678f'
        : '#0f3d5a'
    fill(c, at(a, 0), at(b, 0), at(0.09 + 0.82 * b, 1), at(0.09 + 0.82 * a, 1))
    line(a, 0, 0.09 + 0.82 * a, 1, frame, 1)
  }
  for (let j = 0; j < 10; j++) {
    const y = 0.016 + j * 0.098
    const step = y * (1 - y) * 0.64
    const u = 0.14 + step
    const z = garden ? j % 3 === 1 : j === 2 || j === 7
    if (z) {
      rect(u, y, 0.95, y + 0.071, day ? '#133f55' : '#061e30')
      for (let k = 0; k < 4; k++) {
        const x = u + 0.024 + k * 0.15
        rect(
          x,
          y + 0.017 + (k % 2) * 0.017,
          x + 0.13,
          y + 0.07,
          day ? (k % 2 ? '#679862' : '#437f5c') : '#2e6e57',
        )
      }
      line(u, y + 0.069, 0.95, y + 0.069, day ? '#c0d9c2' : '#ffcd84', 1.65)
    } else {
      const x = (j % 4) * 0.2 + 0.091
      rect(x, y + 0.012, x + 0.19, y + 0.051, day ? '#bce4f06b' : j % 2 ? '#89cbdb' : '#ffd798')
    }
    line(0, y, 1, y, day ? '#234560' : '#0e1e32', 1.4)
    line(0, y + 0.073, 1, y + 0.073, frame, 0.8)
  }
}

function labGarden({ rect, line }: Brush, day: boolean, wide: number, base: boolean) {
  const n = Math.min(7, Math.max(2, Math.round(wide * 3)))
  const porcelain = day ? '#ecf1e9' : '#98ced7'
  rect(0, 0, 1, 1, day ? '#1a5666' : '#0e2533')
  for (let i = 0; i < n; i++) {
    const x = (i + 0.063) / n
    rect(
      x,
      0.01,
      x + 0.86 / n,
      1,
      day ? (i % 3 ? '#578f99' : '#83b6b7') : i % 2 ? '#315f72' : '#1b4056',
    )
    line(x, 0, x, 1, day ? '#8cb6b7' : '#336075', 1.1)
  }
  if (base) {
    for (let j = 0; j < 3; j++) {
      const u = j / 3
      line(0, 0.26 + u, 1, 0.26 + u, day ? '#254f5c' : '#79bed1', 2)
    }
    for (let i = 0; i < n; i++) {
      const v = i / n,
        w = (i + 1) / n
      line(v, i % 2 ? 0.031 : 0.965, w, i % 2 ? 0.965 : 0.031, day ? '#133346' : '#0d1a2d', 4.8)
      line(v, i % 2 ? 0.016 : 0.95, w, i % 2 ? 0.95 : 0.016, porcelain, 3.5)
    }
    return
  }
  for (let j = 0; j < 4; j++) {
    const y = 0.048 + j * 0.24,
      left = j % 2 ? 0.027 : 0.433
    rect(left, y, left + 0.535, y + 0.146, day ? '#2a5c5d' : '#0a2b2e')
    for (let i = 0; i < 6; i++) {
      const x = left + i * 0.089
      rect(
        x,
        y + ((i + j) % 3) * 0.025,
        x + 0.089,
        y + 0.123,
        day ? (i % 2 ? '#42764e' : '#75a656') : i % 2 ? '#326754' : '#4d8957',
      )
    }
    line(left, y + 0.13, left + 0.535, y + 0.13, day ? '#c4d9b5' : '#ffc186', 1.5)
    rect(0, y + 0.153, 1, y + 0.197, porcelain)
    line(0, y + 0.203, 1, y + 0.203, day ? '#384e59' : '#254859', 1.4)
  }
}

// A darker service shaft interrupts the broad horizontal bands of Fab 12.
// The sky strips are actual separate, inset-height pieces of the model.
function fab({ rect, line }: Brush, day: boolean, wide: number, m: Material) {
  const core = m === 'fabCore',
    band = m === 'fabWindows'
  const n = Math.min(14, Math.max(3, Math.round(wide * 5)))
  if (!core && !band) {
    rect(0, 0, 1, 1, day ? '#dadccf' : '#687e88')
    for (let k = 0; k < 4; k++) {
      const t = 0.084 + k * 0.25
      rect(0, t, 1, t + 0.037, day ? '#a7b4b9' : '#334d64')
      line(0, t, 1, t, day ? '#788898' : '#85c7de', 1)
    }
    for (let i = 1; i < n; i++) line(i / n, 0, i / n, 1, day ? '#8b9baa' : '#485970', 0.9)
    return
  }
  rect(0, 0, 1, 1, day ? '#14314f' : '#06162f')
  for (let i = 0; i < n; i++) {
    const a = (i + 0.091) / n,
      r = (i + 0.944) / n
    const c = day ? (core ? '#295a7c' : '#225879') : i % 5 === 1 ? '#edbb6c' : '#23597b'
    rect(a, 0.048, r, 0.907, c)
    rect(a, 0.084, r, core ? 0.254 : 0.488, day ? '#3d7da0' : '#448dae')
  }
  if (core) {
    for (let j = 1; j < 11; j++) {
      line(0, j / 11, 1, j / 11, day ? '#1b3349' : '#142840', 1.4)
    }
    for (const x of [0.012, 0.988]) line(x, 0, x, 1, day ? '#b5d6e3' : '#7ec6df', 1.6)
  } else line(0, 0.918, 1, 0.918, day ? '#b2d3d9' : '#92d4ff', 1.5)
}

function irvine({ rect, line }: Brush, day: boolean, wide: number, floors: number) {
  const bays = Math.max(4, Math.min(8, Math.round(wide * 6)))
  rect(0, 0, 1, 1, day ? '#cec6b6' : '#4a4542')
  for (let i = 0; i < floors; i++) {
    const y = (i + 0.106) / floors
    rect(0, y, 1, y + 0.76 / floors, day ? '#233e52' : '#0b2131')
    for (let j = 0; j < bays; j++) {
      const x = (j + 0.06) / bays
      const c = day
        ? (i + j) % 3
          ? '#668d9c'
          : '#5b7b90'
        : (i + j * 3) % 5 < 2
          ? '#fed193'
          : '#2c617e'
      rect(x, y + 0.06 / floors, x + 0.89 / bays, y + 0.71 / floors, c)
      rect(x, y + 0.07 / floors, x + 0.89 / bays, y + 0.19 / floors, day ? '#9dbcbf' : '#78a5aa')
    }
    line(0, y, 1, y, day ? '#f2efe4' : '#a89073', 1.85)
  }
  rect(0.146, 0, 0.247, 1, day ? '#b5ab92' : '#624c3a')
  line(0.152, 0, 0.152, 1, day ? '#fff2dc' : '#fcbd76', 1.5)
  line(0.245, 0, 0.245, 1, day ? '#7b766e' : '#3f3033', 1.35)
}

// The setback at each step is modeled in three dimensions. Lay continuous
// sills across each plane without bridging the gaps between the wings.
function lilly({ rect, line }: Brush, day: boolean, wide: number, height: number, lobby: boolean) {
  const steps = lobby ? 1 : Math.min(11, Math.max(2, Math.round(height * 2.42)))
  const columns = Math.min(12, Math.max(3, Math.round(wide * 5)))
  rect(0, 0, 1, 1, day ? '#a98972' : '#552e31')
  const frame = day ? '#ecd9c5' : '#b98560'
  for (let j = 0; j < steps; j++) {
    const t = (j + 0.115) / steps,
      r = (j + 0.871) / steps
    rect(0, t, 1, r, day ? '#396275' : '#10263c')
    const i = (1 + j * 5) % columns
    rect(i / columns, t, (i + 1) / columns, r, day ? '#7c9dab' : j % 2 ? '#f5ca91' : '#84c3da')
    line(0, r, 1, r, frame, 1.6)
  }
  for (let i = 0; i <= columns; i++) {
    const x = i / columns
    line(x, 0, x, 1, frame, lobby ? 2.3 : 1.15)
  }
  if (lobby) {
    rect(0, 0.213, 1, 0.306, day ? '#be3947' : '#f46658')
    for (const x of [0.254, 0.42, 0.586]) {
      rect(x, 0.434, x + 0.16, 1, day ? '#203d52' : '#efad61')
      line(x + 0.08, 0.434, x + 0.08, 1, frame, 1.3)
    }
  }
}

function launch({ rect, line }: Brush, day: boolean) {
  const steel = day ? '#8e9fa8' : '#506d87',
    rim = day ? '#cedae0' : '#9ab9cf'
  rect(0, 0, 1, 1, day ? '#192a3d' : '#050e1b')
  rect(0.28, 0, 0.72, 1, day ? '#384d5b' : '#152c43')
  for (let i = 0; i < 8; i++) {
    const top = i / 8,
      base = (i + 1) / 8
    line(0.065, top, 0.935, base, steel, 3.8)
    line(0.935, top, 0.065, base, steel, 3.8)
    line(0.071, top, 0.935, base, rim, 1.1)
    rect(0, top, 1, top + 0.012, steel)
    line(0, top + 0.013, 1, top + 0.013, rim, 1)
    const y = top + 0.051
    rect(0.431, y, 0.538, y + 0.022, day ? '#7f8889' : i % 2 ? '#ffc788' : '#81badd')
  }
  for (const x of [0.02, 0.95]) {
    rect(x, 0, x + 0.03, 1, rim)
    line(x, 0, x, 1, steel, 2.1)
  }
  for (const v of [0.023, 0.267, 0.646]) {
    rect(0.056, v, 0.219, v + 0.014, day ? '#ce6034' : '#ffa455')
    rect(0.781, v, 0.944, v + 0.014, day ? '#ce6034' : '#ffa455')
  }
}

// Stone pilasters keep their narrow caps. Their long returns enclose the
// side bays. Only add the relief to the outer pair, never to an inner seam.
function stoneSide(b: Brush, day: boolean, wide: number, entrance: boolean) {
  if (wide > 0.43) return stone(b, day, wide, entrance)
  b.rect(0, 0, 1, 1, day ? '#d4cab4' : '#756755')
  b.rect(0, 0, 0.25, 1, day ? '#fff2d9' : '#c7a579')
  b.rect(0.75, 0, 1, 1, day ? '#948a7d' : '#433a35')
  for (let i = 1; i < (entrance ? 3 : 12); i++) {
    const y = i / (entrance ? 3 : 12)
    b.line(0, y, 1, y, day ? '#a99c8b' : '#4e3e32', 0.7)
  }
}
function sideCore({ rect, line, fill, at }: Brush, day: boolean, wide: number, lab: boolean) {
  const dark = day ? '#24425c' : '#07192c',
    edge = day ? '#b9dfe4' : '#72abbd',
    lit = day ? '#82b4c5' : '#f5c888'
  rect(0, 0, 1, 1, lab ? (day ? '#6e8794' : '#24374c') : dark)
  // A narrow rim projects over the clear lobby or the light panel.
  if (wide < 0.37) {
    rect(0.1, 0, 0.22, 1, day ? '#97b8c9' : '#507791')
    rect(0.72, 0, 0.9, 1, day ? '#4d6d86' : '#153448')
    for (let i = 1; i < 6; i++) line(0, i / 6, 1, i / 6, dark, 1)
    return
  }
  const panes = lab ? 3 : 7,
    floors = lab ? 5 : 12
  rect(0.052, 0.02, 0.948, 0.98, day ? '#456a80' : '#112e47')
  for (let j = 0; j < floors; j++) {
    const y = 0.02 + (0.96 * j) / floors,
      h = 0.96 / floors
    const grille = !lab && (j === 3 || j === 10)
    rect(
      0.05,
      y,
      0.95,
      y + 0.8 * h,
      grille ? dark : day ? (j < 5 ? '#5c9ab4' : '#477d98') : '#134264',
    )
    if (grille) {
      for (let i = 1; i < 4; i++) line(0.06, y + i * 0.21 * h, 0.94, y + i * 0.21 * h, edge, 0.95)
    } else {
      const a = (j * 5 + 1) % panes
      rect(
        0.05 + (0.9 * a) / panes,
        y + 0.08 * h,
        0.05 + (0.9 * (a + 0.85)) / panes,
        y + 0.72 * h,
        j % 3 === 1 ? lit : day ? '#6893ad' : '#16628a',
      )
    }
    line(0.05, y + 0.84 * h, 0.95, y + 0.84 * h, dark, 1.3)
  }
  fill(
    day ? '#ddf7ff26' : '#88d9ff10',
    at(0.05, 0.02),
    at(0.95, 0.02),
    at(0.95, 0.18),
    at(0.05, 0.6),
  )
  for (let j = 0; j <= panes; j++) {
    const x = 0.05 + (0.9 * j) / panes
    line(
      x,
      0.015,
      x,
      0.985,
      j === 0 || j === panes ? edge : dark,
      j === 0 || j === panes ? 1.85 : 1.2,
    )
  }
  if (lab) {
    line(0.05, 0.98, 0.8, 0.02, dark, 3.5)
    line(0.05, 0.98, 0.8, 0.02, edge, 1.84)
  } else {
    line(0.275, 0, 0.275, 1, edge, 1.6)
    line(0.725, 0, 0.725, 1, edge, 1.6)
  }
}
function serviceLevel(
  { rect, line, fill, at }: Brush,
  day: boolean,
  role: 'fabDock' | 'launchDeck' | 'bowLobby',
  wide: number,
) {
  const lab = role === 'fabDock',
    plinth = role === 'launchDeck'
  const dark = day ? '#294357' : '#0d2036',
    edge = day ? '#c5dadd' : '#6298af'
  const mark = day ? (plinth ? '#edaa49' : '#439abc') : '#ffc779'
  rect(0, 0, 1, 1, day ? (lab ? '#8598aa' : '#597381') : '#324d63')
  rect(0, 0.12, 1, 0.85, dark)
  const bays = plinth ? 5 : lab ? 7 : Math.max(4, Math.min(14, Math.round(wide * 4)))
  for (let i = 0; i < bays; i++) {
    const x = (i + 0.075) / bays,
      end = (i + 0.925) / bays
    const door = lab && i % 3 === 0
    rect(
      x,
      0.21,
      end,
      0.81,
      door
        ? day
          ? '#c6d7d6'
          : '#748295'
        : plinth
          ? day
            ? '#465a63'
            : '#1e3446'
          : day
            ? '#7096ad'
            : i % 3 === 2
              ? '#a57852'
              : '#265b74',
    )
    if (door || plinth) {
      for (let j = 0; j < 3; j++) line(x, 0.31 + 0.17 * j, end, 0.31 + 0.17 * j, dark, 1.25)
    } else {
      line((x + end) / 2, 0.18, (x + end) / 2, 0.89, dark, 1)
      line(x, 0.38, end, 0.38, edge, 1.1)
    }
    if (plinth) fill(mark, at(x, 0.08), at(x + 0.06, 0.08), at(x + 0.032, 0.24), at(x, 0.24))
    else line(x, 0.182, end, 0.182, mark, 1.6)
    line(x, 0.12, x, 0.94, edge, 1.34)
  }
  line(0, 0.05, 1, 0.05, edge, 1.7)
  line(0, 0.91, 1, 0.91, day ? '#516f85' : '#315472', 1.4)
}

export function curtainWall(b: Brush, m: Material, day: boolean, wide: number, height: number) {
  switch (m) {
    case 'harbourCore':
    case 'labColumn':
      return sideCore(b, day, wide, m === 'labColumn')
    case 'stoneReturn':
    case 'stonePortal':
      return stoneSide(b, day, wide, m === 'stonePortal')
    case 'bowLobby':
    case 'fabDock':
    case 'launchDeck':
      return serviceLevel(b, day, m, wide)
    case 'harbourPanel':
      return screen(b, day, wide)
    case 'harbourGlass':
    case 'pierLobby':
      return harbour(b, day, wide, m === 'pierLobby')
    case 'stoneBays':
    case 'stoneEntrance':
      return stone(b, day, wide, m === 'stoneEntrance')
    case 'sandstone':
    case 'cableBridge':
      return petroleum(b, day, wide, m === 'cableBridge')
    case 'bowGlass':
    case 'bowGarden':
      return bow(b, day, wide, m === 'bowGarden')
    case 'labGardens':
    case 'labBraces':
      return labGarden(b, day, wide, m === 'labBraces')
    case 'fabCore':
    case 'fabHall':
    case 'fabWindows':
      return fab(b, day, wide, m)
    case 'irvineFive':
    case 'irvineFour':
      return irvine(b, day, wide, m === 'irvineFive' ? 5 : 4)
    case 'lillySteps':
    case 'lillyLobby':
      return lilly(b, day, wide, height, m === 'lillyLobby')
    case 'catchTower':
      return launch(b, day)
  }
}
