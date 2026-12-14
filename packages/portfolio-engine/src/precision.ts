import Decimal from 'decimal.js'

// Three factors of up to 26 significant digits plus headroom for accumulated
// cash and transaction amounts. Leave the global Decimal config untouched.
export const D = Decimal.clone({ precision: 96, rounding: Decimal.ROUND_HALF_UP })
export const zero = new D(0)
