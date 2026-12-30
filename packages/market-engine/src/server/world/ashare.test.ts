import { describe, it, expect, vi } from 'vitest'
import type { Instrument } from '@marketverse/shared'
import { quotes } from '../../demo'
import { ashareQuote, parseAShare } from './ashare'

const us: Instrument = {
  ...quotes.find((q) => q.symbol === 'AAPL')!,
  category: '科技',
  kind: 'stock',
}
const cn: Instrument = {
  ...us,
  id: 'SSE:stock:600001.SH:CNY',
  symbol: '600001.SH',
  exchange: 'SSE',
  currency: 'CNY',
  market: 'CN',
}
const hk: Instrument = {
  ...us,
  id: 'HKEX:stock:0700.HK:HKD',
  symbol: '0700.HK',
  exchange: 'HKEX',
  currency: 'HKD',
  market: 'HK',
}
const today = Date.parse('2026-12-13T01:00Z')
const latest = {
  date: '2026-12-11',
  open: '99',
  high: '101',
  low: '98',
  last: '99.7',
  volume: '123',
  amount: '1230000',
  turnover: '1.23',
}
const raw = {
  ok: true,
  endpoint: 'quote',
  data: [latest, { ...latest, date: '2026-12-10', last: '99.3' }],
}
const parse = (r: unknown, q = cn, now = today) => parseAShare(q, r, now)
describe('公开单股日线与来源直接公布的换手率', () => {
  it('未返回的交易日截断蜡烛，正常周末不截断，原收盘点可单独查看', () => {
    const withDates = (...days: string[]) => ({
      ...raw,
      data: days.map((date) => ({ ...latest, date })),
    })
    for (const q of [cn, hk, us]) {
      const history = parse(
        withDates('2026-12-11', '2026-12-10', '2026-12-08', '2026-12-07'),
        q,
      ).history
      expect(history.points).toHaveLength(4)
      expect(history.bars ?? history.priceBars).toHaveLength(2)
      const weekend = parse(
        withDates(
          '2026-12-11',
          '2026-12-10',
          '2026-12-09',
          '2026-12-08',
          '2026-12-07',
          '2026-12-04',
        ),
        q,
      ).history
      expect(weekend.bars ?? weekend.priceBars).toHaveLength(6)
      const missed = parse(withDates('2026-12-11', '2026-12-09', '2026-12-08'), q).history
      expect(missed.bars ?? missed.priceBars).toBeUndefined()
    }
  })
  it('股数另行核对，港美日线和数量冲突保留四价，绝不补成交量', () => {
    const result = parse(raw)
    expect(result.history.bars).toEqual(
      result.history.points.map(({ time, value }) => ({
        time,
        open: 99,
        high: 101,
        low: 98,
        close: value,
        volume: 12300,
      })),
    )
    expect(result.history.priceBars).toBeUndefined()
    for (const q of [us, hk]) {
      const { history } = parse(raw, q)
      expect(history.bars).toBeUndefined()
      expect(history.priceBars).toEqual(
        history.points.map(({ time, value }) => ({
          time,
          open: 99,
          high: 101,
          low: 98,
          close: value,
        })),
      )
    }
    const gap = {
      ...raw,
      data: [latest, { ...raw.data[1], amount: '12300' }, { ...latest, date: '2026-12-09' }],
    }
    expect(parse(gap).history.points).toHaveLength(3)
    expect(parse(gap).history.priceBars).toHaveLength(3)
    expect(parse(gap).history.bars).toBeUndefined()
    expect(
      parse({ ...gap, data: [...raw.data, { ...gap.data[1], date: '2026-12-09' }] }).history.bars,
    ).toHaveLength(2)
  })
  it('开市后不把当日未收盘的一笔纳入历史蜡烛，缺口也不跨越', () => {
    const query = (patch = {}) =>
      parse(
        {
          ...raw,
          data: [
            { ...latest, last: '100.1' },
            raw.data[1],
            { ...latest, date: '2026-12-09', last: '98.3' },
            { ...latest, date: '2026-12-08', ...patch },
            { ...latest, date: '2026-12-07' },
          ],
        },
        hk,
        Date.parse('2026-12-11T02:10Z'),
      )
    const result = query()
    expect(result.quote.price).toBe(100.1)
    expect(result.history.priceBars).toHaveLength(4)
    expect(result.history.priceBars?.at(-1)?.close).toBe(99.3)
    for (const patch of [
      { low: '101' },
      { high: '98' },
      { stale: true },
      { amount: 0 },
      { last: 0 },
    ]) {
      const partial = query(patch)
      expect(partial.history.priceBars).toHaveLength(2)
      expect(partial.history.points).toHaveLength(3)
      expect(partial.history.priceBars?.[0].time).toBe(Date.parse('2026-12-09') / 1000)
    }
    expect(parse(raw, hk, Date.parse('2026-12-11T02:10Z')).history.priceBars).toBeUndefined()
  })
  it.each([cn, hk, us])(
    '盘中前收未核实，保留更早最近一段连续日 K，但不能拼接另一段 $market',
    (q) => {
      const now = Date.parse('2026-12-11T' + (q === us ? '16' : '02') + ':10Z')
      const prices = ['09', '08', '04', '03'].map((date) => ({
        ...latest,
        date: '2026-12-' + date,
      }))
      for (const skipped of [
        [],
        [{ ...raw.data[1], low: '100' }],
        [{ ...raw.data[1], suspended: true }],
      ]) {
        const data = [latest, ...skipped, ...prices]
        const { history, quote } = parse({ ...raw, data }, q, now)
        expect(quote.source).toContain('盘中')
        expect(quote.timestamp.slice(0, 10)).toBe(latest.date)
        expect(history.points).toHaveLength(4)
        const candles = history.bars ?? history.priceBars
        expect(candles?.map((b) => b.time)).toEqual(
          ['08', '09'].map((date) => Date.parse('2026-12-' + date) / 1000),
        )
        expect(history.bars?.map((b) => b.volume)).toEqual(q === cn ? [12300, 12300] : undefined)
        expect(parse({ ...raw, data }, q).history.priceBars).toBeUndefined()
        expect(parse({ ...raw, data }, q).history.bars).toBeUndefined()
        expect(() =>
          parse({ ...raw, data: [{ ...latest, high: 0 }, ...data.slice(1)] }, q, now),
        ).toThrow()
      }
    },
  )

  it('盘中缺前收，历史可以跨越已确认的美股圣诞休市和周末', () => {
    const data = ['30', '29', '28', '24', '23'].map((d) => ({
      ...latest,
      date: '2026-12-' + d,
      ...(d === '29' ? { high: '98' } : {}),
    }))
    const result = parse({ ...raw, data }, us, Date.parse('2026-12-30T16:05Z'))
    expect(result.history.priceBars?.map((b) => new Date(b.time * 1000).getUTCDate())).toEqual([
      23, 24, 28,
    ])
    expect(result.history.bars).toBeUndefined()
  })

  it('单代码、交易日标签、最近交易日、OHLC、百分数、手数交叉校验及日线方向', () => {
    const r = parse(raw)
    expect(r.quote).toMatchObject({
      id: cn.id,
      mode: 'delayed',
      timestamp: '2026-12-11T00:00:00.000Z',
      price: 99.7,
      volume: 12300,
    })
    expect(r.quote.change).toBeUndefined()
    expect(r.turnoverPct).toBe(1.23)
    expect(r.history.points).toEqual([
      { time: Date.parse('2026-12-10') / 1000, value: 99.3 },
      { time: Date.parse('2026-12-11') / 1000, value: 99.7 },
    ])
    expect(
      parse({ ...raw, data: [{ ...latest, amount: '12300', turnover: null }] }).quote.volume,
    ).toBeUndefined()
    expect(parse({ ...raw, data: [{ ...latest, turnover: '--' }] }).turnoverPct).toBeUndefined()
    for (const q of [us, hk]) expect(parse(raw, q).quote.volume).toBeUndefined()
  })
  it('港股人民币柜台只查询原始五位代码，拒绝港元主柜台和错币种回包', () => {
    const rmb: Instrument = {
      ...hk,
      symbol: '80700.HK',
      currency: 'CNY',
      id: 'HKEX:stock:80700.HK:CNY',
    }
    expect(parse({ ...raw, symbol: 'hk80700', currency: 'CNY' }, rmb).quote.id).toBe(rmb.id)
    expect(() => parse({ ...raw, symbol: 'hk00700' }, rmb)).toThrow('offline')
    expect(() => parse({ ...raw, currency: 'HKD' }, rmb)).toThrow('offline')
    expect(() => parse(raw, { ...rmb, id: hk.id })).toThrow('unsupported')
    expect(() => parse(raw, { ...hk, currency: 'CNY' })).toThrow('unsupported')
  })
  it('盘中日线不伪造时分，注意美国冬夏令、香港半日市和周末', () => {
    const intraday = parse(
      { ...raw, data: [...raw.data, { ...latest, date: '2026-12-09' }] },
      cn,
      Date.parse('2026-12-11T03:59Z'),
    )
    expect(intraday.quote.price).toBe(99.7)
    expect(intraday.history.points.at(-1)?.value).toBe(99.3)
    expect(intraday.history.bars?.at(-1)?.time).toBe(Date.parse('2026-12-10') / 1000)
    expect(parse(raw, cn, Date.parse('2026-12-11T03:59Z')).quote.source).toContain('盘中')
    expect(parse(raw, us, Date.parse('2026-12-11T14:40Z')).quote.source).toContain('盘中')
    expect(() => parse(raw, us, Date.parse('2026-12-11T14:21Z'))).toThrow('offline')
    expect(
      parse(
        { ...raw, data: [{ ...latest, date: '2026-07-15' }] },
        us,
        Date.parse('2026-07-15T13:45Z'),
      ).quote.source,
    ).toContain('盘中')
    expect(
      parse(
        { ...raw, data: [{ ...latest, date: '2026-12-24' }] },
        hk,
        Date.parse('2026-12-24T06:00Z'),
      ).quote.source,
    ).not.toContain('盘中')
    expect(parse(raw, us, Date.parse('2026-12-14T12:05Z')).day).toBe('2026-12-11')
    expect(() => parse(raw, us, Date.parse('2026-12-14T16:05Z'))).toThrow('offline')
  })
  it('纽约开市前只能舍弃一个未开市同价行，日期、换手和蜡烛全部来自上一交易日自己的记录', () => {
    const now = Date.parse('2026-12-30T02:32Z')
    const first = { ...latest, date: '2026-12-30', turnover: '9.1' }
    const second = {
      ...latest,
      date: '2026-12-29',
      turnover: '6.5',
      amount: '12000',
      volume: '120',
    }
    const third = { ...latest, date: '2026-12-28', last: '99.1' }
    const load = (a: Record<string, unknown>, b: Record<string, unknown>, item = us, t = now) =>
      parse({ ...raw, data: [a, b, third] }, item, t)
    const result = load(first, second)
    expect(result.ignoredUnopened).toBe(true)
    expect(result.day).toBe(second.date)
    expect(result.quote.timestamp).toBe(second.date + 'T00:00:00.000Z')
    expect(result.quote.price).toBe(99.7)
    expect(result.turnoverPct).toBe(6.5)
    expect(result.history.priceBars?.map((b) => b.time)).toEqual(
      [third.date, second.date].map((v) => Date.parse(v) / 1000),
    )
    expect(result).toMatchObject(parse({ ...raw, data: [second, third] }, us, now))
    for (const patch of [
      { high: 102 },
      { low: 97 },
      { open: 98.8 },
      { last: 99.4 },
      { last: 101.1 },
      { date: '2026-12-31' },
      { currency: 'HKD' },
      { symbol: 'usNVDA' },
      { stale: true },
      { suspended: true },
      { volume: 0 },
      { amount: 0 },
    ]) {
      expect(() => load({ ...first, ...patch }, second)).toThrow('offline')
      expect(() => load(first, { ...second, ...patch })).toThrow('offline')
    }
    for (const item of [cn, hk])
      expect(() => load(first, second, item, Date.parse('2026-12-30T01:12Z'))).toThrow('offline')
    expect(() => load(first, { ...second, date: '2026-12-25' })).toThrow('offline')
    expect(() => load(first, { ...second, date: first.date })).toThrow('offline')
    expect(() => parse({ ...raw, data: [first] }, us, now)).toThrow('offline')
    expect(() =>
      parse(
        {
          ...raw,
          data: [
            { ...first, date: '2026-12-26' },
            { ...second, date: '2026-12-24' },
          ],
        },
        us,
        Date.parse('2026-12-26T01:00Z'),
      ),
    ).toThrow('offline')
    const weekend = {
      ...raw,
      data: [
        { ...first, date: '2026-12-14' },
        { ...second, date: '2026-12-11' },
      ],
    }
    expect(parse(weekend, us, Date.parse('2026-12-14T13:51Z')).day).toBe('2026-12-11')
    expect(parse(weekend, us, Date.parse('2026-12-14T14:30Z')).ignoredUnopened).toBeUndefined()
  })
  it('拒绝降级、停牌、过期、错误市场、错序及日期冲突', () => {
    for (const changed of [
      { ok: false },
      { endpoint: 'notquote' },
      { currency: 'USD' },
      { degraded: true },
      { stale: true },
      { stale: false, stale_age_s: 20 },
      { retry_after_s: 16 },
      { data: [] },
      { data: [latest, latest] },
      { data: [...raw.data].reverse() },
    ]) {
      expect(() => parse({ ...raw, ...changed })).toThrow('offline')
    }
    for (const r of [
      { symbol: 'sh600009' },
      { currency: 'HKD' },
      { high: '92' },
      { volume: 0 },
      { amount: 0 },
      { halted: true },
      { suspended: true },
      { stale: true },
      { stale_age_s: 240 },
      { stale_age_s: 'unknown' },
      { retry_after_s: 21 },
      { date: '2026-12-12' },
      { date: '2026-12-14' },
      { date: '2026-12-10' },
    ]) {
      expect(() => parse({ ...raw, data: [{ ...latest, ...r }] })).toThrow('offline')
    }
    for (const q of [
      { ...cn, symbol: '600001.SZ' },
      { ...cn, symbol: '../../index' },
      { ...hk, currency: 'USD' as const },
      { ...us, kind: 'etf' as const },
      { ...us, symbol: 'IXIC' },
    ])
      expect(() => parse(raw, q)).toThrow('unsupported')
  })
  it('每分钟最多两次，仅固定域名与单一交易代码，遵守服务端重试窗口', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    try {
      vi.setSystemTime(today)
      const calls: string[] = []
      const request: typeof fetch = async (url, init) => {
        calls.push(String(url))
        expect(init?.redirect).toBe('error')
        return Response.json(raw)
      }
      await ashareQuote(hk, request, today)
      await ashareQuote({ ...cn, symbol: '920001.BJ', exchange: 'BSE' }, request, today)
      await expect(ashareQuote(cn, request, today)).rejects.toMatchObject({ code: 'throttled' })
      expect(calls).toEqual([
        'https://api.ashareapi.com/v1/quote?code=hk00700',
        'https://api.ashareapi.com/v1/quote?code=bj920001',
      ])
      vi.setSystemTime(today + 62000)
      await expect(
        ashareQuote(us, async () => Response.json({ ok: false, retry_after_s: 130 }), today),
      ).rejects.toMatchObject({ code: 'throttled', retryAfterMs: 130000 })
      vi.setSystemTime(today + 127000)
      await expect(ashareQuote(us, request, today)).rejects.toMatchObject({ code: 'throttled' })
      vi.setSystemTime(today + 197000)
      await expect(
        ashareQuote(
          us,
          async () => new Response('', { status: 429, headers: { 'Retry-After': '80' } }),
          today,
        ),
      ).rejects.toMatchObject({ code: 'throttled', retryAfterMs: 80000 })
      expect(calls).toHaveLength(2)
    } finally {
      vi.useRealTimers()
    }
  })
})
