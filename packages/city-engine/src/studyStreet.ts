import type { Brush } from './studyFinish'
import { bays, beams, cross, frame, inset, portals, ribs } from './studyCladding'
import { band, divisions, lantern, type Kit } from './studyKit'

// Building rhythms follow the corresponding block. Floors are a drawing
// convention for the model, not a reported storey count at the address.
export function streetWall(b: Brush, k: Kit) {
  const { at, fill, rect, line } = b
  const {
    theme,
    day,
    w,
    n,
    rhythm,
    rows,
    tone,
    metal,
    ink,
    wash,
    glint,
    chalk,
    lit,
    edge,
    copper,
    lamp,
    leaf,
    fern,
    rust,
    snow,
  } = k
  const lights = day ? '#f5fcf0' : '#ffe49f'
  const entrance = divisions(w * 1.6, 1, 4)
  const piers = divisions(n / 2, 2, 5)
  const window = (pen: Brush, levels = rows, columns: number = rhythm) =>
    bays(pen, day, tone, w, levels, columns)
  switch (theme) {
    case 'ledger': {
      // Pale ends, dark reveal and paired walkways.
      rect(0, 0, 1, 1, metal + 'd5')
      window(band(b, 0.085, 0.04, 0.915, 0.81), Math.max(1, rows - 1))
      for (const x of [0.035, 0.94]) {
        rect(x, 0.05, x + 0.025, 0.94, ink + 'ab')
        line(x + 0.02, 0.04, x + 0.02, 0.94, lights)
      }
      line(0, 0.82, 1, 0.82, copper, 2.6)
      portals(band(b, 0.09, 0.82, 0.91, 1), day, tone, entrance)
      break
    }
    case 'shaft': {
      window(b, rows, Math.max(3, rhythm - 1))
      for (let j = 1; j < piers; j++) {
        const x = j / piers,
          step = 0.042 / piers,
          y = (j % 2) * 0.08
        rect(x - step * 1.8, y, x + step * 1.8, 0.97, chalk)
        rect(x, y, x + step * 1.8, 0.97, ink + '9f')
        line(x, 0, x, 0.98, glint, 1.2)
      }
      rect(0, 0.92, 1, 1, ink + 'b0')
      line(0.04, 0.93, 0.96, 0.93, lights, 1.9)
      break
    }
    case 'bronze': {
      window(b, rows, 3)
      ribs(b, day, piers, copper, 0.24, 0.025, 0.99)
      for (let j = 0; j < rows; j += 2) {
        const y = (j + 0.21) / rows
        line(0, y, 1, y, edge, 1.6)
        line(0.26, y, 0.74, y, lights, 2.1)
      }
      break
    }
    case 'arcade': {
      // Stone cornice, arcaded stoa and a luminous clerestory.
      rect(0, 0, 1, 1, day ? '#d2b895' : '#605269')
      const count = divisions(w * rhythm, 2, 7)
      portals(band(b, 0, 0.155, 1, 0.985), day, tone, count, true)
      rect(0.02, 0.035, 0.98, 0.13, ink + 'bf')
      for (let i = 0; i < count; i++) {
        const x = (i + 0.5) / count
        rect(x - 0.26 / count, 0.055, x + 0.26 / count, 0.11, lit + 'ab')
        line(i / count, 0.2, i / count, 0.95, snow, 2.1)
      }
      line(0, 0.16, 1, 0.16, edge, 2.5)
      break
    }
    case 'pagoda': {
      const steps = divisions(rows * 0.6, 1, 4)
      for (let r = 0; r < steps; r++) {
        const y = r / steps,
          h = 1 / steps
        rect(0, y, 1, y + h, ink)
        window(band(b, 0.06, y + h * 0.39, 0.94, y + h * 0.93), 1, 3)
        fill(
          wash,
          at(0, y + 0.04 * h),
          at(1, y + 0.04 * h),
          at(0.85, y + 0.31 * h),
          at(0.15, y + 0.31 * h),
        )
        line(0, y + 0.06 * h, 0.16, y + 0.24 * h, edge, 2)
        line(0.16, y + 0.24 * h, 0.84, y + 0.24 * h, edge, 2)
        line(0.84, y + 0.24 * h, 1, y + 0.06 * h, edge, 2)
        for (const x of [0.1, 0.9]) rect(x - 0.017, y + 0.28 * h, x + 0.017, y + 0.91 * h, rust)
      }
      break
    }
    case 'garden': {
      window(b, rows, 4)
      for (let j = 0; j < rows; j++) {
        const y = (j + 0.96) / rows
        const x = (j % 3) * 0.19
        rect(x, y - 0.16 / rows, x + 0.61, y, leaf)
        for (let i = 0; i < 3; i++) {
          const u = x + 0.028 + 0.18 * i
          rect(u, y - (i % 2 ? 0.2 : 0.26) / rows, u + 0.148, y - 0.09 / rows, i % 2 ? leaf : fern)
        }
        line(x, y, x + 0.61, y, snow, 1.8)
      }
      break
    }
    case 'frame': {
      window(b, Math.max(1, rows - 1), 3)
      rect(0, 0, 0.07, 1, chalk)
      rect(0.93, 0, 1, 1, chalk)
      line(0.07, 0.01, 0.07, 0.98, ink, 1.6)
      line(0.91, 0.02, 0.91, 0.98, ink, 1.4)
      for (const v of [0, 0.5, 0.95]) {
        rect(0, v, 1, v + 0.045, chalk)
        line(0, v + 0.045, 1, v + 0.045, ink, 1.2)
      }
      break
    }
    case 'sail': {
      window(b, rows, 4)
      for (let i = 0; i < piers; i++) {
        const x = (i + 0.14) / piers
        fill(glint + '55', at(x, 0.01), at(Math.min(1, x + 0.16), 0.49), at(x + 0.36 / piers, 0.99))
        line(x, 0.02, x + 0.36 / piers, 0.98, day ? snow : lit, 1.5)
      }
      line(0.08, 0.98, 0.96, 0.02, chalk, 2.1)
      break
    }
    case 'cable': {
      window(b, divisions(rows * 0.62), 3)
      const h = divisions(rows * 0.4, 1, 3)
      cross(band(b, 0, 0.03, 1, 0.96), piers, h, metal, false, 2.8)
      for (let i = 1; i < piers; i++) line(i / piers, 0, i / piers, 1, ink, 1.4)
      line(0, 0.7, 1, 0.7, lights, 1.8)
      line(0, 0.74, 1, 0.74, metal, 2.9)
      break
    }
    case 'atrium': {
      rect(0, 0, 1, 1, wash + 'c0')
      inset(b, day, tone, 0.17, 0.015, 0.83, 0.985)
      fill(glint + '75', at(0.17, 0), at(0.62, 0), at(0.78, 1), at(0.62, 1))
      for (let i = 1; i < rows; i++) {
        const v = i / rows
        line(0.07, v, 0.93, v, ink, 2)
        line(0.08, v, 0.92, v, metal, 1.25)
      }
      for (const u of [0.09, 0.17, 0.48, 0.52, 0.83, 0.91]) line(u, 0.015, u, 0.99, metal, 1.9)
      portals(band(b, 0.18, 0.72, 0.82, 1), day, tone, entrance)
      break
    }
    case 'stage': {
      window(b, rows, 3)
      rect(0.12, 0.08, 0.88, 0.71, ink)
      inset(b, day, tone, 0.15, 0.12, 0.85, 0.68)
      fill(
        glint + '6a',
        at(0.15, 0.63),
        at(0.52, 0.25),
        at(0.68, 0.45),
        at(0.85, 0.17),
        at(0.85, 0.68),
        at(0.15, 0.68),
      )
      for (let j = 0; j < piers; j++) {
        const x = 0.2 + (0.6 * j) / piers
        rect(x, 0.52, x + 0.31 / piers, 0.65, j % 2 ? glint : lit + '9b')
      }
      for (const v of [0.09, 0.731]) line(0.11, v, 0.89, v, day ? copper : edge, 2.4)
      rect(0.025, 0.03, 0.071, 0.976, rust)
      break
    }
    case 'loom': {
      window(b, divisions(rows * 0.5), 3)
      const reps = divisions(rows * 0.65, 2, 5)
      for (let j = 0; j < reps; j++)
        for (let i = 0; i < piers; i++) {
          const x = i / piers,
            y = j / reps,
            v = (j + 0.4) / reps,
            z = (i + 1) / piers
          const tone = (i + j) % 2 ? lamp : metal
          line(x, y, (x + z) * 0.5, v, tone, 2)
          line((x + z) * 0.5, v, z, y, tone, 1.4)
        }
      line(0.08, 0.095, 0.08, 0.79, rust, 3)
      break
    }
    case 'relief': {
      rect(0, 0, 1, 1, chalk + 'a6')
      for (let j = 0; j < divisions(rows, 1, 6); j++) {
        const count = divisions(rows, 1, 6)
        const v = (j + 0.13) / count,
          z = (j + 0.87) / count
        for (let i = 0; i < divisions(n, 2, 5); i++) {
          const c = divisions(n, 2, 5)
          const x = (i + 0.17) / c,
            s = (i + 0.83) / c
          rect(x, v, s, z, wash)
          rect(x, v, s, v + 0.13 / count, (i + j) % 3 ? glint : lit)
          line(s, v, s, z, ink, 1.3)
          line(x, z, s, z, snow, 1.5)
        }
      }
      break
    }
    case 'brick': {
      rect(0, 0, 1, 1, day ? '#9e5443' : '#573241')
      const courses = divisions(rows * 2, 3, 11)
      for (let j = 0; j < courses; j++) {
        const v = (j + 1) / courses
        line(0, v, 1, v, lamp + '74', 0.85)
        for (let i = 0; i < piers; i++) {
          const x = (i + 0.27 + (j % 2) * 0.45) / piers
          line(x, j / courses, x, v, ink + '7f', 0.82)
        }
      }
      portals(band(b, 0, 0.19, 1, 0.94), day, tone, piers, true)
      for (const v of [0.105, 0.94]) line(0, v, 1, v, chalk, 2)
      break
    }
    case 'veranda': {
      const levels = divisions(rows * 0.68, 1, 5)
      window(b, levels, 3)
      for (let j = 0; j < levels; j++) {
        const v = (j + 0.99) / levels,
          y = v - 0.25 / levels
        rect(0.04, y, 0.96, v, snow + '5e')
        line(0.04, y, 0.96, y, lights, 1.35)
        line(0, v, 1, v, metal, 2.4)
        for (let i = 1; i < piers; i++) line(i / piers, y, i / piers, v, ink, 1)
        rect(0.11, v - 0.1 / levels, 0.32, v, leaf)
      }
      break
    }
    case 'hotel': {
      window(b, rows, Math.min(5, rhythm))
      for (let j = 0; j < rows; j++) {
        const x = j % 2 ? 0.15 : 0.58,
          y = (j + 0.8) / rows
        line(x, y, x + 0.29, y, ink, 3)
        line(x, y - 0.08 / rows, x + 0.29, y - 0.08 / rows, lights, 1.2)
      }
      for (const x of [0.04, 0.96]) line(x, 0, x, 1, copper, 2.8)
      break
    }
    case 'grid': {
      window(b, rows, rhythm)
      for (let i = 0; i <= n; i++) line(i / n, 0, i / n, 1, ink, 1.8)
      for (let j = 0; j <= rows; j++) line(0, j / rows, 1, j / rows, ink, 1.25)
      frame(b, day, 0.022)
      break
    }
    case 'wicket': {
      // Street-facing displays sheltered by a fabric awning.
      rect(0, 0, 1, 1, ink + 'be')
      portals(band(b, 0.02, 0.23, 0.98, 1), day, tone, entrance)
      for (let i = 0; i < n; i++) {
        const x = i / n,
          s = (i + 1) / n
        rect(x, 0.14, s, 0.265, i % 2 ? metal : copper)
        rect(x, 0.265, s, 0.32, i % 2 ? snow : edge)
      }
      for (const x of [0.09, 0.91]) lantern(b, x, 0.46, 0.035, lit)
      break
    }
    case 'shade': {
      window(b, rows, 4)
      beams(b, divisions(rows * 1.8, 3, 9), metal, 0.4)
      line(0.09, 0, 0.09, 1, ink, 1.6)
      line(0.91, 0, 0.91, 1, ink, 1.6)
      break
    }
    default:
      return false
  }
  return true
}
