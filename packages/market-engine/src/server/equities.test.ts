import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { quotes } from '../demo'
import { ProviderError } from '../provider'
import { equityUniverse, fetchEquities, fetchEquityHistory, fetchEquitySeries } from './equities'

const friday = '2026-12-11T21:00:00.000Z'
const timestamp = Date.parse(friday) / 1000
const apple = quotes.find((q) => q.symbol === 'AAPL')!
const hk = quotes.find((q) => q.symbol === '0700.HK')!
const sh = quotes.find((q) => q.symbol === '600519.SH')!
const usd = { code: 'AAPL.US', timestamp, close: 15 }
const bars = [
  { date: '2026-12-10', close: 5, adjusted_close: 4 },
  { date: '2026-12-11', close: 6, adjusted_close: 3 },
]
const hkBars = {
  code: 0,
  data: {
    fields: ['close', 'ts_code', 'trade_date', 'vol', 'pct_chg'],
    items: [
      [6, '00700.HK', '20261211', 70001, 1.09],
      [5, '00700.HK', '20261210', 12345, -1.45],
    ],
  },
}
const stub = (json: unknown) => vi.fn<typeof fetch>(async () => Response.json(json))

function eodSymbols(input: Parameters<typeof fetch>[0]) {
  const url = new URL(String(input))
  return [url.pathname.split('/').at(-1)!, ...url.searchParams.get('s')!.split(',')]
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-13T09:00:00Z'))
})
afterEach(() => {
  vi.useRealTimers()
})

describe('股票授权、批量请求与固定样本', () => {
  it('未配置密钥时仅美股可用，公开样本不扩展', async () => {
    const request = stub([usd])
    for (const market of ['HK', 'CN'] as const) {
      expect(equityUniverse(market, '', true)).toHaveLength(0)
      await expect(fetchEquities(market, 'demo', request, true)).rejects.toMatchObject({
        code: 'unconfigured',
      })
    }
    expect(request).not.toHaveBeenCalled()
    await fetchEquities('US', ' ', request, true)
    const [input, options] = request.mock.calls[0]
    const url = new URL(String(input))
    expect(url.origin).toBe('https://eodhd.com')
    expect(url.pathname).toBe('/api/real-time/AAPL.US')
    expect(options?.redirect).toBe('error')
    expect(url.searchParams.get('api_token')).toBe('demo')
    expect(eodSymbols(input)).toEqual(['AAPL.US', 'AMZN.US', 'TSLA.US', 'VTI.US'])
  })

  it('保留沪深交易所、前导零和稳定 ID', async () => {
    const request = stub([
      { ...usd, code: '000858.SHE', close: '100.1', change_p: '-1.1' },
      { ...usd, code: '600519.SHG', close: 77, volume: 0, change_p: 0 },
      { ...usd, code: '002594.SHE', currency: 'USD' },
      usd,
    ])
    const rows = await fetchEquities('CN', 'local-test', request)
    expect(request).toHaveBeenCalledTimes(1)
    const codes = eodSymbols(request.mock.calls[0][0])
    expect(codes).toHaveLength(6)
    expect(codes).toContain('000858.SHE')
    expect(codes).toContain('600519.SHG')
    expect(rows.map((r) => r.id)).toEqual([sh.id, 'SZSE:stock:000858.SZ:CNY'])
    expect(rows[0]).toMatchObject({ price: 77, volume: 0, change: 0, mode: 'delayed' })
    expect(rows[1]).toMatchObject({ price: 100.1, change: -1.1 })
  })

  it.each(['US', 'CN'] as const)('仅私有密钥 + 主动扩展才请求 %s 的 48 项', async (market) => {
    const request = vi.fn<typeof fetch>(async (input) =>
      Response.json(eodSymbols(input).map((code) => ({ ...usd, code }))),
    )
    expect(equityUniverse(market, 'local-test')).toHaveLength(6)
    const rows = await fetchEquities(market, 'local-test', request, true)
    expect(new Set(rows.map((r) => r.id))).toHaveLength(48)
    expect(request).toHaveBeenCalledTimes(3)
    for (const [input] of request.mock.calls) expect(eodSymbols(input)).toHaveLength(16)
  })

  it('港股仅请求港币柜台，日终报价允许部分缺失，密钥只在请求体', async () => {
    const request = vi.fn<typeof fetch>(async (_, options) => {
      const { params } = JSON.parse(String(options?.body))
      return Response.json(
        params.ts_code === '00700.HK'
          ? hkBars
          : { code: 0, data: { fields: hkBars.data.fields, items: [] } },
      )
    })
    const rows = await fetchEquities('HK', 'local-test', request, true)
    expect(rows).toEqual([
      {
        id: hk.id,
        price: 6,
        timestamp: '2026-12-11T00:00:00.000Z',
        volume: 70001,
        change: 1.09,
        source: 'Tushare · 港股日终',
        mode: 'delayed',
      },
    ])
    const [input, options] = request.mock.calls[0]
    expect(request).toHaveBeenCalledTimes(6)
    expect(String(input)).toBe('https://api.tushare.pro/')
    expect(options?.method).toBe('POST')
    expect(options?.redirect).toBe('error')
    expect(JSON.parse(String(options?.body))).toEqual({
      api_name: 'hk_daily',
      token: 'local-test',
      fields: 'ts_code,trade_date,close,pct_chg,vol',
      params: { ts_code: '00700.HK', start_date: '20261130', end_date: '20261213' },
    })
  })

  it('港股明确选择 EODHD 时只请求六项香港代码，保留原始延迟时刻和港元身份', async () => {
    const at = '2026-12-11T07:50:31.000Z'
    const request = vi.fn<typeof fetch>(async (input) =>
      Response.json(
        eodSymbols(input).map((code) => ({
          code,
          currency: 'HKD',
          close: '123.45',
          timestamp: Date.parse(at) / 1000,
          volume: 123,
        })),
      ),
    )
    const rows = await fetchEquities('HK', 'local-test', request, true, 'eodhd')
    expect(request).toHaveBeenCalledOnce()
    const [input, options] = request.mock.calls[0]
    expect(new URL(String(input)).origin).toBe('https://eodhd.com')
    expect(new URL(String(input)).pathname).toBe('/api/real-time/0700.HK')
    expect(options?.redirect).toBe('error')
    expect(options?.body).toBeUndefined()
    const codes = ['0700.HK', '0941.HK', '9988.HK', '0005.HK', '1299.HK', '1211.HK']
    expect(eodSymbols(input)).toEqual(codes)
    expect(rows.map((r) => r.id)).toEqual(codes.map((code) => 'HKEX:stock:' + code + ':HKD'))
    expect(rows[0]).toMatchObject({
      source: 'EODHD · 延迟',
      mode: 'delayed',
      price: 123.45,
      timestamp: at,
      volume: 123,
    })
  })

  it('港股 EODHD 不接收人民币柜台、错误币种、重复记录或白名单外代码', async () => {
    const raw = { ...usd, code: '0700.HK' }
    const request = stub([
      raw,
      { ...raw, code: '80700.HK' },
      { ...raw, code: '0941.HK', currency: 'CNY' },
      { ...raw, code: '0700.US' },
      { ...raw, code: '3888.HK' },
    ])
    const rows = await fetchEquities('HK', 'local-test', request, true, 'eodhd')
    expect(rows.map((r) => r.id)).toEqual([hk.id])
    await expect(
      fetchEquities('HK', 'local-test', stub([raw, raw]), false, 'eodhd'),
    ).rejects.toMatchObject({ code: 'offline' })
    const absent = stub([])
    for (const key of ['', ' DeMo ']) {
      await expect(fetchEquities('HK', key, absent, true, 'eodhd')).rejects.toMatchObject({
        code: 'unconfigured',
      })
      await expect(fetchEquitySeries(hk, key, absent, true, 'eodhd')).rejects.toMatchObject({
        code: 'unconfigured',
      })
    }
    const outside = quotes.find(
      (q) => q.market === 'HK' && !equityUniverse('HK', 'local-test').includes(q),
    )!
    await expect(
      fetchEquityHistory(outside, 'local-test', absent, true, 'eodhd'),
    ).rejects.toMatchObject({ code: 'unsupported' })
    expect(absent).not.toHaveBeenCalled()
  })
})

describe('报价校验、限额与隐私', () => {
  it('保留休市时间及真实字段，无效成交量、涨幅、市值不补模拟值', async () => {
    const rows = await fetchEquities(
      'US',
      '',
      stub([
        { ...usd, change_p: 'NA', volume: ' ', marketCap: 100 },
        { ...usd, code: 'AMZN.US', previousClose: 12, volume: -1 },
        { ...usd, code: 'VTI.US', volume: 0, change_p: 0 },
      ]),
    )
    expect(rows[0]).toEqual({
      id: apple.id,
      price: 15,
      timestamp: friday,
      source: 'EODHD · 公开样本',
      mode: 'delayed',
    })
    expect(rows[1].change).toBe(25)
    expect(rows[1]).not.toHaveProperty('volume')
    expect(rows[2]).toMatchObject({ volume: 0, change: 0 })
  })

  it.each([0, -1, true, null, '', 'NaN', '0xff', '1.0abc', '1e999', ' 2 ', Number.MAX_VALUE])(
    '拒绝无效价格 %j',
    async (close) => {
      await expect(fetchEquities('US', '', stub([{ ...usd, close }]))).rejects.toMatchObject({
        code: 'offline',
      })
    },
  )
  it.each([
    0,
    null,
    timestamp * 1000,
    timestamp + 0.5,
    timestamp - 14 * 86400,
    timestamp + 3 * 86400,
  ])('拒绝无效、过期或未来时间 %j', async (time) => {
    await expect(
      fetchEquities('US', '', stub([{ ...usd, timestamp: time }])),
    ).rejects.toMatchObject({ code: 'offline' })
  })

  it('拒绝重复项、未知项目和异常格式', async () => {
    for (const data of [[usd, usd], [{ ...usd, code: 'AAPL' }], null, { note: 'no quotes' }]) {
      await expect(fetchEquities('US', '', stub(data))).rejects.toMatchObject({ code: 'offline' })
    }
  })

  it.each([
    [401, 'unconfigured', undefined],
    [403, 'unconfigured', undefined],
    [404, 'unsupported', undefined],
    [402, 'throttled', 15 * 3600_000],
    [429, 'throttled', 90_000],
    [503, 'throttled', 90_000],
    [500, 'offline', undefined],
  ] as const)('HTTP %i 中止余下批次且不带出上游正文', async (status, code, retryAfterMs) => {
    const request = vi.fn<typeof fetch>(
      async () =>
        new Response('local-test', {
          status,
          headers: { 'Retry-After': status === 503 ? 'Sun, 13 Dec 2026 09:01:30 GMT' : '90' },
        }),
    )
    await expect(fetchEquities('US', 'local-test', request, true)).rejects.toMatchObject({
      code,
      retryAfterMs,
      message: code,
    })
    expect(request).toHaveBeenCalledTimes(1)
  })

  it('港股 HTTP 200 也可能是套餐不足或限流', async () => {
    const denied = stub({ code: 2002, msg: 'local-test' })
    await expect(fetchEquities('HK', 'local-test', denied)).rejects.toMatchObject({
      code: 'unconfigured',
    })
    expect(denied).toHaveBeenCalledTimes(1)
    const limited = stub({ code: 2002, msg: '每分钟最多访问此接口 2 次' })
    await expect(fetchEquities('HK', 'local-test', limited)).rejects.toMatchObject({
      code: 'throttled',
      retryAfterMs: 60000,
    })
    expect(limited).toHaveBeenCalledTimes(1)
  })

  it('限制解压后的实际字节数，错误不泄露密钥', async () => {
    const throwing: typeof fetch = async (url) => {
      throw new Error(String(url))
    }
    const malformed: typeof fetch = async () => new Response('<html>local-test')
    const huge = stub([{ ...usd, extra: 'x'.repeat(262144) }])
    for (const request of [throwing, malformed, huge]) {
      const reason = await fetchEquities('US', 'local-test', request).catch((e) => e)
      expect(reason).toBeInstanceOf(ProviderError)
      expect(reason.message).toBe('offline')
      expect(JSON.stringify(reason) + reason.stack).not.toContain('local-test')
    }
  })
})

describe('交易日历史', () => {
  it('港股 EODHD 日线只保留原始收盘，拒绝错柜台和错误币种', async () => {
    const values = [1, 2, 3, 4, 7, 8, 9].map((day, i) => ({
      date: '2026-12-0' + day,
      close: 50 + i,
      adjusted_close: 40 + i,
    }))
    const request = stub(values)
    const result = await fetchEquitySeries(hk, 'local-test', request, false, 'eodhd')
    expect(result).toEqual({
      points: values.map((b) => ({ time: Date.parse(b.date) / 1000, value: b.close })),
    })
    const url = new URL(String(request.mock.calls[0][0]))
    expect(url.origin + url.pathname).toBe('https://eodhd.com/api/eod/0700.HK')
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      period: 'd',
      order: 'a',
      from: '2025-12-13',
      to: '2026-12-13',
    })
    for (const extra of [{ currency: 'CNY' }, { code: '80700.HK' }])
      await expect(
        fetchEquityHistory(
          hk,
          'local-test',
          stub(values.map((b) => ({ ...b, ...extra }))),
          false,
          'eodhd',
        ),
      ).rejects.toMatchObject({ code: 'offline' })
  })
  it('同一日线响应分开保留图表原价与含拆股股息复权价，缺口不以原价补齐', async () => {
    const full = ['02', '03', '04', '07', '08', '09', '10', '11'].map((d, i) => ({
      date: '2026-12-' + d,
      close: i < 5 ? 100 : 50,
      adjusted_close: 50 + i,
    }))
    const request = stub(full)
    const first = await fetchEquitySeries(apple, '', request)
    expect(request).toHaveBeenCalledTimes(1)
    expect(first.points.map((x) => x.value)).toEqual([100, 100, 100, 100, 100, 50, 50, 50])
    expect(first.adjustedDaily?.basis).toBe('splits-and-dividends')
    expect(first.adjustedDaily?.points.map((x) => x.value)).toEqual([
      50, 51, 52, 53, 54, 55, 56, 57,
    ])
    full[5].adjusted_close = 0
    const broken = await fetchEquitySeries(apple, '', stub(full))
    expect(broken.points).toEqual(first.points)
    expect(broken.adjustedDaily).toBeUndefined()
  })
  it('UTC 编码交易日，读取未复权收盘，闰年窗口采用交易地日期', async () => {
    vi.setSystemTime(new Date('2028-03-01T01:00:00Z'))
    const request = stub(bars.map((b) => ({ ...b, date: b.date.replace('2026', '2027') })))
    const points = await fetchEquityHistory(apple, '', request)
    const url = new URL(String(request.mock.calls[0][0]))
    expect(url.pathname).toBe('/api/eod/AAPL.US')
    expect(url.searchParams.get('from')).toBe('2027-02-28')
    expect(url.searchParams.get('to')).toBe('2028-02-29')
    expect(points).toEqual([
      { time: Date.parse('2027-12-10') / 1000, value: 5 },
      { time: Date.parse('2027-12-11') / 1000, value: 6 },
    ])
  })

  it('港股日线要求正确的代码和字段，按日排序', async () => {
    const request = stub(hkBars)
    const points = await fetchEquityHistory(hk, 'local-test', request)
    const query = JSON.parse(String(request.mock.calls[0][1]?.body))
    expect(query.params).toEqual({
      ts_code: '00700.HK',
      start_date: '20251213',
      end_date: '20261213',
    })
    expect(query.fields).toBe('ts_code,trade_date,close')
    expect(points.map((p) => p.value)).toEqual([5, 6])
    for (const data of [
      { ...hkBars.data, fields: ['close', 'ts_code', 'trade_date', 'vol', 'close'] },
      { ...hkBars.data, items: [[6, '80700.HK', '20261211', 70001, 1.09], hkBars.data.items[1]] },
      { ...hkBars.data, items: [[6, '00700.HK', '20261131', 70001, 1.09], hkBars.data.items[1]] },
      { ...hkBars.data, items: [[], []] },
    ]) {
      await expect(
        fetchEquityHistory(hk, 'local-test', stub({ code: 0, data })),
      ).rejects.toMatchObject({
        code: 'offline',
      })
    }
  })

  it('不代查任意代码，不导出组合', async () => {
    const request = stub(bars)
    const nonPublic = quotes.find((q) => q.symbol === 'NVDA')!
    for (const q of [
      nonPublic,
      { ...apple, symbol: 'AAPL.US?x=1' },
      { ...apple, id: hk.id },
      quotes.find((q) => q.symbol === 'BTC')!,
    ]) {
      await expect(fetchEquityHistory(q, '', request)).rejects.toMatchObject({
        code: 'unsupported',
      })
    }
    await expect(fetchEquityHistory(sh, '', request)).rejects.toMatchObject({
      code: 'unconfigured',
    })
    expect(request).not.toHaveBeenCalled()
    await fetchEquityHistory(sh, 'local-test', request)
    expect(new URL(String(request.mock.calls[0][0])).pathname).toBe('/api/eod/600519.SHG')
  })

  it('不接受非法日期、重复、倒序、越界或不完整历史', async () => {
    for (const data of [
      [],
      [bars[0]],
      [...bars].reverse(),
      [bars[0], bars[0]],
      ...[
        { close: 0 },
        { date: '2026-12-14' },
        { date: '2026-11-31' },
        { date: '2024-01-01' },
        { close: null },
      ].map((fields) => [{ ...bars[0], ...fields }, bars[1]]),
    ]) {
      await expect(fetchEquityHistory(apple, '', stub(data))).rejects.toMatchObject({
        code: 'offline',
      })
    }
  })
})
