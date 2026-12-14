import type { WorldHistory, WorldItem } from '@marketverse/shared'
import { expect, it } from 'vitest'
import { barPrice, checkedBars, chartModel, dayOf } from './candles'
import { previousExpiry } from './MainlandPrevious'
const bars = Array.from({ length: 60 }, (_, i) => ({
  time: Date.parse('2026-10-01') / 1000 + 86400 * i,
  open: 10,
  high: 12,
  low: 10,
  close: 11,
  volume: 60 - i,
}))
const points = bars.map((b) => ({ time: b.time, value: b.close }))
const history: WorldHistory = {
  points,
  bars: bars.slice(11),
  daily: true,
  source: 'AlphaDojo · 独立日线（复权口径未明）',
}
it('只接受可对应到收盘序列末尾、同日期同价格的日 K 线', () => {
  expect(checkedBars(history)).toHaveLength(49)
  expect(checkedBars({ ...history, source: 'EODHD · 未复权日线' })).toHaveLength(49)
  for (const data of [
    { bars: bars.slice(0, 10) },
    { source: '来源未知' },
    { daily: false },
    { bars: bars.slice(-1) },
    ...[
      { time: 1 },
      { high: 10.99 },
      { low: 10.1 },
      { volume: 0 },
      { close: 10.25 },
      { volume: NaN },
      { open: 0 },
    ].map((patch) => ({ bars: [...bars.slice(0, -1), { ...bars[59], ...patch }] })),
  ])
    expect(checkedBars({ ...history, ...data })).toBeUndefined()
  expect(dayOf(bars[0])).toBe('2026-10-01')
  expect(barPrice(0.0012)).toBe('0.0012')
})
it('悬停不移动可见窗口，平价和缩放后的影线坐标稳定', () => {
  const a = chartModel(bars, 59, 20, 60)
  expect(chartModel(bars, 40, 20, 60).start).toBe(40)
  expect(chartModel(bars, 18, 20, 38).start).toBe(18)
  expect(a.frames[0].volume).toBe(36)
  expect(a.frames[0].wick).toEqual([12, 128])
  expect(a.frames.at(-1)?.selected).toBe(true)
  const fixed = chartModel(
    bars.slice(-2).map((q) => ({ ...q, high: 10, close: 10 })),
    1,
    20,
  )
  expect(fixed.frames[0].size).toBeGreaterThan(0)
  expect(fixed.frames[0].wick).toEqual([70, 70])
})
it('沪深盘前说明只在同日有效窗口内出现，有现价就撤回', () => {
  const asOf = '2026-12-14T01:00:00.000Z',
    date = '2026-12-11',
    start = Date.parse(asOf)
  const item: WorldItem = {
    market: 'CN',
    symbol: '600001.SH',
    id: 'SSE:stock:600001.SH:CNY',
    currency: 'CNY',
    kind: 'stock',
    exchange: 'SSE',
    name: '模拟',
    category: '股票',
    sector: '金融',
    referenceShares: { date, source: 'AlphaDojo', count: 10 },
    cnPrevious: { date, price: 10, asOf },
  }
  expect(previousExpiry(item, start)).toBe(start + 900000)
  for (const offset of [-1, 900000, 86400000])
    expect(previousExpiry(item, start + offset)).toBeUndefined()
  expect(
    previousExpiry(
      {
        ...item,
        quote: { id: item.id, mode: 'delayed', timestamp: asOf, price: 9, source: '模拟' },
      },
      start,
    ),
  ).toBeUndefined()
  for (const day of ['2026-12-10', '2026-12-12', '2026-12-15', '2026-12-99']) {
    expect(
      previousExpiry(
        {
          ...item,
          referenceShares: { date: day, source: 'AlphaDojo', count: 10 },
          cnPrevious: { date: day, price: 10, asOf },
        },
        start,
      ),
    ).toBeUndefined()
  }
})

it('仅 CoinLore 日线接受零美元成交额，统一报零时图柱均为零且 UTC 不断日', () => {
  const last = bars.slice(-4).map((v) => ({ ...v, volume: 0 }))
  const h = { ...history, source: 'CoinLore · UTC 已完成日线', bars: last }
  expect(checkedBars(h)).toEqual(last)
  expect(chartModel(last, 2, 4).frames.map((q) => q.volume)).toEqual([0, 0, 0, 0])
  expect(
    checkedBars({ ...h, bars: last.slice(1).map((b) => ({ ...b, volume: -1 })) }),
  ).toBeUndefined()
  expect(
    checkedBars({
      ...h,
      bars: last.filter((_, i) => i !== 1),
      points: points.filter((_, i) => i !== 57),
    }),
  ).toBeUndefined()
  expect(checkedBars({ ...h, source: 'MoneyTree · 北交所未复权日线' })).toBeUndefined()
})
