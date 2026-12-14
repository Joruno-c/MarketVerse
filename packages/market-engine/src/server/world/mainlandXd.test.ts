import { afterEach, expect, it, vi } from 'vitest'
import { calendarListing, type WorldItem } from '@marketverse/shared'
import * as dojo from './dojo'
import { parseMainland, shenzhenShanghai } from './mainland'
import { ShanghaiXd, recheckShanghaiXd } from './mainlandXd'
import { dojoHistory } from './dojoHistory'
import { attachCNReferences } from './referenceListings'
import { applyIndustries } from './asiaIndustry'

const now = Date.parse('2026-12-14T10:32:15+08:00')
const raw = [
  '600123',
  'XD甲乙科',
  11,
  10,
  1,
  10,
  1000,
  10500,
  10,
  11,
  10,
  'ES',
  'ASH',
  'XD甲乙科技',
  20010102,
  'T111    ',
]
const batch = (...list: unknown[][]) => ({
  list,
  date: 20261214,
  time: 103215,
  total: list.length,
  begin: 0,
  end: list.length,
})
const patch = (change: Record<number, unknown>) => Object.assign([...raw], change)
const master: dojo.DojoRow = {
  symbol: '600123.SS',
  exchange: 'SH',
  venue: 'Shanghai',
  kind: 'stock',
  currency: 'CNY',
  listed: '2001-01-02',
  name: '甲乙科技',
  date: '2026-12-11',
  price: 10,
  amount: 2000,
  volume: 200,
  totalShares: 100000,
  marketCap: 1000000,
  priorShares: [
    { date: '2026-12-10', count: 100000 },
    { date: '2026-12-09', count: 100000 },
  ],
}
const tag = { name: master.name, industry: '电子元件', sector: '信息技术' }
function sample(data = batch(raw), row = structuredClone(master), industry = tag) {
  const xd = new ShanghaiXd()
  const [original] = parseMainland(data, 'sh', false, now, xd)
  const code = row.symbol.slice(0, 6)
  const items = new Map([[code, original]])
  const report = { date: '2026-06', tags: new Map([[code, industry]]) }
  const stocks = new Map([[row.symbol, row]])
  const apply = (at = now) => xd.apply(items, stocks, report, at)
  return { xd, original, items, report, stocks, row, apply, read: () => items.get(code)! }
}
afterEach(() => vi.restoreAllMocks())

it('保留交易所原始名称、报价和对象身份，仅在之前无法分类时补充经核实的全名与上日股本', () => {
  const t = sample()
  expect(applyIndustries(t.items, t.report).cniCount).toBe(0)
  expect(attachCNReferences(t.items, t.stocks, now)).toMatchObject({ classified: 0, count: 0 })
  expect(t.apply()).toBe(1)
  const item = t.read()
  expect(item).toMatchObject({
    id: 'SSE:stock:600123.SH:CNY',
    name: 'XD甲乙科',
    alias: tag.name,
    industry: tag.industry,
    sector: tag.sector,
    referenceShares: {
      date: master.date,
      count: 100000,
      source: 'AlphaDojo',
      previous: master.priorShares,
    },
  })
  expect(item.quote).toBe(t.original.quote)
  expect(item.quote?.price).toBe(11)
  expect(item.cnPrevious).toBeUndefined()
  expect(t.original.alias).toBeUndefined()
  expect(t.original.referenceShares).toBeUndefined()
  expect(calendarListing(item, 'public')).toBe(true)
  expect(recheckShanghaiXd(item, t.row, now)).toBe(true)
  expect(t.apply()).toBe(0)
})

it('跨页、跨日、跨交易时段、非原生行情或上市资料不符时不放宽简称', () => {
  for (const data of [
    batch(raw, raw),
    { ...batch(raw), total: 2 },
    { ...batch(raw), date: 20261211 },
    { ...batch(raw), time: 102715 },
    { ...batch(raw), time: 103216 },
    batch(raw.slice(0, 14)),
  ])
    expect(sample(data).apply()).toBe(0)
  for (const [index, value] of [
    [1, 'DR甲乙科'],
    [1, 'XD同名股'],
    [1, 'XR甲乙科'],
    [2, 0],
    [3, 0],
    [4, 0],
    [5, 1],
    [6, 0],
    [7, 500],
    [8, 12],
    [9, 9],
    [10, 0],
    [11, 'EU'],
    [12, 'KSH'],
    [13, 'XD甲乙科创'],
    [13, 'XD甲乙大科技'],
    [14, 20010103],
    [14, 20260230],
    [15, 'P010    '],
  ] as [number, unknown][])
    expect(sample(batch(patch({ [index]: value }))).apply()).toBe(0)
  for (const at of [NaN, now - 1, now + 300000, now + 86400000]) expect(sample().apply(at)).toBe(0)
  expect(sample().apply(now + 299999)).toBe(1)
  const special = sample(batch(patch({ 0: '300001' })))
  expect(special.apply()).toBe(0)
})

it('仅同一午休阶段的新鲜整批快照可核验沪市 XD 身份，午休前后不得跨时段采纳', () => {
  const lunch = Date.parse('2026-12-14T11:30:01+08:00')
  const check = (clock: number, readAt: number, applyAt: number) => {
    const xd = new ShanghaiXd()
    const [original] = parseMainland({ ...batch(raw), time: clock }, 'sh', false, readAt, xd)
    const t = sample()
    t.items.set('600123', original)
    return xd.apply(t.items, t.stocks, t.report, applyAt)
  }
  expect(check(113001, lunch, lunch)).toBe(1)
  expect(check(112959, lunch, lunch)).toBe(0)
  expect(check(112959, lunch - 2000, lunch)).toBe(0)
  const afternoon = Date.parse('2026-12-14T13:00:00+08:00')
  expect(check(125959, afternoon - 1000, afternoon)).toBe(0)
})

it('监管分类、交易场所、股本连续性与完整上市身份必须一致', () => {
  for (const change of [
    { name: '甲乙科创' },
    { symbol: '600123.SZ' },
    { currency: 'HKD' },
    { venue: 'Shenzhen' },
    { exchange: 'SZ' },
    { kind: 'etf' },
    { date: '2026-12-10' },
    { listed: '2001-01-03' },
    { listed: undefined },
    { volume: 0 },
    { amount: 0 },
    { marketCap: 999 },
    { totalShares: 1 },
    { priorShares: [] },
    { priorShares: master.priorShares!.map((x) => ({ ...x, count: 1 })) },
    { priorShares: master.priorShares!.slice().reverse() },
  ] as Partial<dojo.DojoRow>[]) {
    const t = sample()
    Object.assign(t.row, change)
    expect(t.apply()).toBe(0)
  }
  for (const change of [{ name: '甲乙科创' }, { industry: '' }, { sector: '待分类' }])
    expect(sample(batch(raw), master, { ...tag, ...change }).apply()).toBe(0)
  for (const date of ['2024-01', '2027-01', '2026-13']) {
    const t = sample()
    t.report.date = date
    expect(t.apply()).toBe(0)
  }
  const t = sample()
  expect(t.xd.apply(t.items, t.stocks, undefined, now)).toBe(0)
  expect(t.apply()).toBe(0)
})

it('异名例外限 688799 的两份全名、精确上市日、英文发行人及当次交易日', () => {
  const row = {
    ...master,
    symbol: '688799.SS',
    name: '华纳药厂',
    company: 'Hunan Warrant Pharmaceutical Co.,Ltd',
    listed: '2021-07-13',
  }
  const data = batch(
    patch({ 0: '688799', 1: 'XD华纳药', 12: 'KSH', 13: 'XD华纳大药厂', 14: 20210713 }),
  )
  const industry = { name: '华纳药厂', industry: '化学制剂', sector: '医疗健康' }
  const t = sample(data, row, industry)
  expect(t.apply()).toBe(1)
  expect(t.read().alias).toBe('华纳药厂')
  expect(sample(data, { ...row, company: 'Unrelated' }, industry).apply()).toBe(0)
  expect(
    sample(batch(Object.assign([...data.list[0]], { 13: 'XD华纳药厂' })), row, industry).apply(),
  ).toBe(0)
})

it('不同载入批次、对象复制或内容变化不能传递凭据，也不覆盖已有别名', () => {
  const a = sample(),
    b = sample()
  expect(a.xd.apply(b.items, b.stocks, b.report, now)).toBe(0)
  for (const patch of [
    { alias: '既有别名' },
    { id: '不同编号' },
    { kind: 'etf' },
    { category: 'B 股' },
    { isin: 'XX0000000001' },
  ] as Partial<WorldItem>[]) {
    const t = sample()
    Object.assign(t.original, patch)
    expect(t.apply()).toBe(0)
    expect(t.read()).toBe(t.original)
  }
  expect(b.apply()).toBe(1)
  const item = b.read()
  expect(recheckShanghaiXd(item, { ...b.row }, now)).toBe(false)
  expect(recheckShanghaiXd({ ...item }, b.row, now)).toBe(false)
  expect(recheckShanghaiXd(item, b.row, Date.parse('2026-12-14T07:00Z'))).toBe(false)
  expect(recheckShanghaiXd(item, b.row, now + 86400000)).toBe(false)
  item.quote!.price++
  expect(recheckShanghaiXd(item, b.row, now)).toBe(false)
  item.quote!.price--
  b.row.priorShares![0].count++
  expect(item.referenceShares?.previous?.[0].count).toBe(100000)
  expect(recheckShanghaiXd(item, b.row, now)).toBe(false)
})

it('授权模式不接入，公开模式只使用原始整表。离线重放日线须命中本批内存主档', async () => {
  for (const eastmoney of [true, false]) {
    const t = sample()
    const xd = new ShanghaiXd()
    const request = vi.fn<typeof fetch>(async () => Response.json(batch(raw)))
    const [entry] = await shenzhenShanghai('sh', false, { request, now, eastmoney }, undefined, xd)
    t.items.set('600123', entry)
    expect(xd.apply(t.items, t.stocks, t.report, now)).toBe(eastmoney ? 0 : 1)
    expect(request).toHaveBeenCalledOnce()
    if (eastmoney) continue
    const peek = vi.spyOn(dojo.dojoQuotes, 'peek').mockResolvedValue(t.stocks)
    const archive = vi.spyOn(dojo, 'dojoArchive').mockRejectedValue(new Error('reached archive'))
    await expect(dojoHistory({ ...t.read() }, { now, request })).rejects.toThrow('unsupported')
    expect(archive).not.toHaveBeenCalled()
    await expect(dojoHistory(t.read(), { now, request })).rejects.toThrow('offline')
    expect(archive).toHaveBeenCalledOnce()
    peek.mockReturnValue(undefined)
    await expect(dojoHistory(t.read(), { now, request })).rejects.toThrow('unsupported')
    expect(request).toHaveBeenCalledOnce()
  }
})
