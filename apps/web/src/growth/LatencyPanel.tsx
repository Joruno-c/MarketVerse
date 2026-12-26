import { useLayoutEffect, useState, useRef } from 'react'
import type { GrowthView } from './store'
import { LatencyWindow, type Diagnostics } from './latency'

// Mounted only for an explicitly enabled diagnostic session on the loopback gateway.
export function LatencyPanel({
  data,
  models,
  towers,
  paused,
}: {
  data: Diagnostics
  models: ReadonlyMap<string, GrowthView>
  towers: readonly { id: string; height: number }[]
  paused: boolean
}) {
  const [meter] = useState(() => new LatencyWindow())
  const [stats, update] = useState(() => meter.report())
  const observerRef = useRef<MutationObserver | undefined>(undefined)
  useLayoutEffect(() => () => observerRef.current?.disconnect(), [])
  const [visual, settled] = useState<number>()
  const [foreground, since] = useState(0)
  const [clock] = useState(() => ({ offset: Date.now() - performance.now() }))
  useLayoutEffect(() => {
    const change = () => since(document.hidden ? Infinity : Date.now())
    document.addEventListener('visibilitychange', change)
    return () => document.removeEventListener('visibilitychange', change)
  }, [])
  useLayoutEffect(() => {
    const now = Date.now()
    const offset = now - performance.now()
    const jump = Math.abs(offset - clock.offset) > 1000
    clock.offset = offset
    let changed = false
    for (const u of data.updates) {
      const m = models.get(u.id)
      const tower = towers.find((t) => t.id === u.id)
      if (
        !m ||
        m.quote.source !== u.source ||
        m.quote.timestamp !== u.timestamp ||
        m.quote.price !== u.price
      )
        continue
      const basis = JSON.stringify([
        m.point.time,
        m.point.price,
        m.point.factor,
        m.point.baseHeight,
        m.anchor.active,
        m.anchor.gain,
        m.anchor.last.factor,
        m.longTerm,
        m.anchor.basis,
      ])
      const reason = jump
        ? 'clock'
        : document.hidden || u.receivedAtMs < foreground
          ? 'hidden'
          : paused || !tower
            ? 'mode'
            : m.frozen ||
                m.pendingBasis ||
                m.needsReview ||
                !m.hasTrustedAnchor ||
                m.anchor.last.price !== u.price
              ? 'expired'
              : undefined
      if (meter.apply(u, tower?.height ?? m.height, basis, now, reason)) changed = true
    }
    update(meter.report())
    if (changed || paused || document.hidden) observerRef.current?.disconnect()
    if (!changed) return
    const city = document.querySelector<HTMLElement>('[data-testid="city"]')
    if (!city) return
    // The first subsequent settled frame is a separate, conservative scene measure.
    const start = performance.now()
    const observer = new MutationObserver(() => {
      if (document.hidden || city.dataset.settled === 'true') {
        observer.disconnect()
        if (!document.hidden) settled(Math.round(performance.now() - start))
      }
    })
    observer.observe(city, { attributes: true, attributeFilter: ['data-settled'] })
    observerRef.current = observer
  }, [meter, clock, models, towers, data, foreground, paused])
  const ms = (n?: number) => (n === undefined ? '待测' : n + ' 毫秒')
  return (
    <details
      style={{
        position: 'fixed',
        bottom: 48,
        left: 8,
        zIndex: 30,
        background: '#10212f',
        color: '#fff',
        padding: 6,
        maxWidth: '92vw',
        fontSize: 12,
      }}
      data-testid="feed-latency"
      data-count={stats.count}
    >
      <summary>
        本机诊断 · {stats.count} 次{stats.count < 100 ? '（观察值）' : ''} · 目标 P95{' '}
        {ms(stats.p95)}
      </summary>
      供应商到收件 P95 {ms(stats.provider)} · 最近完成的场景收敛 {ms(visual)}
      <br />
      合并 {stats.merged} · 重复提交 {stats.duplicate} · 无变化 {stats.unchanged} · 隐藏{' '}
      {stats.hidden} · 基准 {stats.basis} · 模式 {stats.mode} · 失效 {stats.expired} · 时钟异常{' '}
      {stats.clock} · 来源负时差 {stats.negativeProvider}
    </details>
  )
}
