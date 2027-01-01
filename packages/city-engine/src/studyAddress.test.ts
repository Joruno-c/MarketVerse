import { expect, it } from 'vitest'
import { surfaces, type Piece } from './architecture'
import { addresses, type Scheme } from './studyAddress'
import { elevationKit } from './studyKit'
import { flatWall, pitched, pitchFinish, ribbon, serviceRoof } from './studyReturns'
import { bentWall, rimSeam } from './studyBends'
import type { Brush } from './studyFinish'

function meter() {
  const geometry: number[][] = [],
    colors: string[] = []
  const at = (x: number, y: number) => ({ x, y })
  const stroke: Brush['stroke'] = (a, b, color, width) => {
    if (!Number.isFinite(width) || width <= 0) throw Error('无效线宽')
    geometry.push([a.x, a.y, b.x, b.y])
    colors.push(color)
  }
  const pen: Brush = {
    at,
    stroke,
    line(x, y, u, v, color, width = 1) {
      stroke(at(x, y), at(u, v), color, width)
    },
    rect(x, y, u, v, color) {
      geometry.push([x, y, u, v])
      colors.push(color)
    },
    fill(color, ...points) {
      geometry.push(points.flatMap(({ x, y }) => [x, y]))
      colors.push(color)
    },
  }

  return { geometry, colors, pen }
}

type Mode = 'main' | 'return' | 'ring' | 'shell' | 'roof' | 'eaves' | 'slope'
const sketch = (plan: Scheme, day: boolean, w: number, h: number, mode: Mode) => {
  const { geometry, colors, pen } = meter()
  const kit = elevationKit(plan, day, w, h)
  switch (mode) {
    case 'main':
      flatWall(pen, kit, true, surfaces.enamel)
      break
    case 'return':
      flatWall(pen, kit, false, surfaces.cooler)
      break
    case 'ring':
      bentWall(pen, kit, 35, 36, true, true)
      rimSeam(pen, kit, 35)
      break
    case 'shell':
      bentWall(pen, kit, 0, 14, false, false)
      break
    case 'roof':
      serviceRoof(pen, kit)
      break
    case 'slope':
      pitchFinish(pen, kit, surfaces.atrium)
      break
    case 'eaves':
      ribbon(pen, kit)
      break
  }
  return { geometry, colors }
}

const all = Object.entries(addresses).map(([id, plan]) => ({ id, plan: plan! }))

it('变换昼夜时保留每个分格，窄窗和大厂房都严格落在自己的墙、屋面或环段内', () => {
  const covered = new Set<string>()
  const color = /^#[\da-f]{6}([\da-f]{2})?$/
  for (const { id, plan } of all) {
    const type = plan.slice(1, 5).join('.')
    if (covered.has(type)) continue
    covered.add(type)
    for (const [w, h, modes] of [
      [0.101, 0.206, ['main', 'eaves', 'slope']],
      [1.12, 1.73, ['main', 'return', 'roof', 'ring', 'shell']],
      [2.64, 4.51, ['main', 'ring']],
    ] as const)
      for (const mode of modes) {
        const a = sketch(plan, true, w, h, mode),
          b = sketch(plan, false, w, h, mode)
        const label = [id, mode, w, h].join(' ')
        if (!a.geometry.length || a.geometry.length > 241)
          throw Error(label + ' 笔画数 ' + a.geometry.length)
        if (a.geometry.some((p) => p.some((x) => !Number.isFinite(x) || x < 0 || x > 1)))
          throw Error(label + ' 坐标越界')
        if (
          a.geometry.length !== b.geometry.length ||
          a.geometry.some(
            (p, i) => p.length !== b.geometry[i].length || p.some((x, j) => x !== b.geometry[i][j]),
          )
        )
          throw Error(label + ' 改变轮廓')
        if (
          [...a.colors, ...b.colors].some((s) => !color.test(s)) ||
          !a.colors.some((s, i) => s !== b.colors[i])
        )
          throw Error(label + ' 昼夜配色失效')
      }
  }
  expect(covered.size).toBeGreaterThan(100)
}, 20000)

it('低矮的山墙与金字顶铺瓦，不能把倾斜的高楼、贮罐和悬挑车斗当成尖顶', () => {
  const shape = (width: number, height: number, profile: Piece['profile'], round = false) =>
    pitched({ pos: [0, 0, 0, width, height, 1.8], profile, round })
  expect(shape(2.41, 1.09, [1, 1, 0.07, 0.98])).toBe(true)
  expect(shape(1.8, 0.7, [1, 1, 0.1, 0.1])).toBe(true)
  expect(shape(0.26, 4.1, [1, 1, 0.99, 0.35])).toBe(false)
  expect(shape(1.1, 0.56, [1, 1, 0.27, 0.27], true)).toBe(false)
  expect(shape(2.51, 0.43, [0.89, 0.93, 1, 1])).toBe(false)
  expect(shape(1.7, 0.88, undefined)).toBe(false)
})

it('不同造型在相同材质、长宽和光照下也保留各自的墙面结构', () => {
  const plans = new Set(all.map((t) => t.plan[1]))
  const profiles = new Set<string>()
  for (const form of plans) {
    const sample = sketch(['glass', form, 'glacier', 'ledge', 4], true, 2, 3, 'main')
    const commands = JSON.stringify(sample.geometry)
    expect(profiles.has(commands), form).toBe(false)
    profiles.add(commands)
  }
  expect(plans.size).toBeGreaterThanOrEqual(36)
})
