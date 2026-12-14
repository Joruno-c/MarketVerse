import { expect, it } from 'vitest'
import { flightDuration, flightPoint, progressAt, type DividendFlight } from './financeLayers'
import { pitch } from './layout'
const f: DividendFlight = {
  recordedTransactionId: 'd1',
  fromId: 'holding',
  toId: 'cash',
  token: '1',
  amount: '42.50',
  currency: 'USD',
  startedAt: 400,
}
it('分红进度从原始时刻计算，重绘不延长过期时间，拒绝缺来源和无效金额', () => {
  expect(progressAt(f, 0)).toBeUndefined()
  expect(progressAt(f, 400)).toBe(0)
  expect(progressAt({ ...f }, 400 + flightDuration / 2)).toBe(0.5)
  expect(progressAt(f, 400 + flightDuration)).toBeUndefined()
  for (const bad of [
    { recordedTransactionId: '' },
    { token: '' },
    { amount: '0' },
    { amount: 'NaN' },
    { fromId: 'cash' },
    { toId: '' },
  ]) {
    expect(progressAt({ ...f, ...bad }, 410)).toBeUndefined()
  }
})
it('分红从持仓屋顶沿弧线进入现金楼，手动调换地块后仍然对准屋顶', () => {
  const a = { x: 1, z: -2, height: 3 },
    b = { x: 0, z: 0, height: 5 }
  for (const [start, end] of [
    [a, b],
    [b, a],
  ]) {
    expect(flightPoint(start, end, 0)).toEqual({
      x: start.x * pitch,
      y: start.height + 0.32,
      z: start.z * pitch,
    })
    expect(flightPoint(start, end, 1)).toEqual({
      x: end.x * pitch,
      y: end.height + 0.32,
      z: end.z * pitch,
    })
    expect(flightPoint(start, end, 0.5).y).toBeGreaterThan(Math.max(a.height, b.height))
  }
})
