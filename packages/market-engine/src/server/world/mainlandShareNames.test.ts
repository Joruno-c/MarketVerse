import { afterEach, describe, expect, it, vi } from 'vitest'
import { issuerBusiness, type WorldItem } from '@marketverse/shared'
import { parseMainland, shenzhenShanghai } from './mainland'
import { ShanghaiXd, recheckShanghaiXd, requiredXdDates } from './mainlandXd'
import * as dojo from './dojo'
import { priorXdHistory } from './beijingReference'
import { dojoHistory } from './dojoHistory'
import { applyIndustries } from './asiaIndustry'
import { attachCNReferences } from './referenceListings'

vi.mock('node:timers/promises', () => ({ setTimeout: async () => {} }))
const today = '2026-12-14'
const now = Date.parse(today + 'T11:48:00+08:00')
const days = ['2026-12-11', '2026-12-10', '2026-12-09']
const cases = {
  '601988': ['中国银行', '中国银行', 'Bank of China Limited', '2006-07-05'],
  '001248': [
    '华润新能',
    '华润新能源',
    'China Resources New Energy Holdings Company Limited',
    '2026-07-02',
  ],
  '300295': ['*ST三六', '*ST三六五', 'Everyday Network Co.,Ltd.', '2012-03-15'],
}
type Code = keyof typeof cases
type Row = Record<string, unknown>

// Real issuer identities, synthetic quotes and share counts.
function sample(code: Code = '601988', open = false) {
  const sh = code === '601988',
    [short, full, company, listed] = cases[code]
  const venue: 'sh' | 'sz' = sh ? 'sh' : 'sz',
    ticker = code + (sh ? '.SS' : '.SZ')
  const at = open ? Date.parse(today + 'T10:00:00+08:00') : now
  const profile: Row = {
    symbol: 'ALL_CN',
    ticker,
    market: 'CN',
    full_exchange_name: sh ? 'Shanghai' : 'Shenzhen',
    currency: 'CNY',
    quote_type: 'EQUITY',
    is_delisted: false,
    first_traded_date: listed,
    long_name: company,
  }
  const quotes: Row[] = days.map((d, i) => ({
    symbol: ticker,
    exchange: sh ? 'SH' : 'SZ',
    name: sh && i === 0 ? 'XD中国银' : full,
    last_price: 10,
    pre_close: 10,
    open: 9,
    low: 9,
    high: 10,
    change: 0,
    change_percent: 0,
    volume: 100n,
    amount: 957,
    avg_price: 9.57,
    market_cap: 1000000,
    total_shares: 100000n,
    quote_time: new Date(d + 'T15:00:01Z'),
  }))
  const raw: unknown[] = [
    code,
    short,
    11,
    10,
    1,
    10,
    500,
    5400,
    10,
    11,
    10,
    'ES',
    sh ? 'ASH' : code.startsWith('3') ? '3' : '1',
    full,
    Number(listed.replaceAll('-', '')),
    sh ? 'T111    ' : open ? 'T0     ' : 'B0     ',
  ]
  const batch = {
    begin: 0,
    end: 1,
    total: 1,
    list: [raw],
    date: 20261214,
    time: open ? 100000 : 114800,
  }
  const tag =
    code === '300295'
      ? { name: full, industry: '传媒 · 广告', sector: '可选消费' }
      : { name: short, industry: '银行 · 综合性银行', sector: '金融' }
  const report = {
    date: '2026-06',
    tags: new Map<string, typeof tag>(code !== '001248' ? [[code, tag]] : []),
  }
  const profiles = [profile]
  function relink() {
    const xd = new ShanghaiXd(),
      master = dojo.dojoRows(profiles, quotes, at)
    const [original] = parseMainland(batch, venue, false, at, xd)
    const items = new Map<string, WorldItem>([[code, original]])
    applyIndustries(items, report)
    attachCNReferences(items, master, at)
    const issuer = issuerBusiness(original)
    if (issuer && !items.get(code)?.industry && items.get(code)?.sector === '待分类')
      items.set(code, {
        ...original,
        industryFromIssuer: true,
        sector: issuer.sector,
        industry: issuer.industry,
      })
    const apply = (clock = at) => xd.applyShares(items, master, report, clock)
    const get = () => items.get(code)!
    return { xd, master, apply, original, items, get, row: master.get(ticker)! }
  }
  return { at, venue, short, full, raw, batch, profile, profiles, quotes, tag, report, relink }
}

afterEach(() => vi.restoreAllMocks())

describe('沪深已核实简称与连续三天同源股本', () => {
  it.each(['601988', '001248', '300295'] as const)(
    '交易和午休均保留 %s 交易所原名、原价和分类，不更改共享主档',
    (code) => {
      for (const open of [true, false]) {
        const t = sample(code, open)
        const { row, get, original, apply } = t.relink()
        const before = structuredClone(row),
          classified = get()
        expect(classified.referenceShares).toBeUndefined()
        expect(apply()).toBe(1)
        expect(apply()).toBe(0)
        const item = get()
        expect(item.quote).toBe(original.quote)
        expect(item).toMatchObject({
          ...classified,
          name: t.short,
          alias: row.name,
          referenceShares: {
            source: 'AlphaDojo',
            count: 100000,
            date: days[0],
            previous: days.slice(1).map((date) => ({ date, count: 100000 })),
          },
        })
        expect(row).toEqual(before)
        expect(recheckShanghaiXd(item, row, t.at)).toBe(true)
        expect(requiredXdDates(item, today)).toEqual(
          code === '601988' ? { exDate: days[0], recordDate: days[1] } : undefined,
        )
        expect(recheckShanghaiXd({ ...item }, row, t.at)).toBe(false)
        expect(recheckShanghaiXd(item, { ...row }, t.at)).toBe(false)
        expect(recheckShanghaiXd(item, row, t.at + 86400000)).toBe(false)
        item.referenceShares!.previous![0].count++
        expect(recheckShanghaiXd(item, row, t.at)).toBe(false)
      }
    },
  )

  it('交易所短全称、板块、上市日、成交量价与时段一项不符即拒绝', () => {
    for (const [index, value] of [
      [1, '中国银星'],
      [2, 0],
      [3, 0],
      [4, 5],
      [5, 1],
      [6, 0],
      [7, 9500],
      [8, 0],
      [9, 10],
      [10, 11],
      [11, 'EU'],
      [12, 'KSH'],
      [13, '中国银行业'],
      [14, 20060706],
      [15, 'P111    '],
    ] as const) {
      const t = sample()
      t.raw[index] = value
      expect(t.relink().apply()).toBe(0)
    }
    for (const [index, value] of [
      [1, '华润新能源'],
      [12, '3'],
      [13, '华润新能源-U'],
      [15, 'T0     '],
    ] as const) {
      const t = sample('001248')
      t.raw[index] = value
      expect(t.relink().apply()).toBe(0)
    }
    for (const time of [114300, 114801, 112959]) {
      const t = sample()
      t.batch.time = time
      expect(t.relink().apply()).toBe(0)
    }
    const t = sample()
    t.batch.list.push(t.raw)
    t.batch.end = t.batch.total = 2
    expect(t.relink().apply()).toBe(0)
    const u = sample()
    u.batch.end = 2
    expect(u.relink().apply()).toBe(0)
    expect(
      sample()
        .relink()
        .apply(now + 300000),
    ).toBe(0)
    expect(
      sample()
        .relink()
        .apply(now - 1),
    ).toBe(0)
    const noon = sample()
    noon.batch.time = 114800
    expect(noon.relink().apply(now + 299999)).toBe(1)
    noon.batch.time = 130000
    expect(noon.relink).toThrow('offline')
  })

  it('缺一天、跨日、重行或同码异市、股本变化和成交不一致都不支持简称恢复', () => {
    for (const n of [0, 1, 2]) {
      for (const diff of [
        { name: '中国银星' },
        { name: '中国银行 ' },
        { exchange: 'SZ' },
        { volume: 0n },
        { amount: 0 },
        { avg_price: 9.59 },
        { low: 10.2 },
        { high: 9.5 },
        { open: 0 },
        { last_price: 0 },
        { pre_close: 0 },
        { change: 2 },
        { change_percent: 100 },
        { market_cap: 999 },
        { market_cap: 1000010, total_shares: 100001n },
        { quote_time: new Date(days[n] + 'T16:00:00Z') },
        { quote_time: new Date(days[n] + 'T06:59:59Z') },
      ]) {
        const t = sample()
        Object.assign(t.quotes[n], diff)
        expect(t.relink().apply()).toBe(0)
      }
      const absent = sample()
      absent.quotes.splice(n, 1)
      expect(absent.relink().apply()).toBe(0)
      for (const diff of [{}, { exchange: 'SZ' }, { quote_time: null }]) {
        const clash = sample()
        clash.quotes.push({ ...clash.quotes[n], ...diff })
        expect(clash.relink().apply()).toBe(0)
      }
    }
    for (const diff of [
      { ticker: '601988.SZ' },
      { full_exchange_name: 'Shenzhen' },
      { quote_type: 'ETF' },
      { currency: 'HKD' },
      { first_traded_date: '2006-07-06' },
      { is_delisted: true },
      { long_name: 'Bank of China' },
    ]) {
      const t = sample()
      Object.assign(t.profile, diff)
      expect(t.relink().apply()).toBe(0)
    }
    const repeated = sample()
    repeated.profiles.push(repeated.profile)
    expect(repeated.relink().apply()).toBe(0)
  })

  it('300295 必须有当期国证扩展全称旁证，完整保留风险标记和发行人披露的行业', () => {
    const case300295 = sample('300295').relink()
    expect(case300295.apply()).toBe(1)
    expect(case300295.get()).toMatchObject({
      name: '*ST三六',
      alias: '*ST三六五',
      sector: '通信服务',
      industry: '互联网服务 · 房地产网络营销',
      industryFromIssuer: true,
    })
    for (const name of ['三六五', 'ST三六五', '*ST三六', '*ST三六五-U', '*ST三六五 ', '三六五网']) {
      const t = sample('300295')
      t.tag.name = name
      expect(t.relink().apply()).toBe(0)
    }
    for (const date of ['2012-02', '2024-03', '2026-13', '2027-01']) {
      const t = sample('300295')
      t.report.date = date
      expect(t.relink().apply()).toBe(0)
    }
    const noReport = sample('300295').relink()
    expect(noReport.xd.applyShares(noReport.items, noReport.master, undefined, now)).toBe(0)
    const missing = sample('300295')
    missing.report.tags.clear()
    expect(missing.relink().apply()).toBe(0)
    const other = sample('001248')
    other.report.tags.set('001248', { ...other.tag, name: other.full })
    expect(other.relink().apply()).toBe(0)
  })

  it('不跨批次或凭副本恢复，要求沪市原国证行业、深市已核发行人证据', () => {
    for (const date of ['2024-01', '2026-13', '2027-01']) {
      const t = sample()
      t.report.date = date
      expect(t.relink().apply()).toBe(0)
    }
    for (const rule of [{ name: '中国银' }, { sector: '待分类' }, { industry: '' }]) {
      const t = sample()
      Object.assign(t.tag, rule)
      expect(t.relink().apply()).toBe(0)
    }
    const s = sample('001248')
    s.report.tags.set('001248', s.tag)
    expect(s.relink().apply()).toBe(0)
    const i = sample('300295').relink()
    delete i.get().industryFromIssuer
    expect(i.apply()).toBe(0)
    const t = sample()
    const a = t.relink(),
      b = t.relink()
    expect(a.xd.applyShares(b.items, b.master, t.report, now)).toBe(0)
    b.row.name = 'XD中国A'
    expect(b.apply()).toBe(0)
    const c = t.relink()
    expect(c.xd.applyShares(c.items, new Map([[c.row.symbol, { ...c.row }]]), t.report, now)).toBe(
      0,
    )
    const d = t.relink()
    d.get().quote!.price++
    expect(d.apply()).toBe(0)
    const e = t.relink()
    e.get().quote = { ...e.get().quote! }
    expect(e.apply()).toBe(0)
  })

  it('扩展源不采纳，查询独立日线时不凭别名刷新或重新下载主档', async () => {
    const t = sample(),
      a = t.relink()
    const request = vi.fn<typeof fetch>(async () => Response.json(t.batch))
    const other = new ShanghaiXd()
    await shenzhenShanghai(t.venue, false, { request, now, eastmoney: true }, undefined, other)
    expect(other.applyShares(a.items, a.master, t.report, now)).toBe(0)
    expect(a.apply()).toBe(1)
    const peek = vi.spyOn(dojo.dojoQuotes, 'peek').mockResolvedValue(a.master)
    const archive = vi
      .spyOn(dojo, 'dojoArchive')
      .mockRejectedValue(new Error('fixture unavailable'))
    await expect(dojoHistory({ ...a.get() }, { request, now })).rejects.toThrow('unsupported')
    expect(archive).not.toHaveBeenCalled()
    await expect(dojoHistory(a.get(), { request, now })).rejects.toThrow('offline')
    expect(archive).toHaveBeenCalledOnce()
    peek.mockReturnValue(undefined)
    await expect(dojoHistory(a.get(), { request, now })).rejects.toThrow('unsupported')
    expect(request).toHaveBeenCalledOnce()
  })
})

it('上日 XD 核验后读取独立未复权表，不更改当前行情或复用同名复制条目', async () => {
  const t = sample()
  const { master, apply, get } = t.relink()
  expect(apply()).toBe(1)
  const original = get()
  const before = structuredClone(original)
  vi.spyOn(dojo.dojoQuotes, 'peek').mockResolvedValue(master)
  const header =
    'symbol,code,exchange,name,area,industry,fullname,enname,cnspell,market,exchange_code,curr_type,list_status,list_date,delist_date,is_hs,act_name,act_ent_type,source,observed_date'
  const line =
    '601988.SH,601988,SH,XD中国银,北京,银行,中国银行股份有限公司,Bank of China Limited,ZGYH,主板,SSE,CNY,L,20060705,,H,,,money_tree,20261211'
  function make(record: string, close = '10') {
    return vi.fn<typeof fetch>(async (input) => {
      const path = new URL(String(input)).pathname
      if (path === '/stocks/stocks_list.csv') return new Response(header + '\n' + record + '\n')
      const day = path.slice(-12, -4)
      return new Response(
        'symbol,trade_date,open,high,low,close,pre_close,change,pct_chg,vol,amount\n601988.SH,' +
          day +
          ',9,10,9,' +
          close +
          ',10,0,0,1,0.957\n',
      )
    })
  }
  const request = make(line)
  await expect(priorXdHistory({ ...original }, { request, now })).rejects.toThrow('unsupported')
  expect(request).not.toHaveBeenCalled()
  for (const q of [
    make(line.replace('XD中国银', 'XD中银股')),
    make(line.replace('20060705', '20060704')),
    make(line, '9.9'),
  ])
    await expect(priorXdHistory(original, { request: q, now })).rejects.toThrow('unsupported')
  const data = await priorXdHistory(original, { request, now })
  expect(data.source).toBe('MoneyTree · 沪市未复权日线')
  expect(data.bars).toHaveLength(4)
  expect(data.points.at(-1)?.value).toBe(10)
  expect(original).toEqual(before)
  expect(original.quote?.price).toBe(11)
})
