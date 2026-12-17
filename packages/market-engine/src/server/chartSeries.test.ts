import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { quotes } from '../demo'
import { fetchCryptoSeries } from './crypto'
import { fetchEquitySeries } from './equities'

const asset = (symbol: string) => quotes.find((q) => q.symbol === symbol)!
const date = '2026-12-11'
const now = Date.parse(date + 'T20:30:00Z')
const bars = ['08', '09', '10', '11'].map((day, i) => ({
  date: '2026-12-' + day,
  open: '9.95',
  high: 10 + i,
  low: 9,
  close: 10 + i,
  adjusted_close: 1,
  volume: 1000 + i,
}))
const request = (data: unknown) => vi.fn<typeof fetch>(async () => Response.json(data))
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(now)
})
afterEach(() => vi.useRealTimers())

it.each(['AAPL', '600519.SH', '0700.HK'])(
  '%s 复用单次 EODHD 日线获取原始量价，与复权价分开',
  async (symbol) => {
    const mock = request(bars)
    const series = await fetchEquitySeries(
      asset(symbol),
      symbol === 'AAPL' ? '' : 'local-test',
      mock,
      false,
      'eodhd',
    )
    expect(series.points).toHaveLength(4)
    expect(series.bars?.map((b) => b.close)).toEqual([10, 11, 12, 13])
    expect(series.bars?.at(-1)).toEqual({
      time: Date.parse(date) / 1000,
      open: 9.95,
      high: 13,
      low: 9,
      close: 13,
      volume: 1003,
    })
    expect(mock).toHaveBeenCalledTimes(1)
  },
)
it('无效量价截断蜡烛尾段，收盘价历史仍可用', async () => {
  for (const field of [{ low: 11 }, { high: 10 }, { open: -1 }, { volume: -1 }, { volume: null }]) {
    const input = bars.map((row, i) => (i === 1 ? { ...row, ...field } : row))
    const result = await fetchEquitySeries(asset('AAPL'), '', request(input))
    expect(result.points).toHaveLength(4)
    expect(result.bars?.map((b) => b.close)).toEqual([12, 13])
  }
  const result = await fetchEquitySeries(
    asset('AAPL'),
    '',
    request(bars.map((row) => ({ ...row, low: null }))),
  )
  expect(result.bars).toBeUndefined()
  await expect(
    fetchEquitySeries(asset('AAPL'), '', request(bars.map((row) => ({ ...row, code: 'NVDA.US' })))),
  ).rejects.toMatchObject({ code: 'offline' })
})
it('Kraken 日线核对美元交易对及成交数据，保持收盘点接口原有的进行中末条', async () => {
  const btc = asset('BTC')
  const rows = bars.map((b) => [
    Date.parse(b.date) / 1000,
    '9.95',
    String(b.high),
    '9',
    String(b.close),
    '9.96',
    '0.002',
    100,
  ])
  const mock = request({ error: [], result: { 'BTC/USD': rows } })
  const result = await fetchCryptoSeries(btc, '1Y', mock, now)
  expect(new URL(String(mock.mock.calls[0][0])).searchParams.get('assetVersion')).toBe('1')
  expect(result.points.map((p) => p.value)).toEqual([10, 11, 12, 13])
  expect(result.bars?.at(-1)).toEqual({
    time: Date.parse(date) / 1000,
    open: 9.95,
    high: 13,
    low: 9,
    close: 13,
    volume: 0.002,
  })
  await expect(
    fetchCryptoSeries(btc, '1Y', request({ error: [], result: { 'ETH/USD': rows } }), now),
  ).rejects.toMatchObject({ code: 'offline' })
  rows[1][6] = '-1'
  const partial = await fetchCryptoSeries(btc, '1Y', mock, now)
  expect(partial.bars?.map((b) => b.close)).toEqual([12, 13])
})

it('Kraken 异常或缺失的进行中柱不能覆盖或挤掉上一日收盘', async () => {
  const btc = asset('BTC')
  const today = Date.parse(date) / 1000
  const days = bars
    .slice(0, 3)
    .map((b) => [
      Date.parse(b.date) / 1000,
      '9.95',
      String(b.high),
      '9',
      String(b.close),
      '9.96',
      '0.002',
      100,
    ])
  for (const tail of [
    [],
    [today, 0, 0, 0, true],
    [today, 0, 0, 0, [11]],
    [today, 0, 0, 0, '0x10'],
    [today - 1, 0, 0, 0, 9],
  ]) {
    const mock = request({ error: [], result: { 'BTC/USD': tail.length ? [...days, tail] : days } })
    const result = await fetchCryptoSeries(btc, '1Y', mock, now)
    expect(result.closedBefore).toBe(today)
    expect(result.points.map((p) => p.value)).toEqual([10, 11, 12])
    expect(result.bars?.at(-1)?.close).toBe(12)
  }
})
