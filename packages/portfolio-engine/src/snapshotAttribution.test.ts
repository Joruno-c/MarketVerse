import { expect, it } from 'vitest'
import { snapshotAttribution } from './snapshotAttribution'
import { positionChange } from './position'

const point = (quantity: number, price: number, fxToBase: number) => ({
  quantity: String(quantity),
  price,
  fxToBase,
})
const cases = [
  [10, 100, 1, 10, 105, 1, 50, 0, 0, 50],
  [10, 100, 1, 12, 100, 1, 0, 0, 200, 200],
  [100, 10, 0.12, 100, 10, 0.13, 0, 10, 0, 10],
  [10, 100, 1, 12, 105, 1, 50, 0, 210, 260],
  [100, 10, 0.12, 200, 12, 0.13, 24, 12, 156, 192],
  [10, 100, 1, 8, 90, 1, -100, 0, -180, -280],
  [20, 50, 1, 20, 50, 1, 0, 0, 0, 0],
  [1, 1.005, 1, 1, 1.015, 1, 0.01, 0, 0, 0.01],
]
it.each(cases)(
  '快照量价汇 %s × %s × %s 依次替换单价、汇率、数量',
  (q, p, f, q1, p1, f1, price, fx, quantity, total) => {
    const change = snapshotAttribution(point(q, p, f), point(q1, p1, f1))
    expect(change).toMatchObject({ price, fx, quantity, total })
  },
)
it('旧的当页分解仍先数量后报价和汇率，快照三项合计保持一致', () => {
  const a = point(100, 10, 0.12),
    b = point(200, 12, 0.13)
  expect(positionChange(a, b)).toEqual({ quantity: 120, price: 48, fx: 24, total: 192 })
  expect(snapshotAttribution(a, b)).toMatchObject({ price: 24, fx: 12, quantity: 156, total: 192 })
})
it('整数精确核对 256 组各步美分，包括共同变化和半分', () => {
  let seed = 42
  const draw = (max: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return 1 + (seed % max)
  }
  for (let i = 0; i < 256; i++) {
    const make = () => ({ q: draw(90000), p: draw(100000), f: draw(4000) })
    const a = make(),
      b = make()
    const asInput = ({ q, p, f }: typeof a) => point(q / 100, p / 100, f / 1000)
    const { price, fx, quantity, total } = snapshotAttribution(asInput(a), asInput(b))
    const cents = (q: number, p: number, f: number) =>
      Number((BigInt(q) * BigInt(p) * BigInt(f) + 50000n) / 100000n)
    const v = [
      cents(a.q, a.p, a.f),
      cents(a.q, b.p, a.f),
      cents(a.q, b.p, b.f),
      cents(b.q, b.p, b.f),
    ]
    const actual = [price, fx, quantity, total].map((v) => Math.round(v * 100))
    expect(actual).toEqual([v[1] - v[0], v[2] - v[1], v[3] - v[2], v[3] - v[0]])
    expect(actual[0] + actual[1] + actual[2]).toBe(actual[3])
  }
})
it('拒绝无效、超精度与不可表示的输入', () => {
  const a = point(3, 10, 1)
  for (const bad of [
    { quantity: '-1' },
    { quantity: '1.2.3' },
    { quantity: '1e10' },
    { quantity: '0.0000000000001' },
    { price: 0 },
    { price: NaN },
    { price: -1 },
    { price: Infinity },
    { fxToBase: -0 },
    { fxToBase: NaN },
    { fxToBase: Infinity },
    { price: Number.MAX_VALUE },
  ]) {
    expect(() => snapshotAttribution({ ...a, ...bad }, a)).toThrow()
    expect(() => snapshotAttribution(a, { ...a, ...bad })).toThrow()
  }
})
