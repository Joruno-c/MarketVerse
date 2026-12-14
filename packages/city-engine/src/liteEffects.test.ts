import { afterEach, expect, it, vi } from 'vitest'
import { atmosphere } from './liteEffects'
import type { Aerial } from './liteProjection'

afterEach(() => vi.unstubAllGlobals())

function atmosphereView(options: Partial<Aerial['p']> = {}) {
  return {
    w: 905,
    h: 490,
    p: { day: false, weather: 'clear', ...options },
  } as Aerial
}

function drawing() {
  const make = () => ({
    createLinearGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
    fillRect: vi.fn(),
    drawImage: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(),
    beginPath: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
  })
  const pen = make()
  const scratch = make()
  const canvas = { width: 0, height: 0, getContext: () => scratch }
  const createElement = vi.fn(() => canvas)
  vi.stubGlobal('document', { createElement })
  return { canvas, createElement, scratch, pen, ctx: pen as unknown as CanvasRenderingContext2D }
}

it('移动和停稳时按原尺寸平铺天空，改宽度可复用，改高度、昼夜或雾色立即重新绘制', () => {
  const { canvas, createElement, scratch, pen, ctx } = drawing()
  const view = atmosphereView()
  atmosphere(ctx, view, 1)
  expect(scratch.fillRect).toHaveBeenCalledWith(0, 0, 128, 490)
  expect(pen.drawImage.mock.calls).toEqual(
    Array.from({ length: 8 }, (_, i) => [canvas, i * 128, 0]),
  )
  atmosphere(ctx, { ...view, quick: true, w: 610 }, 2)
  expect(scratch.fillRect).toHaveBeenCalledTimes(1)
  expect(pen.drawImage).toHaveBeenCalledTimes(13)
  atmosphere(ctx, { ...view, h: 342 }, 3)
  expect(scratch.fillRect).toHaveBeenLastCalledWith(0, 0, 128, 342)
  atmosphere(ctx, { ...atmosphereView({ day: true }), h: 342 }, 4)
  atmosphere(ctx, { ...atmosphereView({ day: true, weather: 'fog' }), h: 342 }, 5)
  expect(createElement).toHaveBeenCalledTimes(1)
  expect(scratch.fillRect).toHaveBeenCalledTimes(4)
  expect(pen.fillRect).not.toHaveBeenCalled()
})

it.each(['rain', 'snow'] as const)('天气 %s 的粒子轨迹逐帧更新，透明底色只制作一次', (weather) => {
  const { scratch, pen, ctx } = drawing()
  const view = atmosphereView({ weather })
  atmosphere(ctx, view, 1)
  const first = pen.moveTo.mock.calls[0]
  pen.moveTo.mockClear()
  atmosphere(ctx, view, 2)
  expect(pen.moveTo.mock.calls[0]).not.toEqual(first)
  expect(pen.stroke).toHaveBeenCalledTimes(6)
  expect(scratch.fillRect).toHaveBeenCalledTimes(1)
})

it('摄影、关闭动画及减少动效的静止画面保留单次渐变，不分配额外画布', () => {
  const { pen, ctx, createElement } = drawing()
  for (const state of [{ photo: true }, { reduced: true }, { animated: false }])
    atmosphere(ctx, atmosphereView(state), 0)
  expect(createElement).not.toHaveBeenCalled()
  expect(pen.fillRect).toHaveBeenCalledTimes(3)
  expect(pen.fillRect).toHaveBeenCalledWith(0, 0, 905, 490)
})
