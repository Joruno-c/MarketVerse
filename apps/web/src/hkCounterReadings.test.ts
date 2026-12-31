import { expect, it } from 'vitest'
import { hkPilotIds, hkLiveSource, quotes } from '@marketverse/market-engine'
import type { Quote } from '@marketverse/shared'
import type { MarketState } from './quoteState'
import { counterReadings, openDHours } from './hkCounterReadings'
const now = Date.parse('2026-12-14T02:22:00Z')
const id = hkPilotIds[0]
const quote: Quote = {
  ...quotes.find((q) => q.id === id)!,
  mode: 'live',
  source: hkLiveSource,
  price: 515.125,
  timestamp: new Date(now - 1000).toISOString(),
}
const state: MarketState = {
  rows: [quote],
  hkProvider: 'futu',
  hkVendor: 'live',
  connection: 'Connected',
  stream: true,
  expected: 5,
  slots: [...hkPilotIds].reverse(),
}
it('按港元正股的固定次序标注本时段的成交，名称索引不能带入模拟价格', () => {
  const items = counterReadings(state, now)
  expect(items.map((x) => x.listing.id)).toEqual(hkPilotIds)
  expect(items.filter((x) => x.quote)).toHaveLength(1)
  expect(items[0].quote).toEqual({ price: 515.125, timestamp: quote.timestamp })
  for (const item of items) {
    expect(item.listing).not.toHaveProperty('price')
    expect(item.listing).not.toHaveProperty('change')
  }
  expect(items.slice(1).every((x) => !x.quote && x.note === '等待成交')).toBe(true)
})
it('权威空快照只提示撤下，不沿用冻结报价或推断停牌，午后重新等待', () => {
  const empty = { ...state, rows: [], frozen: [quote], withdrawn: new Map([[id, now - 2000]]) }
  const withdrawn = counterReadings(empty, now)
  expect(withdrawn[0].quote).toBeUndefined()
  expect(withdrawn[0].note).toBe('报价已撤下')
  const lunch = Date.parse('2026-12-14T04:36:00Z')
  expect(openDHours(lunch)).toBe('午休')
  expect(counterReadings(state, lunch).every((x) => !x.quote && x.note === '未订阅')).toBe(true)
  const afternoon = Date.parse('2026-12-14T06:00:00Z')
  expect(counterReadings(empty, afternoon)[0].note).toBe('等待成交')
  expect(counterReadings(state, afternoon)[0].quote).toBeUndefined()
  const holiday = Date.parse('2027-01-01T02:24:00Z')
  expect(openDHours(holiday)).toBe('休市')
  expect(openDHours(Date.parse('2026-12-31T06:00:00Z'))).toBe('休市')
  expect(openDHours(Date.parse('2040-04-02T02:00:00Z'))).toBe('时段待核')
})
it('断线、来源错配、重复柜台和错误时点均不给出对应报价', () => {
  for (const patch of [
    { connection: 'Offline' as const },
    { stream: false },
    { hkProvider: undefined },
    { slots: [id, id, id, id, id] },
    { pending: true },
    { expected: 4 },
    { error: '连接断开' },
  ]) {
    expect(counterReadings({ ...state, ...patch }, now)).toEqual([])
  }
  for (const patch of [
    { currency: 'USD' as const },
    { timestamp: new Date(now + 1).toISOString() },
    { mode: 'delayed' as const },
    { source: 'EODHD' },
    { price: 0 },
    { price: Number.NaN },
    { timestamp: '无效' },
  ]) {
    expect(
      counterReadings({ ...state, rows: [{ ...quote, ...patch }] }, now)[0].quote,
    ).toBeUndefined()
  }
  expect(counterReadings({ ...state, rows: [quote, quote] }, now)[0].quote).toBeUndefined()
})
