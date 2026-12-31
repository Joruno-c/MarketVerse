// The library can clip half of a date when a zoomed window starts partway
// through a series. At phone sizes print only full ticks for real samples
// whose centres are in view. Distances are in bars, never elapsed time.
export function windowTicks(length: number, from: number, to: number, width: number) {
  if (!length || width < 76 || !Number.isFinite(from + to) || to < from) return []
  const start = Math.max(0, Math.ceil(from - 1e-6))
  const end = Math.min(length - 1, Math.floor(to + 1e-6))
  if (end < start) return []
  // Ten tabular digits (including punctuation) plus a gap.
  const count = Math.min(6, end - start + 1, Math.floor(width / 76))
  return Array.from({ length: count }, (_, i) =>
    count === 1 ? end : Math.round(start + ((end - start) * i) / (count - 1)),
  )
}

// Do not print a partial tick under the current price badge. Keep the
// actual price, grid and series unchanged. Only the text can be covered.
export function priceTicks(
  prices: number[],
  last: number | undefined,
  format: (v: number) => string,
) {
  const interval = prices.length > 1 ? Math.abs(prices[1] - prices[0]) : 0
  return prices.map((v) =>
    last !== undefined && Math.abs(v - last) < interval * 0.48 ? '' : format(v),
  )
}

export const smallChart = '(max-width: 670px), (max-height: 510px)'
