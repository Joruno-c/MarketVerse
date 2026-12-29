import { it, expect, vi } from 'vitest'
import type { Instrument } from '@marketverse/shared'
import { quotes } from './demo'
import { stockGroupCodes, parseStockGroup, sameStockSession } from './stockGroup'
import { ashareGroup, ashareQuote } from './server/world/ashare'

const us = (symbol: string): Instrument => ({
  ...quotes.find((i) => i.symbol === symbol)!,
  kind: 'stock',
  category: '股票',
})
const set = ['AAPL', 'NVDA', 'MSFT', 'TSLA', 'AMZN'].map(us)
const at = Date.parse('2026-12-11T21:06:21Z')
const series = (i: number, date = '2026-12-11') => ({
  symbol: 'us' + set[i].symbol,
  date,
  open: '98',
  high: '113',
  low: '92',
  last: String(99 + i),
  volume: '500',
  amount: '5020000',
})
const rows = [series(1), series(0), series(1, '2026-12-10'), series(0, '2026-12-10')]
const raw = { ok: true, endpoint: 'quote', data: rows }
const pair = set.slice(0, 2)
const read = (data: unknown[]) => parseStockGroup(pair, { ...raw, data }, at)
it('按精确回显代码核对交错记录，成交量单位不明只给收盘点', () => {
  expect(stockGroupCodes(set)).toEqual(set.map((i) => 'us' + i.symbol))
  const { results } = read(rows)
  expect(
    results.map((x) => [
      x.quote.id,
      x.quote.price,
      x.history.points.length,
      x.history.bars,
      x.quote.volume,
      x.quote.mode,
    ]),
  ).toEqual([
    [set[0].id, 99, 2, undefined, undefined, 'delayed'],
    [set[1].id, 100, 2, undefined, undefined, 'delayed'],
  ])
  expect(
    parseStockGroup(pair, raw, at - 3600000).results.map((x) => [
      x.history.points.length,
      x.quote.source.includes('盘中'),
    ]),
  ).toEqual([
    [1, true],
    [1, true],
  ])
})
it('缺行、倒序、过期、量价冲突和重复日只舍弃对应证券，绝不挪用相邻行', () => {
  for (const bad of [
    [],
    [series(0, '2026-12-10')],
    [rows[3], rows[1]],
    [rows[1], rows[1]],
    [{ ...rows[1], volume: '0' }],
    [{ ...rows[1], high: '98' }],
    [{ ...rows[1], stale: true }],
  ]) {
    const valid = read([...bad, rows[0]]).results
    expect(valid.map((x) => x.quote.id)).toEqual([set[1].id])
  }
})
it('拒绝无代号、多余身份、混合币种、重复目标、跨市场和整组降级', () => {
  for (const items of [
    [set[0]],
    [...set, us('META')],
    [set[1], set[1]],
    [set[0], { ...set[1], id: 'other' }],
    [set[0], us('0700.HK')],
  ])
    expect(() => stockGroupCodes(items)).toThrow()
  for (const value of [
    { ...raw, ok: false },
    { ...raw, stale: true },
    { ...raw, retry_after_s: 200 },
    { ...raw, symbol: 'usAAPL' },
    { ...raw, currency: 'CNY' },
    { ...raw, degraded: true },
  ])
    expect(() => parseStockGroup(pair, value, at)).toThrow()
  for (const extra of [
    { ...rows[1], symbol: undefined },
    series(2),
    { ...rows[1], currency: 'HKD' },
    null,
    { ...rows[0], symbol: 'usaapl' },
  ])
    expect(() => read([...rows, extra])).toThrow()
  expect(() => read([])).toThrow()
  expect(() => read([series(1), ...Array(31).fill(series(0))])).toThrow()
})
it('三个市场在开盘和收盘边界均重新核验，拒绝倒退时钟', () => {
  for (const [market, from, to] of [
    ['US', '14:30', '21:00'],
    ['CN', '01:30', '07:00'],
    ['HK', '01:30', '08:10'],
  ] as const) {
    for (const clock of [from, to]) {
      const edge = Date.parse('2026-12-11T' + clock + ':00Z')
      expect(sameStockSession(market, edge - 1, edge)).toBe(false)
      expect(sameStockSession(market, edge, edge + 1000)).toBe(true)
      expect(sameStockSession(market, edge, edge - 1)).toBe(false)
    }
  }
})
it('合查最多五只，与单股共用匿名预算，收到限流不拆单重试', async () => {
  const request = vi.fn<typeof fetch>(async () =>
    Response.json({ ...raw, data: set.map((_, i) => series(i)) }),
  )
  expect((await ashareGroup(set, request, at)).results).toHaveLength(5)
  const url = new URL(String(request.mock.calls[0][0]))
  expect(url.origin + url.pathname).toBe('https://api.ashareapi.com/v1/quote')
  expect([...url.searchParams]).toEqual([['code', stockGroupCodes(set).join(',')]])
  request.mockResolvedValueOnce(Response.json({ retry_after_s: 90 }))
  await expect(ashareGroup(pair, request, at)).rejects.toMatchObject({
    code: 'throttled',
    retryAfterMs: 90000,
  })
  await expect(ashareQuote(set[0], request, at)).rejects.toMatchObject({ code: 'throttled' })
  expect(request).toHaveBeenCalledTimes(2)
})

it('逐只报告缺失、区间冲突、零成交和日期不符，不回传冲突价格', () => {
  const result = parseStockGroup(
    set,
    {
      ...raw,
      data: [
        series(0),
        { ...series(1), open: 92 - 1 },
        { ...series(2), volume: 0 },
        series(3, '2026-12-10'),
      ],
    },
    at,
  )
  expect(result.results.map((r) => r.quote.id)).toEqual([set[0].id])
  expect(result.gaps).toEqual(
    ['range', 'zero', 'day', 'empty'].map((reason, i) => ({ id: set[i + 1].id, reason })),
  )
})
