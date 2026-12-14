import { expect, it } from 'vitest'
import {
  applySplit,
  positionHeight,
  positionValue,
  positionChange,
  defaultThresholds,
} from './index'

it('数量、价格、汇率采用十进制相乘，最终金额按美分四舍五入', () => {
  expect(positionValue('0', '100', '0.1')).toBe(0)
  expect(positionValue('1.005', '10', '0.1')).toBe(1.01)
  expect(positionValue('100', '12', '0.13')).toBe(156)
  for (const invalid of ['-1', 'NaN', 'Infinity', ' ', '1e1', '0x10']) {
    expect(() => positionValue(invalid, '1', '1')).toThrow()
    expect(() => positionValue('1', invalid, '1')).toThrow()
    expect(() => positionValue('1', '1', invalid)).toThrow()
  }
  expect(() => positionValue('1', '0', '1')).toThrow()
  expect(() => positionValue('1', '1', '0')).toThrow()
})

it('行情、数量、汇率按固定顺序拆分成显示金额，数量变化本身不等于收益', () => {
  const a = { quantity: '100', price: 10, fxToBase: 0.12 }
  const b = { quantity: '200', price: 12, fxToBase: 0.13 }
  expect(positionChange(a, b)).toEqual({ quantity: 120, price: 48, fx: 24, total: 192 })
  expect(positionChange(b, { ...b, quantity: '0' })).toEqual({
    quantity: -312,
    price: 0,
    fx: 0,
    total: -312,
  })
  expect(
    positionChange(
      { ...a, quantity: '1', price: 1.005, fxToBase: 1 },
      { ...b, quantity: '1', price: 1.104, fxToBase: 1 },
    ).price,
  ).toBe(0.09)
  expect(() => positionChange(a, { ...b, quantity: '-1' })).toThrow()
  expect(() => positionChange(a, { ...b, fxToBase: NaN })).toThrow()
})

it('个人楼高按持仓价值和固定档位连续增长，在过往最高档之外仍可变化', () => {
  const values = [0, 1, 100, 999.99, ...defaultThresholds, 1e6, 5e6, 1e7, 1e9]
  for (let i = 1; i < values.length; i++)
    expect(positionHeight(values[i])).toBeGreaterThan(positionHeight(values[i - 1]))
  expect(positionHeight(1000)).toBeCloseTo(2.77, 10)
  expect(positionHeight(1000, [100, 300, 500, 700, 900, 1200, 2000])).toBeGreaterThan(
    positionHeight(1000),
  )
  expect(() => positionHeight(-1)).toThrow()
  expect(() => positionHeight(Infinity)).toThrow()
  expect(() => positionHeight(1, [1])).toThrow()
})

it('行情与持仓源可以分别已调整，无论重复调用或重启，一拆二只生效一次', () => {
  const pair = { quantity: '100', price: '100', applied: [] }
  const event = { id: 'US.A-01', factor: '2' }
  const result = applySplit(pair, event)
  expect(result).toEqual({ quantity: '200', price: '50', applied: [event.id] })
  expect(positionValue(pair.quantity, pair.price, '1')).toBe(
    positionValue(result.quantity, result.price, '1'),
  )
  expect(applySplit(JSON.parse(JSON.stringify(result)), event)).toEqual(result)
  expect(applySplit({ ...pair, price: '50' }, { ...event, priceAdjusted: true })).toEqual(result)
  expect(applySplit({ ...pair, quantity: '200' }, { ...event, quantityAdjusted: true })).toEqual(
    result,
  )
  for (const factor of ['0', '1', '-2', 'NaN', '1001', '2.0000001'])
    expect(() => applySplit(pair, { ...event, factor })).toThrow()
  expect(() => applySplit({ ...pair, applied: ['x', 'x'] }, event)).toThrow()
  expect(() => applySplit(pair, JSON.parse('{"factor":"2"}'))).toThrow()
  expect(() =>
    applySplit(pair, JSON.parse('{"factor":"2","id":"a","priceAdjusted":"no"}')),
  ).toThrow()
  expect(() =>
    applySplit({ ...pair, quantity: '0.000000000001' }, { ...event, factor: '1.5' }),
  ).toThrow()
})
