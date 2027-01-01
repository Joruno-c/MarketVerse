import type { Brush } from './studyFinish'
import { bays, beams, cells, cross, inset, portals, ribs } from './studyCladding'
import { band, divisions, lantern, type Kit } from './studyKit'

// These are service bays and working façades. A rolling door has its
// own sill and motor, a tank a catwalk, a furnace a refractory plinth.
export function worksWall(b: Brush, k: Kit) {
  const { rect, line, at, fill } = b
  const {
    day,
    theme,
    w,
    tone,
    n,
    rows,
    metal,
    wash,
    ink,
    lit,
    glint,
    edge,
    leaf,
    copper,
    rust,
    chalk,
    snow,
    lamp,
    ocean,
  } = k
  const doors = divisions(w * 1.5, 1, 4)
  const stacks = divisions(rows * 0.6, 2, 5)
  const panes = divisions(n, 3, 6)
  const lights = day ? glint : lit
  const stripes = (y: number, end: number, count: number) => {
    for (let i = 0; i < count; i++) {
      const x = i / count,
        z = (i + 0.45) / count
      fill(
        i % 2 ? copper : edge,
        at(x, end),
        at(z, end),
        at(z + 0.26 / count, y),
        at(x + 0.26 / count, y),
      )
    }
  }
  switch (theme) {
    case 'gate': {
      // Drive-through hall. The shadow belongs to the open door.
      rect(0, 0, 1, 1, metal + 'a1')
      inset(b, day, tone, 0.11, 0.14, 0.89, 0.965)
      rect(0.17, 0.39, 0.83, 0.965, ink)
      rect(0.19, 0.42, 0.81, 0.72, wash)
      for (let j = 0; j < panes; j++)
        line(
          ((j + 0.65) / panes) * 0.64 + 0.18,
          0.42,
          ((j + 0.65) / panes) * 0.64 + 0.18,
          0.72,
          glint,
          0.95,
        )
      stripes(0.245, 0.302, 9)
      for (const u of [0.1, 0.9]) {
        line(u, 0.32, u, 0.92, chalk, 3)
        lantern(b, u, 0.37, 0.045, edge)
      }
      line(0.17, 0.78, 0.83, 0.78, lights, 2.2)
      break
    }
    case 'docking': {
      rect(0, 0, 1, 1, wash + 'bd')
      windowStrip(b, k)
      for (let i = 0; i < doors; i++) {
        const g = band(b, i / doors, 0.31, (i + 1) / doors, 0.97)
        inset(g, day, tone, 0.09, 0.07, 0.91, 0.995)
        g.rect(0.15, 0.26, 0.85, 0.965, ink)
        for (let j = 0; j < 4; j++) {
          const y = 0.3 + 0.095 * j
          g.rect(0.17, y, 0.83, y + 0.065, j < 3 ? metal : glint)
        }
        for (const x of [0.16, 0.72]) g.rect(x, 0.84, x + 0.12, 1, edge)
        g.line(0.27, 0.15, 0.73, 0.15, lamp, 2.5)
      }
      line(0, 0.325, 1, 0.325, chalk, 3)
      break
    }
    case 'clean': {
      const count = divisions(rows * 0.72, 1, 5)
      rect(0, 0, 1, 1, snow + 'c7')
      for (let i = 0; i < count; i++) {
        const v = i / count
        inset(b, day, tone, 0.035, v + 0.17 / count, 0.965, v + 0.64 / count)
        rect(0.065, v + 0.75 / count, 0.29, v + 0.83 / count, glint)
        line(0.35, v + 0.79 / count, 0.965, v + 0.79 / count, metal, 1.4)
        for (let j = 1; j < panes; j++) {
          const x = j / panes
          line(x, v + 0.125 / count, x, v + 0.69 / count, ink, 1.06)
        }
      }
      for (const x of [0.018, 0.982]) line(x, 0.02, x, 0.97, ink, 1.6)
      break
    }
    case 'supply': {
      rect(0, 0, 1, 1, metal + '95')
      ribs(b, day, panes, ink + '80', 0.34)
      for (let j = 0; j < 3; j++) {
        const x = 0.14 + j * 0.22,
          y = 0.17 + j * 0.18
        line(x, 0.99, x, y, ink, 5)
        line(x, y, 1, y, ink, 5)
        line(x, 0.99, x, y, j === 1 ? glint : chalk, 2.7)
        line(x, y, 1, y, j === 1 ? glint : chalk, 2.7)
        lantern(b, x, y, 0.044, edge)
      }
      line(0, 0.86, 1, 0.86, metal, 3.8)
      break
    }
    case 'circuit': {
      rect(0, 0, 1, 1, wash + 'e2')
      const z = divisions(n, 3, 5)
      inset(b, day, tone, 0.33, 0.32, 0.67, 0.68)
      for (let i = 0; i < z; i++) {
        const x = 0.09 + (0.82 * i) / (z - 1),
          u = 0.38 + (0.24 * i) / (z - 1),
          v = 0.18 - i * 0.016
        for (const side of [0, 1]) {
          const y = side ? 1 - v : v,
            end = side ? 0.68 : 0.32
          line(x, side ? 0.958 : 0.042, x, y, metal, 1.5)
          line(x, y, u, side ? 0.74 : 0.26, lights, 1.6)
          line(u, side ? 0.74 : 0.26, u, end, metal, 1.4)
          const a = side ? 0.927 : 0.03
          rect(x - 0.018, a, x + 0.018, a + 0.042, edge)
        }
      }
      for (const x of [0, 0.67])
        for (let i = 0; i < 3; i++) line(x, 0.4 + i * 0.09, x + 0.33, 0.4 + i * 0.09, copper, 1.6)
      rect(0.42, 0.42, 0.58, 0.58, glint)
      break
    }
    case 'fiber': {
      bays(b, day, tone, w, stacks, 3)
      for (let j = 0; j < panes; j++) {
        const x = 0.11 + (0.76 * j) / (panes - 1),
          u = 0.41 + j * 0.026
        const y = j % 2 ? 0.4 : 0.5
        line(u, 0.035, u, y, metal, 1.8)
        line(u, y, x, 0.74, j % 2 ? lit : glint, 1.6)
        line(x, 0.74, x, 0.941, j % 2 ? edge : glint, 1.3)
        lantern(b, x, 0.944, 0.024, lights)
      }
      line(0.35, 0.26, 0.63, 0.26, snow, 2.4)
      break
    }
    case 'switch': {
      // Patch panels with a shallow cable loop to the vertical trunk.
      rect(0, 0, 1, 1, ink + 'df')
      for (let j = 0; j < stacks; j++) {
        const v = (j + 0.1) / stacks
        rect(0.05, v, 0.95, v + 0.74 / stacks, wash)
        line(0.06, v, 0.94, v, metal, 1.6)
        for (let i = 0; i < panes; i++) {
          const x = 0.11 + (i * 0.76) / panes
          rect(x, v + 0.18 / stacks, x + 0.55 / panes, v + 0.48 / stacks, (i + j) % 4 ? glint : lit)
        }
        line(0.15, v + 0.31 / stacks, 0.15, v + 0.61 / stacks, copper, 1.8)
        line(0.15, v + 0.61 / stacks, 0.915, v + 0.61 / stacks, edge, 1.3)
      }
      line(0.925, 0.16, 0.925, 0.96, lights, 1.7)
      break
    }
    case 'cell': {
      cells(b, day, divisions(n, 2, 5), stacks)
      for (const x of [0.055, 0.945]) line(x, 0.02, x, 0.98, metal, 1.6)
      line(0, 0.93, 1, 0.93, lights, 1.5)
      break
    }
    case 'rotor': {
      rect(0, 0, 1, 1, ink + 'ac')
      const m = divisions(w / k.h, 1, 3)
      for (let i = 0; i < m; i++) {
        const g = band(b, i / m, 0.08, (i + 1) / m, 0.92)
        inset(g, day, tone, 0.05, 0.015, 0.95, 0.985)
        for (let j = 0; j < 8; j++) {
          const a = j * Math.PI * 0.25
          const point = (r: number, twist: number) =>
            g.at(0.5 + Math.cos(a + twist) * r, 0.5 + Math.sin(a + twist) * r)
          g.fill(
            j % 2 ? metal : chalk,
            point(0.085, 0),
            point(0.38, 0.13),
            point(0.415, 0.56),
            point(0.16, 0.47),
          )
        }
        lantern(g, 0.5, 0.5, 0.115, copper)
      }
      break
    }
    case 'gantry': {
      rect(0, 0, 1, 1, ink + 'ba')
      portals(band(b, 0, 0.35, 1, 1), day, tone, doors)
      cross(band(b, 0, 0.045, 1, 0.34), panes, 1, metal, false, 2)
      for (const y of [0.045, 0.34]) line(0, y, 1, y, edge, 2.9)
      for (const x of [0.12, 0.88]) line(x, 0.34, x, 0.97, metal, 2.7)
      rect(0.37, 0.34, 0.57, 0.42, copper)
      line(0.47, 0.42, 0.47, 0.69, ink, 2)
      lantern(b, 0.47, 0.68, 0.037, edge)
      break
    }
    case 'hangar': {
      rect(0, 0, 1, 1, metal + 'd2')
      windowStrip(b, k)
      inset(b, day, tone, 0.055, 0.29, 0.945, 0.985)
      rect(0.24, 0.355, 0.76, 0.98, ink)
      rect(0.255, 0.382, 0.745, 0.78, wash)
      ribs(band(b, 0.065, 0.36, 0.225, 0.97), day, 3, snow)
      ribs(band(b, 0.775, 0.36, 0.935, 0.97), day, 3, snow)
      cross(band(b, 0.24, 0.38, 0.76, 0.57), doors * 2, 1, chalk, false)
      for (const y of [0.325, 0.915]) line(0.2, y, 0.8, y, lights, 1.95)
      break
    }

    case 'furnace': {
      rect(0, 0, 1, 1, day ? '#755444' : '#3d2934')
      for (let i = 0; i < doors; i++) {
        const g = band(b, i / doors, 0, (i + 1) / doors, 1)
        g.rect(0.09, 0.24, 0.91, 0.87, ink)
        g.rect(0.16, 0.41, 0.84, 0.82, rust)
        g.rect(0.21, 0.55, 0.79, 0.774, day ? copper : '#fc7322')
        g.line(0.24, 0.737, 0.76, 0.737, edge, 3.1)
        g.line(0.02, 0.87, 0.98, 0.87, chalk, 2.2)
        for (const x of [0.08, 0.92]) g.line(x, 0.13, x, 0.98, metal, 2)
      }
      for (const v of [0.09, 0.16, 0.23]) line(0, v, 1, v, ink, 2)
      break
    }
    case 'blades': {
      rect(0, 0, 1, 1, ink + 'ad')
      const fins = divisions(n + 2, 6, 12)
      for (let j = 0; j < fins; j++) {
        const x = j / fins,
          u = (j + 0.33) / fins
        fill(metal, at(x, 0.04), at(u, 0.12), at(u, 0.975), at(x, 0.89))
        line(x, 0.04, x, 0.89, lights, 1.3)
      }
      for (const v of [0.13, 0.84]) {
        line(0, v, 1, v, ink, 2.6)
        line(0, v - 0.02, 1, v - 0.02, chalk, 1.3)
      }
      break
    }
    case 'mine': {
      // Berms and switchbacks cut into a sequence of exposed seams.
      rect(0, 0, 1, 1, wash + 'a2')
      for (let j = 0; j < stacks; j++) {
        const v = j / stacks,
          end = (j + 1) / stacks
        rect(0, v, 1, v + 0.59 / stacks, j % 2 ? (day ? '#a07156' : '#594653') : copper)
        rect(0, v + 0.61 / stacks, 1, v + 0.87 / stacks, ink + 'ac')
        line(
          j % 2 ? 0.06 : 0.94,
          v + 0.04 / stacks,
          j % 2 ? 0.94 : 0.06,
          end - 0.08 / stacks,
          metal,
          2,
        )
        line(0, end, 1, end, edge, 1.5)
        for (let i = 0; i < 3; i++) {
          const x = 0.041 + i * 0.3 + 0.13 * (j % 2)
          rect(x, v + 0.23 / stacks, x + 0.1, v + 0.48 / stacks, j % 2 ? leaf : rust)
        }
      }
      break
    }
    case 'kiln': {
      rect(0, 0, 1, 1, rust + 'b7')
      ribs(b, day, doors + 1, copper, 0.42)
      portals(band(b, 0.04, 0.41, 0.96, 0.935), day, tone, doors, true)
      beams(band(b, 0, 0, 1, 0.36), 3, ink)
      for (const y of [0.07, 0.89]) line(0, y, 1, y, edge, 2.3)
      break
    }
    case 'depot': {
      rect(0, 0, 1, 1, metal + 'ac')
      cross(band(b, 0, 0.017, 1, 0.32), panes, 1, ink, false, 2)
      for (let i = 0; i < doors; i++) {
        const g = band(b, i / doors, 0.33, (i + 1) / doors, 1)
        inset(g, day, tone, 0.07, 0.02, 0.93, 0.997)
        g.rect(0.16, 0.37, 0.84, 0.92, ink)
        for (const u of [0.21, 0.625]) {
          g.rect(u, 0.56, u + 0.165, 0.71, lights)
          g.line(u + 0.09, 0.8, u + 0.058, 1, snow, 1.6)
        }
        g.line(0.085, 0.17, 0.915, 0.17, edge, 2)
      }
      line(0, 0.3, 1, 0.3, copper, 3.3)
      break
    }
    case 'flume': {
      rect(0, 0, 1, 1, chalk + 'ae')
      for (let i = 0; i < panes; i++) {
        const u = (i + 0.22) / panes,
          s = (i + 0.78) / panes
        rect(u, 0.17, s, 0.98, ink + 'b7')
        rect(u, 0.34, s, 0.945, ocean)
        const y = 0.43 + (i % 3) * 0.07
        line(u, y, s, 0.93, glint, 2.6)
        line(s, 0.24, s, 0.96, snow, 2.5)
        rect(u, 0.87, s, 0.96, day ? '#96e3dc' : '#5cb1d9')
      }
      line(0, 0.1, 1, 0.1, ink, 2.6)
      line(0, 0.159, 1, 0.159, edge, 2.4)
      break
    }
    case 'wave': {
      bays(b, day, tone, w, stacks, 4)
      const trace = (j: number, a: number) =>
        0.39 + j * 0.167 + 0.155 * Math.cos(a * Math.PI * 2 + j * 0.43)
      for (let j = 0; j < 3; j++) {
        for (let i = 0; i < 12; i++) {
          const x = i / 12,
            s = (i + 1) / 12
          line(x, trace(j, x), s, trace(j, s), [metal, lights, lamp][j], j === 1 ? 2 : 1.25)
        }
      }
      break
    }
    default:
      return false
  }
  return true
}

function windowStrip(b: Brush, k: Kit) {
  const { day, tone, n, ink } = k
  inset(b, day, tone, 0.034, 0.066, 0.966, 0.22)
  for (let i = 1; i < n; i++) b.line(i / n, 0.066, i / n, 0.22, ink, 1.6)
}
