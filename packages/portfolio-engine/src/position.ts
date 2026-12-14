import { D } from './precision'
import { dollars } from './ledger'

/** Decimal inputs for stand-alone scenarios. Only round the final USD amount. */
export function positionValue(quantity: string, price: string, fxToBase: string) {
  const valid = (v: string) => typeof v === 'string' && /^\d{1,32}(?:\.\d{1,96})?$/.test(v)
  if (
    !valid(quantity) ||
    !valid(price) ||
    !valid(fxToBase) ||
    !new D(price).gt(0) ||
    !new D(fxToBase).gt(0)
  )
    throw new Error('持仓数量必须非负，价格与折算率必须为正数。')
  return dollars(new D(quantity).mul(price).mul(fxToBase))
}

export interface PositionPoint {
  quantity: string
  price: number
  fxToBase: number
}

function validate({ quantity, price, fxToBase }: PositionPoint) {
  if (
    !/^\d+(?:\.\d+)?$/.test(quantity) ||
    !Number.isFinite(price) ||
    price <= 0 ||
    !Number.isFinite(fxToBase) ||
    fxToBase <= 0
  )
    throw new Error('数量、单价或折算率无效。')
  return { q: new D(quantity), p: new D(price), r: new D(fxToBase) }
}

/** Explain the change in one long position, not its investment return.
 * Replace quantity, then price, then FX. Difference rounded cumulative
 * values so the three displayed components reconcile to the displayed cents. */
export function positionChange(previous: PositionPoint, current: PositionPoint) {
  const a = validate(previous),
    b = validate(current)
  const start = a.q.mul(a.p).mul(a.r).toDecimalPlaces(2)
  const quantity = b.q.mul(a.p).mul(a.r).toDecimalPlaces(2)
  const price = b.q.mul(b.p).mul(a.r).toDecimalPlaces(2)
  const value = b.q.mul(b.p).mul(b.r).toDecimalPlaces(2)
  return {
    quantity: dollars(quantity.minus(start)),
    price: dollars(price.minus(quantity)),
    fx: dollars(value.minus(price)),
    total: dollars(value.minus(start)),
  }
}
