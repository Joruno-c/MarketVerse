import { describe, expect, it, vi } from 'vitest'
import { supportsReferenceBars, type WorldBook } from '@marketverse/shared'
import { asiaBook } from './asia'
import { mainlandReits, parseMainlandReits } from './mainland'
import type { WorldOptions } from './types'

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

const now = Date.parse('2026-12-13T12:00:00Z')
const sh = [
  '508123',
  '示例产园',
  2.1,
  2,
  0.1,
  5,
  1200,
  2400,
  1.98,
  2.1,
  1.95,
  'CB',
  'RET',
  '示例产业园REIT',
]
const sz = [
  '181001',
  '示例商业',
  2.1,
  2,
  0.1,
  5,
  1200,
  2400,
  1.98,
  2.1,
  1.95,
  'CB',
  '38',
  '示例商业REIT',
]
function batch(...list: unknown[]) {
  return { date: 20261211, time: 162901, total: list.length, begin: 0, end: list.length, list }
}
function edited(index: number, value: unknown) {
  return sh.map((v, i) => (index === i ? value : v))
}
const parse = (...rows: unknown[]) => parseMainlandReits(batch(...rows), 'sh', now)
const first = (...rows: unknown[]) => parse(...rows).entries.get('508123')!

describe('沪深公募 REIT 专用快照', () => {
  it('仅从完整扩位简称提取单一主题，出现相互矛盾的主题或信息不足时不分类', () => {
    for (const [name, industry] of [
      ['示例保租房', '租赁住宅'],
      ['示例消费', '商业街区'],
      ['示例高速公路', '高速公路'],
      ['示例仓储物流', '仓储物流'],
      ['示例数据中心', '数据中心'],
      ['示例新能源', '清洁能源'],
      ['示例供热', '能源供应'],
      ['示例原水水利', '水务水利'],
    ]) {
      expect(first(edited(13, name + 'REIT')).industry).toBe('名称主题 · ' + industry)
    }
    expect(first(edited(13, '示例高速产园REIT')).industry).toBeUndefined()
    expect(first(edited(13, '示例投资REIT')).industry).toBeUndefined()
  })
  it('uses exchange-specific read-only identities and native units, prices and turnover', () => {
    const item = first(sh)
    expect(item).toMatchObject({
      id: 'SSE:security:508123.SH:CNY',
      symbol: '508123.SH',
      market: 'CN',
      currency: 'CNY',
      exchange: 'SSE',
      ref: '1.508123',
      name: '示例产业园REIT',
      industry: '名称主题 · 产业园区',
      alias: '示例产园',
      category: 'REIT',
      kind: 'security',
      board: '场内基金',
      sector: '房地产',
      quote: {
        id: 'SSE:security:508123.SH:CNY',
        price: 2.1,
        absoluteChange: 0.1,
        change: 5,
        volume: 1200,
        turnover: 2400,
        source: '上交所 · 沪深快照',
        mode: 'delayed',
        timestamp: '2026-12-11T08:29:01.000Z',
      },
    })
    expect(item.quote?.marketCap).toBeUndefined()
    expect(item.referenceShares).toBeUndefined()
    expect(supportsReferenceBars(item)).toBe(false)
    const other = parseMainlandReits(batch(sz), 'sz', now).entries.get('181001')!
    expect(other).toMatchObject({
      id: 'SZSE:security:181001.SZ:CNY',
      exchange: 'SZSE',
      name: '示例商业REIT',
      ref: '0.181001',
      category: 'REIT',
      kind: 'security',
    })
    expect(supportsReferenceBars(other)).toBe(false)
    expect(first(edited(13, 'XD示例产业园REIT')).name).toBe('XD示例产业园REIT')
  })
  it('requires a complete single-page table and a fresh, valid local trading date', () => {
    for (const bad of [
      null,
      {},
      batch(),
      ...[
        { total: 2 },
        { end: 2 },
        { begin: 1 },
        { total: '1' },
        { list: null },
        { list: [[1]] },
        { date: 20261214 },
        { date: 20261212 },
        { date: 20261210 },
        { date: 20261131 },
        { time: 250101 },
        { time: 85900 },
        { date: '20261211' },
        { time: 162900.1 },
      ].map((change) => ({ ...batch(sh), ...change })),
    ])
      expect(() => parseMainlandReits(bad, 'sh', now)).toThrow('offline')
    expect(() => parseMainlandReits(batch(sh), 'sh', Date.parse('2026-12-11T08:29:00Z'))).toThrow()
    expect(() => parseMainlandReits(batch(sh), 'sh', NaN)).toThrow()
    // Before the next regular close, Friday's batch is still the last completed session.
    expect(parseMainlandReits(batch(sh), 'sh', Date.parse('2026-12-14T06:59Z')).entries.size).toBe(
      1,
    )
    expect(() => parseMainlandReits(batch(sh), 'sh', Date.parse('2026-12-14T07:00Z'))).toThrow()
    expect(
      parseMainlandReits(
        { ...batch(sh), date: 20261214, time: 93001 },
        'sh',
        Date.parse('2026-12-14T01:31Z'),
      ).entries.size,
    ).toBe(1)
  })
  it('never accepts another venue, an ETF, a mismatched type tag or an ambiguous listing', () => {
    for (const invalid of [
      sz,
      edited(0, '510123'),
      edited(0, 508123),
      edited(0, '5081234'),
      edited(1, '\u202e欺骗'),
      edited(11, 'ETF'),
      edited(12, '38'),
      edited(12, 38),
      edited(13, 'REIT'),
      edited(13, '测试ETF'),
      edited(13, '<>示例REIT'),
      edited(13, '示例\u0000REIT'),
      edited(13, '甲'.repeat(81) + 'REIT'),
      [...sh, 'unexpected'],
      sh.slice(0, 13),
    ])
      expect(() => parse(invalid)).toThrow('offline')
    const kept = edited(0, '508124')
    const result = parse(sh, kept, edited(13, '冲突名称REIT'), sh, sz, null)
    expect([...result.entries.keys()]).toEqual(['508124'])
    expect(result.rejected).toBe(5)
    expect(() => parse(edited(12, 'ETF'), sh)).toThrow('offline')
  })
  it('retains validated identities during suspensions or malformed OHLC and never manufactures a return', () => {
    for (const [i, value] of [
      [2, Infinity],
      [2, 0],
      [2, 2.5],
      [2, '2.10'],
      [2, -1],
      [6, 0],
      [6, 3.5],
      [6, 2 ** 54],
      [7, -1],
      [7, 3000],
      [8, 1],
      [9, 2],
      [10, 2.2],
      [10, NaN],
    ] as const) {
      const item = first(edited(i, value))
      expect(item.quote).toBeUndefined()
      expect(item.note).toContain('仅显示')
    }
    for (const [i, value] of [
      [3, 0],
      [3, -2],
      [4, '0.1'],
      [4, NaN],
      [4, -1],
      [5, 0],
      [5, -100],
    ] as const) {
      const q = first(edited(i, value)).quote
      expect(q?.price).toBe(2.1)
      expect(q?.change).toBeUndefined()
      expect(q?.absoluteChange).toBeUndefined()
    }
  })
  it('issues just one fixed public request per venue with no keys, symbols or user information', async () => {
    const request = vi.fn<typeof fetch>(async (input) =>
      Response.json(batch(String(input).includes('sh1') ? sh : sz)),
    )
    await mainlandReits('sh', { now, request, eod: 'secret', hk: 'token' })
    await mainlandReits('sz', { now, request, eod: 'secret', hk: 'token' })
    expect(request).toHaveBeenCalledTimes(2)
    for (const [index, [input, init]] of request.mock.calls.entries()) {
      const url = new URL(String(input))
      expect(url.origin).toBe('https://yunhq.sse.com.cn:32042')
      expect(url.pathname).toBe('/v1/' + (index ? 'sz1' : 'sh1') + '/list/exchange/reits')
      expect(Object.fromEntries(url.searchParams)).toEqual({
        select:
          'code,name,last,prev_close,change,chg_rate,volume,amount,open,high,low,cpxxtype,cpxxsubtype,cpxxextendname',
        begin: '0',
        end: '5000',
      })
      expect(init?.redirect).toBe('error')
      expect(init?.headers).toBeUndefined()
      expect(init?.body).toBeUndefined()
    }
  })
})

function marketData(reply: (path: string) => Response | undefined) {
  const paths: string[] = []
  const pages: WorldBook[] = []
  const ordinary = new Map([
    ['sh1/list/exchange/equity', ['600001', '沪市股票']],
    ['sz1/list/exchange/equity', ['000001', '深市股票']],
    ['sh1/list/exchange/fund', ['510001', '沪市ETF']],
    ['sz1/list/exchange/fund', ['159001', '深市ETF']],
  ])
  const controller = new AbortController()
  const request = vi.fn<typeof fetch>(async (input) => {
    const url = new URL(String(input))
    if (url.hostname === 'www.cninfo.com.cn')
      return Response.json({
        stockList: [
          { code: '920001', category: 'A股', zwjc: '北市股票' },
          { code: '600002', category: 'A股', zwjc: '沪市回退' },
        ],
      })
    if (url.hostname !== 'yunhq.sse.com.cn') throw Error('unexpected host')
    const path = url.pathname.slice(4)
    paths.push(path)
    const replacement = reply(path)
    if (replacement) return replacement
    const item = ordinary.get(path)
    if (item) return Response.json(batch([...item, 12, 10, 2, 20, 100, 1200]))
    if (path.endsWith('/reits')) return Response.json(batch(path.startsWith('sh1') ? sh : sz))
    if (path === 'shb1/list/exchange/all' || path === 'sz1/list/exchange/bond') {
      const isShanghai = path.startsWith('shb1')
      return Response.json(
        batch([
          isShanghai ? '110123' : '127123',
          '样本转债',
          102,
          100,
          2,
          2,
          10,
          isShanghai ? 10100 : 1010,
          100,
          103,
          100,
          'D',
          isShanghai ? 'CCF' : '8',
          '样本转债',
          20261021,
          isShanghai ? 'E110' : 'E0',
        ]),
      )
    }
    throw Error('unexpected request')
  })
  const o: WorldOptions = {
    request,
    now,
    signal: controller.signal,
    publish: (book) => pages.push(book),
  }
  return { read: () => asiaBook('CN', o), paths, pages, controller }
}
describe('沪深目录独立降级', () => {
  it('preserves already-published stocks and funds while the other venue independently succeeds', async () => {
    const run = marketData((path) =>
      path === 'sh1/list/exchange/reits' ? new Response(null, { status: 500 }) : undefined,
    )
    const result = await run.read()
    expect(result.partial).toBe(true)
    expect(result.notes.join('')).toContain('沪市公募 REIT 快照暂不可用')
    expect(result.items.filter((i) => i.category === 'REIT').map((i) => i.symbol)).toEqual([
      '181001.SZ',
    ])
    const original = run.pages.find((p) => p.items.length === 4)!
    expect(original.items.every((i) => i.quote?.price === 12)).toBe(true)
    expect(original.items.map((i) => i.kind)).toEqual(['stock', 'stock', 'etf', 'etf'])
    expect(result.items.slice(0, 4)).toEqual(original.items)
    expect(run.paths.filter((s) => s.endsWith('reits')).sort()).toEqual([
      'sh1/list/exchange/reits',
      'sh1/list/exchange/reits',
      'sz1/list/exchange/reits',
    ])
  })
  it('首次网关错误后只重试有问题的整表，恢复时不重复计数', async () => {
    let tries = 0
    const run = marketData((path) =>
      path === 'sh1/list/exchange/reits' && ++tries === 1
        ? new Response(null, { status: 502 })
        : undefined,
    )
    const result = await run.read()
    expect(tries).toBe(2)
    expect(run.paths.filter((s) => s === 'sz1/list/exchange/reits')).toHaveLength(1)
    expect(result.notes.join('')).not.toContain('沪市公募 REIT 快照暂不可用')
    const reits = result.items.filter((i) => i.category === 'REIT')
    expect(reits).toHaveLength(2)
    expect(new Set(reits.map((i) => i.exchange))).toEqual(new Set(['SSE', 'SZSE']))
  })
  it('does not query REITs for an unavailable venue even when a third-party directory lists the code', async () => {
    const run = marketData((path) =>
      path.startsWith('sh1/') ? new Response(null, { status: 500 }) : undefined,
    )
    const result = await run.read()
    expect(run.paths).not.toContain('sh1/list/exchange/reits')
    expect(run.paths).not.toContain('shb1/list/exchange/all')
    expect(run.paths).toContain('sz1/list/exchange/bond')
    expect(result.items.find((i) => i.symbol === '600002.SH')?.quote).toBeUndefined()
    expect(result.items.find((i) => i.symbol === '181001.SZ')?.quote?.price).toBe(2.1)
  })
  it('preserves both REIT batches if one venue lacks a verified bond list', async () => {
    const run = marketData((path) =>
      path === 'shb1/list/exchange/all' ? new Response(null, { status: 500 }) : undefined,
    )
    const result = await run.read()
    expect(result.partial).toBe(true)
    expect(result.notes.join('')).toContain('沪市债券快照暂不可用')
    expect(result.items.filter((i) => i.category === 'REIT')).toHaveLength(2)
    expect(result.items.filter((i) => i.category === '可转债').map((i) => i.symbol)).toEqual([
      '127123.SZ',
    ])
  })
  it('never overwrites the ordinary fund list, does not retry a partial page and honors cancellation', async () => {
    const run = marketData((path) => {
      if (path === 'sh1/list/exchange/fund')
        return Response.json(batch(['508123', '先到基金', 15, 14, 1, 7.14, 200]))
      if (path === 'sz1/list/exchange/reits') return Response.json({ ...batch(sz), total: 2 })
    })
    const result = await run.read()
    const matches = result.items.filter((i) => i.symbol === '508123.SH')
    expect(matches).toHaveLength(1)
    expect(matches[0]).toMatchObject({ name: '先到基金', kind: 'security', quote: { price: 15 } })
    expect(run.paths.filter((s) => s.endsWith('reits'))).toHaveLength(2)
    expect(result.partial).toBe(true)
    const abort = marketData((path) => {
      if (path.endsWith('reits')) abort.controller.abort()
      return undefined
    })
    await expect(abort.read()).rejects.toThrow()
    expect(abort.paths.filter((s) => s.endsWith('reits'))).toHaveLength(1)
  })
})
