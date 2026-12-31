import { expect, it, vi } from 'vitest'
import { firstSurface } from './firstSurface'

function canvas(width = 300, height = 421, alpha = 255) {
  const data = new Uint8ClampedArray(Math.min(128, width) * 4)
  for (let i = 0; i < data.length; i += 4) data[i + 3] = alpha
  const read = vi.fn(() => ({ data }))
  const ctx = { canvas: { width, height }, isContextLost: () => false, getImageData: read }
  return { ctx, read, data, check: () => firstSurface(ctx as unknown as CanvasRenderingContext2D) }
}

it('初次绘制只读中央一行，拒绝透明渐变、纯色和双色的画布', () => {
  const test = canvas()
  expect(test.check()).toBe('waiting')
  expect(test.read).toHaveBeenCalledWith(86, 210, 128, 1)
  test.data[4] = 64
  expect(test.check()).toBe('waiting')
  test.data[9] = 64
  expect(test.check()).toBe('drawn')
  const transparent = canvas(80, 115, 0)
  transparent.data[4] = 76
  transparent.data[8] = 210
  expect(transparent.check()).toBe('waiting')
  expect(transparent.read).toHaveBeenCalledWith(0, 57, 80, 1)
})
it('未分配和丢失的画布不尝试读取，临时错误等待重绘', () => {
  const test = canvas(1, 1)
  expect(test.check()).toBe('waiting')
  expect(test.read).not.toHaveBeenCalled()
  const lost = canvas()
  lost.ctx.isContextLost = () => true
  expect(lost.check()).toBe('waiting')
  expect(lost.read).not.toHaveBeenCalled()
  const failed = canvas()
  failed.read.mockImplementation(() => {
    throw new Error('read failed')
  })
  expect(failed.check()).toBe('waiting')
  expect(failed.read).toHaveBeenCalledTimes(1)
})
it('区分像素未就绪的原因，诊断不带截图、异常内容或尺寸', () => {
  const note = vi.fn()
  const probe = (x: ReturnType<typeof canvas>) =>
    firstSurface(x.ctx as unknown as CanvasRenderingContext2D, note)
  const bad = canvas(),
    lost = canvas()
  bad.read.mockImplementation(() => {
    throw new Error('do not log')
  })
  lost.ctx.isContextLost = () => true
  for (const trial of [canvas(1), lost, canvas(30, 4, 0), canvas(), bad])
    expect(probe(trial)).toBe('waiting')
  expect(note.mock.calls).toEqual([['size'], ['lost'], ['blank'], ['uniform'], ['read']])
})

it('系统禁读像素时保留可显示的画面，单次返回受限状态', () => {
  const test = canvas()
  test.read.mockImplementation(() => {
    throw Object.assign(new Error(), { name: 'SecurityError' })
  })
  expect(test.check()).toBe('restricted')
  expect(test.read).toHaveBeenCalledTimes(1)
})
