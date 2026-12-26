import {
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type RefObject,
} from 'react'

import { createPortal } from 'react-dom'

const narrow = '(max-width: 1000px)'
const checkWidth = () => window.matchMedia(narrow).matches
function watchWidth(refresh: () => void) {
  const media = window.matchMedia(narrow)
  media.addEventListener('change', refresh)
  return () => media.removeEventListener('change', refresh)
}

type Origin = {
  id: string
  trigger: HTMLElement | null
  stage: HTMLElement | null
  top: number
  left: number
}

export function inspectorOrigin(id: string, target: EventTarget | null): Origin {
  const trigger =
    target instanceof Element ? target.closest<HTMLElement>('button,a,canvas,[tabindex]') : null
  const stage = document.querySelector<HTMLElement>('.atlas .at-stage')
  const table = stage?.querySelector<HTMLElement>('.at-table')
  return { id, trigger, stage, top: table?.scrollTop ?? 0, left: table?.scrollLeft ?? 0 }
}

function restore(origin: Origin | undefined) {
  if (!origin?.stage?.isConnected || document.querySelector('dialog[open]')) return
  const { stage, id, trigger, top, left } = origin
  const table = stage.querySelector<HTMLElement>('.at-table')
  const row = table?.querySelector<HTMLElement>('[data-at-id="' + CSS.escape(id) + '"]')
  const target = [trigger, row, table, stage].find(
    (el) => el?.isConnected && el.getClientRects().length && !el.matches(':disabled'),
  )
  if (target instanceof HTMLCanvasElement && !target.hasAttribute('tabindex')) target.tabIndex = -1
  target?.focus({ preventScroll: true })
  if (table) {
    table.scrollTop = top
    table.scrollLeft = left
  }
}

type Props = {
  origin: RefObject<Origin | undefined>
  open: boolean
  name: string
  identity: string
  desktop: RefObject<HTMLDivElement | null>
  close: () => void
  children: ReactNode
}

/** Native modality keeps keyboard and pointer input out of the city. The
 * desktop inspector remains ordinary content, never an open dialog. */
export function AtlasInspector({ open, name, identity, origin, desktop, close, children }: Props) {
  const compact = useSyncExternalStore(watchWidth, checkWidth, () => false)
  const modal = compact && open
  const ref = useRef<HTMLDialogElement>(null)
  // Keep chart state and in-flight user requests across breakpoint changes.
  // Only the container moves. A different listing still gets a fresh subtree.
  const [host] = useState(() => {
    const node = document.createElement('div')
    node.style.display = 'contents'
    return node
  })
  useLayoutEffect(() => {
    const container = modal ? ref.current : desktop.current
    container?.append(host)
    return () => host.remove()
  }, [modal, desktop, host])
  useLayoutEffect(() => {
    if (!modal || !ref.current) return
    const dialog = ref.current
    const trap = (e: KeyboardEvent) => {
      if (
        e.key !== 'Tab' ||
        e.defaultPrevented ||
        (e.target as Element).closest('dialog') !== dialog
      )
        return
      // Wrap before focus moves to browser chrome, including links revealed by details.
      const available = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'button,a[href],input,select,textarea,summary,[tabindex]',
        ),
      ).filter(
        (el) =>
          el.tabIndex >= 0 &&
          !el.matches(':disabled') &&
          el.getClientRects().length > 0 &&
          getComputedStyle(el).visibility === 'visible',
      )
      const first = available[0],
        last = available.at(-1)
      if (first && last && (e.shiftKey ? e.target === first : e.target === last)) {
        e.preventDefault()
        ;(e.shiftKey ? last : first).focus()
      }
    }
    dialog.addEventListener('keydown', trap)
    const previous = origin.current
    dialog.showModal()
    return () => {
      dialog.removeEventListener('keydown', trap)
      dialog.close()
      // The list may have changed before the close commit finished.
      queueMicrotask(() => restore(previous))
    }
  }, [modal, origin])
  useLayoutEffect(() => {
    if (!modal || !ref.current) return
    ref.current.scrollTop = 0
    ref.current.querySelector<HTMLElement>('.at-collapse')?.focus({ preventScroll: true })
  }, [modal, identity])

  return (
    <>
      {modal ? (
        <dialog
          className="at-inspector"
          aria-label={name + ' · 资产详情'}
          ref={ref}
          onCancel={(e) => {
            if (e.target !== e.currentTarget) return
            e.preventDefault()
            close()
          }}
          onClick={(e) => {
            if (e.target !== e.currentTarget) return
            const { left, right, top, bottom } = e.currentTarget.getBoundingClientRect()
            if (e.clientX < left || e.clientX > right || e.clientY < top || e.clientY > bottom)
              close()
          }}
        />
      ) : (
        <div className="at-inspector" ref={desktop} />
      )}
      {createPortal(children, host, identity)}
    </>
  )
}
