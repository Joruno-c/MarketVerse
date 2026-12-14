export type RenderChoice = 'auto' | 'cpu' | 'webgl'
type Backend = 'hardware' | 'software' | 'none'
let support: Backend | undefined
export function detectGraphics(): Backend {
  if (support) return support
  try {
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl2', { powerPreference: 'default' })
    if (!gl) return (support = 'none')
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    const name = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : ''
    // Keep only this Boolean capability decision. Never collect or store adapter names.
    support = /swiftshader|llvmpipe|softpipe|software|warp\b|basic render driver/i.test(name)
      ? 'software'
      : 'hardware'
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return support
  } catch {
    return (support = 'none')
  }
}
export function effectiveMode(choice: RenderChoice = 'auto') {
  if (choice === 'cpu') return 'cpu'
  const mode = detectGraphics()
  return mode === 'none' || (choice !== 'webgl' && mode === 'software') ? 'cpu' : 'webgl'
}
export function overrideMode(choice: RenderChoice) {
  const param = new URLSearchParams(location.search).get('renderer')
  return param === 'cpu' || param === 'webgl' || param === 'auto' ? param : choice
}
