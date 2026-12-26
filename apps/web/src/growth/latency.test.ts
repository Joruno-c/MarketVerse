import { expect, it } from 'vitest'
import { LatencyWindow, p95 } from './latency'
const event = {
  id: 'A',
  source: 'Finnhub',
  timestamp: '2026-12-11T15:00:00Z',
  price: 100,
  receivedAtMs: Date.parse('2026-12-11T15:00:01Z'),
  seq: 1,
  generation: 1,
}
const time = event.receivedAtMs
it('最近秩百分位数，单次轮询仅使用采纳的目标', () => {
  expect(p95([])).toBeUndefined()
  const meter = new LatencyWindow()
  meter.apply(event, 10, 'a', time)
  for (let i = 1; i <= 100; i++) {
    const price = i + 100
    meter.apply({ ...event, seq: i + 3, price }, price, 'a', time + i)
  }
  expect(meter.report()).toMatchObject({ count: 100, p95: 95, merged: 2, provider: 1000 })
})
it('去重、时钟回拨、基准重设、失效、隐藏和切换模式独立计数', () => {
  const m = new LatencyWindow()
  m.apply(event, 10, 'a', time)
  m.apply(event, 10, 'a', time)
  m.apply({ ...event, seq: 2, price: 110 }, 11, 'b', time)
  m.apply({ ...event, seq: 3, price: 120 }, 12, 'b', time - 1)
  m.apply({ ...event, seq: 4 }, 10, 'b', time, 'expired')
  m.apply({ ...event, seq: 5 }, 10, 'b', time, 'hidden')
  m.apply({ ...event, seq: 6 }, 10, 'b', time, 'mode')
  expect(m.report()).toMatchObject({
    count: 0,
    duplicate: 1,
    basis: 1,
    clock: 1,
    expired: 1,
    hidden: 1,
    mode: 1,
  })
})
