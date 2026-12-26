import type Decimal from 'decimal.js'
import { D } from './precision'
import { dollars } from './ledger'
import type { PositionPoint } from './position'

// A split-adjusted unit price can require more digits than a JS number.
type Mark = Omit<PositionPoint, 'price'> & { price: number | string }
function checked({ quantity, price, fxToBase }: Mark) {
  if (
    typeof quantity !== 'string' ||
    !/^\d{1,18}(?:\.\d{1,12})?$/.test(quantity) ||
    !(typeof price === 'number'
      ? Number.isFinite(price)
      : typeof price === 'string' && /^\d{1,32}(?:\.\d{1,48})?$/.test(price)) ||
    new D(price).lte(0) ||
    !Number.isFinite(fxToBase) ||
    fxToBase <= 0
  )
    throw new Error('无法核对持仓数量、单价或汇率。')
  return { q: new D(quantity), p: new D(price), f: new D(fxToBase) }
}

/** Switch price, then FX, then quantity. Round each cumulative value
 * before subtracting, so the displayed cents reconcile exactly. */
export function snapshotAttribution(start: Mark, end: Mark) {
  const a = checked(start),
    b = checked(end)
  const amount = (q: Decimal, p: Decimal, f: Decimal) =>
    q.mul(p).mul(f).toDecimalPlaces(2, D.ROUND_HALF_UP)
  const v0 = amount(a.q, a.p, a.f),
    v1 = amount(a.q, b.p, a.f),
    v2 = amount(a.q, b.p, b.f),
    v3 = amount(b.q, b.p, b.f)
  return {
    startValue: dollars(v0),
    endValue: dollars(v3),
    price: dollars(v1.minus(v0)),
    fx: dollars(v2.minus(v1)),
    quantity: dollars(v3.minus(v2)),
    total: dollars(v3.minus(v0)),
  }
}
