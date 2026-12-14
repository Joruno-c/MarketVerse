import { numberOf } from './usTransport'

// Non-positive terminal prices have no usable percentage move. Keep reported
// zero changes distinct from a missing comparison period.
export function percentMove(value: unknown) {
  const n = numberOf(value)
  return n !== undefined && n > -100 ? n : undefined
}

export function readCryptoMoves(row: Record<string, unknown>, asOf: string) {
  const hour = percentMove(row.percent_change_1h),
    week = percentMove(row.percent_change_7d)
  if (hour === undefined && week === undefined) return
  return { asOf, hour, week }
}
