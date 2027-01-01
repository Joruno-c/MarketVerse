import { describe, expect, it } from 'vitest'
import { closingTrace, tableTrace } from './closingTrace'

const point = (date: string, value: number) => ({
  time: Date.parse(date + 'T00:00:00Z') / 1000,
  value,
})
const close = {
  market: 'HK',
  mode: 'delayed',
  worldQuote: true,
  timestamp: '2026-12-31T00:00:00.000Z',
  source: 'AShareAPI · 交易日日线（仅日期）',
  price: 105,
} as const
const hk = ['22', '23', '24', '28', '29', '30', '31'].map((d, i) =>
  point('2026-12-' + d, [103, 101, 107, 109, 111, 107, 105][i]),
)
const demo = {
  ...close,
  mode: 'demo',
  source: 'MarketVerse Demo',
  timestamp: '2026-12-31T20:00:00Z',
} as const
describe('报价与日线小图', () => {
  it('半日市保留，休市日不插值。末点坐标就是卡片报价，折线保留下降和回升', () => {
    const trace = closingTrace(close, hk)!
    expect(trace.count).toBe(7)
    expect(trace.first).toBe(hk[0])
    expect(trace.last).toBe(hk[6])
    expect(trace.points.split(' ')).toHaveLength(7)
    expect(trace.points.split(' ')[4]).toBe('52.67,3')
    expect(trace.points.endsWith('78.00,' + trace.endpoint)).toBe(true)
    expect(trace.endpoint).toBeLessThan(trace.baseline)
  })
  it('交易日缺口后最少需要五项，同一日期不能接两次', () => {
    const late = hk.slice(2)
    expect(closingTrace(close, [hk[0], ...late])?.first).toBe(late[0])
    expect(
      closingTrace(
        close,
        hk.filter((_, i) => i !== 2),
      ),
    ).toBeUndefined()
    expect(closingTrace(close, [...hk, hk.at(-1)!])).toBeUndefined()
    expect(closingTrace(close, hk.slice(0, 5).concat(hk.slice(-1)))).toBeUndefined()
    expect(closingTrace({ ...close, market: 'CN' }, hk)).toBeUndefined()
    expect(
      closingTrace(close, [...hk.slice(0, 5), { ...hk[5], value: NaN }, hk[6]]),
    ).toBeUndefined()
  })
  it('不将盘中、过期日期、不同价格、错误来源或未知年份拼到日线上', () => {
    for (const q of [
      { ...close, source: 'AShareAPI · 盘中日线（仅日期）' },
      { ...close, price: 106 },
      { ...close, market: 'CRYPTO' as const },
      { ...close, timestamp: '2026-12-31T00:00:01Z' },
      { ...close, source: 'Finnhub' },
      { ...close, mode: 'live' as const },
      { ...close, worldQuote: undefined },
      { ...close, timestamp: '2027-01-01T00:00:00Z' },
      { ...close, price: NaN },
      { ...close, timestamp: 'NaN' },
    ])
      expect(closingTrace(q, hk)).toBeUndefined()
    const unknown = hk.map((p) => ({ ...p, time: p.time + 730 * 86400 }))
    expect(
      closingTrace(
        { ...close, timestamp: new Date(unknown.at(-1)!.time * 1000).toISOString() },
        unknown,
      ),
    ).toBeUndefined()
  })
  it('行情表从最近一次交易日缺口截断，在 2 到 4 个连续收盘点时仍能比较，不假装有整周数据', () => {
    const prior = hk.slice(0, 2)
    const suffix = hk.slice(-3)
    const segment = tableTrace(close, [...prior, ...suffix])!
    expect(segment.count).toBe(3)
    expect(segment.first).toBe(hk[4])
    expect(segment.trimmed).toBe(true)
    expect(segment.previous).toBe(hk[5])
    expect(segment.relative).toBeCloseTo((100 * (105 - 107)) / 107)
    expect(segment.partial).toBe(false)
    expect(tableTrace(close, hk.slice(-2))?.count).toBe(2)
    expect(tableTrace(close, [hk[4], hk[6]])).toBeUndefined()
    expect(tableTrace({ ...close, price: 106 }, hk)).toBeUndefined()
    expect(tableTrace(demo, hk)).toBeUndefined()
  })
  it('盘中行只画以前的收盘，不把当日参考当收盘，略过周末、休市日，拒绝未知日期', () => {
    const live = { ...close, source: 'AShareAPI · 盘中日线（仅日期）', price: 180 }
    const result = tableTrace(live, hk.slice(0, -1))!
    expect(result.partial).toBe(true)
    expect(result.last).toBe(hk[5])
    expect(result.relative).toBeCloseTo(((107 - 111) / 111) * 100)
    expect(tableTrace({ ...live, price: 50 }, hk.slice(0, -1))).toEqual(result)
    expect(tableTrace(live, hk)).toBeUndefined()
    expect(
      tableTrace({ ...live, timestamp: '2026-12-25T00:00:00Z' }, hk.slice(0, 3)),
    ).toBeUndefined()
    expect(tableTrace({ ...live, timestamp: '2098-12-25T00:00:00Z' }, hk)).toBeUndefined()
    expect(tableTrace({ ...live, worldQuote: undefined }, hk.slice(0, 4))).toBeUndefined()
    expect(tableTrace({ ...live, source: 'Finnhub' }, hk.slice(0, -1))).toBeUndefined()
  })
  it('只取最后二十点，平价保持水平，不夸大微小变化，不改输入', () => {
    const daily = Array.from({ length: 80 }, (_, i) => ({
      time: hk.at(-1)!.time - (79 - i) * 86400,
      value: 105,
    }))
    const before = JSON.stringify(daily)
    const trace = closingTrace(demo, daily)!
    expect(trace.first).toBe(daily[60])
    expect(trace.count).toBe(20)
    expect(new Set(trace.points.split(' ').map((s) => s.split(',')[1]))).toEqual(new Set(['10']))
    expect(trace.baseline).toBe(trace.endpoint)
    expect(JSON.stringify(daily)).toBe(before)
    const small = closingTrace(
      demo,
      daily.map((p, i) => (i === 60 ? { ...p, value: 105.001 } : p)),
    )!
    expect(Math.abs(small.endpoint - small.baseline)).toBeLessThan(0.1)
  })
})
