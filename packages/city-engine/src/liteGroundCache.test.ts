import { afterEach, expect, it, vi } from 'vitest'
import type { CityProps } from './City'
import { ground, movingGround, silentRoute, traffic } from './liteGround'
import { home, projection } from './liteProjection'
import * as lanes from './routes'

function scene(busy: number, side = 5): CityProps {
  return {
    towers: Array.from({ length: side * side }, (_, i) => ({
      id: 'lot' + i,
      x: (i % side) - Math.floor(side / 2),
      z: Math.floor(i / side) - Math.floor(side / 2),
      sector: '工业',
      kind: 'stock',
      market: 'US',
      symbol: 'S' + i,
      width: 2.28,
      height: 5,
      change: 0,
      activity: 0,
      busy,
    })),
    selected: '',
    onSelect: () => {},
    scene: 'US',
    day: false,
    panel: false,
    high: true,
    reduced: false,
    labels: false,
    reverse: false,
    weather: 'clear',
  }
}

function drawing() {
  const sheets: HTMLCanvasElement[] = []
  const stamps: unknown[][] = []
  const trace: unknown[] = []
  const gradient = () => ({ addColorStop: () => {} })
  const context = (record: boolean) =>
    new Proxy(
      { createLinearGradient: gradient, createRadialGradient: gradient, createPattern: () => ({}) },
      {
        get: (o, key) =>
          Reflect.get(o, key) ??
          ((...args: unknown[]) => {
            if (record) trace.push([key, ...args])
            else if (key === 'drawImage') stamps.push(args)
          }),
      },
    ) as unknown as CanvasRenderingContext2D
  vi.stubGlobal('document', {
    createElement: () => {
      const ctx = context(false)
      const sheet = { getContext: () => ctx } as unknown as HTMLCanvasElement
      sheets.push(sheet)
      return sheet
    },
  })
  const count = (w: number, h: number) =>
    sheets.filter((s) => s.width === w && s.height === h).length
  return { ctx: context(true), trace, count, stamps, owner: context(false) }
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it('首次缩放借用同主题路面，整数像素路段铺满整张地图，转动和再次缩放直接复用', () => {
  const { ctx, owner, stamps, count } = drawing()
  const p = scene(0, 23)
  p.towers.length = 500
  ground(owner, projection(1280, 720, p, home()))
  expect(count(384, 384)).toBe(1)
  const quick = projection(905, 538, p, { ...home(), zoom: 0.64 }, true)
  movingGround(ctx, quick, owner)
  expect(count(384, 384)).toBe(1)
  // Radius 13, 27 parcels per row. Each row takes floor(1820 / 27) pixels.
  const side = 27 * 67
  expect(count(side, 67)).toBe(1)
  const strips = () =>
    stamps.filter(([tile]) => {
      const { width, height } = tile as HTMLCanvasElement
      return width === side && height === 67
    })
  expect(strips().map(([, x, y]) => [x, y])).toEqual(
    Array.from({ length: 27 }, (_, i) => [0, i * 67]),
  )
  movingGround(ctx, projection(608, 342, p, { ...home(), zoom: 0.58, yaw: 1.9 }, true), owner)
  expect(strips()).toHaveLength(27)
  movingGround(ctx, { ...quick, p: { ...p, day: true } }, owner)
  expect(strips()).toHaveLength(54)
  expect(count(384, 384)).toBe(2)
  movingGround(ctx, { ...quick, p: { ...p, scene: 'HK' } }, owner)
  expect(count(384, 384)).toBe(3)
  // Borrowing must not replace the original stationary night atlas.
  ground(owner, projection(1280, 720, p, home()))
  expect(count(384, 384)).toBe(3)
})

it('只有整轮信号周期都不可能出现的行人或车辆才可跳过，边缘和未知用地仍有交通', () => {
  const site = scene(0, 19)
  const activity = new Map(site.towers.map((t) => [lanes.activityCell(t.x, t.z), 0]))
  const routes = lanes.routes(11, 'CN')
  const span = lanes.spanFor(11)
  const q: lanes.Pose = { x: 0, z: 0, ground: 0, stride: 0, step: 0, braking: false }
  let skipped = 0,
    kept = 0
  for (const a of routes)
    for (const seconds of [0, 1.8, 4.9, 5.84, 10, 15.83, 15.84, 21, 46, 384.7, 780.6]) {
      const lap = Math.floor(lanes.phase(seconds, a.alongX) / lanes.cycle)
      if (!silentRoute(a, span, lap, activity)) {
        kept++
        continue
      }
      skipped++
      lanes.poseAt(a, seconds, span, q)
      if (lanes.admits(a, q, activity)) throw Error('遗漏有效路线')
    }
  expect(skipped).toBeGreaterThan(500)
  expect(kept).toBeGreaterThan(500)
})

it('路网提前筛选与逐个判断的绘制命令和统计一致，活跃度恢复后立即重绘', () => {
  const { ctx, trace } = drawing()
  const p = scene(0, 19)
  const f = projection(1250, 700, p, { ...home(), zoom: 0.36 }, true)
  const run = (seconds: number) => {
    trace.length = 0
    const stats = traffic(ctx, f, seconds)
    return { stats, trace: [...trace] }
  }
  for (const seconds of [1, 2, 7, 15.85, 19, 21, 26]) {
    const quiet = run(seconds)
    // Positive but below the smallest ordinary actor gate. This takes
    // the unfettered path without changing any visible admission.
    p.towers[180].busy = Number.MIN_VALUE
    expect(run(seconds)).toEqual(quiet)
    p.towers[180].busy = 0
  }
  const still = run(0)
  p.towers[180].busy = 1
  expect(run(0).stats!.entrances).toBeGreaterThan(still.stats!.entrances)
})

it('满铺街区按需生成园林和广场，旧图集不跨昼夜或分辨率使用', () => {
  const { ctx, count } = drawing()
  const city = scene(0, 15)
  const vacant = { ...city, towers: [] }
  const show = (p: CityProps, zoom = 3.5) =>
    ground(ctx, projection(1280, 720, p, { ...home(), zoom }), [])
  show(city)
  expect(count(768, 512)).toBe(0)
  expect(count(160, 160)).toBe(0)
  show(vacant)
  show(vacant)
  expect(count(768, 512)).toBe(1)
  expect(count(160, 160)).toBe(2)
  show({ ...vacant, day: true })
  expect(count(768, 512)).toBe(2)
  expect(count(160, 160)).toBe(4)
  // Both high-resolution atlases also contain this smaller mip level.
  const smaller = count(384, 256)
  show({ ...vacant, day: true }, 1)
  expect(count(384, 256)).toBe(smaller + 1)
  expect(count(768, 512)).toBe(2)
  expect(count(160, 160)).toBe(6)
})

it('低活动复用相同次序和位置的基础路线，高峰恢复全部路线，切换市场重新建表', () => {
  const { ctx, trace } = drawing()
  const routes = vi.spyOn(lanes, 'routes')
  const run = (busy: number, market = 'US') => {
    trace.length = 0
    const f = projection(1280, 720, { ...scene(busy), scene: market }, home())
    const stats = traffic(ctx, f, 19.31)!
    return { stats, trace: [...trace] }
  }
  // At 0.361 the complete fleet is considered. The first reserve gate
  // starts at 0.37, so every visible command should match the 0.36 subset.
  const normal = run(0.361)
  const filter = vi.spyOn(routes.mock.results[0].value, 'filter')
  expect(run(0.36)).toEqual(normal)
  expect(run(0.36)).toEqual(normal)
  expect(filter).toHaveBeenCalledTimes(1)
  expect(run(0.86).stats.vehicles).toBeGreaterThan(normal.stats.vehicles)
  expect(run(0.36)).toEqual(normal)
  expect(filter).toHaveBeenCalledTimes(1)
  expect(routes).toHaveBeenCalledTimes(1)
  run(0.36, 'HK')
  expect(routes).toHaveBeenCalledTimes(2)
  expect(filter).toHaveBeenCalledTimes(1)
})
