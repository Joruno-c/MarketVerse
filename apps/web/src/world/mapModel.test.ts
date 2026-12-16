import { quoteDate } from './quoteDate'
import { quoteCoverage } from './coverage'
import { describe, it, expect } from 'vitest'
import { capDimensions } from '@marketverse/city-engine'
import type { WorldItem, WorldBatch, RealRow } from '@marketverse/shared'
import { ranges, matches, initial, countChanges, counts, coordinate } from './mapModel'
import { groups, divide, cellAt, heat, tiles } from './mosaic'
import { combine, later } from './data'
import { district, districtCap } from './district'

function coin(i: number): WorldItem {
  return {
    id: 'COINLORE:crypto:C' + i + ':USD',
    symbol: 'TWIN',
    name: '代币 ' + i,
    kind: 'crypto',
    market: 'CRYPTO',
    exchange: 'COINLORE',
    category: '数字资产',
    sector: '行业' + (i % 3),
    currency: 'USD',
  }
}
const hk: WorldItem = {
  id: 'HKEX:stock:0700.HK:HKD',
  name: 'Tencent Holdings',
  symbol: '0700.HK',
  alias: '腾讯控股',
  kind: 'stock',
  market: 'HK',
  category: '股票',
  exchange: 'HKEX',
  sector: '信息技术',
  industry: '互联网',
  board: '主板',
  currency: 'HKD',
  isin: 'KYG875721634',
}
const us: WorldItem = {
  id: 'NASDAQ:stock:EX:USD',
  name: '示范公司',
  symbol: 'EX',
  kind: 'stock',
  market: 'US',
  category: '股票',
  exchange: 'NASDAQ',
  sector: '消费',
  currency: 'USD',
}
const asOf = '2026-12-10T20:00:00.000Z'
it('名册换入过渡身份时不复用旧报价、股本或在途报价，独立的旧名称不受影响', () => {
  const old = {
    ...us,
    id: 'NASDAQ:stock:NXTC:USD',
    symbol: 'NXTC',
    name: 'NextCure, Inc. - Common Stock',
  }
  const next = {
    ...old,
    name: 'Avere Therapeutics, Inc. - Common Stock',
    referenceShares: { source: 'AlphaDojo' as const, date: '2026-12-11', count: 1234 },
  }
  const before = combine(undefined, batch([marked(old)]))
  expect(before.status?.priced).toBe(1)
  for (const row of [next, marked(next)]) {
    const after = combine(before, batch([row], { reset: false, cursor: 11 }))
    expect(after.items[0].quote).toBeUndefined()
    expect(after.items[0].referenceShares).toBeUndefined()
    expect(after.status?.priced).toBe(0)
    expect(later(row, quote(old))).toBe(false)
  }
  expect(later(old, quote(old))).toBe(true)
})
function quote(item: WorldItem, extra: Partial<RealRow> = {}): RealRow {
  return { id: item.id, price: 100, mode: 'delayed', source: '公开目录', timestamp: asOf, ...extra }
}
function marked(item: WorldItem, extra: Partial<RealRow> = {}): WorldItem {
  return { ...item, quote: quote(item, extra) }
}
function batch(items: WorldItem[], extra: Partial<WorldBatch> = {}): WorldBatch {
  return {
    items,
    source: '目录快照',
    market: 'US',
    reset: true,
    cursor: 10,
    count: items.length,
    priced: items.filter((x) => !!x.quote).length,
    asOf,
    loading: false,
    classified: items.length,
    notes: [],
    canHistory: false,
    canRefresh: false,
    ...extra,
  }
}

describe('全市场检索', () => {
  it('赛道缺失时按美元市值、成交额检索，0、缺失和界限不会混淆', () => {
    const rows = [
      marked(coin(1), { marketCap: 1e10, turnover24h: 0 }),
      marked(coin(2), { marketCap: 1e10 - 1, turnover24h: 1e5 }),
      coin(3),
    ]
    expect(ranges(rows, 'turnover24h').map((v) => v.count)).toEqual([0, 0, 0, 0, 1, 0, 1, 1])
    expect(matches(rows, { ...initial, marketCap: '0', turnover24h: 'zero' }, [])).toEqual([
      rows[0],
    ])
    const small = marked(coin(4), { turnover24h: 0.0001 })
    expect(matches([...rows, small], { ...initial, turnover24h: '-1' }, [])).toEqual([small])
    expect(
      matches([...rows, small], { ...initial, order: 'turnover', turnover24h: 'positive' }, []),
    ).toEqual([rows[1], small])
    expect(matches([...rows, small], { ...initial, order: 'turnover' }, [])).toEqual([
      rows[1],
      small,
      rows[0],
      rows[2],
    ])
    expect(matches(rows, { ...initial, marketCap: '1', turnover24h: '4' }, [])).toEqual([rows[1]])
    expect(matches(rows, { ...initial, turnover24h: 'missing' }, [])).toEqual([rows[2]])
  })
  it('同名币以全 ID 区分，排序和自选不丢条目或更改输入顺序', () => {
    const a = coin(19),
      b = coin(1),
      rows = [a, b]
    expect(matches(rows, { ...initial, query: 'ｔｗｉｎ' }, [])).toEqual([a, b])
    expect(matches(rows, { ...initial, query: 'C19' }, [])).toEqual([a])
    expect(matches(rows, { ...initial, query: b.id }, [])).toEqual([b])
    expect(matches(rows, { ...initial, stars: true }, [b.id])).toEqual([b])
    expect(matches(rows, { ...initial, order: 'code' }, [])).toEqual([b, a])
    expect(rows).toEqual([a, b])
  })
  it('港股一至五位代码、后缀、前缀、ISIN、中文别名与英文原名均可检索', () => {
    const near = {
      ...hk,
      id: 'HKEX:stock:1700.HK:HKD',
      symbol: '1700.HK',
      alias: '相似代码',
      name: 'HK Holdings',
      isin: 'KYG000000000',
    }
    const rows = [near, hk]
    for (const query of [
      '700',
      '0700',
      '00700',
      '７００．ＨＫ',
      '00700.HK',
      'HK00700',
      'hk:700',
      'KYG875721634',
      '腾讯 控股',
      'TENCENT hold',
    ]) {
      expect(matches(rows, { ...initial, query }, [])[0], query).toBe(hk)
    }
    expect(matches(rows, { ...initial, query: 'HK Holdings' }, [])).toEqual([near])
    expect(matches(rows, { ...initial, query: '00701.HK' }, [])).toHaveLength(0)
    expect(
      matches(
        rows,
        {
          ...initial,
          sector: '信息技术',
          industry: '互联网',
          venue: '主板',
          category: '股票',
          availability: 'priced',
        },
        [],
      ),
    ).toEqual([])
  })
  it('缺失、平盘与涨跌分开，市值不跨币比较', () => {
    const rows = [
      marked(coin(1), { change: 0, marketCap: 8 }),
      coin(2),
      marked(coin(3), { change: 7, marketCap: 2 }),
      marked(coin(4), { change: -2, marketCap: 6 }),
      marked(coin(5)),
    ]
    expect(countChanges(rows)).toEqual({ up: 1, down: 1, flat: 1, blank: 2 })
    expect(matches(rows, { ...initial, availability: 'priced' }, [])).toHaveLength(4)
    for (const [order, target] of [
      ['gainers', 2],
      ['losers', 3],
      ['cap', 0],
    ] as const)
      expect(matches(rows, { ...initial, order }, [])[0]).toBe(rows[target])
    expect(counts(rows, 'sector')).toEqual([
      ['行业1', 2],
      ['行业2', 2],
      ['行业0', 1],
    ])
    expect(counts(rows, 'board')).toEqual([])
    const local = marked(hk, { marketCap: 1 })
    expect(matches([rows[0], local], { ...initial, order: 'cap' }, [])).toEqual([local, rows[0]])
  })
})
describe('街区与热力图', () => {
  it('从中心稳定扩展，达目录上限时坐标也不重叠，香港保留水道', () => {
    const n = 150000
    for (const island of [false, true]) {
      const seen = new Set<string>()
      let canal = false
      for (let i = 0; i < n; i++) {
        const { x, z } = coordinate(i, n, island)
        seen.add(x + ':' + z)
        if (x === 1) canal = true
      }
      expect(seen.size).toBe(n)
      expect(canal).toBe(!island)
      expect(coordinate(0, n, island)).toEqual({ x: 0, z: 0 })
      expect(coordinate(49, n, island)).toEqual(coordinate(49, 50, island))
      for (const i of [-1, 0.5, n]) expect(() => coordinate(i, n, island)).toThrow(RangeError)
    }
  })
  it.each([
    [319, 481, 5],
    [1201, 790, 18],
    [704, 236, 7],
  ])('矩形完整覆盖，逐格核对 %d × %d 的命中与空白', (width, height, limit) => {
    const list = Array.from({ length: 2401 }, (_, i) => ({
      ...coin(i + 1),
      sector: '分类' + (i < 1100 ? 0 : i % 31),
    }))
    const blocks = divide(groups(list, limit), width, height)
    expect(blocks.length).toBeLessThanOrEqual(limit)
    expect(blocks.some((g) => g.name === '其余行业')).toBe(true)
    expect(blocks.reduce((s, g) => s + g.w * g.h, 0)).toBe(width * height)
    expect(cellAt(blocks, -1, 0)).toBeUndefined()
    expect(cellAt(blocks, width, height)).toBeUndefined()
    const ids = new Set<string>()
    for (const [i, g] of blocks.entries()) {
      expect(
        g.x >= 0 && g.y >= 0 && g.w > 0 && g.h > 0 && g.x + g.w <= width && g.y + g.h <= height,
      ).toBe(true)
      for (const b of blocks.slice(0, i))
        expect(g.x >= b.x + b.w || b.x >= g.x + g.w || g.y >= b.y + b.h || b.y >= g.y + g.h).toBe(
          true,
        )
      const t = tiles(g)
      expect(cellAt(blocks, g.x + g.w / 2, g.y + 1)).toBeUndefined()
      for (let n = 0; n < t.cols * t.rows; n++) {
        for (const fraction of [0.01, 0.5, 0.99]) {
          const x = t.x + ((n % t.cols) + fraction) * t.dx
          const y = t.y + (Math.floor(n / t.cols) + fraction) * t.dy
          const hit = cellAt(blocks, x, y)
          if (hit !== g.rows[n]) throw new Error('热力格错位 ' + i + ' / ' + n)
          if (hit) ids.add(hit.id)
        }
      }
    }
    expect(ids.size).toBe(list.length)
  })
  it('缺价、平盘及颜色调换不混淆，空集不构造虚拟资产', () => {
    expect(heat(undefined, false)).toBe(heat(NaN, true))
    expect(heat(0, false)).not.toBe(heat(undefined, false))
    for (const n of [0.1, 0.4, 1, 3, 7, 11]) {
      expect(heat(n, true)).toBe(heat(-n, false))
      expect(heat(n, true)).not.toBe(heat(n, false))
    }
    expect(divide(groups([], 5), 300, 500)).toEqual([])
    expect(cellAt([], 0, 0)).toBeUndefined()
    expect(district([], new Map())).toEqual([])
  })
  it('同名币与缺价地块不继承其他标的或旧模型的高度与活跃度', () => {
    const a = marked(coin(1), { change: 3 }),
      b = coin(2)
    const previous = district([a, marked(b)], new Map())
    const models = new Map(
      previous.map((t) => [
        t.id,
        { ...t, height: 18, activity: 1.4, luxury: 1, grade: 4, x: 90, z: 90 },
      ]),
    )
    const shown = district([b, a], models)
    const pending = district([marked(a, { change: -50 })], models)[0]
    expect(pending).toMatchObject({ height: 18, change: 3, changeMissing: false })
    expect(shown[0]).toMatchObject({
      id: b.id,
      x: 0,
      z: 0,
      changeMissing: true,
      activity: 0,
      busy: 0,
      luxury: 0,
      grade: 0,
    })
    expect(shown[0].height).toBe(2.15)
    expect(district([coin(3)], new Map())[0].height).toBe(shown[0].height)
    expect(shown[1]).toMatchObject({
      id: a.id,
      changeMissing: false,
      activity: 1.4,
      height: 18,
      grade: 4,
      ...coordinate(1, 2, false),
    })
    const security = { ...hk, kind: 'security' as const, currency: 'EUR' as const }
    expect(district([security], new Map())[0]).toMatchObject({ changeMissing: true, activity: 0 })
    const display = (price: number) => district([marked(security, { price })], new Map())[0]
    expect(display(4).height).toBeGreaterThan(display(2).height)
    expect(display(1e9).height).toBeCloseTo(10.9)
    expect(display(0).height).toBe(2.15)
    expect(display(4)).toMatchObject({ id: security.id, x: 0, z: 0, activity: 0 })
  })
})
describe('街区按市值比较', () => {
  it('默认按价格成长，切换市值只用当前报价，不改变地块、成长基准或活动量', () => {
    const low = marked(us, { marketCap: 5e9, price: 110 })
    const high = marked(us, { marketCap: 4e12, price: 2 })
    const model = {
      ...district([low], new Map())[0],
      height: 9,
      width: 2,
      peak: 20,
      grade: 4,
      activity: 1.4,
    }
    const models = new Map([[us.id, model]])
    const small = district([low], models, true)[0]
    const large = district([high], models, true)[0]
    expect(small).toMatchObject({ ...capDimensions('US', 5e9), activity: 1.4 })
    expect(large).toMatchObject({ ...capDimensions('US', 4e12), x: small.x, z: small.z })
    expect(large.height).toBeGreaterThan(small.height)
    expect(large.peak).toBeUndefined()
    expect(district([low], models)[0]).toMatchObject({ height: 9, width: 2, peak: 20, grade: 4 })
  })
  it('原币股票与全球聚合代币按各市场的固定尺度分档，分页和同行不影响楼高', () => {
    const cn: WorldItem = {
      ...us,
      id: 'SSE:stock:600519.SH:CNY',
      market: 'CN',
      symbol: '600519.SH',
      exchange: 'SSE',
      currency: 'CNY',
    }
    const paprika: WorldItem = {
      ...coin(2),
      id: 'PAPRIKA:crypto:eth-ethereum:USD',
      exchange: 'PAPRIKA',
    }
    for (const item of [us, hk, cn, coin(1), paprika]) {
      const row = marked(item, { marketCap: 2e11 })
      const expected = capDimensions(item.market, 2e11)
      expect(districtCap(row)).toBe(2e11)
      expect(district([row], new Map(), true)[0]).toMatchObject(expected)
      expect(district([marked(item, { marketCap: 1e13 }), row], new Map(), true)[1]).toMatchObject(
        expected,
      )
    }
  })
  it('缺失或异常市值、基金、非普通股、外币柜台及 Kraken 统一占位，不估算市值', () => {
    const quote = { marketCap: 1e12, turnover24h: 2e12 }
    const ignored = [
      us,
      marked({ ...us, referenceShares: { date: '2026-12-10', count: 500, source: 'AlphaDojo' } }),
      ...[0, -1, NaN, Infinity].map((marketCap) => marked(us, { marketCap })),
      marked(us, { ...quote, id: hk.id }),
      marked(us, { ...quote, price: 0 }),
      marked({ ...us, id: 'NASDAQ:etf:EX:USD', kind: 'etf', category: 'ETF' }, quote),
      marked({ ...us, usNonCommon: 'preferred' }, quote),
      marked({ ...us, kind: 'security' }, quote),
      marked({ ...hk, category: '存托证券' }, quote),
      marked({ ...hk, id: 'HKEX:stock:0700.HK:CNY', currency: 'CNY' }, quote),
      marked({ ...hk, id: 'HKEX:stock:2985.HK:HKD', symbol: '2985.HK' }, quote),
      marked({ ...coin(3), exchange: 'KRAKEN', id: 'KRAKEN:crypto:BTC:USD' }, quote),
      marked(coin(4), { turnover24h: 2e12 }),
    ]
    for (const item of ignored) {
      expect(districtCap(item)).toBeUndefined()
      expect(district([item], new Map(), true)[0]).toMatchObject({
        id: item.id,
        ...capDimensions(item.market, NaN),
        activity: 0,
        busy: 0,
      })
    }
  })
})
describe('行情合并', () => {
  it('按美国实际交易日比较精确时刻与日线，同日精确优先，杜绝前日盘后覆盖', () => {
    const daily = marked(us, { timestamp: '2026-12-11T00:00:00Z', source: 'AShareAPI · 日线' })
    const earlier = marked(us, { timestamp: '2026-12-11T00:35:00Z' })
    const precise = marked(us, { timestamp: '2026-12-11T16:35:00Z' })
    expect(later(earlier, daily.quote!)).toBe(true)
    expect(later(earlier, { ...daily.quote!, source: 'EODHD · 交易日收盘' })).toBe(true)
    expect(later(daily, earlier.quote!)).toBe(false)
    expect(later(daily, precise.quote!)).toBe(true)
    expect(later(precise, daily.quote!)).toBe(false)
    expect(later(us, quote(us, { price: 0 }))).toBe(false)
    expect(later(us, quote(hk))).toBe(false)
  })
  it('增量延续已查行情与详情信息，空增量不重建，重置移除缺失条目', () => {
    const first = combine(undefined, batch([marked(us)]))
    const added = { ...us, symbol: 'ALT', id: 'NASDAQ:stock:ALT:USD' }
    const delta = combine(
      first,
      batch([{ ...us, industry: '电商' }, added], { count: 2, cursor: 11, reset: false }),
    )
    expect(delta.items[0]).toMatchObject({ industry: '电商', quote: quote(us) })
    expect(delta.items[1].quote).toBeUndefined()
    expect(delta.status?.priced).toBe(1)
    expect(first.items).toHaveLength(1)
    expect(first.items[0].industry).toBeUndefined()
    const idle = combine(delta, batch([], { count: 2, cursor: 11, reset: false }))
    expect(idle.lookup).toBe(delta.lookup)
    expect(idle.items).toBe(delta.items)
    expect(idle.status?.priced).toBe(1)
    const reset = combine(idle, batch([us], { cursor: 12 }))
    expect(reset.items).toEqual([us])
    expect(reset.status?.priced).toBe(0)
    expect(() => combine(reset, batch([], { count: 3, reset: false }))).toThrow('中断')
  })
  it('换批等待完整目录后再切换，错误代码与重新发行的证券不沿用旧价格', () => {
    const old = combine(undefined, batch([marked({ ...us, isin: 'US0000000001' })]))
    const loading = combine(old, batch([], { cursor: 15, loading: true }))
    expect(loading.items).toBe(old.items)
    expect(loading.status).toMatchObject({ cursor: 15, loading: true })
    const next = combine(loading, batch([us], { cursor: 16, loading: true, reset: false }))
    expect(next.items).toBe(old.items)
    expect(next.pending?.items[0].quote).toBeUndefined()
    const ready = combine(next, batch([], { cursor: 17, loading: false, reset: false, count: 1 }))
    expect(ready.items).toEqual([us])
    expect(ready.pending).toBeUndefined()
    expect(
      combine(old, batch([{ ...us, isin: 'US0000000002' }], { reset: false })).items[0].quote,
    ).toBeUndefined()
    expect(combine(undefined, batch([{ ...us, quote: quote(hk) }])).status?.priced).toBe(0)
  })
})

describe('报价覆盖和交易日', () => {
  it('交易日参考价具有原始日期，在持仓和市场合并时不得覆盖同日明确时点', () => {
    const day = '2026-12-11T00:00:00.000Z'
    const ref = marked(us, { source: 'AlphaDojo · 交易日参考价', timestamp: day })
    for (const source of [
      'MoneyTree · 交易日参考价',
      'AShareAPI · 日线',
      'EODHD · 交易日收盘',
      ref.quote!.source,
    ])
      expect(quoteDate({ source, timestamp: day })).toBe('2026-12-11（交易日）')
    expect(quoteDate({ source: 'Global X · 基金持仓表参考市价', timestamp: day })).toBe(
      '2026-12-11（持仓表截至日）',
    )
    expect(later(ref, quote(us, { source: 'AShareAPI · 日线', timestamp: day }))).toBe(true)
    expect(later(marked(us, { source: 'AShareAPI · 日线', timestamp: day }), ref.quote!)).toBe(
      false,
    )
    expect(later(marked(us, { timestamp: '2026-12-11T16:00:00Z' }), ref.quote!)).toBe(false)
    expect(later(marked(us, { timestamp: '2026-12-11T00:30:00Z' }), ref.quote!)).toBe(true)
  })
  it('按来源及市场日期分组，筛选范围与覆盖页一致，明确缺失及名称线索', () => {
    const a = marked(us, { timestamp: '2026-12-11T00:15:00Z' }),
      b = marked({ ...us, id: '2' }, { timestamp: '2026-12-11T16:30:00Z' })
    const c = marked(
      { ...us, id: '3' },
      { timestamp: '2026-12-11T00:00:00Z', source: 'AlphaDojo · 交易日参考价' },
    )
    const all = [a, b, c, { ...us, id: '4' }]
    const result = quoteCoverage(all)
    expect(result).toMatchObject({ stocks: 4, stocksPriced: 3, withPrice: 3 })
    expect(result.rows).toMatchObject([
      { oldest: '2026-12-10', newest: '2026-12-11', n: 2 },
      { oldest: '2026-12-11', n: 1 },
      { id: 'missing', n: 1 },
    ])
    for (const { id, n } of result.rows)
      expect(matches(all, { ...initial, availability: id }, [])).toHaveLength(n)
    expect(quoteCoverage([{ ...coin(2), industry: '名称主题 · 游戏' }]).themes).toBe(1)
    expect(
      quoteCoverage([marked(a, { source: '本机文件 · A' }), marked(b, { source: '本机文件 · B' })])
        .rows,
    ).toHaveLength(1)
  })
})

it('按连续股本和近三日观察差额筛选，不剔除缺价股票或把首日观察当成变动', () => {
  const ref = { source: 'AlphaDojo' as const, date: '2026-12-11', count: 12345 }
  const prior = { date: '2026-12-10', count: 12345 }
  const first = { ...hk, id: '1', referenceShares: ref }
  const both = { ...hk, id: '2', referenceShares: { ...ref, previous: [prior] } }
  const varied = {
    ...hk,
    id: '3',
    referenceShares: { ...ref, previous: [prior, { date: '2026-12-09', count: 12346 }] },
  }
  const rows = [hk, first, both, varied]
  expect(quoteCoverage(rows)).toMatchObject({
    shares: 3,
    comparable: 2,
    changed: 1,
    stocksPriced: 0,
  })
  expect(matches(rows, { ...initial, availability: 'referenceShares' }, [])).toEqual([
    first,
    both,
    varied,
  ])
  expect(matches(rows, { ...initial, availability: 'comparable' }, [])).toEqual([both, varied])
  expect(matches(rows, { ...initial, availability: 'changed' }, [])).toEqual([varied])
  expect(matches(rows, { ...initial, availability: 'reported' }, [])).toEqual([])
})
