import { useLayoutEffect, useRef, useState } from 'react'

// Reuse the small quotation card in short browser windows. Only layout
// changes here. Native access, sources and rate limits still use phoneBuild.
export function useShortScreen() {
  const [media] = useState(() =>
    window.matchMedia('(max-width: 800px) and (max-height: 730px), (max-height: 510px)'),
  )
  const [short, setShort] = useState(() => media.matches)
  useLayoutEffect(() => {
    const update = () => setShort(media.matches)
    media.addEventListener('change', update)
    update()
    return () => media.removeEventListener('change', update)
  }, [media])
  return short
}

// Convert the free rectangle between the title, controls and quote sheet to
// fractions of the actual canvas parent. A software renderer uses fewer pixels
// than a retina display. Both must still aim for exactly the same space.
type Box = Pick<DOMRectReadOnly, 'top' | 'left' | 'bottom' | 'right' | 'width' | 'height'>
export function freeFrame(stage: Box, title: Box, panel: Box, camera: Box) {
  if (stage.width <= 0 || stage.height <= 0 || panel.height <= 0) return
  const side = panel.left - stage.left >= stage.width * 0.4 && panel.width < stage.width * 0.6
  const right = side ? panel.left - 8 : stage.right
  const top = Math.max(stage.top, title.bottom + 6)
  const bottom = Math.min(camera.top - 6, side ? stage.bottom : panel.top - 6)
  if (bottom - top < 54 || right - stage.left < 100) return
  return {
    x: ((right - stage.left) * 0.5) / stage.width,
    y: ((top + bottom) * 0.5 - stage.top) / stage.height,
    width: (right - stage.left) / stage.width,
    height: (bottom - top) / stage.height,
  }
}
const fallback = { x: 0.5, y: 0.42, width: 1, height: 0.42 }
export function usePortraitArea(active: boolean, listingId?: string) {
  const stage = useRef<HTMLElement>(null)
  const [area, frame] = useState(fallback)
  useLayoutEffect(() => {
    const root = stage.current
    if (!active || !root) return
    const heading = root.querySelector<HTMLElement>(':scope > .city-title')
    const card = root.querySelector<HTMLElement>(':scope > #market-asset-panel')
    const controls = root.querySelector<HTMLElement>(':scope > .camera')
    if (!heading || !card || !controls) return
    const measure = () => {
      if (card.classList.contains('quote-expanded') || heading.dataset.filters === 'true') return
      const bounds = freeFrame(
        root.getBoundingClientRect(),
        heading.getBoundingClientRect(),
        card.getBoundingClientRect(),
        controls.getBoundingClientRect(),
      )
      if (bounds)
        frame((current) =>
          current.x === bounds.x &&
          current.y === bounds.y &&
          current.width === bounds.width &&
          current.height === bounds.height
            ? current
            : bounds,
        )
    }
    const observer = new ResizeObserver(measure)
    for (const item of [root, heading, card, controls]) observer.observe(item)
    measure()
    return () => observer.disconnect()
    // Changing the active listing replaces the entire quotation panel.
    // Reattach observers even when both panels initially have the same size.
  }, [active, listingId])
  return { stage, area: active ? area : undefined }
}
