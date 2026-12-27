import type { WorldBar } from '@marketverse/shared'

const day = 86400
function decimal(value: unknown) {
  return typeof value === 'string' && value.length <= 48 && /^(?:0|[1-9]\d*)(?:\.\d+)?$/.test(value)
    ? Number(value)
    : NaN
}

// Kraken OHLC tuples are [UTC seconds, O, H, L, C, VWAP, base quantity, trade count].
// The endpoint documents a zero-trade candle only as an unchanged prior close.
// Never infer an absent candle or manufacture volume from the price.
export function krakenCandle(raw: unknown[], time: number, prior?: WorldBar): WorldBar | undefined {
  const open = decimal(raw[1]),
    high = decimal(raw[2]),
    low = decimal(raw[3]),
    close = decimal(raw[4]),
    vwap = decimal(raw[5]),
    volume = decimal(raw[6]),
    count = raw[7]
  if (
    typeof count !== 'number' ||
    !Number.isSafeInteger(count) ||
    count < 0 ||
    !(low > 0 && high <= 1e12 && low <= open && open <= high && low <= close && close <= high) ||
    !(volume >= 0 && volume <= 1e25)
  )
    return
  if (count === 0) {
    if (
      !prior ||
      prior.time !== time - day ||
      low !== high ||
      prior.close !== close ||
      volume !== 0 ||
      vwap !== 0
    )
      return
  } else if (!(volume > 0 && low <= vwap && vwap <= high)) return
  return { time, open, high, low, close, volume }
}
