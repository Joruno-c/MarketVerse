import { useSyncExternalStore } from 'react'

export type RenderChoice = 'auto' | 'cpu' | 'webgl'
type Backend = 'hardware' | 'software' | 'none'
type Interruption = 'context' | 'startup'
let support: Backend | undefined
let interruption: Interruption | undefined
const listeners = new Set<() => void>()

function subscribe(update: () => void) {
  listeners.add(update)
  return () => {
    listeners.delete(update)
  }
}
function getInterruption() {
  return interruption
}

// A lost context should not start a fresh heavy scene on every route or
// market change. This is document-local and never changes saved preferences.
export function pauseGraphics(reason: Interruption) {
  if (interruption) return
  interruption = reason
  for (const notify of listeners) notify()
}
export function retryGraphics() {
  if (!interruption) return
  support = undefined
  interruption = undefined
  for (const notify of listeners) notify()
}

export function detectGraphics(): Backend {
  if (support) return support
  let gl: WebGL2RenderingContext | null = null
  try {
    const canvas = document.createElement('canvas')
    // The browser can flag a severe performance penalty even when its
    // renderer string is masked. Manual WebGL can still opt in.
    gl = canvas.getContext('webgl2', {
      powerPreference: 'default',
      failIfMajorPerformanceCaveat: true,
    })
    if (!gl) {
      gl = canvas.getContext('webgl2', { powerPreference: 'default' })
      return (support = gl ? 'software' : 'none')
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    const name = String(gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER))
    // Only keep the capability decision. Never collect or store adapter names.
    support = /swiftshader|llvmpipe|softpipe|lavapipe|software|warp\b|basic render driver/i.test(
      name,
    )
      ? 'software'
      : 'hardware'
    return support
  } catch {
    return (support = 'none')
  } finally {
    try {
      gl?.getExtension('WEBGL_lose_context')?.loseContext()
    } catch {
      // Some browsers disable WebGL extensions for privacy.
    }
  }
}
export function effectiveMode(choice: RenderChoice = 'auto') {
  if (choice === 'cpu' || interruption) return 'cpu'
  const mode = detectGraphics()
  return mode === 'none' || (choice !== 'webgl' && mode === 'software') ? 'cpu' : 'webgl'
}
export function useRenderState(choice: RenderChoice) {
  const reason = useSyncExternalStore(subscribe, getInterruption)
  const actual = effectiveMode(choice)
  const fallback = choice === 'cpu' || actual === 'webgl' ? undefined : (reason ?? support)
  return { actual, fallback }
}
export function overrideMode(choice: RenderChoice) {
  const param = new URLSearchParams(location.search).get('renderer')
  return param === 'cpu' || param === 'webgl' || param === 'auto' ? param : choice
}
