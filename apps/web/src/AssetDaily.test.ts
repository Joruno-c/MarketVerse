import { expect, test } from 'vitest'
import { quotes } from '@marketverse/market-engine'
import type { Quote } from '@marketverse/shared'
import { dailySnapshot, sessionBar } from './assetSnapshot'

const demo = quotes.find((q) => q.symbol === 'NVDA')!
const delayed: Quote = {
  ...demo,
  mode: 'delayed',
  source: 'EODHD · 延迟',
  timestamp: '2026-12-11T00:12:00Z',
}
const sample = {
  time: Date.parse('2026-12-10T00:00:00Z') / 1000,
  open: 149,
  close: 151,
  low: 146,
  high: 155,
  volume: 1000,
}
const daily = [{ time: sample.time, value: sample.close, bar: sample, volume: sample.volume }]

test('详情只展示报价所属交易日的真实高低价，按交易所时区处理跨 UTC 日期报价', () => {
  expect(sessionBar(delayed, daily)).toEqual(sample)
  expect(sessionBar({ ...delayed, timestamp: '2026-12-11T15:20:00Z' }, daily)).toBeUndefined()
  expect(sessionBar(delayed, [{ time: sample.time, value: sample.close }])).toBeUndefined()
  expect(sessionBar({ ...delayed, market: 'HK' }, daily)).toBeUndefined()
  expect(sessionBar({ ...delayed, market: 'CRYPTO' }, daily)).toBeUndefined()
})

test('离线走势图使用同一份模拟日线，切到未接入历史日线的实时报价不会延用样例', () => {
  const rows = dailySnapshot(demo)
  const bar = sessionBar(demo, rows)
  expect(bar?.close).toBe(demo.price)
  expect(bar?.high).toBeGreaterThanOrEqual(demo.price)
  expect(bar?.low).toBeLessThanOrEqual(demo.price)
  expect(dailySnapshot({ ...demo, mode: 'live', source: 'Finnhub' })).toEqual([])
})
