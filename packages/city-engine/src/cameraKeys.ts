// Distances are CSS pixels, independent of renderer resolution and frame rate.
const directions: Record<string, readonly [number, number]> = {
  arrowup: [0, -1],
  w: [0, -1],
  arrowdown: [0, 1],
  s: [0, 1],
  arrowleft: [-1, 0],
  a: [-1, 0],
  arrowright: [1, 0],
  d: [1, 0],
}

const input = [
  'input',
  'textarea',
  'select',
  '[contenteditable]:not([contenteditable="false"])',
  '[role="slider"]',
  '[role="textbox"]',
  '[role="combobox"]',
  '[role="menu"]',
  '[role="listbox"]',
  '[role="tablist"]',
  '[role="grid"]',
  '[role="spinbutton"]',
  '[role="radiogroup"]',
].join(',')

export const cameraHint = '城市俯视图。方向键、WASD 或鼠标拖动平移，按住 Shift 拖动旋转，滚轮缩放。'

export function bindCameraKeys(canvas: HTMLCanvasElement, move: (dx: number, dy: number) => void) {
  const held = new Map<string, readonly [number, number]>()
  const window = canvas.ownerDocument?.defaultView
  if (!window) return () => {}
  const doc = canvas.ownerDocument
  let raf = 0,
    last = 0
  const reset = () => {
    held.clear()
    window.cancelAnimationFrame(raf)
    raf = 0
  }
  const allowed = () => {
    if (doc.hidden || !canvas.isConnected || !canvas.clientWidth || !canvas.clientHeight)
      return false
    const focus = doc.activeElement
    if (focus?.closest(input)) return false
    const dialog = doc.querySelector(
      'dialog[open], [aria-modal="true"], [role="dialog"]:not([hidden])',
    )
    if (dialog && !dialog.contains(canvas)) return false
    if (focus?.tagName === 'CANVAS' && focus !== canvas) return false
    return !canvas.closest('[inert],[hidden],[aria-hidden="true"]')
  }
  const tick = (time: number) => {
    if (!held.size || !allowed()) return reset()
    let x = 0,
      y = 0
    for (const [dx, dy] of held.values()) {
      x += dx
      y += dy
    }
    x = Math.sign(x)
    y = Math.sign(y)
    const scale =
      (Math.min(0.05, Math.max(0, (time - last) / 1000)) * 420) / (Math.hypot(x, y) || 1)
    last = time
    if (scale && (x || y)) move(x * scale, y * scale)
    raf = window.requestAnimationFrame(tick)
  }
  const down = (e: KeyboardEvent) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.isComposing || e.defaultPrevented) return
    const key = e.key.toLowerCase()
    if (!Object.hasOwn(directions, key) || !allowed()) return
    e.preventDefault()
    if (e.repeat || held.has(key)) return
    const delta = directions[key]
    held.set(key, delta)
    if (raf) return
    move(delta[0] * 16, delta[1] * 16)
    last = performance.now()
    raf = window.requestAnimationFrame(tick)
  }
  const up = (e: KeyboardEvent) => {
    if (held.delete(e.key.toLowerCase()) && !held.size) reset()
  }
  window.addEventListener('keydown', down)
  window.addEventListener('keyup', up)
  window.addEventListener('blur', reset)
  doc.addEventListener('visibilitychange', reset)
  doc.addEventListener('focusin', reset)
  canvas.addEventListener('pointerdown', reset)
  return () => {
    reset()
    window.removeEventListener('keydown', down)
    window.removeEventListener('keyup', up)
    window.removeEventListener('blur', reset)
    doc.removeEventListener('visibilitychange', reset)
    doc.removeEventListener('focusin', reset)
    canvas.removeEventListener('pointerdown', reset)
  }
}
