import { describe, expect, it } from 'vitest'
import { quotes } from '@marketverse/market-engine'
import type { RealPoint } from '@marketverse/shared'
import { completedCrypto, demoPoints } from './ChartData'
import { comparePrices, heatGroups, studyQuotes, tiles } from './stockStudies'

const us = quotes.filter((q) => q.market === 'US')
const [first, second] = us
const sample = (time: number, value: number): RealPoint => ({ time, value })

describe('市场热力图', () => {
  it('只保留当前市场和模式下的有效报价，并按稳定 ID 取最新记录', () => {
    const latest = { ...first, price: 30, timestamp: '2026-12-13T00:00:00Z' }
    const real = { ...first, mode: 'live' as const, change: NaN, marketCap: NaN }
    const rows = [
      latest,
      first,
      real,
      quotes.find((q) => q.market === 'HK')!,
      { ...second, price: NaN },
      { ...second, price: 0 },
      { ...second, timestamp: 'x' },
    ]
    expect(studyQuotes({ rows, market: 'US', real: false })).toEqual([latest])
    expect(studyQuotes({ rows, market: 'US', real: true })).toEqual([real])
  })

  it('等权保留市值缺失的证券，市值权重只采用正数，涨跌幅未知仍可分区', () => {
    const rows = [
      { ...first, marketCap: 50, change: NaN },
      ...[0, -1, Infinity, NaN].map((marketCap, i) => ({ ...second, id: String(i), marketCap })),
    ]
    expect(heatGroups(rows, true)[0]).toMatchObject({
      weight: 50,
      assets: [{ id: first.id, weight: 50 }],
    })
    expect(heatGroups(rows, false)[0].weight).toBe(5)
    expect(heatGroups(rows.slice(1), true)).toEqual([])
    expect(heatGroups(us, false).length).toBe(new Set(us.map((q) => q.sector)).size)
  })

  it.each([
    [920, 380],
    [282, 370],
  ])('分区在 %i × %i 面板内无重叠且面积守恒', (width, height) => {
    const groups = heatGroups(us, true)
    const area = { x: 0, y: 0, width, height }
    const sections = tiles(groups, area)
    expect(tiles([...groups].reverse(), area)).toEqual(sections)
    const boxes = sections.flatMap((box) => tiles(box.item.assets, box))
    expect(boxes).toHaveLength(us.length)
    const total = us.reduce((sum, q) => sum + q.marketCap, 0)
    for (const [i, box] of boxes.entries()) {
      expect(box.width * box.height).toBeCloseTo((width * height * box.item.weight) / total, 5)
      expect(box.x + box.width).toBeLessThanOrEqual(width + 1e-7)
      expect(box.y + box.height).toBeLessThanOrEqual(height + 1e-7)
      const overlaps = boxes
        .slice(0, i)
        .some(
          (prev) =>
            prev.x + prev.width > box.x + 1e-7 &&
            box.x + box.width > prev.x + 1e-7 &&
            prev.y + prev.height > box.y + 1e-7 &&
            box.y + box.height > prev.y + 1e-7,
        )
      expect(overlaps).toBe(false)
    }
  })
})

describe('多股对比', () => {
  it.each([
    ['1D', 300],
    ['1W', 900],
    ['1M', 3600],
    ['3M', 14400],
    ['1Y', 86400],
  ] as const)('加密 %s 区间仅比较已结束的观测，不误删无未完成柱的末值', (range, seconds) => {
    const start = Date.UTC(2026, 11, 11) / 1000
    const now = (start + 30) * 1000
    const left = [sample(start - 2 * seconds, 100), sample(start - seconds, 125)]
    const right = [
      sample(start - 2 * seconds, 200),
      sample(start - seconds, 100),
      sample(start, 99),
    ]
    const result = comparePrices(
      [left, right].map((series) => completedCrypto(series, range, now)),
      false,
    )
    expect(result).toHaveLength(2)
    expect(result.at(-1)).toEqual({ time: start - seconds, prices: [125, 100], changes: [25, -50] })
    expect(right).toHaveLength(3)
  })

  it('各股按首个共同时间点的自身价格归零，舍弃前后错位与中间缺口', () => {
    const result = comparePrices(
      [
        [sample(1, 1), sample(2, 20), sample(3, 3), sample(4, 25)],
        [sample(2, 200), sample(4, 100), sample(5, 10)],
        [sample(2, 5), sample(3, 5), sample(4, 5)],
      ],
      false,
    )
    expect(result).toEqual([
      { time: 2, prices: [20, 200, 5], changes: [0, 0, 0] },
      { time: 4, prices: [25, 100, 5], changes: [25, -50, 0] },
    ])
  })

  it('历史要求精确同刻，会话只对齐相同分钟，乱序也只取最后有效样本', () => {
    const samples = [
      [sample(119, 8), sample(61, 6), sample(121, 0), sample(180, 16), sample(240, 50)],
      [sample(68, 3), sample(120, 2), sample(186, 6), sample(241, NaN)],
    ]
    expect(comparePrices(samples, false)).toEqual([])
    expect(comparePrices(samples, true)).toEqual([
      { time: 60, prices: [8, 3], changes: [0, 0] },
      { time: 180, prices: [16, 6], changes: [100, 100] },
    ])
  })

  it('没有共同数据时不退回单股或自造走势，并以全组最新样本截取窗口', () => {
    const old = [sample(100, 2), sample(101, 4)]
    expect(comparePrices([old], true)).toEqual([])
    expect(comparePrices([old, []], false)).toEqual([])
    expect(comparePrices([old, [...old, sample(250, 3)]], false, 100)).toEqual([])
    expect(comparePrices([old, [sample(101, 4), sample(103, 2)]], false)).toHaveLength(1)
  })

  it('五股模拟日线取同一条一年序列，短区间终点仍对应当前价格', () => {
    const selection = us.slice(0, 5)
    const samples = selection.map((q) => demoPoints(q, '1Y'))
    const result = comparePrices(samples, false, 7 * 86400)
    expect(result.length).toBeGreaterThan(2)
    expect(result[0].changes).toEqual([0, 0, 0, 0, 0])
    expect(result.at(-1)?.prices).toEqual(selection.map((q) => q.price))
    expect(result.at(-1)!.time - result[0].time).toBeLessThanOrEqual(7 * 86400)
  })
})
