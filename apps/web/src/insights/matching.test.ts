import { describe, expect, it } from 'vitest'
import { quotes } from '@marketverse/market-engine'
import type { Quote } from '@marketverse/shared'
import { matchingView, personalViews } from './matching'

const current = {
  ...quotes.find((row) => row.symbol === 'AAPL')!,
  mode: 'delayed' as const,
  source: 'AlphaDojo · 交易日参考价',
  timestamp: '2026-12-11T00:00:00.000Z',
  price: 50,
  volume: 100,
  turnover: 5000,
  isin: 'US0000000001',
}
const view = { quote: current }
const book = new Map([[current.id, view]])

describe('个人城市的金融图层只用对应的估值报价', () => {
  it('同一证券、来源、时间与价格可以同时用于资产详情和楼体', () => {
    const quote = { ...current, timestamp: '2026-12-11T00:00:00Z' }
    expect(matchingView(quote, view)).toBe(view)
    expect(personalViews(book, [{ quote }]).get(quote.id)).toBe(view)
    expect(personalViews(book).size).toBe(0)
  })
  it('防止不同来源、身份、时间、拆股口径和估值暂停状态借用精选行情指标', () => {
    const changes: (Partial<Quote> & { isin?: string })[] = [
      { source: '精选行情' },
      { source: '本机文件 · 其他' },
      { price: 51 },
      { volume: 150 },
      { volume: NaN },
      { turnover: 5100 },
      { turnover: NaN },
      { turnover24h: 3000 },
      { price: NaN },
      { mode: 'live' },
      { mode: 'demo' },
      { timestamp: '2026-12-12T00:00:00Z' },
      { timestamp: '' },
      { isin: 'US0000000002' },
      { splitFactor: 2 },
      { exchange: 'NYSE' },
      { symbol: 'ABCD' },
      { currency: 'HKD' },
      { kind: 'etf' },
      { id: 'other' },
      { market: 'HK' },
    ]
    for (const change of changes) {
      const quote = { ...current, ...change }
      expect(matchingView(quote, view)).toBeUndefined()
      expect(personalViews(book, [{ quote }]).size).toBe(0)
    }
    const file = { ...current, source: '本机文件 · 示例' }
    const fileView = { quote: file }
    expect(matchingView(file, fileView)).toBe(fileView)
    expect(matchingView({ ...file, source: '本机文件 · 其他' }, fileView)).toBeUndefined()
  })
  it('双方都缺日频数量和金额时仍可匹配真实分钟，单边补入零成交也必须重新匹配', () => {
    const missing = { ...current, volume: NaN, turnover: NaN }
    const stored = { quote: missing }
    expect(matchingView({ ...missing }, stored)).toBe(stored)
    expect(matchingView({ ...missing, volume: 0 }, stored)).toBeUndefined()
    expect(matchingView({ ...missing, turnover: 0 }, stored)).toBeUndefined()
    expect(matchingView(missing, view)).toBeUndefined()
  })
})
