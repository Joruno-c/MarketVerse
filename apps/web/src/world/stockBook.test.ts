import { newerSnapshot } from './data'
import { matches, initial } from './mapModel'
import { stockSearch, scopes } from './stockSearch'
import { describe, expect, it } from 'vitest'
import type { Quote, RealRow, WorldItem } from '@marketverse/shared'
import { supportsReferenceBars } from '@marketverse/shared'
import { byFacet, stockFacets, priorPrint } from './stockSources'
import { catalogue, publicCatalogue, mergeStocks, stockGap, street, streetSize } from './stockBook'

const date = '2026-12-18'
const daily = 'AlphaDojo · 美股独立日线收盘'
function listing(symbol = 'EXM', sector = '工业'): WorldItem {
  return {
    id: 'NYSE:stock:' + symbol + ':USD',
    market: 'US',
    kind: 'stock',
    currency: 'USD',
    exchange: 'NYSE',
    name: '测试公司 ' + symbol,
    symbol,
    ref: symbol,
    sector,
    category: '股票',
  }
}
function priced(i = listing(), fields: Partial<RealRow> = {}): WorldItem {
  return {
    ...i,
    quote: {
      id: i.id,
      mode: 'delayed',
      source: daily,
      timestamp: date + 'T00:00:00.000Z',
      price: 80,
      volume: 700,
      change: 1.2,
      marketCap: 200000,
      ...fields,
    },
  }
}
function live(fields: Partial<Quote> = {}): Quote {
  return {
    id: listing().id,
    market: 'US',
    exchange: 'NYSE',
    symbol: 'EXM',
    kind: 'stock',
    currency: 'USD',
    name: '测试公司',
    sector: '工业',
    price: 82,
    change: NaN,
    volume: 900,
    turnover: NaN,
    rvol: NaN,
    marketCap: NaN,
    source: '测试成交',
    mode: 'live',
    timestamp: '2026-12-18T19:38:00.000Z',
    ...fields,
  }
}
const hk: WorldItem = {
  id: 'HKEX:stock:0123.HK:HKD',
  symbol: '0123.HK',
  ref: '00123',
  name: '测试港股',
  sector: '工业',
  category: '股票',
  market: 'HK',
  exchange: 'HKEX',
  currency: 'HKD',
  kind: 'stock',
}

describe('股票目录和报价', () => {
  it('市场切回可复用原目录，换市场或目录有撤价时立即重建', () => {
    const items = [priced(), priced(listing('ABC')), listing('NEW')]
    const first = publicCatalogue('US', items)
    expect(publicCatalogue('US', items)).toBe(first)
    const offline = mergeStocks(first)
    expect(mergeStocks(first, []).rows).toBe(offline.rows)
    expect(mergeStocks(first, [live({ price: -2 })]).items).toBe(offline.items)
    expect(offline).toMatchObject({ daily: 2, priced: 2, missing: 1 })
    const crossed = publicCatalogue('HK', items)
    expect(crossed.prices.size).toBe(0)
    const replaced = publicCatalogue('US', [listing(), ...items.slice(1)])
    expect(mergeStocks(replaced)).toMatchObject({ daily: 1, priced: 1, missing: 2 })
    expect(replaced.prices.has(items[0].id)).toBe(false)
    expect(first.prices.has(items[0].id)).toBe(true)
  })

  it('逐笔覆盖及回撤后，搜索结果、置顶、缺价、自选和各类排序与全量重算逐行相同', () => {
    const items = [
      priced(listing('XNEW')),
      listing('AAPL', '软件'),
      priced(listing('EXM')),
      listing('NEW'),
      priced(listing('ABC', '软件'), { change: -1 }),
    ]
    const base = catalogue('US', items)
    const tick = live({ change: 2, marketCap: 600000 })
    const firstQuote = live({ id: items[3].id, symbol: 'NEW', change: -5, marketCap: 10000 })
    const revisions = [
      mergeStocks(base),
      mergeStocks(base, [tick, firstQuote]),
      mergeStocks(base, [{ ...tick, change: -7 }]),
      mergeStocks(base),
      mergeStocks(catalogue('US', [items[3], items[0], items[2]])),
    ]
    const stars = [items[1].id, items[2].id, items[3].id]
    for (const order of ['stable', 'code', 'gainers', 'losers', 'cap'] as const)
      for (const scope of scopes)
        for (const [query, sector, fromTower] of [
          ['', ''],
          ['ＮＥＷ', ''],
          ['测试', '软件'],
          ['AAPL', '', items[1].id],
          ['EXM', '', items[3].id],
          ['', '', 'NYSE:stock:GONE:USD'],
        ]) {
          const read = stockSearch(base, { order, scope, query, sector, stars, fromTower })
          for (const next of revisions) {
            const wanted = matches(
              fromTower ? next.items.filter((q) => q.id === fromTower) : next.items,
              {
                ...initial,
                order,
                query,
                sector,
                stars: scope === '自选',
                availability: scope === '有报价' ? 'priced' : scope === '缺价' ? 'missing' : 'all',
              },
              stars,
            )
            const actual = read(next)
            expect(actual).toHaveLength(wanted.length)
            for (const [idx, row] of actual.entries()) expect(row).toBe(wanted[idx])
          }
        }
    const hot = stockSearch(base, {
      order: 'gainers',
      scope: '有报价',
      sector: '',
      query: '',
      stars,
    })
    expect(hot(revisions[1])[0].quote?.change).toBe(2)
    expect(hot(revisions[2]).at(-1)?.quote?.change).toBe(-7)
    const missing = stockSearch(base, {
      order: 'stable',
      scope: '缺价',
      sector: '',
      query: 'NEW',
      stars,
    })
    expect(missing(revisions[0])).toEqual([items[3]])
    expect(missing(revisions[1])).toHaveLength(0)
    expect(missing(revisions[3])).toEqual([items[3]])
  })

  it('同一批多次更新仅改一行，保留行序和原始收盘，撤回后恢复目录', () => {
    const items = [priced(listing('ABC')), priced(), listing('NEW')]
    const base = catalogue('US', items)
    const latest = live({ timestamp: '2026-12-18T19:55:00.000Z', price: 88 })
    const added = live({ id: items[2].id, symbol: 'NEW', price: 7 })
    const book = mergeStocks(base, [live(), latest, live(), added, added])
    expect(book).toMatchObject({ daily: 1, priced: 3, missing: 0 })
    expect(book.items.map((i) => i.id)).toEqual(items.map((i) => i.id))
    expect(book.items.map((i) => i.quote?.price)).toEqual([80, 88, 7])
    expect(book.rows.map((q) => q.price)).toEqual([88, 7, 80])
    expect(book.prices.size).toBe(3)
    expect(book.prices.get(latest.id)).toBe(latest)
    expect(book.items[0]).toBe(items[0])
    const reset = mergeStocks(base)
    expect(reset.items).toEqual(items)
    expect(reset).toMatchObject({ daily: 2, priced: 2, missing: 1 })
    expect(reset.prices.has(added.id)).toBe(false)
  })
  it('股票目录含无价行，排除其他市场、基金、只读证券和沿用股票编号的优先股', () => {
    const first = priced()
    const missing = listing('NEW')
    const base = catalogue('US', [
      first,
      missing,
      priced(hk),
      priced({ ...listing('ETF'), kind: 'etf', id: 'NYSE:etf:ETF:USD' }),
      priced({ ...listing('W'), kind: 'security', id: 'NYSE:security:W:USD' }),
      priced({ ...listing('P'), usNonCommon: 'preferred' }),
      priced({ ...listing('T'), usNonCommon: 'trust' }),
    ])
    expect([...base.listings.keys()]).toEqual([first.id, missing.id])
    expect([...base.prices.keys()]).toEqual([first.id])
    expect(base.prices.get(first.id)).toMatchObject({ worldQuote: true, price: 80, source: daily })
    const book = mergeStocks(base)
    expect(book.items).toEqual([first, missing])
    expect(book).toMatchObject({ priced: 1, daily: 1, missing: 1 })
    expect(book.rows.map((q) => q.id)).toEqual([first.id])
    expect(book.prices.has(missing.id)).toBe(false)
  })

  it('目录中证券编号不符、价格无效或日期损坏的报价不进入街区或覆盖计数', () => {
    const invalid = [
      { id: listing('OTHER').id },
      { price: NaN },
      { price: Infinity },
      { price: 0 },
      { price: -1 },
      { source: '   ' },
      { timestamp: '未提供日期' },
    ].map((fields, n) => priced(listing('BAD' + n), fields))
    const book = mergeStocks(catalogue('US', invalid))
    expect(book.prices.size).toBe(0)
    expect(book.rows).toEqual([])
    expect(book.items.every((i) => !i.quote)).toBe(true)
    expect(book).toMatchObject({ priced: 0, daily: 0, missing: invalid.length })
  })

  it('不能计价的柜台保留可搜索目录，不能用它的报价提高覆盖率', () => {
    const foreign = priced({ ...hk, id: 'HKEX:stock:0123.HK:EUR', currency: 'EUR' })
    const wrongExchange = priced({ ...hk, exchange: 'NYSE' })
    const book = mergeStocks(catalogue('HK', [foreign, wrongExchange]))
    expect(book.items.map((i) => i.id)).toEqual([foreign.id, wrongExchange.id])
    expect(book.items.every((i) => !i.quote)).toBe(true)
    expect(book).toMatchObject({ priced: 0, daily: 0, missing: 2 })
    expect(book.rows).toEqual([])
  })

  it('仅合并同一证券，不把同代码不同挂牌所、市场或币种的价格编入目录', () => {
    const first = priced()
    const base = catalogue('US', [first])
    const book = mergeStocks(base, [
      live({ exchange: 'NASDAQ' }),
      live({ currency: 'HKD' }),
      live({ market: 'HK' }),
      live({ symbol: 'OTHER' }),
      live({ exchange: 'NASDAQ', id: 'NASDAQ:stock:EXM:USD' }),
      live({ ...hk, currency: 'HKD', kind: 'stock' }),
      live({ kind: 'etf', id: 'NYSE:etf:EXM:USD' }),
      live({ kind: 'crypto' }),
      live({ mode: 'demo' }),
      live({ source: '' }),
      live({ price: 0 }),
      live({ price: -1 }),
      live({ price: NaN }),
      live({ price: Infinity }),
      live({ timestamp: '无效时间' }),
    ])
    expect(book.rows).toEqual([base.prices.get(first.id)])
    expect(book.items).toEqual([first])
    expect(book).toMatchObject({ priced: 1, daily: 1, missing: 0 })
  })

  it('无价行收到匹配成交后进入报价表，不污染目录或其他行', () => {
    const first = listing()
    const other = listing('OTHER')
    const base = catalogue('US', [first, other])
    const book = mergeStocks(base, [live()])
    expect(book.items[0].quote).toMatchObject({ price: 82, volume: 900 })
    expect(book.items[1].quote).toBeUndefined()
    expect(book).toMatchObject({ priced: 1, missing: 1, daily: 0 })
    expect(base.listings.get(first.id)?.quote).toBeUndefined()
    expect(base.prices.size).toBe(0)
    expect(mergeStocks(base)).toMatchObject({ priced: 0, missing: 2 })
  })
})

describe('交易日和成交时间', () => {
  it('港股日终资料计入日线覆盖，同日盘中成交保留自己的时间和成交量', () => {
    const base = catalogue('HK', [priced(hk, { source: 'Tushare · 港股日终' })])
    expect(mergeStocks(base)).toMatchObject({ daily: 1, priced: 1 })
    const tick = live({
      ...hk,
      currency: 'HKD',
      kind: 'stock',
      volume: 375,
      timestamp: '2026-12-18T02:00:00.000Z',
    })
    const updated = mergeStocks(base, [tick])
    expect(updated).toMatchObject({ daily: 0, priced: 1 })
    expect(updated.items[0].quote).toMatchObject({ timestamp: tick.timestamp, volume: 375 })
  })

  it('按纽约交易日比较日线和精确成交时间，避免 UTC 跨日错位', () => {
    const item = priced()
    const base = catalogue('US', [item])
    // UTC 18 日零时后，纽约仍是 17 日。不能覆盖 18 日的收盘。
    const earlier = mergeStocks(base, [live({ timestamp: '2026-12-18T00:30:00.000Z' })])
    expect(earlier.items[0].quote).toEqual(item.quote)
    expect(earlier.daily).toBe(1)
    // UTC 19 日零时后，纽约仍是 18 日。保留该交易日有准确时间的记录。
    const tick = live({ timestamp: '2026-12-19T00:30:00.000Z' })
    const same = mergeStocks(base, [tick])
    expect(same.prices.get(item.id)).toEqual(tick)
    expect(same.items[0].quote).toMatchObject({ price: 82, volume: 900, timestamp: tick.timestamp })
    expect(same.items[0].quote?.change).toBeUndefined()
    expect(same.items[0].quote?.marketCap).toBeUndefined()
    expect(same.daily).toBe(0)
    expect(base.listings.get(item.id)?.quote).toEqual(item.quote)
  })

  it('同日日期报价不能覆盖有时点的成交，下一交易日的收盘可以更新它', () => {
    const item = priced(listing(), {
      source: '测试成交',
      mode: 'live',
      timestamp: '2026-12-19T00:30:00.000Z',
    })
    const base = catalogue('US', [item])
    const close = live({ source: daily, mode: 'delayed', timestamp: date + 'T00:00:00.000Z' })
    expect(mergeStocks(base, [close]).items[0].quote).toEqual(item.quote)
    const newer = { ...close, timestamp: '2026-12-21T00:00:00.000Z' }
    const updated = mergeStocks(base, [newer])
    expect(updated.items[0].quote?.timestamp).toBe(newer.timestamp)
    expect(updated.daily).toBe(1)
  })

  it('同一证券一批内先新后旧也取最新成交，表格、行情索引和街区保持一致', () => {
    const first = live({ price: 71, timestamp: '2026-12-17T20:50:00.000Z' })
    const second = live({ price: 81, timestamp: '2026-12-18T16:30:00.000Z' })
    const latest = live({ price: 88 })
    for (const feed of [
      [latest, second],
      [latest, first],
      [first, latest, second],
      [second, latest],
    ]) {
      const book = mergeStocks(catalogue('US', [priced()]), feed)
      expect(book.prices.get(latest.id)?.price).toBe(88)
      expect(book.items[0].quote?.price).toBe(88)
      expect(street(book, latest.id, '', []).map((row) => row.price)).toEqual([88])
      expect(book).toMatchObject({ priced: 1, daily: 0, missing: 0 })
    }
  })
})

describe('当前街区与全市场表格', () => {
  const district = (size: number, sector = '工业') =>
    Array.from({ length: size }, (_, i) =>
      priced(listing((sector === '工业' ? 'S' : 'T') + i, sector)),
    )

  it('48 只以内保持顺序，不给缺价的选中项或自选股创建假价格', () => {
    expect(streetSize).toBe(48)
    const items = [...district(48), listing('EMPTY')]
    const book = mergeStocks(catalogue('US', items))
    const shown = street(book, items[48].id, '', [items[48].id, items[12].id])
    expect(shown.map((q) => q.id)).toEqual(items.slice(0, 48).map((i) => i.id))
    expect(book.items).toHaveLength(49)
    expect(book.missing).toBe(1)
  })

  it('超出 48 只时保留选中项和自选股，重复和无效自选不占位，全表保持完整', () => {
    const items = district(75)
    const book = mergeStocks(catalogue('US', items))
    const pinned = [items[47].id, items[55].id, items[74].id]
    const chosen = items[65].id
    const ids = street(book, chosen, '', [...pinned, pinned[1], chosen, '未知']).map((q) => q.id)
    expect(ids).toHaveLength(48)
    expect(new Set(ids).size).toBe(48)
    expect(ids).toEqual(expect.arrayContaining([chosen, ...pinned]))
    expect(book.rows.map((q) => q.id)).toEqual(items.map((i) => i.id))
    expect(book.prices.size).toBe(75)
    const crowded = street(
      book,
      chosen,
      '',
      items.slice(0, 60).map((i) => i.id),
    )
    expect(crowded).toHaveLength(48)
    expect(crowded.some((q) => q.id === chosen)).toBe(true)
  })

  it('行业筛选限制选股和自选的范围，较小行业直接展示全部有价行', () => {
    const industrial = district(60)
    const tech = district(4, '信息技术')
    const book = mergeStocks(catalogue('US', [...industrial, ...tech]))
    const shown = street(book, tech[0].id, '工业', [tech[1].id, industrial[58].id])
    expect(shown).toHaveLength(48)
    expect(shown.every((q) => q.sector === '工业')).toBe(true)
    expect(shown.some((q) => q.id === industrial[58].id)).toBe(true)
    expect(
      street(book, industrial[1].id, '信息技术', [industrial[59].id]).map((q) => q.id),
    ).toEqual(tech.map((i) => i.id))
    expect(street(book, tech[0].id, '能源', [tech[1].id])).toEqual([])
  })
})

describe('股票缺价说明', () => {
  it('保留美股核验结果，港股历史记录、零成交和价格越界分别提示', () => {
    expect(
      stockGap({ ...listing(), usGap: { source: 'AlphaDojo', date, reason: 'conflict' } }),
    ).toBe('来源资料冲突')
    expect(
      stockGap({ ...listing(), usGap: { source: 'AlphaDojo', date, reason: 'openRange' } }),
    ).toBe('开盘价超出当日区间')
    const hint = { source: 'AlphaDojo' as const, date, price: 12, basis: 'noVolume' as const }
    expect(stockGap({ ...hk, hkIndication: hint })).toBe('当日无成交')
    expect(stockGap({ ...hk, hkIndication: { ...hint, basis: 'outsideRange' } })).toBe(
      '价格超出日内区间',
    )
    expect(stockGap({ ...hk, hkIndication: { ...hint, archive: true } })).toBe('仅有历史记录')
  })

  it('历史资料不作为当前报价，优先显示具体说明，缺少证据时保留通用提示', () => {
    const cn: WorldItem = {
      ...listing(),
      market: 'CN',
      currency: 'CNY',
      exchange: 'SSE',
      symbol: '600001.SH',
      id: 'SSE:stock:600001.SH:CNY',
      ref: '1.600001',
      cnPrevious: { date, price: 12, asOf: date },
    }
    expect(stockGap(cn)).toBe('仅有历史参考价')
    expect(
      stockGap({
        ...cn,
        cnPrevious: undefined,
        exchange: 'BSE',
        symbol: '920001.BJ',
        ref: '0.920001',
        id: 'BSE:stock:920001.BJ:CNY',
        bjArchive: { date, close: 10, volume: 20, turnover: 200 },
      }),
    ).toBe('仅有历史参考价')
    expect(stockGap({ ...cn, note: '等待复牌公告' })).toBe('等待复牌公告')
    expect(stockGap(listing())).toBe('来源未给出可核实报价')
  })
})

describe('来源、历史成交及除息当天的可比性', () => {
  const missing: WorldItem = {
    ...listing(),
    market: 'HK',
    exchange: 'HKEX',
    symbol: '0090.HK',
    id: 'HKEX:stock:0090.HK:HKD',
    currency: 'HKD',
    ref: '00090',
    hkIndication: {
      source: 'AlphaDojo',
      date,
      basis: 'noVolume',
      price: 3.655,
      priorTrade: { date: '2026-12-17', price: 3.655, amount: 3655, volume: 1000 },
    },
  }
  it('整表零成交证据会撤回抢先返回的同日补价，下一交易日可正常恢复', () => {
    const original = priced(missing)
    const base = catalogue('HK', [original])
    const observed = live({
      ...missing,
      kind: 'stock',
      currency: 'HKD',
      price: 3.655,
      mode: 'delayed',
      timestamp: date + 'T00:00:00.000Z',
      source: 'EODHD · 单股收盘',
    } as Partial<Quote>)
    expect(mergeStocks(base, [observed]).priced).toBe(0)
    expect(mergeStocks(base, [{ ...observed, timestamp: '2026-12-21T00:00:00.000Z' }]).priced).toBe(
      1,
    )
  })
  it('同一天有报价、无成交、此前成交分别统计', () => {
    const items = [priced(), missing, listing('X')]
    const facets = stockFacets(items)
    expect(facets.sources).toEqual([[daily, 1]])
    expect(facets.historical).toBe(1)
    expect(byFacet(items, 'prior')).toEqual([missing])
    expect(byFacet(items, 'gap:当日无成交')).toEqual([missing])
    expect(byFacet(items, 'source:' + daily)).toEqual([items[0]])
    expect(mergeStocks(catalogue('HK', items)).prices.size).toBe(0)
  })
  it('补价后不再显示过往成交，错币种和非正量历史不显示', () => {
    const late = priced(missing)
    expect(priorPrint(late)).toBeUndefined()
    expect(priorPrint({ ...missing, currency: 'CNY' })).toBeUndefined()
    const hk = missing.hkIndication!
    for (const invalid of [{ volume: 0 }, { price: 0 }, { amount: NaN }, { date }]) {
      expect(
        priorPrint({
          ...missing,
          hkIndication: { ...hk, priorTrade: { ...hk.priorTrade!, ...invalid } },
        }),
      ).toBeUndefined()
    }
  })
  it('前收基准不同的当日收盘保留价格，涨跌和跨日图表不可用', () => {
    const q = priced(listing(), { change: undefined })
    expect(supportsReferenceBars(q)).toBe(false)
    expect(supportsReferenceBars(priced())).toBe(true)
    const stock = mergeStocks(catalogue('US', [q]))
    expect(stock.priced).toBe(1)
    expect(stock.rows[0].change).toBeNaN()
  })
})

it('有秒数的延迟快照不冲掉同日已经核实的收盘或同刻异价', () => {
  const stock = priced(),
    tick: RealRow = {
      id: stock.id,
      source: '腾讯财经 · 美股延迟快照',
      timestamp: date + 'T16:30:00.000Z',
      price: 85,
      mode: 'delayed',
    }
  expect(newerSnapshot(stock, tick)).toBe(false)
  expect(
    newerSnapshot(priced(listing(), { source: tick.source, timestamp: tick.timestamp }), tick),
  ).toBe(false)
  expect(newerSnapshot(priced(listing(), { timestamp: '2026-12-17T00:00:00Z' }), tick)).toBe(true)
  expect(newerSnapshot(priced(listing(), { source: 'AShareAPI · 盘中日线（仅日期）' }), tick)).toBe(
    true,
  )
})
it('同名异地挂牌和同代码异币种不得覆盖本柜台，接受新逐笔后不拼接旧日线', () => {
  const base = catalogue('US', [priced()])
  for (const q of [live({ exchange: 'NASDAQ' }), live({ currency: 'HKD' }), live({ mode: 'demo' })])
    expect(mergeStocks(base, [q]).rows[0].source).toBe(daily)
  const latest = live({ volume: NaN })
  const newer = mergeStocks(base, [latest, live({ timestamp: '2026-12-17T16:30:00Z', price: 1 })])
    .rows[0]
  expect(newer.price).toBe(latest.price)
  expect(newer.volume).toBeNaN()
  expect(newer.change).toBeNaN()
})
