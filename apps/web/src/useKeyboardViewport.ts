import { useLayoutEffect, type RefObject } from 'react'

// Some mobile WebViews keep 100dvh at the pre-keyboard size. Use the
// remaining viewport only in that case. At non-default zoom leave panning,
// magnification and focus scrolling entirely to the browser.
export function useKeyboardViewport(
  sheet: RefObject<HTMLElement | null>,
  prefix: 'dg' | 'lg',
  enabled = true,
) {
  useLayoutEffect(() => {
    if (!enabled) return
    const view = window.visualViewport
    const dialog = sheet.current?.closest('dialog')
    if (!view || !dialog) return
    function restore() {
      if (!dialog) return
      dialog.style.removeProperty('--' + prefix + '-height')
      dialog.style.removeProperty('--' + prefix + '-top')
      dialog.style.removeProperty('--' + prefix + '-bottom')
      dialog.removeAttribute('data-' + prefix + '-compact')
    }
    function fit() {
      if (!view || !dialog) return
      const gap = window.innerHeight - view.height
      if (Math.abs(view.scale - 1) > 0.01 || gap < 72 || view.height < 160) {
        restore()
        return
      }
      const top = Math.max(0, Math.min(gap, view.offsetTop))
      dialog.style.setProperty('--' + prefix + '-height', Math.floor(view.height - 8) + 'px')
      dialog.style.setProperty('--' + prefix + '-top', Math.floor(top) + 'px')
      dialog.style.setProperty('--' + prefix + '-bottom', Math.ceil(gap - top) + 'px')
      dialog.toggleAttribute('data-' + prefix + '-compact', view.height < 410)
    }
    fit()
    view.addEventListener('resize', fit)
    view.addEventListener('scroll', fit)
    return () => {
      view.removeEventListener('resize', fit)
      view.removeEventListener('scroll', fit)
      restore()
    }
  }, [sheet, prefix, enabled])
}
