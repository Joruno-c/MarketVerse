import type { KnowledgeLayers } from './growth'
import type { Grid } from './layout'
import { pitch } from './layout'

export type DividendFlight = NonNullable<KnowledgeLayers['dividend']> & {
  token: string
  fromId: string
  toId: string
  startedAt: number
}
export const flightDuration = 4000
export interface MetricOverlay {
  id: string
  // Intensities are bounded drawing parameters, never the raw financial values.
  volatility?: number
  turnover?: number
  vwapHeight?: number
  vwapLabel?: string
}

export function progressAt(flight: DividendFlight | undefined, now: number) {
  if (
    !flight ||
    !flight.token ||
    !flight.recordedTransactionId ||
    !flight.fromId ||
    !flight.toId ||
    flight.fromId === flight.toId ||
    !Number.isFinite(flight.startedAt) ||
    !Number.isFinite(now) ||
    !(Number(flight.amount) > 0) ||
    !Number.isFinite(Number(flight.amount)) ||
    !flight.currency
  )
    return
  const t = (now - flight.startedAt) / flightDuration
  return t >= 0 && t < 1 ? t : undefined
}

type Roof = Grid & { height: number }
export function flightPoint(a: Roof, b: Roof, t: number) {
  const x = a.x * pitch,
    z = a.z * pitch,
    dx = (b.x - a.x) * pitch,
    dz = (b.z - a.z) * pitch
  const distance = Math.hypot(dx, dz)
  const arc = 4 * t * (1 - t)
  const bend = (Math.min(1.2, distance * 0.11) * arc) / Math.max(distance, 1)
  const rise = Math.min(5.8, 1.85 + distance * 0.22 + Math.abs(a.height - b.height) * 0.43)
  return {
    x: x + dx * t + dz * bend,
    y: a.height * (1 - t) + b.height * t + 0.32 + rise * arc,
    z: z + dz * t - dx * bend,
  }
}
