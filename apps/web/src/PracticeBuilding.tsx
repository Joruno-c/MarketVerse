import { useEffect, useRef } from 'react'
import { usePrefs } from './state'
import type { PracticeIdentity } from './practiceStudio'

// Keep the logo, name, code and action usable even if the second scene
// cannot be drawn. A hidden tile never requests the renderer.
export function PracticeBuilding({ q, order }: { q: PracticeIdentity; order: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const sites = usePrefs((s) => s.streetSites === true)
  const { id, kind, market, symbol, name, sector, industry } = q
  useEffect(() => {
    const canvas = ref.current
    if (!canvas || typeof ResizeObserver === 'undefined') return
    let current = true
    let frame = 0
    let pending = false
    const canPaint = () => current && canvas.isConnected && canvas.clientWidth > 0
    const check = new ResizeObserver(() => {
      if (pending || !canPaint()) return
      pending = true
      void import('./practiceStudio')
        .then(async ({ preparePractice }) => {
          if (!current) return
          const draw = await preparePractice(
            { id, kind, market, symbol, name, sector, industry },
            sites,
          )
          if (!current) return
          let wait = order
          function paint() {
            if (!canvas || !canPaint()) {
              pending = false
              return
            }
            if (wait > 0) {
              wait -= 1
              frame = requestAnimationFrame(paint)
              return
            }
            try {
              if (draw(canvas)) canvas.dataset.sample = symbol
            } catch {
              // The image is decorative. A lost context leaves all actions intact.
            }
          }
          frame = requestAnimationFrame(paint)
        })
        .catch(() => {})
    })
    check.observe(canvas)
    return () => {
      current = false
      check.disconnect()
      cancelAnimationFrame(frame)
      delete canvas.dataset.sample
    }
  }, [id, kind, market, symbol, name, sector, industry, order, sites])
  return <canvas width={1} height={1} className="dt-sample" aria-hidden ref={ref} />
}
