import { expect, it } from 'vitest'
import { activeUntil, nextLocalRead } from './feedCadence'
import type { Diagnostics } from './growth/latency'

const now = Date.parse('2026-12-31T19:35:00Z')
function packets(...offsets: number[]): Diagnostics {
  return {
    session: '9c18792e-3fd7-41b1-a1f9-12cb00ef002f',
    startedAtMs: now - 20000,
    updates: offsets.map((offset, i) => ({
      id: 'item-' + i,
      source: 'Finnhub',
      generation: 1,
      seq: 1,
      price: 100,
      timestamp: new Date(now + 3000).toISOString(),
      receivedAtMs: now + offset,
    })),
  }
}

it('仅本机最近收件决定活跃期，不会因来源时钟领先、重复读取或未确认的时间而续期', () => {
  const sample = packets(-1000, -200, -480)
  const end = activeUntil(sample, now, 50)
  expect(end).toBe(now + 3400)
  expect(activeUntil(sample, now + 3399, 250)).toBe(end)
  expect(activeUntil(sample, now + 3400, 20)).toBe(0)
  expect(activeUntil(packets(-25000, 1), now, 10)).toBe(0)
  expect(activeUntil(packets(-4000), now, 10)).toBe(0)
  for (const d of [undefined, packets()]) expect(activeUntil(d, now, 40)).toBe(0)
  for (const elapsed of [-1, NaN, Infinity, 251, 1000])
    expect(activeUntil(sample, now, elapsed)).toBe(0)
})

it('读取间隔从完成时起算，页面隐藏、切区或重选仅重排一次，到期前服从退避', () => {
  const due = (offset: number, selected = true, hidden = false, limit = 0, t = now + 3600) =>
    nextLocalRead(now, limit, t, now + offset, selected, hidden) - now
  expect(due(0)).toBe(600)
  expect(due(431)).toBe(600)
  expect(due(460, false)).toBe(1200)
  expect(due(520, true, true)).toBe(10000)
  expect(due(575)).toBe(600)
  expect(due(0, true, false, 0, now + 540)).toBe(1200)
  expect(due(0, true, false, 0, 0)).toBe(1200)
  expect(due(4200)).toBe(1200)
  for (const selected of [true, false])
    for (const hidden of [true, false]) {
      expect(due(240, selected, hidden, now + 60000)).toBe(60000)
    }
})
