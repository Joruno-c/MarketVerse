import { test, expect } from '@playwright/test'
import type { Instrument, WorldItem } from '../packages/shared/src/index'
import { quoteFor } from '../packages/market-engine/src/index'
import { matches, initial } from '../apps/web/src/world/mapModel'
import { catalogue, mergeStocks, type StockBook } from '../apps/web/src/world/stockBook'
import { stockSearch } from '../apps/web/src/world/stockSearch'
import { stockFacets } from '../apps/web/src/world/stockSources'

const markets = [
  ['US', 'NYSE', 'USD', 6000],
  ['HK', 'HKEX', 'HKD', 3000],
  ['CN', 'SSE', 'CNY', 5600],
] as const

function listing(
  [market, exchange, currency]: (typeof markets)[number],
  i: number,
): WorldItem & Instrument {
  const symbol =
    market === 'HK'
      ? String(i + 1).padStart(4, '0') + '.HK'
      : market === 'CN'
        ? 600000 + i + '.SH'
        : 'S' + i
  const id = [exchange, 'stock', symbol, currency].join(':')
  return {
    id,
    market,
    exchange,
    currency,
    symbol,
    ref: symbol,
    sector: i % 3 ? '工业' : '科技',
    name: '合成样本 ' + i,
    category: '股票',
    kind: 'stock',
    quote:
      i % 7
        ? {
            id,
            price: 10 + i / 100,
            mode: 'delayed',
            source: '合成参考',
            timestamp: '2026-12-15T00:00:00Z',
          }
        : undefined,
  }
}
const sorted = (values: number[]) => {
  const a = values.slice().sort((a, b) => a - b)
  return {
    n: a.length,
    medianMs: a[Math.floor(a.length / 2)],
    p95Ms: a[Math.ceil(a.length * 0.95) - 1],
  }
}

// Opt-in, CPU only. Measure a fresh quote overlay on an existing board, not
// network latency, the one-time cost of typing a query or the browser paint.
if (process.env.MARKETVERSE_LOOKUP_BENCH === '1')
  for (const spec of markets)
    test(spec[0] + ' 行情表 · 合成更新与全量排序逐行比对', () => {
      test.setTimeout(120000)
      const n = spec[3]
      const entries = Array.from({ length: n }, (_, i) => listing(spec, (i * 173) % n))
      const base = catalogue(spec[0], entries)
      expect(base.ordered.length).toBe(n)
      const ticks = Array.from({ length: 8 }, (_, i) =>
        entries.slice(i, i + 6).map((row, j) => ({
          ...quoteFor(row),
          mode: 'live' as const,
          source: '合成逐笔',
          timestamp: '2026-12-16T02:00:0' + i + '.000Z',
          price: 30 + i + j,
          change: i - j,
        })),
      )
      const frames = ticks.map((t) => mergeStocks(base, t))
      expect(frames[0].priced).toBe(base.prices.size + 1)
      for (const order of ['stable', 'code'] as const) {
        const query = order === 'stable' ? '' : '2'
        const old = (book: StockBook) => matches(book.items, { ...initial, query, order }, [])
        const read = stockSearch(base, { order, sector: '', query, scope: '全部', stars: [] })
        for (const frame of frames) {
          const rows = read(frame)
          const original = old(frame)
          expect(rows.length).toBe(original.length)
          expect(rows.every((q, i) => q === original[i])).toBe(true)
          expect(stockFacets(rows)).toEqual(stockFacets(original))
        }
        const stats = [[] as number[], [] as number[]]
        let seen = 0
        for (let i = 0; i < 112; i++) {
          const frame = frames[i % frames.length]
          for (const j of i % 2 ? [1, 0] : [0, 1]) {
            const reader = j ? read : old
            const start = performance.now()
            const rows = reader(frame)
            const report = stockFacets(rows)
            const duration = performance.now() - start
            seen += report.sources.length + rows.length
            if (i >= 12) stats[j].push(duration)
          }
        }
        expect(seen).toBeGreaterThan(0)
        console.log(
          'STOCK_SEARCH_AB',
          JSON.stringify({
            market: spec[0],
            n,
            changed: 6,
            order,
            query,
            baseline: sorted(stats[0]),
            current: sorted(stats[1]),
          }),
        )
      }
    })
