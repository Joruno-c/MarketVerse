import { useMemo } from 'react'
import {
  applyShareCount,
  automaticTurnover,
  turnoverSource,
  type ShareCountEntry,
} from '@marketverse/market-engine'
import { usePublished } from '../corporate/data'
import { create } from 'zustand'
import { indicatorsFor, type IndicatorInfo } from '@marketverse/market-engine'
import { target, type Gain, type MetricOverlay } from '@marketverse/city-engine'
import type { GrowthView } from '../growth/store'

export type Layer = 'volatility' | 'vwap' | 'turnover'
export type Visibility = Record<Layer, boolean>
export const allLayers: Visibility = { volatility: true, vwap: true, turnover: true }
export const useLayers = create<{
  visible: Visibility
  inspect?: { id: string }
  focus: (id: string) => void
  entries: Record<string, ShareCountEntry | undefined>
  setEntry: (id: string, entry?: ShareCountEntry) => void
  flip: (key: Layer) => void
  reset: () => void
}>((set) => ({
  visible: allLayers,
  entries: {},
  setEntry: (id, entry) => set((s) => ({ entries: { ...s.entries, [id]: entry } })),
  focus: (id) => set({ inspect: { id } }),
  flip: (key) => set((s) => ({ visible: { ...s.visible, [key]: !s.visible[key] } })),
  reset: () => set({ visible: allLayers }),
}))

// Evaluate only the inspected asset. Each quote/market-state update creates a
// new view. Weak keys allow the panel and canvas to share an identical reading.
const readings = new WeakMap<GrowthView, IndicatorInfo>()
export function forView(view: GrowthView) {
  const past = readings.get(view)
  if (past) return past
  const afterSplit = view.anchor.confirmations.filter((c) => c.ratio !== 1).at(-1)?.day
  const data = indicatorsFor(view.quote, { info: view.info, afterSplit })
  if (view.pendingBasis) {
    data.vwap = undefined
    data.vwapReason = '请先核对跨日拆股口径'
  }
  readings.set(view, data)
  return data
}

export function useReading(view?: GrowthView) {
  const entry = useLayers((s) => (view ? s.entries[view.id] : undefined))
  const published = usePublished(view?.id, view?.quote.source)
  return useMemo(() => {
    if (!view) return
    const info = forView(view)
    if (view.quote.mode === 'demo') return { info }
    if (view.pendingBasis) return { info: { ...info, turnoverReason: '跨日后请先核对拆股口径' } }
    const source = turnoverSource(view.quote, view.info)
    const manual = source && entry ? applyShareCount(view.quote, view.info, entry) : undefined
    const turnover = manual ?? automaticTurnover(view.quote, published)
    return { info: turnover ? { ...info, turnover, turnoverReason: undefined } : info, source }
  }, [view, entry, published])
}
export type PriceBasis = {
  base: number
  factor: number
  height: number
  gain: Gain
  longTerm?: boolean
}
export function priceBasis(view: GrowthView): PriceBasis | undefined {
  if (view.frozen || !view.hasTrustedAnchor) return
  return {
    base: view.point.price * view.point.factor,
    factor: view.anchor.last.factor,
    height: view.point.baseHeight,
    gain: view.anchor.gain,
    longTerm: view.longTerm,
  }
}
export function referenceHeight(info: IndicatorInfo, basis?: PriceBasis) {
  if (!info.vwap || !basis) return
  return target(
    info.vwap.price * basis.factor,
    basis.base,
    basis.height,
    basis.gain,
    basis.longTerm,
  )
}
export function amplitudeCap(frequency: string) {
  return frequency === '1 分钟' ? 0.02 : 0.08
}
export function mapMetrics(
  id: string,
  info: IndicatorInfo,
  visible: Visibility,
  basis?: PriceBasis,
): MetricOverlay | undefined {
  const { volatility, turnover } = info
  const overlay: MetricOverlay = { id }
  if (
    volatility &&
    visible.volatility &&
    Number.isFinite(volatility.value) &&
    volatility.value >= 0
  )
    overlay.volatility = Math.sqrt(
      Math.min(1, volatility.value / amplitudeCap(volatility.frequency)),
    )
  if (turnover && visible.turnover && Number.isFinite(turnover.rate) && turnover.rate >= 0)
    overlay.turnover = Math.min(1, turnover.rate / 0.05)
  const line = referenceHeight(info, basis)
  if (visible.vwap && line && info.vwap) {
    overlay.vwapHeight = line.height
    overlay.vwapLabel =
      (info.vwap.approximate ? '≈ ' : '') + 'VWAP' + (line.bound ? ' · ' + line.bound : '')
  }
  return overlay.volatility === undefined &&
    overlay.turnover === undefined &&
    overlay.vwapHeight === undefined
    ? undefined
    : overlay
}
