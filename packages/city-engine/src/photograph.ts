import type * as T from 'three'
export type Aspect = 'original' | '16:9' | '3:2' | '1:1' | '9:16'
export const looks = {
  original: 'none',
  film: 'contrast(1.09) saturate(1.18) sepia(0.13)',
  silver: 'grayscale(1) contrast(1.14)',
  twilight: 'saturate(1.28) hue-rotate(14deg) brightness(1.1)',
}
export type Look = keyof typeof looks
export interface PhotoRequest {
  aspect: Aspect
  edge: 1920 | 2560
  look: Look
  resolve: (image: Blob, width: number, height: number) => void
  reject: (message: string) => void
}
export function viewfinder(width: number, height: number, aspect: Aspect, edge: number) {
  const [a, b] = aspect === 'original' ? [width, height] : aspect.split(':').map(Number)
  const w = Math.min(width, (height * a) / b),
    h = Math.min(height, (width * b) / a)
  const k = edge / Math.max(w, h)
  return {
    x: (width - w) / 2,
    y: (height - h) / 2,
    w,
    h,
    width: Math.round(w * k),
    height: Math.round(h * k),
  }
}

/** Render with the same default-framebuffer colour transform, without retaining a full
 * drawing buffer during normal operation. Restore the viewport even on allocation failure. */
export function photograph(
  renderer: T.WebGLRenderer,
  scene: T.Scene,
  camera: T.OrthographicCamera,
  viewport: { width: number; height: number },
  request: PhotoRequest,
) {
  const { width, height, w, h, x, y } = viewfinder(
    viewport.width,
    viewport.height,
    request.aspect,
    request.edge,
  )
  const shot = camera.clone()
  const out = document.createElement('canvas')
  out.width = width
  out.height = height
  const context = out.getContext('2d', { alpha: false })
  const fail = () => request.reject('无法生成照片，请切换到 1920 像素或恢复原色后重试。')
  if (!context || width < 1 || height < 1 || renderer.getContext().isContextLost()) {
    fail()
    return
  }
  const prior = camera.view
  shot.setViewOffset(
    prior?.enabled ? prior.fullWidth : viewport.width,
    prior?.enabled ? prior.fullHeight : viewport.height,
    (prior?.enabled ? prior.offsetX : 0) + x,
    (prior?.enabled ? prior.offsetY : 0) + y,
    w,
    h,
  )
  shot.updateMatrixWorld()
  const ratio = renderer.getPixelRatio()
  try {
    renderer.setDrawingBufferSize(width, height, 1)
    renderer.render(scene, shot)
    if (
      renderer.domElement.width !== width ||
      renderer.domElement.height !== height ||
      renderer.getContext().isContextLost()
    )
      throw new Error()
    if (request.look !== 'original' && !('filter' in context)) throw new Error()
    context.filter = looks[request.look]
    context.drawImage(renderer.domElement, 0, 0)
    out.toBlob((blob) => {
      if (blob) request.resolve(blob, width, height)
      else fail()
    }, 'image/png')
  } catch {
    fail()
  } finally {
    renderer.setDrawingBufferSize(viewport.width, viewport.height, ratio)
  }
}
