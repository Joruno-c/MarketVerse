import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { quotes } from '@marketverse/market-engine'
import type { Quote } from '@marketverse/shared'
import { Chart } from './Chart'
import ProChart from './ProChart'
import {
  cachedHistory,
  historyPath,
  loadHistory,
  visiblePoints,
  worldHistoryNotice,
} from './ChartData'
import { dailySnapshot } from './assetSnapshot'
import { sessionSamples } from './proChartData'

vi.mock('./state', () => ({ usePrefs: () => false, money: String, sign: String, pct: String }))

afterEach(() => vi.unstubAllGlobals())
const start = (Math.floor(Date.now() / 86400000) - 2) * 86400
const points = [
  { time: start, value: 9 },
  { time: start + 86400, value: 10 },
]
const bars = points.map(({ time, value }) => ({
  time,
  open: 9,
  high: 11,
  low: 8,
  close: value,
  volume: 100,
}))
const intraday = [
  { time: start + 100, value: 10.2 },
  { time: start + 200, value: 10.3 },
]

describe('单一报价与公开目录历史隔离', () => {
  it.each([
    ['0700.HK', 'AlphaDojo · 港股名义收市参考', true],
    ['0700.HK', 'EODHD · 单股收盘', true],
    ['0700.HK', 'EODHD · 港股延迟快照', false],
    ['0700.HK', '腾讯财经 · 港股延迟快照', false],
    ['AAPL', '腾讯财经 · 美股延迟快照', false],
    ['AAPL', 'Finnhub · 单股快照', false],
    ['AAPL', 'Finnhub · 逐笔成交', false],
  ] as const)('%s 的 %s 不复用另一来源的图表', async (symbol, source, onlyDay) => {
    const request = vi.fn(async () => Response.json({ daily: true, points, bars }))
    vi.stubGlobal('fetch', request)
    const listing: Quote = {
      ...quotes.find((q) => q.symbol === symbol)!,
      mode: 'delayed',
      source: 'AlphaDojo · 交易日参考价',
      timestamp: new Date((start + 210) * 1000).toISOString(),
      worldQuote: true,
    }
    const path = historyPath(listing, '1Y')
    const pending = loadHistory(path)
    const q: Quote = { ...listing, source, mode: source.includes('逐笔') ? 'live' : 'delayed' }
    expect(historyPath(q, '1Y')).toBe('')
    await pending
    expect(cachedHistory(path)).toEqual(points)
    expect(dailySnapshot(listing)).toHaveLength(2)
    expect(dailySnapshot(q)).toEqual([])
    expect(visiblePoints(points, q, '1Y')).toEqual([])
    request.mockClear()
    await expect(loadHistory(historyPath(q, '1Y'))).rejects.toThrow('同源日线')
    for (const html of [
      renderToStaticMarkup(createElement(Chart, { q })),
      renderToStaticMarkup(createElement(ProChart, { q, observations: intraday })),
    ]) {
      expect(html).toContain(worldHistoryNotice(q))
      expect(html).not.toMatch(/加载日线|检查更新|价格走势/)
    }
    expect(sessionSamples(q, intraday).length === 0).toBe(onlyDay)
    if (onlyDay) {
      const html = renderToStaticMarkup(
        createElement(ProChart, { q, observations: intraday, initialView: 'intraday' }),
      )
      expect(html).toContain(worldHistoryNotice(q))
      expect(html).not.toContain('查看日线')
    }
    expect(worldHistoryNotice({ ...q, worldQuote: undefined })).toBeUndefined()
    expect(request).not.toHaveBeenCalled()
  })
})
