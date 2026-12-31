import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Maximize2 } from 'lucide-react'
import { modelTitle, type Tower } from '@marketverse/city-engine'

// This component is keyed by the selected listing. Importing the optional
// viewer is a click action. A late result can't replace a newer selection
// or reopen over another dialog after the viewer has been dismissed.
type Viewer = (typeof import('../world/BuildingPreview'))['Closeup']
export function QuoteStudy({ tower }: { tower: Tower }) {
  const [viewer, show] = useState<{ View: Viewer }>()
  const [state, setState] = useState<'idle' | 'loading' | 'failed'>('idle')
  const trigger = useRef<HTMLButtonElement>(null)
  const attempt = useRef(0)
  useEffect(
    () => () => {
      attempt.current++
    },
    [],
  )
  function dismiss() {
    attempt.current++
    show(undefined)
    setState('idle')
    trigger.current?.focus({ preventScroll: true })
  }
  async function open() {
    if (state === 'loading') {
      dismiss()
      return
    }
    const id = ++attempt.current
    setState('loading')
    try {
      const { Closeup } = await import('../world/BuildingPreview')
      if (attempt.current !== id) return
      if (
        !trigger.current?.isConnected ||
        document.hidden ||
        document.querySelector('dialog[open]')
      ) {
        setState('idle')
        return
      }
      setState('idle')
      show({ View: Closeup })
    } catch {
      if (attempt.current === id) setState('failed')
    }
  }
  const label =
    state === 'failed' ? '特写加载失败，重试' : state === 'loading' ? '取消载入' : '查看'
  return (
    <>
      <button
        className="quote-study"
        type="button"
        aria-label={label + ' ' + tower.symbol + ' 的建筑特写'}
        aria-haspopup="dialog"
        ref={trigger}
        onClick={open}
        title={label + ' ' + tower.symbol + ' 的建筑特写'}
        aria-expanded={!!viewer}
      >
        <Maximize2 size={13} aria-hidden />
        {state === 'loading' ? '取消' : state === 'failed' ? '重试特写' : '看特写'}
      </button>
      {viewer &&
        createPortal(
          <viewer.View
            tower={tower}
            title={modelTitle(tower)}
            initial={{ step: 0, aerial: false, day: true }}
            dismiss={dismiss}
          />,
          document.body,
        )}
    </>
  )
}
