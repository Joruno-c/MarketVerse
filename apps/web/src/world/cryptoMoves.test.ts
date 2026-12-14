import { afterEach, describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { investable } from '@marketverse/market-engine'
import {
  calendarListing,
  supportsReferenceBars,
  type WorldBatch,
  type WorldItem,
} from '@marketverse/shared'
import {
  clearStagedInstrument,
  publicPrices,
  setPublicPrices,
  stageInstrument,
  stagedInstrument,
} from './assets'
import { acceptsPrice, classRows, hasPeriods, quoteCoverage } from './coverage'
import { combine, useAtlasCache } from './data'
import { initial, matches, sharedSymbols, type Order } from './mapModel'

const stamp = '2026-12-14T09:30:00.000Z'
const earlier = '2026-12-14T09:15:00.000Z'
const source = 'Powered by CoinPaprika'
const key = 'CRYPTO/paprika'
const publicKey = 'CRYPTO/public'

function project(ref: string, symbol: string, hour = 0, change = 0, week = 0) {
  const id = 'PAPRIKA:crypto:' + ref + ':USD'
  return {
    id,
    ref,
    symbol,
    name: '示例代币',
    exchange: 'PAPRIKA',
    market: 'CRYPTO',
    currency: 'USD',
    kind: 'crypto',
    board: 'CoinPaprika',
    category: '代币 · token',
    sector: '去中心化金融',
    quote: { id, timestamp: stamp, price: 10, mode: 'delayed', source, change },
    cryptoMoves: { asOf: stamp, hour, week },
  } satisfies WorldItem
}
const alpha = project('abc-alpha', 'ABC', 5, -8, 3)
const beta = project('abc-beta', 'ABC', -2, 4, 12)
const flat = project('zero-project', 'ZERO')
const publicId = 'COINLORE:crypto:C1234:USD'
const other: WorldItem = {
  ...alpha,
  id: publicId,
  ref: '1234',
  exchange: 'COINLORE',
  board: '全球聚合',
  quote: { ...alpha.quote, id: publicId, source: 'CoinLore', price: 25 },
}
const periods = { ...initial, availability: 'cryptoMoves' as const }
function batch(items: WorldItem[], overrides: Partial<WorldBatch> = {}): WorldBatch {
  return {
    items,
    source,
    asOf: stamp,
    market: 'CRYPTO',
    notes: [],
    cursor: 1,
    reset: true,
    loading: false,
    count: items.length,
    priced: items.filter((i) => i.quote).length,
    classified: items.length,
    canRefresh: false,
    canHistory: false,
    ...overrides,
  }
}
afterEach(() => {
  useAtlasCache.setState({ markets: {} })
  clearStagedInstrument()
})

describe('多周期涨跌筛选', () => {
  it('详情区分单项缺失与真实零值，报价与周期不同时不渲染旧快照', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    try {
      const { CryptoPeriods } = await import('./CryptoPeriods')
      const render = (item: WorldItem) =>
        renderToStaticMarkup(createElement(CryptoPeriods, { item, detail: true }))
      const partial = { ...alpha, cryptoMoves: { asOf: stamp, week: 0 } }
      const markup = render(partial)
      expect(markup).toContain('1 小时 · —')
      expect(markup).toContain('24 小时 · -8.00%')
      expect(markup).toContain('7 天 · 0.00%')
      expect(markup).toContain('09:30:00 UTC')
      expect(hasPeriods(partial)).toBe(false)
      expect(render({ ...alpha, quote: undefined })).toBe('')
      expect(render({ ...alpha, cryptoMoves: { ...alpha.cryptoMoves, asOf: earlier } })).toBe('')
    } finally {
      vi.unstubAllGlobals()
    }
  })
  it('零涨跌可比较，缺价、漏报、非有限值或时间错位都不能凑齐三档', () => {
    const excluded: WorldItem[] = [
      { ...alpha, quote: undefined },
      { ...alpha, cryptoMoves: undefined },
      { ...alpha, cryptoMoves: { asOf: stamp, hour: 1 } },
      { ...alpha, cryptoMoves: { asOf: stamp, week: 1 } },
      { ...alpha, cryptoMoves: { ...alpha.cryptoMoves, asOf: earlier } },
      { ...alpha, cryptoMoves: { ...alpha.cryptoMoves, hour: NaN } },
      { ...alpha, cryptoMoves: { ...alpha.cryptoMoves, week: Infinity } },
      { ...alpha, quote: { ...alpha.quote, change: undefined } },
      { ...alpha, quote: { ...alpha.quote, change: -Infinity } },
      { ...alpha, market: 'US', kind: 'stock' },
    ]
    for (const item of excluded) {
      expect(hasPeriods(item)).toBe(false)
      expect(acceptsPrice(item, 'cryptoMoves')).toBe(false)
    }
    const items = [flat, other, ...excluded]
    expect(matches(items, periods, [])).toEqual([flat, other])
    expect(quoteCoverage(items)).toMatchObject({ periods: 2, withPrice: items.length - 1 })
    expect(acceptsPrice(excluded[0], 'missing')).toBe(true)
    expect(acceptsPrice(excluded[1], 'cryptoChange')).toBe(true)
    expect(acceptsPrice(excluded[7], 'cryptoNoChange')).toBe(true)
  })

  it('三个时段分别排序，平盘夹在正负之间，缺项不会冒充零涨跌', () => {
    const rows = [
      beta,
      flat,
      alpha,
      { ...project('gap', 'GAP', 80, 80, 80), cryptoMoves: undefined },
    ]
    const expected: [Order, WorldItem[]][] = [
      ['hourUp', [alpha, flat, beta]],
      ['hourDown', [beta, flat, alpha]],
      ['gainers', [beta, flat, alpha]],
      ['losers', [alpha, flat, beta]],
      ['weekUp', [beta, alpha, flat]],
      ['weekDown', [flat, alpha, beta]],
    ]
    for (const [order, answer] of expected)
      expect(matches(rows, { ...periods, order }, [])).toEqual(answer)
    expect(rows[0]).toBe(beta)
    const tied = project('abc-aardvark', 'ABC', 5, 3, 3)
    expect(matches([alpha, tied], { ...periods, order: 'hourUp' }, [])).toEqual([tied, alpha])
  })

  it('重码警示只看同源目录，精确项目编号、收藏与行业不串到同名项目', () => {
    const hidden = { ...beta, quote: undefined, cryptoMoves: undefined }
    const items = [alpha, hidden, other]
    const shared = sharedSymbols(items)
    expect(shared.get(alpha.id)).toEqual([alpha, hidden])
    expect(shared.get(beta.id)).toBe(shared.get(alpha.id))
    expect(shared.has(other.id)).toBe(false)
    expect(matches(items, { ...periods, query: 'ABC' }, [])).toEqual([alpha, other])
    expect(matches(items, { ...initial, query: beta.ref.toUpperCase() }, [])).toEqual([hidden])
    expect(matches(items, { ...periods, query: beta.id }, [])).toEqual([])
    expect(matches(items, { ...periods, stars: true }, [alpha.id])).toEqual([alpha])
    expect(matches(items, { ...initial, availability: 'paprikaTopics' }, [])).toEqual([
      alpha,
      hidden,
    ])
    expect(classRows(items).find((row) => row.key === 'paprikaTopics')?.n).toBe(2)
    expect(matches(items, { ...initial, availability: `feed:${source}` }, [])).toEqual([alpha])
    const longer = project('abc-alpha-extra', 'ABC', 9)
    expect(matches([longer, alpha], { ...periods, query: alpha.ref, order: 'hourUp' }, [])).toEqual(
      [alpha, longer],
    )
  })
  it('只按已分类的 CoinPaprika 身份统计行业，报价覆盖与行业覆盖独立', () => {
    const unknown = { ...alpha, sector: '其他加密资产' }
    const noQuote = { ...beta, quote: undefined, cryptoMoves: undefined }
    const rows = [unknown, noQuote, other]
    expect(matches(rows, { ...initial, availability: 'paprikaTopics' }, [])).toEqual([noQuote])
    expect(matches(rows, { ...periods, venue: 'CoinPaprika' }, [])).toEqual([unknown])
    expect(quoteCoverage(rows).rows.map(({ id, n }) => [id, n])).toEqual(
      expect.arrayContaining([
        ['feed:' + source, 1],
        ['feed:CoinLore', 1],
        ['missing', 1],
      ]),
    )
  })
})

describe('加密目录快照隔离', () => {
  it('增量目录保留较新的完整快照，后续异步到达的旧周期不能覆盖新报价', () => {
    const initialBook = combine(undefined, batch([alpha]))
    const late = {
      ...alpha,
      quote: { ...alpha.quote, timestamp: earlier, price: 2 },
      cryptoMoves: { asOf: earlier, hour: 75, week: 1 },
    }
    const retained = combine(initialBook, batch([late], { reset: false }))
    expect(retained.items[0].quote).toEqual(alpha.quote)
    expect(retained.items[0].cryptoMoves).toEqual(alpha.cryptoMoves)
    const changed = {
      ...alpha,
      quote: { ...alpha.quote, price: 11, timestamp: '2026-12-14T09:40:00.000Z' },
    }
    const replaced = combine(retained, batch([changed], { reset: false }))
    expect(replaced.items[0].quote?.price).toBe(11)
    expect(replaced.items[0].cryptoMoves).toBeUndefined()
    expect(quoteCoverage(replaced.items)).toMatchObject({ withPrice: 1, periods: 0 })
    const cleared = combine(undefined, batch([{ ...alpha, quote: undefined }]))
    expect(cleared.items[0].cryptoMoves).toBeUndefined()
  })
  it('只更新相同项目。迟到或无效的明细不能改变周期，新报价使原周期失效', () => {
    const cache = useAtlasCache.getState()
    const read = () => useAtlasCache.getState().markets[key]
    cache.add(key, batch([alpha, beta]))
    cache.patch(key, [
      { ...alpha.quote, timestamp: earlier },
      { ...alpha.quote, price: 0 },
      other.quote!,
    ])
    expect(read().lookup.get(alpha.id)).toBe(alpha)
    cache.patch(key, [{ ...alpha.quote, price: 13, timestamp: '2026-12-14T09:31:00.000Z' }])
    expect(read().lookup.get(alpha.id)?.quote?.price).toBe(13)
    expect(read().lookup.get(alpha.id)?.cryptoMoves).toBeUndefined()
    expect(matches(read().items, periods, [])).toEqual([beta])
    expect(read().status?.priced).toBe(2)
    expect(alpha.cryptoMoves.hour).toBe(5)
    cache.patch(key, [{ ...beta.quote, price: 11 }])
    expect(quoteCoverage(read().items).periods).toBe(0)
  })
  it('拒绝错误项目的报价时，不能把其同一时间的涨跌套在原价格上', () => {
    const crossed = { ...alpha, quote: beta.quote, cryptoMoves: beta.cryptoMoves }
    const invalid = combine(undefined, batch([crossed]))
    expect(invalid.status?.priced).toBe(0)
    expect(invalid.items[0].cryptoMoves).toBeUndefined()
    const prev = combine(undefined, batch([alpha]))
    const next = combine(prev, batch([crossed], { reset: false }))
    expect(next.items[0].quote).toEqual(alpha.quote)
    expect(next.items[0].cryptoMoves).toEqual(alpha.cryptoMoves)
  })
  it('保留完整快照直至重载结束，切换到缺价目录后不沿用旧周期', () => {
    const prev = combine(undefined, batch([alpha]))
    const waiting = combine(prev, batch([], { loading: true }))
    expect(waiting.items).toBe(prev.items)
    const next = combine(
      waiting,
      batch([{ ...alpha, quote: undefined, cryptoMoves: undefined }], { reset: false }),
    )
    expect(quoteCoverage(next.items)).toMatchObject({ withPrice: 0, periods: 0 })
    expect(next.pending).toBeUndefined()
  })
  it('独立来源失败只清空自身缓存，不替换其他来源的同名项目', () => {
    const cache = useAtlasCache.getState()
    cache.add(publicKey, batch([other], { source: 'CoinLore' }))
    cache.add(key, batch([alpha]))
    cache.fail(key, '加载失败')
    const { markets } = useAtlasCache.getState()
    expect(markets[key]).toMatchObject({ items: [], error: '加载失败' })
    expect(markets[key].lookup.size).toBe(0)
    expect(markets[publicKey].lookup.get(other.id)).toBe(other)
  })
  it('CoinPaprika 仅供查阅，不能覆盖组合报价、记账或联动股息与参考日线', () => {
    const before = publicPrices()
    setPublicPrices('CRYPTO', [alpha, other], 'paprika')
    expect(publicPrices()).toBe(before)
    expect(stageInstrument(other)).toBe(true)
    expect(investable(alpha)).toBe(false)
    expect(stageInstrument(alpha)).toBe(false)
    expect(stagedInstrument()).toBeUndefined()
    expect(calendarListing(alpha, 'paprika')).toBe(false)
    expect(supportsReferenceBars(alpha)).toBe(false)
  })
})
