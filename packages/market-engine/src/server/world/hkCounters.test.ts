import { describe, expect, it, vi } from 'vitest'
import { dateOnly, supportsReferenceBars, type WorldBar, type WorldItem } from '@marketverse/shared'
import type { DojoRow, HkIndicationRow, Snapshot } from './dojo'
import { referenceQuote } from './referenceQuote'
import { addHkDualCounters } from './hkCounters'
import { hkCloseProof, hkCloseSource, reconcileHkCloses } from './hkReconciled'
import { asiaHistory } from './asia'

const mocks = vi.hoisted(() => ({ daily: vi.fn(), peek: vi.fn() }))
vi.mock('./dojoHistory', () => ({ dojoDailyBars: mocks.daily }))
vi.mock('./dojo', async (original) => ({
  ...(await original<typeof import('./dojo')>()),
  dojoQuotes: { peek: mocks.peek },
}))

const day = '2026-12-18'
const now = Date.parse('2026-12-20T08:00:00Z')
const opts = { now, request: vi.fn<typeof fetch>() }
const hk: DojoRow = {
  symbol: '0700.HK',
  kind: 'stock',
  exchange: 'hk',
  venue: 'HKSE',
  currency: 'HKD',
  name: '腾讯控股',
  company: 'Tencent Holdings Limited',
  date: day,
  listed: '2004-06-16',
  price: 10,
  previous: 10,
  change: 0,
  volume: 100,
  amount: 1000,
  marketCap: 100000,
  totalShares: 10000,
}
const rmb: DojoRow = {
  ...hk,
  symbol: '80700.HK',
  currency: 'CNY',
  name: '腾讯控股-R',
  price: 9,
  amount: 900,
  previous: 9,
  marketCap: 90000,
}
const id = 'HKEX:stock:0700.HK:HKD'
const item: WorldItem = {
  id,
  symbol: hk.symbol,
  ref: '00700',
  currency: 'HKD',
  market: 'HK',
  kind: 'stock',
  category: '股票',
  name: hk.company!,
  alias: hk.name,
  sector: '信息技术',
  exchange: 'HKEX',
  quote: referenceQuote(id, hk),
  referenceShares: { source: 'AlphaDojo', count: 10000, date: day },
}
const table = (other: DojoRow = rmb, base: DojoRow = hk) =>
  new Map([
    [hk.symbol, base],
    [rmb.symbol, other],
  ])

describe('同日港元与人民币柜台', () => {
  it('从人民币行独立读取价量，两条记录保留不同的币种、编号和名称', () => {
    const entries = new Map([['00700', item]])
    expect(addHkDualCounters(entries, table(), day, new Set())).toBe(1)
    expect(entries.get('80700')).toMatchObject({
      id: 'HKEX:stock:80700.HK:CNY',
      alias: '腾讯控股-R',
      currency: 'CNY',
      symbol: '80700.HK',
      quote: { price: 9, volume: 100, turnover: 900, marketCap: 90000, mode: 'delayed' },
      referenceShares: { source: 'AlphaDojo', count: 10000, date: day },
    })
    expect(entries.get('00700')).toBe(item)
    expect(addHkDualCounters(entries, table(), day, new Set())).toBe(0)
  })
  it('拒绝占用的柜台、身份不符、币种错误、冲突股本、无成交、缺少港元核验或使用旧日资料', () => {
    const entries = new Map([['00700', item]])
    expect(addHkDualCounters(entries, table(), day, new Set(['80700']))).toBe(0)
    for (const patch of [
      { currency: 'HKD' },
      { symbol: '80701.HK' },
      { date: '2026-12-17' },
      { company: 'Other' },
      { name: '腾讯控股' },
      { totalShares: 9000, marketCap: 81000 },
      { marketCap: 1 },
      { volume: 0 },
      { kind: 'etf' as const },
      { listed: '2026-12-19' },
    ])
      expect(addHkDualCounters(entries, table({ ...rmb, ...patch }), day, new Set())).toBe(0)
    expect(addHkDualCounters(entries, table(rmb, { ...hk, price: 11 }), day, new Set())).toBe(0)
    expect(
      addHkDualCounters(entries, table(rmb, { ...hk, date: '2026-12-17' }), day, new Set()),
    ).toBe(0)
    expect(entries.size).toBe(1)
  })
})

function sample(patch: Partial<HkIndicationRow> = {}, candle: Partial<WorldBar> = {}) {
  const row: HkIndicationRow = { ...hk, basis: 'outsideRange', ...patch }
  const data: Snapshot = Object.assign(new Map<string, DojoRow>(), {
    hkIndications: new Map([[hk.symbol, row]]),
  })
  const original: WorldItem = {
    ...item,
    quote: undefined,
    hkIndication: { source: 'AlphaDojo', basis: 'outsideRange', date: day, price: 10 },
  }
  const entries = new Map([['00700', original]])
  const last = { time: Date.parse(day) / 1000, open: 9, close: 10, high: 10, low: 9, volume: 100 }
  const bars = [
    { ...last, time: last.time - 86400 },
    { ...last, ...candle },
  ]
  mocks.daily.mockReset().mockResolvedValue(new Map([[hk.symbol, bars]]))
  mocks.peek.mockReset().mockResolvedValue(data)
  return { entries, data, original, bars }
}

describe('港股异常价格与日线核验', () => {
  it('单独核对收盘、前收、成交量、均价后才产生同日参考价，拒绝跨批或被改动的回查', async () => {
    const { entries, data, original } = sample()
    expect(await reconcileHkCloses(entries, data, opts)).toBe(1)
    const result = entries.get('00700')!
    expect(result.hkIndication).toBeUndefined()
    expect(result.quote).toMatchObject({
      price: 10,
      volume: 100,
      turnover: 1000,
      source: hkCloseSource,
    })
    expect(dateOnly(hkCloseSource)).toBe(true)
    expect(supportsReferenceBars(result)).toBe(true)
    expect(original.quote).toBeUndefined()
    const chart = await asiaHistory(result, opts)
    expect(chart.bars?.length).toBe(2)
    expect(chart.points.at(-1)?.value).toBe(10)
    expect(hkCloseProof(structuredClone(result), data, now)).toBeUndefined()
    expect(hkCloseProof({ ...result, name: '另一家' }, data, now)).toBeUndefined()
    expect(hkCloseProof(result, data, now + 25 * 3600000)).toBeUndefined()
    await expect(asiaHistory(result, { ...opts, hkEodBulk: true })).rejects.toThrow()
    mocks.peek.mockResolvedValue(new Map())
    await expect(asiaHistory(result, opts)).rejects.toThrow()
  })
  it('零成交、旧资料、异币和未核实身份不请求日线', async () => {
    for (const patch of [
      { basis: 'noVolume' as const },
      { archive: true as const },
      { currency: 'CNY' },
      { volume: 0 },
      { date: '2026-12-17' },
      { name: '其他证券' },
    ]) {
      const { entries, data } = sample(patch)
      expect(await reconcileHkCloses(entries, data, opts)).toBe(0)
      expect(mocks.daily).not.toHaveBeenCalled()
    }
  })
  it('不拼接非连续日线，均价、量、价任一冲突时仍展示异常提示', async () => {
    for (const candle of [
      { volume: 1 },
      { close: 9.1 },
      { time: 0 },
      { low: 10.5 },
      { open: 12 },
    ]) {
      const { entries, data, original } = sample({}, candle)
      expect(await reconcileHkCloses(entries, data, opts)).toBe(0)
      expect(entries.get('00700')).toBe(original)
    }
    for (const patch of [{ amount: 1100 }, { previous: 9.8 }]) {
      const { entries, data } = sample(patch)
      expect(await reconcileHkCloses(entries, data, opts)).toBe(0)
    }
    expect(opts.request).not.toHaveBeenCalled()
  })
})
