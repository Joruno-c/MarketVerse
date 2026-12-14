import { describe, expect, it } from 'vitest'
import type { WorldItem } from '@marketverse/shared'
import { dojoDates, dojoRows } from './dojo'
import { applyHkDojo } from './hkDojo'

const now = Date.parse('2026-12-13T12:00:00Z')
const profile = {
  ticker: '0123.HK',
  long_name: 'Sample Electronics Limited',
  market: 'hk',
  full_exchange_name: 'HKSE',
  currency: 'HKD',
  quote_type: 'EQUITY',
  first_traded_date: '2017-01-01',
  is_delisted: false,
  delisted_at: null,
  symbol: 'ALL_HK',
}
const stock: WorldItem = {
  id: 'HKEX:stock:0123.HK:HKD',
  ref: '00123',
  symbol: '0123.HK',
  market: 'HK',
  exchange: 'HKEX',
  currency: 'HKD',
  name: profile.long_name,
  category: '股票',
  kind: 'stock',
  sector: '待分类',
  isin: 'HK0000000007',
}
const when = (date: string, time = '09:00:00') => new Date(date + 'T' + time + 'Z')
const bar = {
  symbol: profile.ticker,
  exchange: 'hk',
  name: '测试电子',
  last_price: 11,
  pre_close: 10,
  open: 10.5,
  low: 10,
  high: 11,
  change_percent: 10,
  change: 1,
  volume: 25n,
  amount: 260,
  avg_price: 10.4,
  total_shares: 1000n,
  market_cap: 11000,
  quote_time: when('2026-12-10'),
}
const empty = {
  ...bar,
  last_price: 11.11,
  pre_close: 11,
  open: 11.11,
  low: 11.11,
  high: 11.11,
  change_percent: 1,
  change: 0.11,
  volume: 0n,
  amount: 0,
  avg_price: 0,
  market_cap: 11110,
  quote_time: when('2026-12-11'),
}
const older = { ...bar, quote_time: when('2026-12-09') }
const middle = {
  ...empty,
  quote_time: bar.quote_time,
  last_price: 11,
  open: 11,
  low: 11,
  high: 11,
  change_percent: 0,
  change: 0,
  market_cap: 11000,
}
const outside = {
  ...bar,
  quote_time: empty.quote_time,
  pre_close: 11,
  change_percent: 0,
  change: 0,
  high: 10.6,
}
const other: WorldItem = {
  ...stock,
  id: 'HKEX:stock:0124.HK:HKD',
  ref: '00124',
  symbol: '0124.HK',
  name: 'Another Issuer Limited',
  isin: undefined,
}
const baseTrade = { date: '2026-12-10', price: 11, volume: 25, amount: 260 }
const trade = { ...baseTrade, totalShares: 1000 }
function apply(rows: unknown[], item = stock, p = profile, at = now, copy = false) {
  const listings = [p, { ...profile, ticker: other.symbol, long_name: other.name }]
  const live = {
    ...bar,
    symbol: other.symbol,
    name: '另一个发行人',
    quote_time: when(dojoDates('HK', at)[0]),
  }
  const snap = dojoRows(listings, [...rows, live], at)
  const data = copy ? structuredClone(snap.hkIndications) : snap.hkIndications
  const items = new Map<string, WorldItem>([
    ['00124', other],
    [item.ref!, item],
  ])
  const result = applyHkDojo(items, Object.assign(new Map(snap), { hkIndications: data }))
  const x = items.get(item.ref!)!
  return { x, trade: x.hkIndication?.priorTrade, result, snap }
}

describe('港股缺价说明附带前六个已结束交易日中最近一笔有成交的参考记录', () => {
  it('keeps the historical amount outside the quote, share observations and price map', () => {
    for (const day of [empty, outside]) {
      const got = apply([older, bar, day]),
        base = apply([day])
      expect(got.trade).toEqual(trade)
      expect(got.result).toEqual(base.result)
      expect(got.x).toEqual({
        ...base.x,
        hkIndication: { ...base.x.hkIndication, priorTrade: trade },
      })
      expect(got.x.quote).toBeUndefined()
      expect(got.snap.has(stock.symbol)).toBe(false)
      expect(got.x.referenceShares?.previous).toBeUndefined()
      expect(apply([day, older, bar]).trade).toEqual(trade)
      expect(apply([bar, day], stock, profile, now, true).trade).toBeUndefined()
    }
    expect(apply([empty, bar]).x.hkIndication?.price).toBe(11.11)
  })
  it('crosses a verified zero day but not gaps, duplicate days or invalid records', () => {
    const expected = { ...trade, date: '2026-12-09' }
    expect(apply([older, middle, empty]).trade).toEqual(expected)
    for (const rows of [
      [older, empty],
      [older, middle, middle, empty],
      [older, older, middle, empty],
      [older, middle, empty, empty],
      [{ ...older, quote_time: when('2026-12-08') }, middle, empty],
      [older, { ...middle, change: 1 }, empty],
      [older, { ...middle, avg_price: 1 }, empty],
      [older, { ...middle, pre_close: 10, change: 1, change_percent: 10 }, empty],
      [older, { ...middle, volume: 1n }, empty],
      [older, { ...middle, amount: 1 }, empty],
    ])
      expect(apply(rows).trade).toBeUndefined()
    expect(
      apply([older, middle, empty], stock, { ...profile, first_traded_date: '2026-12-10' }).trade,
    ).toBeUndefined()
  })
  it('只跨越连续有效的零成交日，历史股本、成交和截止日期独立于当天结果', () => {
    const dates = dojoDates('HK', now, 7)
    expect(dates).toEqual([
      '2026-12-11',
      '2026-12-10',
      '2026-12-09',
      '2026-12-08',
      '2026-12-07',
      '2026-12-04',
      '2026-12-03',
    ])
    const skipped = dates.slice(1, 6).map((d) => ({ ...middle, quote_time: when(d) }))
    const earliest = { ...bar, quote_time: when(dates[6]) }
    const past = { ...bar, quote_time: when('2026-12-02') }
    const got = apply([earliest, ...skipped, empty])
    expect(got.trade).toEqual({ ...trade, date: '2026-12-03' })
    expect(got.x.referenceShares).toEqual({ date: '2026-12-11', source: 'AlphaDojo', count: 1000 })
    expect(got.x.quote).toBeUndefined()
    for (const invalid of [
      [past, { ...middle, quote_time: earliest.quote_time }, ...skipped, empty],
      [earliest, ...skipped.slice(1), empty],
      [earliest, ...skipped, skipped[2], empty],
      [earliest, ...skipped.slice(0, 4), { ...skipped[4], amount: 1 }, empty],
      [{ ...earliest, total_shares: 2000n, market_cap: 22000 }, ...skipped, empty],
      [{ ...earliest, name: '前证券' }, ...skipped, empty],
    ])
      expect(apply(invalid).trade).toBeUndefined()
    const ordinary = dojoRows([profile], [empty], now)
    const extended = dojoRows([profile], [empty], now, [earliest, ...skipped])
    expect([...extended]).toEqual([...ordinary])
    expect(extended.hkIndications).toEqual(ordinary.hkIndications)
  })
  it('never shadows a live quote or carries an observation into a new snapshot', () => {
    const current = { ...bar, quote_time: empty.quote_time }
    const real = apply([older, bar, current])
    expect(real.x.quote?.price).toBe(11)
    expect(real.x.hkIndication).toBeUndefined()
    expect(apply([bar, empty], real.x).x).toEqual(real.x)
    expect(apply([bar, empty]).trade).toEqual(trade)
    expect(apply([empty]).trade).toBeUndefined()
    expect(
      apply([bar, empty], stock, profile, Date.parse('2026-12-14T09:00:00Z')).trade,
    ).toBeUndefined()
    for (const latest of [
      { ...empty, change: 0.001 },
      { ...outside, avg_price: 10.45 },
      { ...outside, change: 0.1 },
      { ...outside, total_shares: 1100n, market_cap: 12100 },
    ]) {
      const result = apply([bar, latest])
      expect(result.x.hkIndication).toBeDefined()
      expect(result.trade).toBeUndefined()
    }
  })
  it('validates the original issuer and current counter before binding either kind of observation', () => {
    for (const changes of [
      { name: '其他公司' },
      { symbol: '0125.HK' },
      { exchange: 'hk2' },
      { low: 10.45 },
      { high: 10.99 },
      { open: 9.9 },
      { pre_close: 0 },
      { change_percent: 9.98 },
      { change: 1.001 },
      { amount: 250 },
      { amount: 290, avg_price: 11.6 },
      { avg_price: 10.41 },
      { avg_price: Number.NaN },
      { volume: 0n },
      { total_shares: 1100n, market_cap: 12100 },
      { market_cap: 12000 },
      { volume: 25.5 },
      { amount: Infinity },
      { last_price: 10.99, change: 0.99, change_percent: 9.9, market_cap: 10990 },
    ])
      expect(apply([older, { ...bar, ...changes }, empty]).trade).toBeUndefined()
    for (const item of [
      { ...stock, isin: 'INVALID' },
      { ...stock, alias: '其他代码' },
      { ...stock, currency: 'CNY' as const },
    ])
      expect(apply([bar, empty], item).trade).toBeUndefined()
    const etf: WorldItem = {
      ...stock,
      id: 'HKEX:etf:0123.HK:HKD',
      name: 'Sample Trading ETF',
      kind: 'etf',
      category: 'ETF',
    }
    const got = apply([bar, empty], etf, { ...profile, long_name: etf.name, quote_type: 'ETF' })
    expect(got.trade).toEqual(baseTrade)
    expect(got.x.referenceShares).toBeUndefined()
    for (const symbol of ['2900.HK', '8586.HK']) {
      const item = {
        ...stock,
        symbol,
        ref: '0' + symbol.slice(0, 4),
        id: 'HKEX:stock:' + symbol + ':HKD',
      }
      expect(
        apply(
          [
            { ...bar, symbol },
            { ...empty, symbol },
          ],
          item,
          { ...profile, ticker: symbol },
        ).trade,
      ).toBeUndefined()
    }
  })
  it('requires post-close records still on the same HK calendar day, handles holidays and short sessions', () => {
    for (const clock of ['08:09:59', '16:00:00', '23:59:59']) {
      expect(
        apply([{ ...bar, quote_time: when('2026-12-10', clock) }, empty]).trade,
      ).toBeUndefined()
      expect(
        apply([bar, { ...empty, quote_time: when('2026-12-11', clock) }]).trade,
      ).toBeUndefined()
    }
    expect(apply([bar, empty], stock, profile, +empty.quote_time - 1).trade).toBeUndefined()
    const latest = { ...empty, quote_time: when('2026-12-28') }
    const short = { ...bar, quote_time: when('2026-12-24', '04:10:00') }
    expect(apply([latest, short], stock, profile, +latest.quote_time).trade).toEqual({
      ...trade,
      date: '2026-12-24',
    })
    expect(
      apply(
        [latest, { ...short, quote_time: when('2026-12-24', '04:09:59') }],
        stock,
        profile,
        +latest.quote_time,
      ).trade,
    ).toBeUndefined()
  })
})
