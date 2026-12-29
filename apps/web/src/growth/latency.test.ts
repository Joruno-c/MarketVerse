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

it('时钟不同步时保留本机目标计时，来源负时差单列，无有效样本时留空', () => {
  const m = new LatencyWindow()
  const tick = (seq: number, delta: number) =>
    m.apply(
      {
        ...event,
        seq,
        price: seq,
        receivedAtMs: time + seq,
        timestamp: new Date(time + seq - delta).toISOString(),
      },
      seq,
      'a',
      time + seq + 12,
    )
  tick(1, -2)
  tick(2, -1)
  tick(2, -1)
  expect(m.report()).toMatchObject({
    count: 1,
    providerCount: 0,
    provider: undefined,
    p95: 12,
    negativeProvider: 2,
    duplicate: 1,
  })
  for (let i = 3; i <= 25; i++) tick(i, -12)
  tick(26, 0)
  expect(m.report()).toMatchObject({ count: 25, provider: 0, providerCount: 1, p95: 12 })
  tick(27, 542)
  expect(m.report()).toMatchObject({ count: 26, provider: 542, providerCount: 2, p95: 12 })
  for (let i = 28; i < 2076; i++) tick(i, -1)
  expect(m.report()).toMatchObject({
    count: 2048,
    providerCount: 0,
    provider: undefined,
    negativeProvider: 2073,
  })
})
it('无法解析的来源时间不污染分位值，非有限的本机时钟不能给出计时', () => {
  const m = new LatencyWindow()
  m.apply(event, 10, 'a', time)
  m.apply({ ...event, seq: 2, price: 101, timestamp: 'unavailable' }, 11, 'a', time + 1)
  m.apply({ ...event, seq: 3, price: 102 }, 12, 'a', Number.NaN)
  expect(m.report()).toMatchObject({
    count: 1,
    p95: 1,
    providerCount: 0,
    provider: undefined,
    negativeProvider: 0,
    clock: 1,
  })
})
