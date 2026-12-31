// The practice candle and the crosshair share exactly one precision policy.
// Keep the chart library outside Dottie's introductory screen.
const price = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 })
const precise = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 4,
  maximumFractionDigits: 10,
})
export const formatPrice = (v?: number) => {
  if (v === undefined || !Number.isFinite(v)) return '—'
  if (!v || Math.abs(v) >= 1) return price.format(v)
  if (Math.abs(v) < 1e-9) return v.toPrecision(4)
  return precise.format(Number(v.toPrecision(6)))
}
