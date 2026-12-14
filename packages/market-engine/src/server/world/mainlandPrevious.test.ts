import { describe, expect, it, vi } from 'vitest'
import type { WorldBook, WorldItem } from '@marketverse/shared'
import { asiaBook } from './asia'
import { dojoQuotes, type DojoRow } from './dojo'
import { mainlandAsset, shenzhenShanghai } from './mainland'
import { MainlandPrevious } from './mainlandPrevious'

vi.mock('node:timers/promises', () => ({ setTimeout: async () => {} }))
vi.mock('./dojo', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./dojo')>()),
  dojoQuotes: vi.fn(),
}))

const asOf = '2026-12-14T01:04:00.000Z'
const now = Date.parse(asOf) + 45_000
const date = '2026-12-11'
const stock = [
  '600001',
  '样本股份',
  0,
  10.05,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  'ES',
  'ASH',
  '样本股份',
  20180808,
  'S 10    ',
]
const amend = (edits: Record<number, unknown>) => stock.map((x, i) => (i in edits ? edits[i] : x))
const quote: DojoRow = {
  date,
  listed: '2018-08-08',
  symbol: '600001.SS',
  name: '样本股份',
  price: 10.049999999999999,
  kind: 'stock',
  currency: 'CNY',
  exchange: 'SH',
  venue: 'Shanghai',
  amount: 1005,
  volume: 100,
  totalShares: 1000,
  marketCap: 10050,
}
const shares = { source: 'AlphaDojo' as const, date, count: 1000 }
const item: WorldItem = {
  ...mainlandAsset('sh', '600001', '样本股份')!,
  referenceShares: shares,
  note: '当前批次没有有效价格',
}

function check({
  edits = {},
  input = {},
  reference = {},
  batch = asOf,
  at = now,
  day = 20261214,
}: {
  edits?: Record<number, unknown>
  input?: Partial<WorldItem>
  reference?: Partial<DojoRow>
  batch?: string
  at?: number
  day?: number
} = {}) {
  const prev = new MainlandPrevious()
  prev.observe('sh', day, batch, [amend(edits)])
  const items = new Map([['600001', { ...item, ...input }]])
  return prev.apply(items, new Map([[quote.symbol, { ...quote, ...reference }]]), at)
}

describe('沪深盘前上一交易日资料', () => {
  it('只复用已加载的两地股票与同一批 AlphaDojo，按上次交易日核实，不改当前空价或加载中的快照', async () => {
    const d = vi.mocked(dojoQuotes)
    const other = { ...quote, symbol: '300001.SZ', exchange: 'SZ', venue: 'Shenzhen' }
    d.mockResolvedValueOnce(
      new Map([
        [quote.symbol, quote],
        [other.symbol, other],
      ]),
    )
    const seen: WorldBook[] = []
    const request = vi.fn<typeof fetch>(async (input) => {
      const url = new URL(String(input))
      if (!/\/(?:sh|sz)1\/list\/exchange\/equity$/.test(url.pathname))
        return new Response(null, { status: 404 })
      const row = url.pathname.includes('/sh1/')
        ? stock
        : amend({ 0: '300001', 12: '3', 15: 'S0     ' })
      return Response.json({ date: 20261214, time: 90400, begin: 0, end: 1, total: 1, list: [row] })
    })
    const got = await asiaBook('CN', { request, now, publish: (view) => seen.push(view) })
    expect(d).toHaveBeenCalledTimes(1)
    expect(request.mock.calls.filter(([u]) => String(u).includes('/exchange/equity'))).toHaveLength(
      2,
    )
    expect(seen.length).toBeGreaterThan(0)
    expect(seen.every((view) => view.items.every((i) => !i.cnPrevious))).toBe(true)
    expect(got.items).toHaveLength(2)
    expect(got.notes.join('')).toContain('盘前核对 2 只沪深股票')
    for (const row of got.items) {
      expect(row.cnPrevious).toEqual({ date, asOf, price: 10.05 })
      expect(row.quote).toBeUndefined()
      expect(row.note).toBe('当前批次没有有效价格')
      expect(row.referenceShares).toEqual(shares)
    }
    const east = await asiaBook('CN', { request, now, eastmoney: true })
    expect(east.items.some((i) => i.cnPrevious)).toBe(false)
    expect(d).toHaveBeenCalledTimes(1)
  })
  it('同一批证券先后重复、跨时点分页或非公开源时不采用', async () => {
    const valid = amend({}),
      duplicate = amend({ 15: 'P010    ' })
    const confirm = (previous: MainlandPrevious) =>
      previous.apply(new Map([['600001', item]]), new Map([[quote.symbol, quote]]), now)
    for (const list of [
      [valid, duplicate],
      [duplicate, valid],
      [valid, valid],
    ]) {
      const previous = new MainlandPrevious()
      previous.observe('sh', 20261214, asOf, list)
      expect(confirm(previous)).toBe(0)
    }
    const previous = new MainlandPrevious()
    const batch = (begin: number, total: number) =>
      Response.json({
        date: 20261214,
        time: 90400,
        begin,
        end: begin + 1,
        total,
        list: [begin ? amend({ 0: '600002' }) : valid],
      })
    const request = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(batch(0, 2))
      .mockResolvedValueOnce(batch(1, 2))
      .mockResolvedValueOnce(batch(0, 1))
    expect(await shenzhenShanghai('sh', false, { request, now }, previous)).toHaveLength(2)
    expect(confirm(previous)).toBe(0)
    expect(
      await shenzhenShanghai('sh', false, { request, now, eastmoney: true }, previous),
    ).toHaveLength(1)
    expect(confirm(previous)).toBe(0)
    expect(request).toHaveBeenCalledTimes(3)
  })
  it('仅接受同一已知交易日 09:00 至 09:15 前的最新批次，跨日、过期和未来时间拒绝', () => {
    const start = Date.parse('2026-12-14T01:00Z')
    expect(check({ batch: new Date(start).toISOString(), at: start })).toBe(1)
    expect(check({ batch: new Date(start - 1000).toISOString(), at: start })).toBe(0)
    const lateBatch = '2026-12-14T01:14:00.000Z'
    expect(check({ batch: lateBatch, at: start + 899_999 })).toBe(1)
    expect(check({ batch: lateBatch, at: start + 900_000 })).toBe(0)
    expect(check({ at: Date.parse(asOf) - 1 })).toBe(0)
    expect(check({ at: Date.parse(asOf) + 300_000 })).toBe(0)
    expect(check({ at: now + 86400000 })).toBe(0)
    expect(check({ day: 20261213 })).toBe(0)
    expect(check({ batch: 'invalid' })).toBe(0)
    for (const d of ['2026-12-13', '2026-10-01', '2099-12-14']) {
      const batch = d + 'T01:04:00.000Z'
      expect(check({ batch, day: Number(d.replaceAll('-', '')), at: Date.parse(batch) })).toBe(0)
    }
  })
  it('缺少阶段、出现交易字段或品种不符时拒绝，不能靠零价猜测盘前', () => {
    expect(check()).toBe(1)
    for (const k of [2, 4, 5, 6, 7, 8, 9, 10]) expect(check({ edits: { [k]: 1 } })).toBe(0)
    for (const edits of [
      { 15: 'P010    ' },
      { 15: 'S1     ' },
      { 15: 'S0     ' },
      { 15: 'E110    ' },
      { 15: '' },
      { 15: undefined },
      { 11: 'EU' },
      { 12: 'BSH' },
      { 12: 'KSH' },
      { 12: '1' },
      { 0: '510001' },
      { 0: '900001' },
      { 3: 0 },
      { 3: 10.051 },
      { 3: '10.05' },
      { 3: Infinity },
      { 3: NaN },
      { 3: 1e-13 },
      { 13: 'ＸＤ样本股份' },
      { 13: 'DR样本股份' },
      { 13: 'XR样本股份' },
      { 13: '' },
      { 14: 20260230 },
      { 14: 20180809 },
    ])
      expect(check({ edits })).toBe(0)
    const x = 'XD样本股'
    expect(check({ edits: { 1: x }, input: { name: x }, reference: { name: x } })).toBe(0)
    expect(check({ edits: { 14: 20261214 }, reference: { listed: '2026-12-14' } })).toBe(0)
  })
  it('没有同名同市场同首个交易日、已核实成交与参考股本时，绝不使用 prev_close', () => {
    const changes: Partial<DojoRow>[] = [
      { symbol: '600001.SH' },
      { exchange: 'SZ' },
      { currency: 'HKD' },
      { kind: 'etf' },
      { venue: 'Shenzhen' },
      { name: 'XD样本股' },
      { name: '样本股份-U' },
      { name: '样本 股份' },
      { listed: undefined },
      { listed: '2019-08-08' },
      { price: 10.06 },
      { price: 10.050001 },
      { price: NaN },
      { volume: undefined },
      { volume: 0 },
      { volume: 0.4 },
      { amount: undefined },
      { amount: NaN },
      { amount: 0 },
      { totalShares: 999 },
      { date: '2026-12-10' },
      { date: '2026-12-14' },
    ]
    for (const reference of changes) expect(check({ reference })).toBe(0)
    const identities: Partial<WorldItem>[] = [
      { symbol: '600001.SZ' },
      { id: 'wrong' },
      { exchange: 'BSE' },
      { currency: 'USD' },
      { market: 'HK' },
      { kind: 'etf' },
      { category: 'B 股' },
      { ref: '0.600001' },
      { isin: 'CN1234' },
      { name: '其他公司' },
      { referenceShares: undefined },
      { referenceShares: { ...shares, count: 900 } },
      { referenceShares: { ...shares, date: '2026-12-10' } },
      { quote: { id: item.id, price: 11, source: '已报价', mode: 'delayed', timestamp: asOf } },
      { cnPrevious: { date, price: 10.05, asOf } },
    ]
    for (const input of identities) expect(check({ input })).toBe(0)
  })
})
