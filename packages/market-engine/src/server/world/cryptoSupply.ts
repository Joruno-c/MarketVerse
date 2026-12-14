import type { WorldItem } from '@marketverse/shared'

// CoinLore supplies are counts of native units. Decimal strings can be much
// larger than MAX_SAFE_INTEGER. Never pass the mantissa through a Number.
// undefined is missing (including a zero sentinel), null is malformed.
function quantity(value: unknown): string | null | undefined {
  if (value == null) return
  if (typeof value === 'number') {
    if (!Number.isSafeInteger(value) || value < 0) return null
    return value ? String(value) : undefined
  }
  if (typeof value !== 'string' || value.length > 84) return null
  const parsed = /^(0|[1-9]\d*)(?:\.(\d+))?(?:[eE]([+-]?\d{1,2}))?$/.exec(value)
  if (!parsed) return null
  const digits = parsed[1] + (parsed[2] ?? '')
  const dot = parsed[1].length + Number(parsed[3] ?? '0')
  const integer = (dot <= 0 ? '' : digits.padEnd(dot, '0').slice(0, dot)).replace(/^0+/, '') || '0'
  const fraction = (dot < 0 ? '0'.repeat(-dot) + digits : digits.slice(dot)).replace(/0+$/, '')
  if (integer.length > 36 || fraction.length > 24) return null
  if (fraction) return integer + '.' + fraction
  return integer === '0' ? undefined : integer
}

function consistent(current: unknown, legacy: unknown) {
  if (current == null) return quantity(legacy)
  const a = quantity(current)
  if (legacy != null && a !== quantity(legacy)) return null
  return a
}

function greater(a?: string, b?: string) {
  if (!a || !b) return false
  const left = a.split('.')[0],
    right = b.split('.')[0]
  // With no leading/trailing zeroes and equal integer widths the digit
  // strings sort numerically, even when the fractional parts differ.
  return left.length === right.length ? a > b : left.length > right.length
}

/** asOf comes from the validated screener page, never a later ticker poll. */
export function readCryptoSupply(
  row: Record<string, unknown>,
  asOf: string,
): WorldItem['cryptoSupply'] {
  const circulating = consistent(row.circulating_supply, row.csupply)
  const total = consistent(row.total_supply, row.tsupply)
  const max = consistent(row.max_supply, row.msupply)
  if (circulating === null || total === null || max === null) return
  if (!circulating && !total && !max) return
  if (greater(circulating, total) || greater(total, max) || greater(circulating, max)) return
  return { asOf, circulating, total, max }
}
