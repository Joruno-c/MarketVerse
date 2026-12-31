import { expect, it } from 'vitest'
import type { Quote } from '@marketverse/shared'
import { quotes } from '@marketverse/market-engine'
import { StreamActivity, nextLocalRead } from './feedCadence'

const now = Date.parse('2026-12-31T19:35:00Z')
function live(offset: number, patch: Partial<Quote> = {}): Quote {
  return {
    ...quotes[0],
    mode: 'live',
    source: 'Finnhub',
    timestamp: new Date(now + offset).toISOString(),
    marketStatus: 'Open',
    ...patch,
  }
}
it('同一挂牌连续推进才提速，重复读取不续期，到期自动恢复', () => {
  const reader = new StreamActivity()
  expect(reader.read([live(-600)], now, 45)).toBe(0)
  const row = live(1900)
  const end = now + 1200 + 3600
  expect(reader.read([row], now + 1200, 40)).toBe(end)
  expect(reader.read([row], now + 3000, 250)).toBe(end)
  expect(reader.read([row], end, 250)).toBe(0)
  expect(reader.read([live(2500)], end, 2)).toBe(end + 3600)
  reader.clear()
  expect(reader.read([live(2600)], end, 2)).toBe(0)
})
it('无论价格是否相同，必须是相同来源的有效新时点，不能借用换来的挂牌、旧数据或停牌状态', () => {
  for (const patch of [
    { id: quotes[1].id },
    { source: 'Other' },
    { mode: 'delayed' as const },
    { marketStatus: 'Halted' as const },
    { marketStatus: 'Closed' as const },
    { marketStatus: 'Unknown' as const },
    { timestamp: '错误' },
    { timestamp: live(-15001).timestamp },
    { timestamp: live(5001).timestamp },
    { timestamp: live(0).timestamp, price: 888 },
  ]) {
    const r = new StreamActivity()
    r.read([live(0)], now, 1)
    expect(r.read([live(500, patch)], now, 1)).toBe(0)
  }
})
it('撤销或回退对应挂牌后不延用之前的加速，也不按行号判断', () => {
  const r = new StreamActivity()
  const other = live(-1, { id: quotes[1].id })
  r.read([live(0), other], now, 5)
  expect(r.read([other, live(1)], now, 5)).toBe(now + 3600)
  expect(r.read([live(0), other], now, 5)).toBe(0)
  expect(r.read([live(1)], now, 5)).toBe(0)
  expect(r.read([live(2)], now, 5)).toBe(now + 3600)
  expect(r.read([], now, 5)).toBe(0)
  expect(r.read([live(3)], now, 5)).toBe(0)
})
it('慢请求、异常耗时或本机时钟异常会清除上次记录', () => {
  for (const d of [-1, NaN, Infinity, 251, 1000]) {
    const r = new StreamActivity()
    r.read([live(0)], now, 45)
    expect(r.read([live(1)], now, d)).toBe(0)
    expect(r.read([live(2)], now, 40)).toBe(0)
    expect(r.read([live(3)], NaN, 40)).toBe(0)
  }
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
