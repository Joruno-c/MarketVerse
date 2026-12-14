import { afterEach, expect, it, vi } from 'vitest'
import type { CityProps } from './City'
import { signalScale, traffic } from './liteGround'
import { home, projection } from './liteProjection'
import { canRest, RestClock } from './liteRest'
import { cycle, nextSignalChange, signal } from './routes'

const p: CityProps = {
  towers: Array.from({ length: 441 }, (_, i) => ({
    id: 'SIM/' + i,
    symbol: 'SIM' + i,
    market: 'CN',
    kind: 'stock',
    sector: '房地产',
    x: (i % 21) - 10,
    z: Math.floor(i / 21) - 10,
    width: 1.96,
    height: 3.1,
    change: 0,
    activity: 0,
    busy: 0,
  })),
  scene: 'CN',
  selected: 'SIM/220',
  day: false,
  weather: 'clear',
  high: true,
  labels: false,
  reverse: false,
  panel: false,
  reduced: false,
  adaptive: true,
  onSelect: () => {},
}

const eye = { ...home(), zoom: 2.05 }
const view = (props: Partial<CityProps> = {}) => projection(905, 720, { ...p, ...props }, eye)

afterEach(() => vi.useRealTimers())

it('视野覆盖范围含空地、未报告的活动或入口行人时继续绘制', () => {
  expect(canRest(view())).toBe(true)
  expect(canRest(projection(905, 720, p, { ...eye, x: 45 }))).toBe(false)
  expect(canRest(projection(905, 720, p, { ...eye, zoom: 0.54 }))).toBe(false)
  expect(canRest(view({ towers: p.towers.filter((t) => t.x || t.z) }))).toBe(false)
  for (const busy of [undefined, 0.01, 0.8]) {
    const towers = p.towers.map((t) => (t.x || t.z ? t : { ...t, busy }))
    expect(canRest(view({ towers }))).toBe(false)
  }
})

it('不同俯仰、朝向和跨周期时刻均不会遗漏进入视野的车和行人', () => {
  const ctx = { save() {}, restore() {}, fillRect() {} } as unknown as CanvasRenderingContext2D
  for (const yaw of [0, 0.607, 1.57, 2.8])
    for (const tilt of [0.45, 0.88, 1.32]) {
      const f = projection(905, 720, p, { ...eye, yaw, tilt })
      expect(canRest(f)).toBe(true)
      for (const t of [0, 2.8, 6.1, 11.4, 18.9, 23.1, 53, 312])
        expect(traffic(ctx, f, t)).toEqual({ vehicles: 0, pedestrians: 0, entrances: 0 })
    }
})

it('远处街区可以有活动，镜头移入活跃区后继续绘制', () => {
  const towers = p.towers.map((t) => (t.x >= 8 ? { ...t, busy: 1 } : t))
  const f = view({ towers })
  expect(canRest(f)).toBe(true)
  const ctx = { save() {}, restore() {}, fillRect() {} } as unknown as CanvasRenderingContext2D
  for (const seconds of [0, 3.6, 6, 9, 12, 16, 48])
    expect(traffic(ctx, f, seconds)).toEqual({ vehicles: 0, pedestrians: 0, entrances: 0 })
  expect(canRest(projection(905, 720, { ...p, towers }, { ...eye, x: 28 }))).toBe(false)
})

it('运动降档、动态天气、波动环、到账、建设、拍摄和基准测试均不能休眠', () => {
  expect(canRest(projection(905, 720, p, eye, true))).toBe(false)
  const actions: Partial<CityProps>[] = [
    { weather: 'rain' },
    { weather: 'snow' },
    { overlay: { id: p.selected, volatility: 0 } },
    {
      dividend: {
        amount: '1',
        currency: 'CNY',
        recordedTransactionId: 'mock',
        token: 'mock',
        fromId: p.selected,
        toId: p.towers[1].id,
        startedAt: 0,
      },
    },
    { construction: { sites: [] } },
    { photo: true },
    { benchmark: true },
    {
      capture: {
        aspect: 'original',
        look: 'original',
        edge: 1920,
        resolve: () => {},
        reject: () => {},
      },
    },
  ]
  for (const props of actions) expect(canRest(view(props))).toBe(false)
})

it('按两个方向中最先变化的信号灯安排下一帧', () => {
  const pair = (t: number) => signal(t, true) + '/' + signal(t, false)
  for (let i = 0; i < 500; i++) {
    const t = cycle + i * 0.137
    const dt = nextSignalChange(t)
    expect(dt).toBeGreaterThan(0)
    expect(pair(t + dt * 0.9999)).toBe(pair(t))
    expect(pair(t + dt + 0.0001)).not.toBe(pair(t))
  }
})

it('静止定时器扣除当前帧耗时，主动唤醒和销毁都取消旧闹钟', () => {
  vi.useFakeTimers({ toFake: ['performance', 'setTimeout', 'clearTimeout'] })
  const rest = new RestClock()
  const redraw = vi.fn(() => rest.resume())
  const start = performance.now()
  vi.advanceTimersByTime(100)
  rest.wait(start, 0, signalScale + 1, redraw)
  const due = Math.ceil(nextSignalChange(0) * 1000)
  vi.advanceTimersByTime(due - 101)
  expect(redraw).not.toHaveBeenCalled()
  vi.advanceTimersByTime(1)
  expect(redraw).toHaveBeenCalledTimes(1)
  expect(redraw.mock.results[0].value.seconds).toBeCloseTo(due * 0.001)
  expect(rest.resume()).toBeUndefined()
  rest.wait(performance.now(), 1, signalScale + 1, redraw)
  vi.advanceTimersByTime(320)
  expect(rest.resume()?.seconds).toBeCloseTo(0.32)
  rest.wait(performance.now(), 2, signalScale + 1, redraw)
  rest.cancel()
  rest.wait(performance.now(), 2, signalScale, redraw)
  expect(vi.getTimerCount()).toBe(0)
  vi.advanceTimersByTime(30000)
  expect(rest.resume()?.seconds).toBe(30)
  expect(redraw).toHaveBeenCalledTimes(1)
})
