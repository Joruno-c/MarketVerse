import { describe, expect, it, vi } from 'vitest'
import type { WorldItem } from '@marketverse/shared'
import { krakenHistory } from './krakenHistory'

vi.mock('node:timers/promises', () => ({ setTimeout: vi.fn() }))

const day = 86400,
  today = Date.parse('2026-12-14T00:00:00Z') / 1000,
  now = today * 1000 + 10000
const btc: WorldItem = {
  id: 'KRAKEN:crypto:BTC:USD',
  ref: 'BTC/USD',
  symbol: 'BTC',
  exchange: 'KRAKEN',
  market: 'CRYPTO',
  kind: 'crypto',
  currency: 'USD',
  category: '美元现货',
  board: '正常交易',
  sector: '主流资产',
  name: '比特币',
}
const row = (days: number): unknown[] => [
  today - days * day,
  '10.25',
  '12.00',
  '10',
  '11',
  '10.65',
  '3.5',
  4,
]
const idle = (days: number): unknown[] => [
  today - days * day,
  '11',
  '11',
  '11',
  '11',
  '0.0000',
  '0',
  0,
]
const mock = (payload: unknown) => vi.fn<typeof fetch>(async () => Response.json(payload))
const payload = (bars: unknown[]) => ({ error: [], result: { 'BTC/USD': bars, last: today - day } })
function read(bars: unknown[]) {
  return krakenHistory(btc, { now, request: mock(payload(bars)) })
}

describe('Kraken 现货独立 UTC 日线', () => {
  it('仅请求已核对的公开现货对，指定显示键，不需要密钥或交易所名册', async () => {
    const request = mock(payload([row(2), row(1), row(0)]))
    const result = await krakenHistory(btc, { request, now, eod: 'private', alpacaKey: 'unused' })
    expect(request).toHaveBeenCalledTimes(1)
    const [input, init] = request.mock.calls[0]
    const url = new URL(String(input))
    expect(url.origin + url.pathname).toBe('https://api.kraken.com/0/public/OHLC')
    expect(Object.fromEntries(url.searchParams)).toEqual({
      pair: 'BTC/USD',
      interval: '1440',
      assetVersion: '1',
      since: String(today - 366 * day),
    })
    expect(init).toMatchObject({ credentials: 'omit', redirect: 'error' })
    expect(init?.headers).toBeUndefined()
    expect(result).toMatchObject({
      daily: true,
      source: 'Kraken · UTC 已完成日线',
      points: [
        { time: today - 2 * day, value: 11 },
        { time: today - day, value: 11 },
      ],
    })
    expect(result.bars?.at(-1)).toEqual({
      time: today - day,
      open: 10.25,
      high: 12,
      low: 10,
      close: 11,
      volume: 3.5,
    })
  })
  it('排除未结束的 UTC 当日，保留不超过 365 个已完成交易日', async () => {
    const bars = Array.from({ length: 367 }, (_, n) => row(366 - n))
    bars[1] = idle(365)
    const result = await read(bars)
    expect(result.points).toHaveLength(365)
    expect(result.bars).toHaveLength(365)
    expect(result.bars?.[0]).toMatchObject({ time: today - 365 * day, volume: 0 })
    expect(result.points.at(-1)?.time).toBe(today - day)
  })
  it('只认交易所明确的零笔、零量、零均价与同前收，缺日后不补量或补价', async () => {
    const result = await read([row(8), idle(7), idle(5), row(4), idle(3), idle(2), row(1), row(0)])
    expect(result.bars?.map((v) => v.volume)).toEqual([3.5, 0, 0, 3.5])
    for (const [index, value] of [
      [1, '10'],
      [2, '12'],
      [3, '10'],
      [4, '12'],
      [5, '11'],
      [6, '1'],
      [7, 1],
    ] as const) {
      const bad = idle(1)
      bad[index] = value
      await expect(read([row(3), row(2), bad, row(0)])).rejects.toMatchObject({
        code: 'unsupported',
      })
    }
    await expect(
      read([row(3), row(2), [today - day, '15', '15', '15', '15', '0', '0', 0], row(0)]),
    ).rejects.toMatchObject({ code: 'unsupported' })
  })
  it('对错误价量切断历史，只显示连续至昨日的合格后缀', async () => {
    for (const [index, value] of [
      [1, '15'],
      [2, '8'],
      [3, '0'],
      [4, '19'],
      [5, '12.1'],
      [5, '0'],
      [6, '-1'],
      [6, '0'],
      [6, '1e7'],
      [6, 3],
      [7, -1],
      [7, 1.5],
      [7, '3'],
    ] as const) {
      const bad = row(3)
      bad[index] = value
      const result = await read([row(4), bad, row(2), row(1), row(0)])
      expect(result.bars).toHaveLength(2)
    }
    await expect(read([row(3), row(1), row(0)])).rejects.toMatchObject({ code: 'unsupported' })
    await expect(read([row(2), idle(1), row(0)])).resolves.toMatchObject({ daily: true })
  })
  it('拒绝过期、未来、盘中、重复、逆序或没有当日占位的序列', async () => {
    for (const bars of [
      [row(3), row(2), row(1)],
      [row(3), row(2), row(0)],
      [row(2), row(1), row(-1)],
      [row(2), row(1), row(1), row(0)],
      [row(2), row(3), row(1), row(0)],
      [row(2), row(1 - 0.5), row(0)],
      [row(367), row(2), row(1), row(0)],
      [row(2), row(1), row(0).slice(0, 7)],
    ])
      await expect(read(bars)).rejects.toThrow()
  })
  it('不能取第一组数组、旧代码、错报价币种、其他交易对或错游标', async () => {
    const bars = [row(2), row(1), row(0)]
    const last = today - day
    for (const result of [
      { ETHUSD: bars, last },
      { XXBTZUSD: bars, last },
      { 'BTC/EUR': bars, last },
      { 'BTC/USD': bars, 'DOGE/USD': bars, last },
      { 'BTC/USD': bars, last: today },
    ]) {
      await expect(
        krakenHistory(btc, { now, request: mock({ error: [], result }) }),
      ).rejects.toMatchObject({ code: 'offline' })
    }
  })
  it('非本市正常美元对、伪造编号、法币、错误来源均不触发请求', async () => {
    const request = mock({})
    const edits: Partial<WorldItem>[] = [
      { ref: 'XBT/USD' },
      { exchange: 'COINLORE' },
      { symbol: 'XBT' },
      { market: 'US' },
      { kind: 'stock' },
      { id: 'COINLORE:crypto:C90:USD' },
      { category: '合约' },
      { board: '仅限撤单' },
      {
        quote: {
          id: btc.id,
          price: 10,
          mode: 'live',
          source: '其他来源',
          timestamp: new Date(now).toISOString(),
        },
      },
      ...['EUR', 'BTC/USD', 'ABC?pair=ETH', 'btc', 'BTC.X'].map((symbol) => ({
        symbol,
        ref: symbol + '/USD',
        id: 'KRAKEN:crypto:' + symbol + ':USD',
      })),
    ]
    for (const edit of edits)
      await expect(krakenHistory({ ...btc, ...edit }, { now, request })).rejects.toMatchObject({
        code: 'unsupported',
      })
    expect(request).not.toHaveBeenCalled()
  })
  it('应用层限速后暂停，不重试或外泄上游文本', async () => {
    const request = mock({ error: ['EAPI:Rate limit exceeded'] })
    for (let i = 0; i < 2; i++)
      await expect(krakenHistory(btc, { request, now })).rejects.toMatchObject({
        code: 'throttled',
      })
    expect(request).toHaveBeenCalledTimes(1)
  })
  it('服务器给出的较长暂停期限优先，取消和超限响应不重试', async () => {
    const end = Math.ceil(Date.now() / 1000) + 180
    const request = mock({ error: ['EService: Throttled: ' + end] })
    const failure = await krakenHistory(btc, { now, request }).catch((e: unknown) => e)
    expect(failure).toMatchObject({ code: 'throttled', retryAfterMs: expect.any(Number) })
    expect((failure as { retryAfterMs: number }).retryAfterMs).toBeGreaterThan(60000)
    const large = vi.fn<typeof fetch>(async () => new Response('{}'.repeat(100000)))
    await expect(
      krakenHistory(btc, { now, request: large, signal: AbortSignal.abort() }),
    ).rejects.toThrow()
    expect(large).not.toHaveBeenCalled()
    await expect(krakenHistory(btc, { now, request: large })).rejects.toMatchObject({
      code: 'offline',
    })
    expect(large).toHaveBeenCalledTimes(1)
  })
  it('已验证现货对可以没有近 24 小时成交，也可以有独立的实时行情', async () => {
    const doge = {
      ...btc,
      name: '狗狗币',
      symbol: 'DOGE',
      ref: 'DOGE/USD',
      id: 'KRAKEN:crypto:DOGE:USD',
    }
    const live = {
      id: doge.id,
      price: 20,
      source: 'Kraken · 美元现货',
      mode: 'live' as const,
      timestamp: new Date(now).toISOString(),
    }
    const request = mock({
      error: [],
      result: { 'DOGE/USD': [row(3), idle(2), idle(1), row(0)], last: today - day },
    })
    for (const quote of [undefined, live]) {
      const result = await krakenHistory({ ...doge, quote }, { now, request })
      expect(result.bars?.at(-1)).toMatchObject({ volume: 0, close: 11 })
    }
  })
})
