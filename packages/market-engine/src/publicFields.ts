export function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}
export function numberOf(value: unknown) {
  if (
    typeof value === 'string' &&
    value.length <= 60 &&
    /^-?\d+(?:\.\d+)?(?:e[+-]?\d{1,3})?$/i.test(value)
  )
    value = Number(value)
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}
export function positive(value: unknown) {
  const v = numberOf(value)
  return v !== undefined && v > 0 ? v : undefined
}
export function unsigned(value: unknown) {
  const v = numberOf(value)
  return v !== undefined && v >= 0 ? v : undefined
}
export function safeLabel(v: unknown, max = 200) {
  if (typeof v !== 'string' || v.length > max || /[\p{Cc}\p{Cf}]/u.test(v)) return
  const clean = v.trim()
  return clean || undefined
}
export function parseDay(value: unknown, now: number) {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(value)) return
  const time = Date.parse(value)
  if (time > 0 && time <= now && new Date(time).toISOString().startsWith(value)) return time / 1000
}
