// Browser-only probe. Supply real Shift + pointerdown from Playwright, then
// drive the same orbit as a function of elapsed time, independent of FPS.
export async function frameSample(
  node: HTMLElement,
  options: { x: number; y: number; cpu: boolean; opacity: string },
) {
  const canvas = node.querySelector('canvas')!
  const gl = options.cpu ? null : canvas.getContext('webgl2')
  if (options.cpu ? !canvas.getContext('2d') : !gl) throw Error('画布与目标后端不符')
  const gpu = gl?.getExtension('WEBGL_debug_renderer_info')
  const adapter = gl
    ? String(gl.getParameter(gpu?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER))
    : 'Canvas 2D'
  const raf = () => new Promise<number>((ok) => requestAnimationFrame(ok))
  const sizes = new Set<string>()
  let calls = 0,
    tri = 0
  const ops = [
    'drawArrays',
    'drawElements',
    'drawArraysInstanced',
    'drawElementsInstanced',
  ] as const
  if (gl)
    for (const op of ops)
      Object.defineProperty(gl, op, {
        configurable: true,
        value: new Proxy(gl[op], {
          apply(fn, that, args) {
            calls++
            if (args[0] === gl.TRIANGLES)
              tri +=
                Math.floor(args[op.startsWith('drawArrays') ? 2 : 1] / 3) *
                (op.endsWith('Instanced') ? args.at(-1) : 1)
            return Reflect.apply(fn, that, args)
          },
        }),
      })
  try {
    const gaps: number[] = []
    const begin = await raf()
    let start = 0,
      last = 0,
      now = begin,
      draws = 0,
      triangles = 0
    let camera = node.dataset.camera,
      frames = node.dataset.frames
    const origin = camera
    while (!start || now - start < 30000) {
      canvas.dispatchEvent(
        new PointerEvent('pointermove', {
          bubbles: true,
          buttons: 1,
          shiftKey: true,
          pointerType: 'mouse',
          pointerId: 1,
          isPrimary: true,
          clientX: options.x + 0.06 * (now - begin),
          clientY: options.y,
        }),
      )
      now = await raf()
      if (
        !canvas.isConnected ||
        gl?.isContextLost() ||
        node.dataset.otherOpacity !== options.opacity ||
        document.hidden
      )
        throw Error('场景失效或聚焦丢失')
      if (now - begin >= 5000 && !start) {
        start = last = now
      } else if (
        start &&
        camera !== node.dataset.camera &&
        (gl ? calls > 0 : frames !== node.dataset.frames)
      ) {
        gaps.push(now - last)
        last = now
        sizes.add(canvas.width + 'x' + canvas.height)
        draws += calls
        triangles += tri
      }
      camera = node.dataset.camera
      frames = node.dataset.frames
      calls = tri = 0
    }
    if (gaps.length < 20 || origin === camera) throw Error('有效运动帧不足')
    const p95Ms = [...gaps].sort((a, b) => a - b)[Math.ceil(gaps.length * 0.95) - 1]
    return {
      adapter,
      buffers: [...sizes].sort(),
      origin,
      elapsedMs: now - start,
      frames: gaps.length,
      fps: (gaps.length * 1000) / (now - start),
      p95Ms,
      draws: gl ? draws / gaps.length : null,
      triangles: gl ? triangles / gaps.length : null,
      over100: gaps.filter((x) => x > 100).length,
    }
  } finally {
    if (gl) for (const op of ops) Reflect.deleteProperty(gl, op)
  }
}
