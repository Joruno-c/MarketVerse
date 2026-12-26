import { expect, it } from 'vitest'
import { minuteSeries, quotes } from '@marketverse/market-engine'
import type { MinuteBar, Quote, RecentMinutes } from '@marketverse/shared'
import { keepMinutes } from './confirmedMinutes'
import { sessionSamples } from './proChartData'

const origin = Date.parse('2026-06-03T14:00:00Z')
const minute = 60_000
const live = (symbol: string, source: string): Quote => ({
  ...quotes.find((q) => q.symbol === symbol)!,
  mode: 'live',
  source,
  timestamp: new Date(origin + 18 * minute).toISOString(),
})
const btc = live('BTC', 'Kraken')
const aapl = live('AAPL', 'Finnhub')
const bar = (i: number): MinuteBar => ({
  start: origin + i * minute,
  close: 100 + i,
  volume: 20 + i,
  vwap: 100.1 + i,
})
function observed(q: Quote, bars: MinuteBar[]): Quote {
  return { ...q, recent: { ...minuteSeries(q), bars } }
}

it('分钟滚出网关窗口后仍保留已确认量价，重放不分配新状态，不修改原始报价或前态', () => {
  const bars = Array.from({ length: 15 }, (_, i) => bar(i))
  const quote = observed(btc, bars)
  const old = keepMinutes(new Map(), [quote, observed(aapl, [bar(0)])])
  const last = observed(btc, [...bars.slice(1), bar(15)])
  const next = keepMinutes(old, [last])
  expect(next.get(btc.id)!.bars).toEqual([...bars, bar(15)])
  expect(old.get(btc.id)!.bars).toHaveLength(15)
  expect(quote.recent!.bars).toHaveLength(15)
  expect(next.get(aapl.id)).toBe(old.get(aapl.id))
  expect(keepMinutes(next, [structuredClone(last)])).toBe(next)
  const chart = sessionSamples({ ...last, recent: next.get(btc.id) }, [
    { time: origin / 1000 + 47, value: 995 },
  ])
  expect(chart[0]).toEqual({ time: origin / 1000, value: 100, volume: 20 })
  expect(chart).toHaveLength(17)
})

it('断流不补缺口，修订允许成交量下降，撤销优先，后续更正可恢复', () => {
  const first = keepMinutes(new Map(), [observed(btc, [bar(1), bar(0)])])
  expect(keepMinutes(first, [])).toBe(first)
  expect(keepMinutes(first, [btc])).toBe(first)
  const corrected = { ...bar(1), volume: 0.1, close: 109 }
  const update = keepMinutes(first, [observed(btc, [corrected, bar(9)])])
  expect(update.get(btc.id)!.bars).toEqual([bar(0), corrected, bar(9)])
  expect(first.get(btc.id)!.bars[1]).toEqual(bar(1))
  const invalid = { ...observed(btc, [corrected]), invalidMinute: corrected.start }
  const partial = keepMinutes(update, [invalid])
  expect(partial.get(btc.id)!.bars).toEqual([bar(0), bar(9)])
  expect(keepMinutes(partial, [invalid])).toBe(partial)
  const cleared = keepMinutes(partial, [{ ...btc, invalidMinute: origin }])
  expect(cleared.get(btc.id)!.bars).toEqual([bar(9)])
  expect(keepMinutes(cleared, [{ ...btc, invalidMinute: bar(9).start }]).size).toBe(0)
  expect(keepMinutes(partial, [observed(btc, [bar(1)])]).get(btc.id)!.bars).toEqual([
    bar(0),
    bar(1),
    bar(9),
  ])
})

it.each([
  ['2026-06-04T00:00:00Z', '2026-06-04T04:00:00Z'],
  ['2026-01-04T00:00:00Z', '2026-01-04T05:00:00Z'],
])('同一 UTC 日期边界 %s 分别按纽约本地日和 UTC 日清空', (midnight, open) => {
  const point = { start: Date.parse(midnight) - minute, close: 101 }
  const us = { ...aapl, timestamp: midnight }
  const coin = { ...btc, timestamp: midnight }
  const first = keepMinutes(new Map(), [observed(us, [point]), observed(coin, [point])])
  expect(first.has(btc.id)).toBe(false)
  expect(first.get(aapl.id)?.bars).toEqual([point])
  const later = { ...us, timestamp: open }
  expect(keepMinutes(first, [later]).size).toBe(0)
  const next = { start: Date.parse(open), close: 102 }
  const justAfter = { ...us, timestamp: new Date(next.start + minute).toISOString() }
  expect(keepMinutes(first, [observed(justAfter, [next])]).get(aapl.id)?.bars).toEqual([next])
})

it('来源、标的、单位、拆股口径不一致或切至延迟和模拟时不混用量价', () => {
  const recent = { ...minuteSeries(aapl), bars: [bar(0)] }
  const prev = keepMinutes(new Map(), [{ ...aapl, recent }])
  for (const change of [
    { id: 'other' },
    { source: 'other' },
    { coverage: 'different' },
    { basis: 'split:2' },
    { unit: 'base' as const },
  ]) {
    expect(keepMinutes(prev, [{ ...aapl, recent: { ...recent, ...change } }]).size).toBe(0)
  }
  for (const patch of [
    { source: 'other' },
    { mode: 'demo' as const },
    { mode: 'delayed' as const },
    { splitFactor: 2 },
    { splitFactor: NaN },
  ]) {
    expect(keepMinutes(prev, [{ ...aapl, ...patch }]).size).toBe(0)
  }
  const split = observed({ ...aapl, splitFactor: 2 }, [bar(1)])
  expect(keepMinutes(prev, [split]).get(aapl.id)?.bars).toEqual([bar(1)])
})

it('不把即时价格、累计量、重复、未结束或缺价的分钟计作确认成交，缺量留空', () => {
  const empty = new Map<string, RecentMinutes>()
  expect(keepMinutes(empty, [{ ...btc, volume: 1e9, turnover24h: 999 }])).toBe(empty)
  const wrong = observed(btc, [
    bar(18),
    bar(19),
    { ...bar(1), start: origin + 1 },
    { ...bar(2), close: NaN },
    { ...bar(3), close: undefined },
    { ...bar(4), close: 0 },
    bar(5),
    bar(5),
  ])
  expect(keepMinutes(empty, [wrong])).toBe(empty)
  const valid = observed(btc, [
    { start: origin, close: 105, volume: -5 },
    { start: bar(1).start, close: 99, volume: 0 },
  ])
  const updated = keepMinutes(empty, [valid])
  expect(updated.get(btc.id)?.bars).toEqual([
    { start: origin, close: 105 },
    { start: bar(1).start, close: 99, volume: 0 },
  ])
  expect(keepMinutes(updated, [wrong])).toBe(updated)
  const oversized = observed(
    btc,
    Array.from({ length: 16 }, (_, i) => bar(i)),
  )
  expect(keepMinutes(updated, [oversized])).toBe(updated)
})
it('港股只保留本地连续交易时段的同源分钟，回到延迟来源时清空', () => {
  const hk = live('0700.HK', 'HK · 授权成交')
  const t = Date.parse('2026-12-14T05:10:20Z')
  hk.timestamp = new Date(t).toISOString()
  const valid = Date.parse('2026-12-14T05:09:00Z')
  hk.recent = {
    ...minuteSeries(hk),
    bars: [
      { start: Date.parse('2026-12-14T04:40:00Z'), close: 80 },
      { start: valid, close: 105, volume: 30 },
    ],
  }
  const first = keepMinutes(new Map(), [hk])
  expect(first.get(hk.id)?.bars).toEqual([{ start: valid, close: 105, volume: 30 }])
  expect(keepMinutes(first, []).has(hk.id)).toBe(false)
  expect(first.has(hk.id)).toBe(true)
  expect(keepMinutes(first, [{ ...hk, mode: 'delayed', source: 'EODHD · 延迟' }]).has(hk.id)).toBe(
    false,
  )
  expect(keepMinutes(first, [{ ...hk, currency: 'CNY' }]).has(hk.id)).toBe(false)
})
