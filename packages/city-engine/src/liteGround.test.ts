import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CityProps } from './City'
import { ground, traffic } from './liteGround'
import { drawRim, type RimLot } from './liteScenery'
import { gardenGrounds, gardenSite } from './gardens'
import { gardenAxes, half } from './gardenPaint'
import { pitch } from './layout'
import { Facades } from './liteFacades'
import { MotionBudget, drawingScale } from './liteMotion'
import { projection, home, visible } from './liteProjection'
import { InstancedMesh, OrthographicCamera } from 'three'
import { createStreets } from './streets'
import { TowerMotion } from './towerMotion'

const phone = { high: false, adaptive: true, focusSelected: true, ensureFirstPaint: true }
it('手机聚焦单个公司时补足静止画面，切换视角时继续使用拖动预算', () => {
  for (const pixels of [320 * 365, 390 * 626, 480 * 235, 844 * 354, 1000 * 600]) {
    const scale = drawingScale(phone, 48, false, pixels, 3)
    expect(scale).toBeGreaterThan(0.7)
    expect(scale).toBeLessThanOrEqual(1.25)
    expect(scale * scale * pixels).toBeLessThanOrEqual(350000.001)
    expect(drawingScale(phone, 48, true, pixels, 3)).toBe(0.7)
  }
  expect(drawingScale(phone, 48, false, 250000, 1)).toBe(1)
  expect(drawingScale(phone, 48, false, 250000, 0)).toBe(1)
  expect(drawingScale(phone, 48, false, 1000000, 3)).toBe(0.7)
})
it('无焦点、大街区、省电设置、导出和非手机视图都保留原来的预算', () => {
  for (const override of [
    { adaptive: false },
    { focusSelected: false },
    { ensureFirstPaint: false },
    { photo: true },
  ])
    expect(drawingScale({ ...phone, ...override }, 48, false, 250000, 3)).toBe(0.7)
  for (const count of [0, 97, 500]) expect(drawingScale(phone, count, false, 250000, 3)).toBe(0.7)
  expect(drawingScale({ ...phone, high: true }, 48, false, 250000, 3)).toBe(1.4)
  expect(
    drawingScale(
      { ...phone, soloPortrait: { x: 0.5, y: 0.5, width: 1, height: 0.6 } },
      1,
      false,
      250000,
      3,
    ),
  ).toBe(1.6)
})

function context() {
  let commands = 0
  const call = (...args: unknown[]) => {
    if (args.some((v) => typeof v === 'number' && !Number.isFinite(v)))
      throw Error('invalid screen coordinates')
    commands++
  }
  const gradient = () => ({ addColorStop: call })
  const ctx = new Proxy(
    {
      createLinearGradient: gradient,
      createRadialGradient: gradient,
      createPattern: () => ({}),
      drawImage: call,
      lineTo: call,
      transform: call,
      measureText: () => ({ width: 48 }),
    },
    { get: (o, key) => Reflect.get(o, key) ?? call },
  ) as unknown as CanvasRenderingContext2D
  return { ctx, commands: () => commands }
}

function scene(busy: number): CityProps {
  return {
    towers: Array.from({ length: 4 }, (_, i) => ({
      id: 'stub' + i,
      x: -(i % 2),
      z: -Math.floor(i / 2),
      sector: '金融',
      industry: '保险',
      kind: 'stock',
      market: 'US',
      symbol: 'M' + i,
      width: 2.62,
      height: 4 + i,
      change: NaN,
      activity: 0.3,
      busy,
    })),
    selected: 'stub0',
    onSelect: () => {},
    scene: 'US',
    day: false,
    panel: false,
    high: false,
    reduced: false,
    labels: false,
    reverse: false,
    hideMarks: true,
    weather: 'rain',
  }
}

describe('software aerial street layer', () => {
  afterEach(() => vi.unstubAllGlobals())
  it('近景地面按色缓存设施光斑，拖动和远景跳过独立灯光', () => {
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => context().ctx }) })
    for (const day of [false, true]) {
      const { ctx } = context()
      const draw = vi.spyOn(ctx, 'drawImage')
      const spots = () =>
        new Set(
          draw.mock.calls
            .map(([sheet]) => sheet as HTMLCanvasElement)
            .filter((s) => s.width === 56 && s.height === 56),
        )
      const p = { ...scene(0), day, scene: 'CN' as const }
      const f = projection(1000, 720, p, { ...home(), zoom: 2 })
      ground(ctx, f)
      const first = spots()
      expect(first.size).toBe(day ? 2 : 3)
      ground(ctx, projection(1000, 720, p, { ...home(), zoom: 2, yaw: 0.09 }))
      expect(spots().size).toBe(first.size)
      draw.mockClear()
      ground(ctx, { ...f, quick: true })
      expect(draw).toHaveBeenCalledTimes(1)
      ground(ctx, projection(1000, 720, p, home()))
      expect(spots().size).toBe(0)
    }
  })

  it('WebGL 设施照明复用已有静态批次，楼高和成交活动改变不重写实例', () => {
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => context().ctx }) })
    const camera = new OrthographicCamera(-36, 36, 36, -36, 0.1, 96)
    camera.position.set(0, 27, 19)
    camera.lookAt(0, 0, 0)
    camera.updateMatrixWorld()
    for (const day of [false, true]) {
      const city = createStreets(3, [], day, false, 'US')
      const state = new TowerMotion()
      const draw = (lots: CityProps['towers']) => {
        state.retarget('US', lots, false, true)
        city.userData.update(1, camera, false, state)
      }
      draw([])
      const light = city.children.find(
        (m) =>
          m instanceof InstancedMesh && m.geometry.type === 'PlaneGeometry' && m.renderOrder === 5,
      ) as InstancedMesh
      const { count, instanceMatrix } = light
      const lots = scene(0).towers
      draw(lots)
      expect(light.count).toBe(count + lots.length * (day ? 2 : 3))
      const version = instanceMatrix.version
      draw(lots.map((t) => ({ ...t, height: 8, busy: 1 })))
      expect(light.instanceMatrix).toBe(instanceMatrix)
      expect(instanceMatrix.version).toBe(version)
      draw([])
      expect(light.count).toBe(count)
    }
  })
  it('外环景物只随静止楼体绘制，转动复用单张地图，不进入持仓命中列表', () => {
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => context().ctx }) })
    const { ctx } = context()
    const p = scene(0.5)
    p.towers[0].x = -6
    p.construction = {
      sites: [
        { x: -6, z: 1 },
        { x: -6, z: 0 },
      ],
    }
    const f = projection(1280, 720, p, { ...home(), x: -6 * pitch, zoom: 1.42 })
    const rim: RimLot[] = []
    ground(ctx, f, rim)
    expect(rim.length).toBeGreaterThan(2)
    expect(rim.some((o) => o.x === -6 * pitch && (o.z === 0 || o.z === pitch))).toBe(false)
    const layer = context()
    drawRim(layer.ctx, f, rim)
    expect(layer.commands()).toBeGreaterThan(6 * rim.length)
    expect(visible(f).every((row) => p.towers.includes(row.t))).toBe(true)
    const draw = vi.spyOn(ctx, 'drawImage')
    ground(ctx, { ...f, quick: true }, rim)
    expect(rim).toHaveLength(0)
    expect(draw).toHaveBeenCalledTimes(1)
  })

  it('地面覆盖整幅图时跳过海岸填充，沿海拍摄和远景保留水面', () => {
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => context().ctx }) })
    const { ctx } = context()
    const p = scene(0)
    const linear = vi.spyOn(ctx, 'createLinearGradient')
    for (const [x, zoom] of [
      [0, 1.8],
      [6 * pitch, 1.8],
      [0, 0.42],
    ]) {
      linear.mockClear()
      const f = projection(1200, 730, p, { ...home(), x, zoom })
      ground(ctx, f)
      const sea = linear.mock.calls.some(
        ([x, y, u, v]) => x === 0 && y === 0 && u === 0 && v === f.h,
      )
      expect(sea).toBe(x !== 0 || zoom < 1)
    }
  })
  it('轻量和 WebGL 使用同一园林朝向与固定地块，四个方向共用图集与一个网格', () => {
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => context().ctx }) })
    const parks = Array.from({ length: 25 }, (_, i) =>
      gardenSite((i % 5) - 2, Math.floor(i / 5) - 2, 'empire'),
    )
    const mesh = gardenGrounds(parks, false, false)
    const pos = mesh.geometry.getAttribute('position')
    expect(pos.count).toBe(parks.length * 4)
    const { ctx } = context()
    const transform = vi.spyOn(ctx, 'transform')
    ground(
      ctx,
      projection(1350, 910, { ...scene(0), towers: [], personal: true }, { ...home(), zoom: 0.64 }),
    )
    for (const [i, park] of parks.entries()) {
      const [c, s] = gardenAxes(park)
      const x = park.x * pitch,
        z = park.z * pitch
      expect(pos.getX(i * 4)).toBeCloseTo(x + (-c + s) * half)
      expect(pos.getZ(i * 4)).toBeCloseTo(z + (-s - c) * half)
      expect(transform).toHaveBeenCalledWith(c, s, -s, c, x, z)
    }
    mesh.material.map!.dispose()
    mesh.material.dispose()
    mesh.geometry.dispose()
  })
  it('轻量夜景按实际雨棚数量复用两张光斑，转动与白天不额外铺光', () => {
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => context().ctx }) })
    const { ctx } = context()
    const draw = vi.spyOn(ctx, 'drawImage'),
      glow = vi.spyOn(ctx, 'createRadialGradient')
    const lights = () =>
      draw.mock.calls
        .map((args) => args[0] as HTMLCanvasElement)
        .filter((t) => t.width * t.height === 128 * 64)
    const p = scene(0.5)
    p.towers[0].kind = 'cash'
    const f = projection(1140, 720, p, home())
    ground(ctx, f)
    expect(glow).not.toHaveBeenCalled()
    const lamps = lights()
    expect(lamps.filter((t) => t.width === 128)).toHaveLength(4)
    expect(lamps.filter((t) => t.width === 64)).toHaveLength(3)
    ground(ctx, projection(1140, 720, p, { ...home(), yaw: 2.34 }))
    expect(new Set(lights()).size).toBe(2)
    draw.mockClear()
    ground(ctx, { ...f, quick: true })
    expect(draw).toHaveBeenCalledTimes(1)
    ground(ctx, { ...f, p: { ...p, day: true } })
    expect(lights()).toHaveLength(0)
  })
  it('轻量光影层在楼高和活动过渡中读取当帧数值，重画时不重复生成地面', () => {
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => context().ctx }) })
    const base = context()
    const { ctx } = context()
    const lines = vi.spyOn(ctx, 'lineTo')
    const p = scene(0)
    p.day = true
    const f = projection(1000, 720, p, home())
    const light = ground(base.ctx, f, [], true)!
    const count = base.commands()
    light(ctx, f)
    const first = lines.mock.calls.map((c) => c.slice())
    expect(first.length).toBeGreaterThan(0)
    lines.mockClear()
    const towers = p.towers.map((t) => ({ ...t, height: t.height + 3 }))
    light(ctx, { ...f, p: { ...p, towers } })
    expect(lines.mock.calls).toHaveLength(first.length)
    expect(lines.mock.calls).not.toEqual(first)
    expect(base.commands()).toBe(count)
    const night = projection(1000, 720, scene(0), home())
    const doors = ground(base.ctx, night, [], true)!
    const alphas: number[] = []
    vi.spyOn(ctx, 'drawImage').mockImplementation(() => {
      alphas.push(ctx.globalAlpha)
    })
    doors(ctx, night)
    doors(ctx, { ...night, p: scene(1) })
    expect(alphas).toHaveLength(16)
    expect(alphas[0]).toBeCloseTo(0.48)
    expect(alphas.at(-1)).toBeCloseTo(0.81)
    expect(ground(base.ctx, night)).toBeUndefined()
    expect(ground(base.ctx, { ...night, quick: true }, [], true)).toBeUndefined()
  })
  it('连续慢帧才降档，恢复时留出余量，暂停时间不参与下一次判断', () => {
    const budget = new MotionBudget()
    for (let i = 0; i < 3; i++) budget.sample(true, 33, 8)
    expect(budget.economy).toBe(false)
    budget.sample(false, 2200, 85)
    budget.sample(true, 33, 8)
    expect(budget.width).toBe(980)
    for (let i = 0; i < 3; i++) budget.sample(true, 33, 8)
    expect(budget.width).toBe(794)
    for (let i = 0; i < 10; i++) budget.sample(true, 16, 30)
    expect(budget.width).toBe(608)
    for (let i = 0; i < 69; i++) budget.sample(true, 16, 4)
    expect(budget.width).toBe(608)
    budget.sample(true, 16, 4)
    expect(budget.width).toBe(794)
    for (let i = 0; i < 70; i++) budget.sample(true, 16, 4)
    expect(budget.economy).toBe(false)
  })
  it.each(['enabled', 'absent', 'unsupported', 'blocked'])(
    '离屏画布 %s 时移动可复用同业小楼，楼顶与地面锚点、配色、选择和照片独立',
    (mode) => {
      let used = 0
      class Detached {
        constructor(
          public width: number,
          public height: number,
        ) {
          if (mode === 'blocked') throw new Error('2D is disabled')
        }
        getContext() {
          if (mode === 'unsupported') return null
          used++
          const { ctx } = context()
          return Object.assign(ctx, { canvas: this })
        }
      }
      vi.stubGlobal('OffscreenCanvas', mode === 'absent' ? undefined : Detached)
      vi.stubGlobal('document', {
        createElement: () => {
          const { ctx } = context()
          const canvas = { getContext: () => ctx }
          Object.assign(ctx, { canvas })
          return canvas
        },
      })
      const p = scene(1)
      p.selected = ''
      p.towers.forEach((t, i) => {
        t.height = 6.2 + i * 0.06
        t.change = i === 3 ? -2 : 2
      })
      const f = projection(900, 540, p, home(), true)
      f.economy = true
      const rows = visible(f)
      const facade = new Facades()
      const { ctx } = context()
      const draw = vi.spyOn(ctx, 'drawImage')
      const count = () =>
        draw.mock.calls.filter(([source]) => (source as HTMLCanvasElement).width === 56)
      facade.draw(ctx, f, rows)
      const tiles = count()
      expect(tiles).toHaveLength(4)
      expect(new Set(tiles.map(([image]) => image)).size).toBe(2)
      expect(used).toBe(mode === 'enabled' ? 2 : 0)
      expect(tiles.every(([image]) => (image as HTMLCanvasElement).height === 56 + 5 * 16)).toBe(
        true,
      )
      for (const [i, call] of tiles.entries()) {
        const [, , , sw, sh, x, y, w, h] = call as unknown as [
          unknown,
          number,
          number,
          number,
          number,
          number,
          number,
          number,
          number,
        ]
        expect(x + w * 0.5).toBeCloseTo(rows[i].base.x)
        expect(y + (h * sw * 0.5) / sh).toBeCloseTo(rows[i].roof.y)
        expect(y + h * (1 - (sw * 0.5) / sh)).toBeCloseTo(rows[i].base.y)
      }
      // A single mutable render copy can change shape or tint during a tween.
      const redraw = () => {
        draw.mockClear()
        facade.draw(ctx, f, visible(f))
        return count()[0][0] as HTMLCanvasElement
      }
      const front = rows[0].t
      const oldHeight = front.height
      const oldChange = front.change
      expect(redraw()).toBe(tiles[0][0])
      front.height = 13
      expect(redraw().height).toBe(56 + 10 * 16)
      front.height = oldHeight
      front.change = -oldChange
      expect(redraw()).not.toBe(tiles[0][0])
      p.reverse = true
      expect(redraw()).toBe(tiles[0][0])
      p.day = true
      expect(redraw()).not.toBe(tiles[0][0])
      front.change = oldChange
      p.day = p.reverse = false
      expect(redraw()).toBe(tiles[0][0])
      ctx.imageSmoothingEnabled = true
      const far = projection(420, 230, p, home(), true)
      far.economy = true
      facade.draw(
        ctx,
        far,
        Array.from({ length: 80 }, () => visible(far)[0]),
      )
      expect(ctx.imageSmoothingEnabled).toBe(true)
      p.selected = p.towers[0].id
      draw.mockClear()
      facade.draw(ctx, f, rows)
      expect(count()).toHaveLength(3)
      draw.mockClear()
      facade.draw(ctx, { ...f, p: { ...p, photo: true } }, rows)
      expect(count()).toHaveLength(0)
      draw.mockClear()
      facade.draw(ctx, { ...f, quick: false }, rows)
      expect(count()).toHaveLength(0)
      facade.dispose()
    },
  )
  it('仅在静止近景绘制债券楼门厅和连廊照明，旋转时保留楼体投影', () => {
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => context().ctx }) })
    const p = scene(0)
    p.high = true
    p.towers.forEach((t, i) => {
      t.market = 'CN'
      t.sector = ['可转债', '政府及政策性债', '资产支持证券', '房地产'][i]
      t.industry = i === 3 ? '房地产开发与服务' : undefined
    })
    const f = projection(1120, 720, p, home())
    const rows = visible(f)
    const facade = new Facades()
    const { ctx, commands } = context()
    const gradient = vi.spyOn(ctx, 'createLinearGradient')
    facade.draw(ctx, { ...f, quick: true }, rows)
    expect(commands()).toBeGreaterThan(100)
    expect(gradient).not.toHaveBeenCalled()
    facade.draw(ctx, f, rows)
    expect(gradient.mock.calls.length).toBeGreaterThanOrEqual(4)
    facade.dispose()
  })
  it('同色、同高的两种域名解析塔在远景仍分别保留各自的塔序', () => {
    vi.stubGlobal('OffscreenCanvas', undefined)
    vi.stubGlobal('document', {
      createElement: () => {
        const { ctx } = context()
        const canvas = { getContext: () => ctx }
        Object.assign(ctx, { canvas })
        return canvas
      },
    })
    const p = scene(0)
    p.selected = ''
    p.towers = ['ENS', 'FIDA'].map((symbol, i) => ({
      ...p.towers[i],
      symbol,
      market: 'CRYPTO',
      kind: 'crypto',
      id: 'KRAKEN:crypto:' + symbol + ':USD',
      height: 4,
      sector: '链上数据',
      industry: '域名服务',
    }))
    const f = projection(420, 230, p, home(), true)
    f.economy = true
    const { ctx } = context()
    const draw = vi.spyOn(ctx, 'drawImage')
    const facade = new Facades()
    facade.draw(ctx, f, visible(f))
    facade.draw(ctx, f, visible(f))
    const images = draw.mock.calls.map(([image]) => image)
    expect(images).toHaveLength(4)
    expect(images[0]).not.toBe(images[1])
    expect(images[2]).toBe(images[0])
    expect(images[3]).toBe(images[1])
    facade.dispose()
  })
  it('reuses the projected ground while turning, invalidating only when occupied cells change', () => {
    const surfaces = vi.fn(() => {
      const { ctx } = context()
      return { getContext: vi.fn(() => ctx) }
    })
    vi.stubGlobal('document', { createElement: surfaces })
    const { ctx } = context()
    const p = scene(1)
    const frame = projection(970, 570, p, home(), true)
    const draw = vi.spyOn(ctx, 'drawImage')
    ground(ctx, frame)
    const calls = surfaces.mock.calls.length
    const rotated = projection(970, 570, scene(0.5), { ...home(), yaw: 1.2 }, true)
    ground(ctx, rotated)
    expect(surfaces).toHaveBeenCalledTimes(calls)
    expect(draw).toHaveBeenCalledTimes(2)
    expect(draw.mock.calls[1][0]).toBe(draw.mock.calls[0][0])
    expect((draw.mock.calls[0][0] as HTMLCanvasElement).width).toBeLessThanOrEqual(1820)
    const sheet = surfaces.mock.results[0].value
    expect(sheet.getContext).toHaveBeenCalledTimes(1)
    const reserved = { ...p, construction: { sites: [{ x: 1, z: 1 }] } }
    ground(ctx, { ...rotated, p: reserved })
    ground(ctx, { ...rotated, p: reserved })
    expect(sheet.getContext).toHaveBeenCalledTimes(2)
    ground(ctx, { ...rotated, p: { ...p, construction: { sites: [{ x: 1, z: 0 }] } } })
    expect(sheet.getContext).toHaveBeenCalledTimes(3)
    ground(ctx, { ...rotated, p: { ...p, day: true } })
    expect(sheet.getContext).toHaveBeenCalledTimes(4)
    expect(surfaces.mock.calls.length).toBeGreaterThan(calls)
  })
  it('keeps sites clear, supports harbour views and draws moving vehicles separately', () => {
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => context().ctx }) })
    const { ctx, commands } = context()
    const city = scene(1)
    const frame = projection(900, 540, city, home())
    ground(ctx, frame)
    expect(commands()).toBeGreaterThan(150)
    const busy = traffic(ctx, frame, 2)!
    expect(busy.vehicles).toBeGreaterThan(0)
    expect(busy.entrances).toBe(24)
    expect(busy.pedestrians).toBeGreaterThanOrEqual(busy.entrances)
    const low = traffic(ctx, { ...frame, p: scene(0) }, 2)!
    expect(low.entrances).toBe(0)
    expect(low.vehicles).toBeLessThan(busy.vehicles)
    expect(traffic(ctx, frame, 2)).toEqual(busy)
    const harbour = projection(
      900,
      540,
      {
        ...city,
        scene: 'HK',
        weather: 'snow',
        day: true,
        construction: { sites: [{ x: 0, z: 1 }] },
      },
      { ...home(), zoom: 0.5 },
    )
    ground(ctx, harbour)
    expect(traffic(ctx, harbour, 2)?.vehicles).toBeGreaterThan(0)
    expect(traffic(ctx, { ...frame, scale: 0 }, 2)).toBeUndefined()
  })
})
