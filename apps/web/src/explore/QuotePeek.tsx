import { useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref } from 'react'
import type { Quote } from '@marketverse/shared'
import { sessionSamples } from '../proChartData'
import type { MonitorActions } from '../useMonitor'
import './quotePeek.css'

export type Hover = (id?: string, x?: number, y?: number) => void
export type PeekSamples = Pick<MonitorActions, 'minutes' | 'observations'>

// Pointer movement updates a single floating element. It never invalidates
// the camera or city and never requests a new market data subscription.
export function QuotePeek({
  ref,
  rows,
  samples: cache,
}: {
  ref: Ref<Hover>
  rows: readonly Quote[]
  samples?: PeekSamples
}) {
  const [id, setId] = useState<string>()
  const root = useRef<HTMLDivElement>(null)
  const q = id ? rows.find((r) => r.id === id && r.kind !== 'cash') : undefined
  const minutes = id ? cache?.minutes.get(id) : undefined
  const observations = id ? cache?.observations.get(id) : undefined
  const line = useMemo(() => {
    if (!q) return
    const samples = sessionSamples(
      q.mode === 'live' && cache ? { ...q, recent: minutes } : q,
      observations ?? [],
    ).filter((p) => Number.isFinite(p.value) && p.value > 0)
    if (samples.length < 2) return
    const values = samples.map((p) => p.value)
    const min = Math.min(...values),
      max = Math.max(...values)
    return values
      .map(
        (v, i) =>
          (2 + (176 * i) / (values.length - 1)).toFixed(1) +
          ',' +
          (max > min ? 30 - (27 * (v - min)) / (max - min) : 16).toFixed(1),
      )
      .join(' ')
  }, [q, minutes, observations, cache])
  useImperativeHandle(
    ref,
    () =>
      (key, x = 0, y = 0) => {
        const node = root.current
        if (node && key) {
          const left = x + 224 < innerWidth ? x + 16 : Math.max(6, x - 220)
          const top = y + 168 < innerHeight ? y + 16 : Math.max(6, y - 158)
          node.style.transform = 'translate3d(' + left + 'px,' + top + 'px,0)'
        }
        setId(key)
      },
    [],
  )
  useEffect(() => {
    if (!id) return
    const hide = () => setId(undefined)
    const events = ['pointerdown', 'wheel', 'keydown', 'blur', 'resize']
    for (const event of events) window.addEventListener(event, hide, true)
    return () => {
      for (const event of events) window.removeEventListener(event, hide, true)
    }
  }, [id])
  return (
    <div ref={root} className="quote-peek" data-testid="quote-peek" hidden={!q} aria-hidden>
      {q && (
        <>
          <strong>
            {q.symbol} · {q.name}
          </strong>
          <div>
            {q.price.toLocaleString('zh-CN', { maximumSignificantDigits: 7 })} {q.currency}
            <b className={q.change > 0 ? 'up' : q.change < 0 ? 'down' : ''}>
              {Number.isFinite(q.change)
                ? (q.change > 0 ? '+' : '') + q.change.toFixed(2) + '%'
                : '—'}
            </b>
          </div>
          {line && (
            <svg viewBox="0 0 180 34">
              <polyline
                points={line}
                stroke="currentColor"
                strokeWidth="1.7"
                fill="none"
                strokeLinejoin="round"
              />
            </svg>
          )}
          <small>
            {q.mode === 'demo' ? '模拟行情' : '行情快照'} · {line ? '分时走势' : '分时样本不足'}
          </small>
        </>
      )}
    </div>
  )
}
