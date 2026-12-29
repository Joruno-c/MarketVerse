import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { detectGraphics, effectiveMode, pauseGraphics, retryGraphics } from './renderMode'

beforeEach(() => {
  pauseGraphics('context')
  retryGraphics()
})
afterEach(() => vi.unstubAllGlobals())

function adapter(name: string, masked = false, caveat = false) {
  const loseContext = vi.fn()
  const renderer = vi.fn(() => name)
  const webgl = {
    RENDERER: 10,
    getParameter: renderer,
    getExtension: (id: string) =>
      id === 'WEBGL_lose_context'
        ? { loseContext }
        : masked
          ? null
          : { UNMASKED_RENDERER_WEBGL: 20 },
  }
  const getContext = vi.fn((kind: string, flags: { failIfMajorPerformanceCaveat?: boolean }) =>
    kind === 'webgl2' && !(caveat && flags.failIfMajorPerformanceCaveat) ? webgl : null,
  )
  vi.stubGlobal('document', { createElement: () => ({ getContext }) })
  return { getContext, renderer, loseContext }
}

it.each([
  'Google SwiftShader',
  'ANGLE (Microsoft Basic Render Driver)',
  'Mesa llvmpipe',
  'lavapipe (LLVM 17.0.6)',
  'Apple Software Renderer',
  'D3D11 WARP',
])('自动避开 %s，保留显式精细选项并释放探测画布', (name) => {
  const { getContext, renderer, loseContext } = adapter(name)
  expect(effectiveMode('cpu')).toBe('cpu')
  expect(getContext).not.toHaveBeenCalled()
  expect(effectiveMode()).toBe('cpu')
  expect(effectiveMode('webgl')).toBe('webgl')
  expect(getContext).toHaveBeenCalledTimes(1)
  expect(renderer).toHaveBeenCalledWith(20)
  expect(loseContext).toHaveBeenCalledTimes(1)
})
it('隐藏扩展时也识别浏览器报告的严重性能问题，手动选择依然可用', () => {
  const { getContext, loseContext, renderer } = adapter('WebKit WebGL', true, true)
  expect(effectiveMode('auto')).toBe('cpu')
  expect(effectiveMode('webgl')).toBe('webgl')
  expect(getContext).toHaveBeenCalledTimes(2)
  expect(renderer).not.toHaveBeenCalled()
  expect(loseContext).toHaveBeenCalledOnce()
})
it('未提供扩展也不会把能正常渲染的硬件一律降级', () => {
  const { renderer } = adapter('WebKit WebGL', true)
  expect(effectiveMode()).toBe('webgl')
  expect(renderer).toHaveBeenCalledWith(10)
})
it('上下文中断后不在切换市场时反复初始化，重试会检查当前设备', () => {
  const h = adapter('ANGLE (Intel Xe)')
  expect(effectiveMode()).toBe('webgl')
  pauseGraphics('context')
  expect(effectiveMode('webgl')).toBe('cpu')
  expect(effectiveMode()).toBe('cpu')
  expect(h.getContext).toHaveBeenCalledTimes(1)
  const cpu = adapter('llvmpipe')
  retryGraphics()
  expect(effectiveMode()).toBe('cpu')
  expect(cpu.getContext).toHaveBeenCalledTimes(1)
  pauseGraphics('startup')
  expect(effectiveMode('webgl')).toBe('cpu')
  adapter('Apple M2')
  retryGraphics()
  expect(effectiveMode()).toBe('webgl')
})
it('无上下文时不会尝试载入精细场景', () => {
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => null }) })
  expect(detectGraphics()).toBe('none')
  expect(effectiveMode('webgl')).toBe('cpu')
})
it('探测抛错也会释放资源', () => {
  const { renderer, loseContext } = adapter('GPU')
  renderer.mockImplementation(() => {
    throw Error('unavailable')
  })
  expect(effectiveMode('webgl')).toBe('cpu')
  expect(loseContext).toHaveBeenCalledOnce()
})
