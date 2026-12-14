import { describe, expect, it, vi } from 'vitest'
import type { WorldItem } from '@marketverse/shared'
import { supportsReferenceBars } from '@marketverse/shared'
import { asiaBook, cnProvider, eastAsiaQuote } from './asia'
import { parseMainland, shenzhenShanghai } from './mainland'
import { mainlandMapBonds, parseMainlandBonds, shanghaiBondBook } from './mainlandBonds'

vi.mock('node:timers/promises', () => ({ setTimeout: async () => {} }))
vi.mock('./asiaIndustry', async (original) => ({
  ...(await original<typeof import('./asiaIndustry')>()),
  cniReport: async () => ({ tags: new Map(), date: '2026-06' }),
}))
vi.mock('./dojo', async (original) => ({
  ...(await original<typeof import('./dojo')>()),
  dojoQuotes: async () => new Map(),
}))
vi.mock('./beijingReference', () => ({
  attachBeijingReferences: async () => ({
    count: 0,
    classified: 0,
    date: '2026-12-11',
    unmatched: 1,
  }),
}))

const now = Date.parse('2026-12-13T05:00Z')
const batch = (...list: unknown[][]) => ({
  date: 20261211,
  time: 162903,
  begin: 0,
  end: list.length,
  total: list.length,
  list,
})
const amend = (row: unknown[], patch: Record<number, unknown>) =>
  row.map((v, i) => (i in patch ? patch[i] : v))
const sh = [
  '900901',
  '沪市示例Ｂ股',
  0.502,
  0.5,
  0.002,
  0.4,
  10000,
  5000,
  0.5,
  0.504,
  0.498,
  'ES',
  'BSH',
  '沪市示例B股',
  20000316,
  'E110    ',
]
const sz = [
  '201901',
  '深市示例B',
  10.5,
  10,
  0.5,
  5,
  2000,
  20400,
  10,
  10.5,
  9.95,
  'ES',
  '4',
  '深市示例B',
  20000316,
  'E0     ',
]
const cb = [
  '110123',
  '样本转债',
  102,
  100,
  2,
  2,
  10,
  10100,
  100,
  103,
  100,
  'D',
  'CCF',
  '样本转债',
  20261021,
  'E110    ',
]
const scb = amend(cb, { 0: '127001', 1: '示例转02', 7: 1010, 12: '8', 13: '示例转02', 15: 'E0' })
const govt = amend(cb, { 0: '127001', 1: '26示范01', 12: 'GBF', 13: '26示范01' })
const corporate = amend(cb, { 0: '163001', 1: '26科技01', 12: 'CPF', 13: '26科技公司01' })
const dormant = amend(govt, { 0: '230001', 2: 100, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0 })
const fund = ['159001', '基金样本', 1, 1, 0, 0, 500, 500, 1, 1, 1, 'EU', '15', '示例跨市ETF']
const nav = amend(fund, { 0: '160137', 12: '26', 13: '示例基金' })
const lof = amend(fund, { 0: '163001', 12: '23', 13: '示例深市LOF' })
const parse = (...rows: unknown[][]) => parseMainlandBonds(batch(...rows), 'sh', now)

describe('沪深 B 股的原币报价', () => {
  it('resolves currency by venue and subtype, never a substring or a name alias', () => {
    const a = parseMainland(batch(sh), 'sh', false, now)[0]
    const b = parseMainland(batch(amend(sz, { 1: '美元示例B' })), 'sz', false, now)[0]
    expect(a).toMatchObject({
      id: 'SSE:security:900901.SH:USD',
      name: sh[1],
      alias: sh[13],
      market: 'CN',
      kind: 'security',
      category: 'B 股',
      currency: 'USD',
      board: '沪市 B 股',
      quote: { id: a.id, price: 0.502, change: 0.4, timestamp: '2026-12-11T08:29:03.000Z' },
    })
    expect(b).toMatchObject({
      id: 'SZSE:security:201901.SZ:HKD',
      board: '深市 B 股',
      currency: 'HKD',
      quote: { price: 10.5 },
    })
    for (const item of [a, b]) {
      expect(item.ref).toBeUndefined()
      expect(supportsReferenceBars(item)).toBe(false)
      expect(item.quote?.turnover).toBeUndefined()
      expect(item.quote?.volume).toBeUndefined()
    }
  })
  it('excludes conflicting or unlisted identities and holds the price for an invalid trading status', () => {
    for (const patch of [
      { 0: '600000' },
      { 0: '200011' },
      { 11: 'EU' },
      { 12: 'ASH' },
      { 12: '4' },
      { 1: '示例A' },
      { 13: '\u202e示例B' },
      { 15: 'E100' },
      { 15: 'E1' },
      { 14: 20261214 },
      { 14: 20260229 },
    ])
      expect(parseMainland(batch(amend(sh, patch)), 'sh', false, now)).toEqual([])
    expect(parseMainland(batch(sh, sh), 'sh', false, now)).toEqual([])
    expect(
      parseMainland(batch(amend(sh, { 15: 'P010' })), 'sh', false, now)[0].quote,
    ).toBeUndefined()
    expect(parseMainland(batch(amend(sz, { 15: 'E1' })), 'sz', false, now)[0].quote).toBeUndefined()
    expect(
      parseMainland(batch(amend(sz, { 2: 10.495 })), 'sz', false, now)[0].quote,
    ).toBeUndefined()
    const stale = { ...batch(sh, ['600001', '普通股', 10]), date: 20261210 }
    expect(parseMainland(stale, 'sh', false, now).map((i) => i.symbol)).toEqual(['600001.SH'])
  })
  it('reads B shares in the ordinary exchange request and retains ordinary IDs', async () => {
    const request = vi.fn<typeof fetch>(async () =>
      Response.json(batch(sh, ['600001', '普通股', 10])),
    )
    const items = await shenzhenShanghai('sh', false, { now, request })
    expect(items.map((i) => i.id)).toEqual([
      'SSE:stock:600001.SH:CNY',
      'SSE:security:900901.SH:USD',
    ])
    expect(request).toHaveBeenCalledOnce()
    expect(String(request.mock.calls[0][0])).toContain('/sh1/list/exchange/equity?')
  })
  it('keeps ordinary equities but drops a B-share conflict across pages', async () => {
    const request = vi.fn<typeof fetch>(async (url) => {
      const start = Number(new URL(String(url)).searchParams.get('begin'))
      if (!start) return Response.json({ ...batch(sh, ['600001', '示例A股', 7]), total: 3 })
      return Response.json({ ...batch(amend(sh, { 12: 'ASH' })), begin: 2, end: 3, total: 3 })
    })
    const rows = await shenzhenShanghai('sh', false, { now, request })
    expect(rows.map((i) => i.symbol)).toEqual(['600001.SH'])
    expect(request).toHaveBeenCalledTimes(2)
  })
})
describe('基金的品种标记', () => {
  it('uses exchange classifications without turning a subscription-only fund into a quoted ETF', () => {
    const rows = parseMainland(batch(fund, nav, lof), 'sz', true, now)
    expect(rows[0]).toMatchObject({
      id: 'SZSE:etf:159001.SZ:CNY',
      alias: '示例跨市ETF',
      industry: '跨市场股票 ETF',
    })
    expect(rows[1]).toMatchObject({ kind: 'security', category: '仅申赎基金' })
    expect(rows[1].quote).toBeUndefined()
    expect(rows[2].category).toBe('LOF')
    const shLof = amend(lof, { 0: '506007', 12: 'LOF' })
    expect(parseMainland(batch(shLof), 'sh', true, now)[0]).toMatchObject({
      kind: 'security',
      category: 'LOF',
    })
    expect(
      parseMainland(
        batch(
          amend(fund, { 12: '26' }),
          amend(lof, { 12: '14' }),
          amend(lof, { 12: 'unknown' }),
          amend(lof, { 0: '180123' }),
        ),
        'sz',
        true,
        now,
      ),
    ).toEqual([])
  })
})
describe('债券与目录的计价和上市状态', () => {
  it('checks listing date and status, preserves equal names, excludes non-cash instruments and never values zero volume', () => {
    const book = parse(
      govt,
      dormant,
      cb,
      corporate,
      amend(cb, { 0: '204001', 12: 'CRP' }),
      amend(cb, { 0: '888800', 12: 'OBD' }),
    )
    expect(book.items).toHaveLength(4)
    expect(book.expected).toBe(4)
    expect(book.partial).toBe(false)
    expect(book.items[0].name).toEqual(book.items[1].name)
    expect(book.items[0].id).not.toEqual(book.items[1].id)
    expect(book.items[1].quote).toBeUndefined()
    expect(book.items[2]).toMatchObject({
      id: 'SSE:security:110123.SH:CNY',
      currency: 'CNY',
      kind: 'security',
      category: '可转债',
      board: '沪市债券',
      quote: { price: 102, change: 2, absoluteChange: 2 },
    })
    expect(book.items[3]).toMatchObject({
      name: '26科技公司01',
      alias: '26科技01',
      category: '公司及企业债',
    })
    for (const item of book.items) {
      expect(item.note).toContain('2026-10-21')
      expect(item.quote?.volume).toBeUndefined()
      expect(item.quote?.turnover).toBeUndefined()
      expect(item.quote?.marketCap).toBeUndefined()
      expect(supportsReferenceBars(item)).toBe(false)
    }
    expect(parseMainlandBonds(batch(scb), 'sz', now).items[0]).toMatchObject({
      id: 'SZSE:security:127001.SZ:CNY',
      category: '可转债',
      quote: { price: 102 },
    })
    expect(parse(amend(cb, { 15: 'P010' })).items[0].quote).toBeUndefined()
  })
  it('excludes ambiguous, future or conflicting rows and fails closed on malformed batches', () => {
    for (const bad of [
      null,
      {},
      batch(),
      { ...batch(cb), list: [] },
      { ...batch(cb), begin: 1 },
      { ...batch(cb), end: 2 },
      { ...batch(cb), total: 2 },
      { ...batch(cb), date: 20261212 },
      { ...batch(cb), date: 20261210 },
      { ...batch(cb), time: 250000 },
      batch(cb, cb),
      batch(scb),
    ])
      expect(() => parseMainlandBonds(bad, 'sh', now)).toThrow('offline')
    for (const patch of [
      { 0: '012345' },
      { 0: '11012' },
      { 0: 110123 },
      { 11: 'ES' },
      { 12: 'GBF' },
      { 12: '8' },
      { 13: '假冒债' },
      { 13: '港元转债' },
      { 1: '<代码>' },
      { 14: 20261131 },
      { 14: '20261110' },
      { 14: 20261214 },
      { 15: 'E100' },
      { 15: 'U110' },
      { 15: 'E110         ' },
      { 15: 'T1' },
    ])
      expect(() => parse(amend(cb, patch))).toThrow('offline')
    const partial = parse(cb, cb, govt)
    expect(partial.partial).toBe(true)
    expect(partial.items.map((i) => i.symbol)).toEqual(['127001.SH'])
  })
  it('rejects price, quantity, lot and OHLC mismatches independently from identity and checks the reported change', () => {
    for (const patch of [
      { 2: 0 },
      { 2: NaN },
      { 2: 101.0001 },
      { 6: 0 },
      { 6: 1.5 },
      { 6: 2 ** 54 },
      { 7: 1010 },
      { 7: -100 },
      { 8: 90 },
      { 9: 101 },
      { 10: 103 },
    ])
      expect(parse(amend(cb, patch)).items[0].quote).toBeUndefined()
    const q = parse(amend(cb, { 5: 4 })).items[0].quote
    expect(q?.price).toBe(102)
    expect(q?.change).toBeUndefined()
    expect(q?.absoluteChange).toBeUndefined()
  })
})
describe('主地图及单独债券目录', () => {
  it('merges simultaneous reads, caches only a bounded period, and exposes independent result copies', async () => {
    const request = vi.fn<typeof fetch>(async () =>
      Response.json(batch(cb, dormant, corporate, amend(cb, { 0: '118999', 15: 'P010' }))),
    )
    const o = { request, now, eod: 'private-key', hk: 'user-token', eastmoney: true }
    const [market, book] = await Promise.all([mainlandMapBonds('sh', o), shanghaiBondBook(o)])
    expect(request).toHaveBeenCalledOnce()
    expect(market.items).toHaveLength(3)
    expect(book.items).toHaveLength(4)
    expect(book.items.filter((i) => i.quote)).toHaveLength(2)
    expect(book.referenceBars).toBe(false)
    expect(book.refreshSymbols).toEqual([])
    expect(String(request.mock.calls[0][0])).toContain(
      'https://yunhq.sse.com.cn:32042/v1/shb1/list/exchange/all?',
    )
    expect(request.mock.calls[0][1]?.redirect).toBe('error')
    expect(JSON.stringify(request.mock.calls)).not.toMatch(/private-key|user-token|110123/)
    market.items[0].quote!.price = 1
    expect(book.items[0].quote!.price).toBe(102)
    book.items.length = 0
    expect((await shanghaiBondBook(o)).items).toHaveLength(4)
    await shanghaiBondBook({ ...o, now: now + 900000 })
    expect(request).toHaveBeenCalledTimes(2)
  })
  it('invalidates a previous-session result at the close even before the cache expires', async () => {
    const request = vi.fn<typeof fetch>(async () => Response.json(batch(cb)))
    const close = Date.parse('2026-12-14T07:00Z')
    await expect(shanghaiBondBook({ request, now: close - 1000 })).resolves.toMatchObject({
      expected: 1,
    })
    await expect(shanghaiBondBook({ request, now: close })).rejects.toThrow('offline')
    await expect(shanghaiBondBook({ request, now: close + 2000 })).rejects.toThrow('offline')
    expect(request).toHaveBeenCalledTimes(2)
  })
  it('never enables quotes, history or cross-market replacement through another provider for a read-only listing', async () => {
    const request = vi.fn<typeof fetch>(async () => {
      throw Error('unexpected request')
    })
    const o = { now, request, eastmoney: true }
    const list: WorldItem[] = [
      ...parse(cb, corporate).items,
      ...parseMainland(batch(sh), 'sh', false, now),
      ...parseMainland(batch(nav), 'sz', true, now),
    ]
    for (const item of list) {
      expect(eastAsiaQuote(item, { f2: 10, f124: now / 1000 }, now)).toBeUndefined()
      await expect(cnProvider.history!(item, o)).rejects.toThrow('unsupported')
    }
    expect(await cnProvider.quotes!(list, o)).toEqual([])
    expect(request).not.toHaveBeenCalled()
  })
  it('keeps Shanghai bond IDs distinct from Shenzhen funds and convertibles with identical digits', async () => {
    const request = vi.fn<typeof fetch>(async (input) => {
      const path = new URL(String(input)).pathname
      if (path.endsWith('/shb1/list/exchange/all'))
        return Response.json(batch(govt, corporate, dormant))
      if (path.endsWith('/sz1/list/exchange/bond')) return Response.json(batch(scb))
      if (path.endsWith('/sz1/list/exchange/fund')) return Response.json(batch(lof))
      if (path.endsWith('/sh1/list/exchange/equity'))
        return Response.json(batch(sh, ['600001', '示例A股', 7]))
      if (path.endsWith('/sz1/list/exchange/equity'))
        return Response.json(batch(sz, ['000001', '深市A股', 11]))
      return new Response(null, { status: 500 })
    })
    const result = await asiaBook('CN', { request, now })
    const ids = result.items.map((i) => i.id)
    expect(ids).toEqual(
      expect.arrayContaining([
        'SSE:security:127001.SH:CNY',
        'SZSE:security:127001.SZ:CNY',
        'SSE:security:163001.SH:CNY',
        'SZSE:security:163001.SZ:CNY',
        'SSE:security:900901.SH:USD',
        'SZSE:security:201901.SZ:HKD',
        'SSE:stock:600001.SH:CNY',
        'SZSE:stock:000001.SZ:CNY',
      ]),
    )
    expect(ids).not.toContain('SSE:security:230001.SH:CNY')
    expect(new Set(ids).size).toBe(ids.length)
  })
})
