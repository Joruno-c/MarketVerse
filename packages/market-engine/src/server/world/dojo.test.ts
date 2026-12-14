import { describe, expect, it, vi } from 'vitest'
import type { WorldItem } from '@marketverse/shared'
import { dojoDates, dojoRows, dojoQuotes, dojoTarget, type DojoRow } from './dojo'
import { applyHkDojo } from './hkDojo'

const now = Date.parse('2026-12-13T12:00:00Z')
const profile = {
  ticker: '0123.HK',
  long_name: 'Sample Electronics Limited',
  market: 'hk',
  full_exchange_name: 'HKSE',
  industry: 'Semiconductors',
  sector: 'Technology',
  currency: 'HKD',
  quote_type: 'EQUITY',
  is_delisted: false,
  delisted_at: null,
  symbol: 'ALL_HK',
}
const bar = {
  symbol: '0123.HK',
  exchange: 'hk',
  name: '测试电子',
  last_price: 11,
  pre_close: 10,
  open: 10.5,
  low: 10,
  high: 11,
  change_percent: 10,
  volume: 25n,
  amount: 260,
  total_shares: 1000n,
  market_cap: 11000,
  quote_time: new Date('2026-12-11T16:08:42Z'),
}
const row = dojoRows([profile], [bar], now).get('0123.HK')!
const stock: WorldItem = {
  id: 'HKEX:stock:0123.HK:HKD',
  ref: '00123',
  symbol: '0123.HK',
  market: 'HK',
  exchange: 'HKEX',
  currency: 'HKD',
  name: 'Sample Electronics Ltd.',
  category: '股票',
  kind: 'stock',
  sector: '待分类',
  isin: 'HK0000000001',
}
const target =
  'https://us.aws.cdn.hf.co/xet-bridge-us/6a3140dbd3d77f33c4a3e5e3/' +
  'a'.repeat(64) +
  '?Signature=test&Policy=test&Expires=1900000000'

describe('AlphaDojo 参考价校验', () => {
  it('compares each Asian and US session independently, including half days and summer time', () => {
    expect(dojoDates('HK', Date.parse('2026-12-24T04:09:59Z'))).toEqual([
      '2026-12-23',
      '2026-12-22',
    ])
    expect(dojoDates('HK', Date.parse('2026-12-24T04:10:00Z'))[0]).toBe('2026-12-24')
    expect(dojoDates('HK', Date.parse('2026-12-25T09:00:00Z'))[0]).toBe('2026-12-24')
    expect(dojoDates('CN', Date.parse('2026-12-11T07:00:00Z'))[0]).toBe('2026-12-11')
    expect(dojoDates('US', Date.parse('2026-12-11T07:00:00Z'))[0]).toBe('2026-12-10')
    expect(dojoDates('US', Date.parse('2026-07-06T20:00:00Z'))).toEqual([
      '2026-07-06',
      '2026-07-02',
    ])
    expect(dojoDates('US', Date.parse('2099-01-01'))).toEqual([])
  })
  it('uses only the trading date and never mistakes a future, stale or open session for a completed one', () => {
    const earlier = { ...bar, quote_time: new Date('2026-12-10T16:00Z') }
    const old = { ...bar, quote_time: new Date('2026-12-09T16:00Z') }
    const future = { ...bar, quote_time: new Date('2026-12-14T16:00Z') }
    expect(
      dojoRows([profile], [future, old, earlier, bar], Date.parse('2026-12-11T03:00Z')).get(
        row.symbol,
      )?.date,
    ).toBe('2026-12-10')
    expect(dojoRows([profile], [future, bar, old, earlier], now).get(row.symbol)?.date).toBe(
      '2026-12-11',
    )
    expect(dojoRows([profile], [future, old], now).size).toBe(0)
    expect(dojoRows([profile], [bar, bar, earlier], now).size).toBe(0)
    expect(dojoRows([profile], [earlier, { ...bar, volume: 0n }], now).size).toBe(0)
  })
  it('checks the primary listing and venue, type, delisting, currency, OHLC and volume', () => {
    expect(dojoRows([profile, profile], [bar], now).size).toBe(0)
    for (const bad of [
      { is_delisted: true },
      { delisted_at: '2026-12-10' },
      { first_traded_date: '2026-12-12T00:00:00+00:00' },
      { first_traded_date: '2026-02-29' },
      { currency: 'JPY' },
      { symbol: 'ALL_US' },
      { quote_type: 'BOND' },
      { full_exchange_name: 'NYSE' },
    ])
      expect(dojoRows([{ ...profile, ...bad }], [bar], now).size).toBe(0)
    for (const bad of [
      { symbol: '0124.HK' },
      { exchange: 'OQ' },
      { quote_time: new Date(NaN) },
      { last_price: 0 },
      { last_price: Infinity },
      { volume: 9007199254740993n },
      { open: 12 },
      { low: 10.8 },
      { high: 10.4 },
      { name: '\u202e' },
    ])
      expect(dojoRows([profile], [{ ...bar, ...bad }], now).size).toBe(0)
    expect(row).toMatchObject({
      price: 11,
      previous: 10,
      change: 10,
      volume: 25,
      totalShares: 1000,
      marketCap: 11000,
      amount: 260,
      currency: 'HKD',
    })
  })
  it('rejects quantity and capitalization inconsistencies separately without inventing replacement values', () => {
    const item = dojoRows(
      [profile],
      [{ ...bar, change_percent: -2, amount: 2, market_cap: 100 }],
      now,
    ).get(row.symbol)!
    for (const key of ['marketCap', 'totalShares', 'change', 'amount', 'volume'] as const)
      expect(item[key]).toBeUndefined()
    expect(item.price).toBe(11)
    expect(
      dojoRows([{ ...profile, quote_type: 'ETF' }], [bar], now).get(row.symbol)?.marketCap,
    ).toBeUndefined()
  })
  it('distinguishes the two US master records and verifies US and mainland quotation venue codes', () => {
    for (const [ticker, market, full_exchange_name, currency, exchange] of [
      ['AAA', 'us', 'Cboe US', 'USD', 'AM'],
      ['BBB', 'us', 'NYSE', 'USD', 'N'],
      ['CCC', 'us', 'NasdaqCM', 'USD', 'OQ'],
      ['600000.SS', 'cn', 'Shanghai', 'CNY', 'SH'],
      ['000001.SZ', 'cn', 'Shenzhen', 'CNY', 'SZ'],
    ]) {
      const p = {
        ...profile,
        ticker,
        market,
        full_exchange_name,
        currency,
        symbol: 'ALL_' + market.toUpperCase(),
      }
      const q = { ...bar, symbol: ticker, exchange }
      const out = dojoRows([p, { ...p, symbol: null }], [q], now)
      expect(out.get(ticker)).toMatchObject({
        symbol: ticker,
        currency,
        exchange,
        venue: full_exchange_name,
      })
      expect(dojoRows([p], [{ ...q, exchange: 'hk' }], now).size).toBe(0)
    }
  })
})
describe('港股名称和分母识别', () => {
  it('only accepts an English name change corroborated by a recent matching Chinese company name and a shared distinctive token', () => {
    const renamed = { ...row, company: 'Sample Microchip Holdings Limited' }
    const apply = (
      code = '00123',
      name = '测试电子',
      date = '2026-06',
      item = stock,
      value: DojoRow = renamed,
    ) =>
      applyHkDojo(new Map([['00123', item]]), new Map([[value.symbol, value]]), {
        date,
        tags: new Map([[code, { name, sector: '信息技术', industry: '电子芯片' }]]),
      }).priced
    expect(apply()).toBe(1)
    expect(apply('000123')).toBe(0)
    expect(apply('00123', '测试电子科技')).toBe(0)
    expect(apply('00123', '测试电子', '2024-12')).toBe(0)
    expect(apply('00123', '测试电子', '2027-01')).toBe(0)
    expect(apply('00123', '测试电子', '2026-06', { ...stock, isin: undefined })).toBe(0)
    expect(apply('00123', '测试电子', '2026-06', stock, { ...renamed, isin: 'HK0000000009' })).toBe(
      0,
    )
    expect(
      apply('00123', '测试电子', '2026-06', stock, {
        ...renamed,
        company: 'Other Technology Limited',
      }),
    ).toBe(0)
  })
  it('does not attach a reused ticker, wrong market/counter, mismatched product or ambiguous name', () => {
    for (const bad of [
      { symbol: '0124.HK' },
      { company: 'Sample Electronics Systems Ltd.' },
      { kind: 'etf' as const },
      { exchange: 'N' },
      { venue: 'Shanghai' },
      { isin: 'HK0000000002' },
      { currency: 'CNY' },
    ]) {
      const items = new Map([['00123', stock]])
      const data = new Map<string, DojoRow>([[row.symbol, { ...row, ...bad }]])
      expect(applyHkDojo(items, data).priced).toBe(0)
      expect(items.get('00123')).toBe(stock)
    }
  })
  it('adds Chinese search names, keeps established sectors, and never overwrites an existing price or turns a share count into turnover', () => {
    const items = new Map([['00123', stock]])
    expect(applyHkDojo(items, new Map([[row.symbol, row]]))).toMatchObject({
      priced: 1,
      classified: 1,
    })
    expect(items.get('00123')).toMatchObject({
      name: stock.name,
      alias: '测试电子',
      sector: '信息技术',
      industry: '半导体',
      quote: {
        source: 'AlphaDojo · 交易日参考价',
        price: 11,
        marketCap: 11000,
        timestamp: '2026-12-11T00:00:00.000Z',
        turnover: 260,
      },
    })
    expect(applyHkDojo(items, new Map([[row.symbol, { ...row, price: 99 }]]))).toMatchObject({
      priced: 0,
    })
    expect(items.get('00123')?.quote?.price).toBe(11)
    items.set('00123', { ...stock, sector: '工业' })
    expect(applyHkDojo(items, new Map([[row.symbol, row]]))).toMatchObject({
      priced: 1,
      classified: 0,
    })
    expect(items.get('00123')?.sector).toBe('工业')
  })
})
describe('公开表下载边界', () => {
  it('accepts only the signed file for the selected dataset, with no upstream credentials', () => {
    expect(dojoTarget('dojo_stock_info', target).origin).toBe('https://us.aws.cdn.hf.co')
    expect(() => dojoTarget('dojo_quote', target)).toThrow()
    for (const bad of [
      target.replace('https:', 'http:'),
      target.replace('us.aws', 'evil.us.aws'),
      target.replace('https://', 'https://user@'),
      target.split('?')[0],
      target + '#bad',
    ])
      expect(() => dojoTarget('dojo_stock_info', bad)).toThrow()
  })
  it('coalesces concurrent market calls, rejects a huge file before any download, and never sends a user key', async () => {
    const request = vi.fn<typeof fetch>(
      async () =>
        new Response(null, {
          status: 302,
          headers: { Location: target, 'X-Linked-Size': '9000000' },
        }),
    )
    const run = () => dojoQuotes({ request, now, eod: 'unused-private', hk: 'other' })
    const out = await Promise.allSettled([run(), run(), run()])
    expect(out.every((v) => v.status === 'rejected')).toBe(true)
    expect(request).toHaveBeenCalledTimes(1)
    const [url, init] = request.mock.calls[0]
    expect(String(url)).toBe(
      'https://huggingface.co/datasets/AlphaDojo/dojo_stock_info/resolve/main/data.parquet',
    )
    expect(init?.method).toBe('HEAD')
    expect(init?.redirect).toBe('manual')
    expect(init?.headers).toBeUndefined()
    await expect(dojoQuotes({ request, now: now + 59000 })).rejects.toThrow('offline')
    expect(request).toHaveBeenCalledTimes(1)
    await expect(dojoQuotes({ request, now: now + 65000 })).rejects.toThrow('offline')
    expect(request).toHaveBeenCalledTimes(2)
  })
  it('stops an in-flight download only after the final watcher leaves', async () => {
    const a = new AbortController(),
      b = new AbortController()
    let signal: AbortSignal | undefined
    const request = vi.fn<typeof fetch>(
      (_, init) =>
        new Promise((_resolve, reject) => {
          signal = init?.signal ?? undefined
          signal?.addEventListener('abort', () => reject(new Error('aborted')))
        }),
    )
    const one = dojoQuotes({ request, now, signal: a.signal }),
      two = dojoQuotes({ request, now, signal: b.signal })
    a.abort()
    expect(signal?.aborted).toBe(false)
    b.abort()
    expect(signal?.aborted).toBe(true)
    expect((await Promise.allSettled([one, two])).every((r) => r.status === 'rejected')).toBe(true)
    expect(request).toHaveBeenCalledTimes(1)
  })
  it('honors a longer provider cooldown before downloading another file', async () => {
    const request = vi.fn<typeof fetch>(
      async () => new Response(null, { status: 429, headers: { 'Retry-After': '600' } }),
    )
    await expect(dojoQuotes({ request, now })).rejects.toThrow('throttled')
    await expect(dojoQuotes({ request, now: now + 4 * 60000 })).rejects.toThrow('throttled')
    expect(request).toHaveBeenCalledTimes(1)
  })
})

describe('港股有原始字段但无可信报价', () => {
  const p = { ...profile, first_traded_date: '2016-04-01' }
  const zero = { ...bar, volume: 0n, amount: 0, avg_price: 0, low: 11, high: 11, open: 11 }
  const high = { ...bar, high: 10.6 }
  it('保留独立事实和核验股本，不允许参考字段进入价格图和备用来源', () => {
    for (const [record, basis] of [
      [zero, 'noVolume'],
      [high, 'outsideRange'],
    ] as const) {
      const symbol = '0124.HK'
      const other = { ...stock, id: 'HKEX:stock:0124.HK:HKD', ref: '00124', symbol }
      const items = new Map([
        ['00123', stock],
        ['00124', other],
      ])
      const snap = dojoRows([p, { ...p, ticker: symbol }], [record, { ...bar, symbol }], now)
      expect(snap.has(stock.symbol)).toBe(false)
      expect(snap.hkIndications?.get(stock.symbol)).toMatchObject({
        basis,
        price: 11,
        totalShares: 1000,
      })
      expect(applyHkDojo(items, snap)).toMatchObject({ priced: 1, [basis]: 1 })
      const entry = items.get('00123')!
      expect(entry.quote).toBeUndefined()
      expect(entry).toMatchObject({
        industry: '半导体',
        referenceShares: { count: 1000 },
        hkIndication: { basis, date: '2026-12-11', price: 11 },
      })
      const isolated = new Map([['00123', stock]])
      expect(applyHkDojo(isolated, snap).priced).toBe(0)
      expect(isolated.get('00123')).toBe(stock)
      const bad = new Map([
        ['00123', { ...stock, name: 'Completely different company' }],
        ['00124', other],
      ])
      expect(applyHkDojo(bad, snap)[basis]).toBe(0)
      expect(bad.get('00123')?.hkIndication).toBeUndefined()
    }
  })
  it('排除重复、非最新、金额矛盾、区间和价格不符或身份不足的记录', () => {
    for (const records of [
      [zero, bar],
      [bar, zero],
      [zero, zero],
      [{ ...zero, quote_time: new Date('2026-12-10T16:00Z') }],
      [{ ...zero, amount: 1 }],
      [{ ...zero, avg_price: 1 }],
      [{ ...zero, market_cap: 0 }],
      [{ ...zero, change_percent: 0 }],
      [{ ...zero, low: 10 }],
      [{ ...high, amount: 420 }],
      [{ ...high, last_price: 14, change_percent: 40, market_cap: 14000 }],
    ]) {
      const snap = dojoRows([p], records, now)
      expect(snap.size).toBe(0)
      expect(snap.hkIndications?.size).toBe(0)
    }
    expect(dojoRows([profile], [zero], now).hkIndications?.size).toBe(0)
  })
})

describe('近三个已结束交易日的参考股本观察', () => {
  const p = { ...profile, first_traded_date: '2018-01-01' }
  const d1 = {
    ...bar,
    quote_time: new Date('2026-12-10T16:00Z'),
    total_shares: 1100n,
    market_cap: 12100,
  }
  const d2 = {
    ...bar,
    quote_time: new Date('2026-12-09T16:00Z'),
    total_shares: 1100n,
    market_cap: 12100,
  }
  const old = { ...bar, quote_time: new Date('2026-12-08T16:00Z') }
  const previous = [
    { date: '2026-12-10', count: 1100 },
    { date: '2026-12-09', count: 1100 },
  ]
  const read = (bars: unknown[], profile = p) => dojoRows([profile], bars, now).get(stock.symbol)
  it('不按自然日计数，顺序无关，第三日不可回填报价，近端观察不改变当前值', () => {
    expect(dojoDates('HK', now, 3)).toEqual(['2026-12-11', '2026-12-10', '2026-12-09'])
    expect(read([d2])).toBeUndefined()
    expect(read([d1, d2])?.priorShares).toBeUndefined()
    expect(read([bar, old, d2, d1])).toEqual({ ...read([bar]), priorShares: previous })
    const items = new Map([['00123', stock]])
    applyHkDojo(items, dojoRows([p], [d2, d1, bar], now))
    const item = items.get('00123')!
    expect(item.referenceShares).toEqual({
      date: '2026-12-11',
      count: 1000,
      source: 'AlphaDojo',
      previous,
    })
    expect(item.quote).toMatchObject({ price: 11, marketCap: 11000 })
    expect(item.quote).not.toHaveProperty('priorShares')
  })
  it('资料中断时不跨过前一日，冲突、未来、零成交、名称变化和错误市值均剔除', () => {
    for (const patch of [
      { volume: 0n },
      { quote_time: old.quote_time },
      { quote_time: new Date('2026-12-14') },
      { name: '另一家企业' },
      { exchange: 'SH' },
      { market_cap: 11000 },
      { open: 9 },
      { total_shares: 0n },
      { total_shares: 1.25 },
    ]) {
      expect(read([d2, bar, { ...d1, ...patch }])?.priorShares).toBeUndefined()
    }
    expect(read([bar, d1, d1, d2])?.priorShares).toBeUndefined()
    expect(read([bar, d2, d1, d2])?.priorShares).toEqual(previous.slice(0, 1))
    expect(read([bar, d2, d1], { ...p, first_traded_date: '2026-12-10' })?.priorShares).toEqual(
      previous.slice(0, 1),
    )
    expect(
      read([bar, d2, d1], { ...p, first_traded_date: '2026-12-11' })?.priorShares,
    ).toBeUndefined()
    expect(read([{ ...bar, market_cap: 0 }, d1, d2])?.priorShares).toBeUndefined()
    expect(read([{ ...bar, volume: 0n }, d1, d2])).toBeUndefined()
  })
})
