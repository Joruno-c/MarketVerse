import { afterEach, describe, expect, it, vi } from 'vitest'
import { parquetRead } from 'hyparquet'
import { dateOnly, supportsReferenceBars, type WorldItem } from '@marketverse/shared'
import * as dojo from './dojo'
import { dojoDailyBars } from './dojoHistory'
import { applyHkDojo } from './hkDojo'
import { asiaHistory } from './asia'
import { hkNominalSource, reconcileHkCloses } from './hkReconciled'

vi.mock('hyparquet', async (load) => ({
  ...(await load<typeof import('hyparquet')>()),
  parquetRead: vi.fn(),
}))
const now = Date.parse('2026-12-20T01:00Z')
const profile = {
  ticker: '0123.HK',
  long_name: 'Sample Electronics Limited',
  zh_short_name: '样例电子',
  market: 'hk',
  full_exchange_name: 'HKSE',
  currency: 'HKD',
  quote_type: 'EQUITY',
  first_traded_date: '2020-01-02',
  is_delisted: false,
  delisted_at: null,
  symbol: 'ALL_HK',
}
const stock: WorldItem = {
  id: 'HKEX:stock:0123.HK:HKD',
  ref: '00123',
  symbol: profile.ticker,
  market: 'HK',
  exchange: 'HKEX',
  currency: 'HKD',
  name: profile.long_name,
  category: '股票',
  kind: 'stock',
  sector: '待分类',
  isin: 'HK0000000007',
}
const prior = {
  symbol: stock.symbol,
  exchange: 'hk',
  name: profile.zh_short_name,
  last_price: 10,
  pre_close: 10,
  open: 10,
  high: 10.5,
  low: 9.5,
  change_percent: 0,
  change: 0,
  volume: 100n,
  amount: 1000,
  avg_price: 10,
  total_shares: 5000n,
  market_cap: 50000,
  quote_time: new Date('2026-12-17T16:08:20Z'),
}
const latest = {
  ...prior,
  last_price: 10.6,
  change_percent: 6,
  change: 0.6,
  market_cap: 53000,
  quote_time: new Date('2026-12-18T16:00Z'),
}
const zero = {
  ...prior,
  volume: 0n,
  amount: 0,
  avg_price: 0,
  low: 10,
  high: 10,
  quote_time: new Date('2026-12-18T09:00Z'),
}
const day = {
  symbol: stock.symbol,
  kline_t: '1D',
  bar_time: Date.parse('2026-12-18'),
  open: 10,
  high: 10.5,
  low: 9.5,
  close: 10.6,
  vol: 100,
  adj_factor_cum: 1,
  dividends: 0,
  splits: 0,
  exchange: null,
  name: null,
}
const before = { ...day, bar_time: Date.parse('2026-12-17'), close: 10 }
type Raw = Record<string, unknown>

function setup(bars: Raw[] = [day, before], quotes: Raw[] = [latest, prior], includeZero = false) {
  const request = vi.fn<typeof fetch>(async () => {
    throw Error('network disabled')
  })
  const code = '0124.HK'
  const other = {
    ...stock,
    ref: '00124',
    symbol: code,
    id: 'HKEX:stock:0124.HK:HKD',
    isin: undefined,
    name: 'Another Corporation',
  }
  const items = new Map<string, WorldItem>([
    ['00123', stock],
    ['00124', other],
  ])
  const profiles = [profile, { ...profile, ticker: code, long_name: other.name }]
  const records = [
    ...quotes,
    { ...prior, symbol: code, name: '另一家', quote_time: latest.quote_time },
  ]
  if (includeZero) {
    const symbol = '0125.HK'
    const third = {
      ...stock,
      ref: '00125',
      symbol,
      id: 'HKEX:stock:0125.HK:HKD',
      name: 'Sample Hardware Limited',
    }
    profiles.push({ ...profile, ticker: symbol, long_name: third.name, zh_short_name: '样例五金' })
    items.set('00125', third)
    records.push(...[prior, zero].map((q) => ({ ...q, symbol, name: '样例五金' })))
  }
  const data = dojo.dojoRows(profiles, records, now)
  applyHkDojo(items, data)
  vi.spyOn(dojo, 'dojoArchive').mockResolvedValue({
    metadata: { num_rows: BigInt(bars.length) },
    rowStart: 0,
    columns: Object.keys(day),
  } as Awaited<ReturnType<typeof dojo.dojoArchive>>)
  vi.mocked(parquetRead).mockImplementation(async (o) => {
    for (const col of o.columns ?? [])
      o.onChunk!({
        rowStart: 0,
        rowEnd: bars.length,
        columnName: col,
        columnData: bars.map((b) => b[col]),
      })
  })
  const options = { request, now }
  const details = { nominal: 0, historical: 0 }
  return {
    items,
    data,
    options,
    details,
    run: () => reconcileHkCloses(items, data, options, details),
  }
}
afterEach(() => vi.restoreAllMocks())

describe('港元股票名义收市参考与历史成交', () => {
  it('两日同一柜台、正成交、价量与复权均一致，收市参考不生成成交价或 K 线', async () => {
    const { items, data, options, run, details } = setup()
    expect(await run()).toBe(1)
    const item = items.get('00123')!
    expect(item.quote).toEqual({
      id: stock.id,
      source: hkNominalSource,
      price: 10.6,
      mode: 'delayed',
      timestamp: '2026-12-18T00:00:00.000Z',
    })
    expect(item.hkIndication).toBeUndefined()
    expect(dateOnly(hkNominalSource)).toBe(true)
    expect(supportsReferenceBars(item)).toBe(false)
    await expect(asiaHistory(item, options)).rejects.toThrow()
    expect((await dojoDailyBars(data, options)).get(stock.symbol)).toBeUndefined()
    expect(details).toEqual({ nominal: 1, historical: 0 })
    expect(await run()).toBe(0)
    expect(options.request).not.toHaveBeenCalled()
  })
  it('收市低于最低成交也可单独核实', async () => {
    const { items, run } = setup(
      [{ ...day, close: 9.4 }, before],
      [{ ...latest, last_price: 9.4, market_cap: 47000, change_percent: -6, change: -0.6 }, prior],
    )
    expect(await run()).toBe(1)
    expect(items.get('00123')?.quote?.price).toBe(9.4)
  })
  it('任一日错价、错量、复权变动、重复或错柜台均不能放行', async () => {
    for (const bars of [
      [day],
      [day, day, before],
      [before, before, day],
      [before, { ...day, bar_time: before.bar_time }],
      ...[
        { close: 10.7 },
        { open: 10.1 },
        { high: 10.55 },
        { low: 9 },
        { vol: 101 },
        { vol: 0 },
        { exchange: 'SH' },
        { name: '另一家' },
        { splits: 1 },
        { dividends: 0.01 },
        { adj_factor_cum: 1.1 },
        { open: null },
        { kline_t: '1m' },
      ].flatMap((p) => [
        [{ ...day, ...p }, before],
        [day, { ...before, ...p }],
      ]),
    ]) {
      const { items, run } = setup(bars)
      expect(await run()).toBe(0)
      expect(items.get('00123')?.quote).toBeUndefined()
    }
  })
  it('仅有日线、快照冲突、改动凭据或已有报价时保持原状', async () => {
    for (const rows of [
      [latest],
      [latest, prior, prior],
      [latest, { ...prior, volume: 0n }],
      [latest, { ...prior, name: '另一家' }],
      [latest, { ...prior, total_shares: 5001n }],
      [latest, { ...prior, quote_time: new Date('2026-12-17T16:10Z') }],
      [{ ...latest, change: 0 }, prior],
      [{ ...latest, avg_price: 10.5 }, prior],
      [{ ...latest, amount: 1200 }, prior],
      [{ ...latest, quote_time: new Date('2026-12-18T16:02Z') }, prior],
    ]) {
      const { items, run } = setup(undefined, rows)
      expect(await run()).toBe(0)
      expect(items.get('00123')?.quote).toBeUndefined()
    }
    for (const patch of [
      { isin: undefined },
      { isin: 'KYG6471S1084' },
      { name: '同号异名' },
      { note: '暂停交易' },
      { alias: '另一家' },
      { currency: 'CNY' as const },
    ]) {
      const { items, run } = setup()
      items.set('00123', { ...items.get('00123')!, ...patch })
      expect(await run()).toBe(0)
    }
    const { data, run } = setup()
    data.hkIndications!.get(stock.symbol)!.amount = 1
    expect(await run()).toBe(0)
  })
  it('零成交只增加经日线独立确认的历史成交，错量或重复时不增加', async () => {
    const historical = { ...before, symbol: '0125.HK' }
    for (const extra of [[historical], [], [{ ...historical, vol: 0 }], [historical, historical]]) {
      const { items, run, details } = setup([day, before, ...extra], undefined, true)
      expect(items.get('00125')?.hkIndication?.priorTrade).toBeUndefined()
      expect(await run()).toBe(1)
      const item = items.get('00125')!
      expect(item.quote).toBeUndefined()
      expect(item.hkIndication?.basis).toBe('noVolume')
      const verified = extra.length === 1 && extra[0].vol === 100
      expect(details.historical).toBe(Number(verified))
      expect(item.hkIndication?.priorTrade).toEqual(
        verified
          ? {
              date: '2026-12-17',
              price: 10,
              amount: 1000,
              volume: 100,
              totalShares: 5000,
            }
          : undefined,
      )
    }
  })
})
