import { expect, it } from 'vitest'
import { demoProvider, fx, history, normalizeQuote, providerFor, quotes, tick } from './index'

it('provides four complete cities, twelve districts each and globally unique instruments', () => {
  expect(new Set(quotes.map((quote) => quote.id)).size).toBe(192)
  for (const market of ['US', 'HK', 'CN', 'CRYPTO']) {
    const rows = quotes.filter((q) => q.market === market)
    expect(rows).toHaveLength(48)
    expect(new Set(rows.map((q) => q.sector)).size).toBe(12)
    for (let i = 0; i < rows.length; i += 4) {
      const district = rows.slice(i, i + 4)
      expect(district.every((q) => q.sector === rows[i].sector && q.mode === 'demo')).toBe(true)
    }
  }
})

it('validates provider fields, canonicalizes offsets and derives IDs from instrument metadata', () => {
  const q = quotes[0]
  expect(normalizeQuote({ ...q, timestamp: '2026-12-12T04:00:00+08:00', id: 'ignored' })).toEqual(q)
  for (const change of [{ currency: 'CNY' }, { exchange: 'OTHER' }, { kind: 'etf' }]) {
    expect(normalizeQuote({ ...q, ...change }).id).not.toBe(q.id)
  }
  for (const invalid of [
    { price: 0 },
    { price: Number.NaN },
    { timestamp: 'broken' },
    { symbol: 'a:b' },
    { volume: -3 },
    { turnover: Infinity },
    { change: -100 },
    { marketCap: undefined },
  ]) {
    expect(() => normalizeQuote({ ...q, ...invalid })).toThrow()
  }
})

it('ties generated series to the simulated change and price, including small crypto amounts', () => {
  for (const q of quotes) {
    for (const range of demoProvider.metadata.ranges) {
      const path = history(q, range)
      expect(path.every((p) => Number.isFinite(p) && p > 0)).toBe(true)
      expect(path.at(-1)).toBe(q.price)
      if (range === '1D') expect(100 * (q.price / path[0] - 1)).toBeCloseTo(q.change, 8)
    }
  }
  const q = quotes[0]
  expect(history(q, '1W')).toEqual(history({ ...q }, '1W'))
  expect(() => history({ ...q, mode: 'live' }, '1D')).toThrow()
})

it('ticks reproducibly without changing placement metadata or mutating the baseline', () => {
  for (const q of quotes) {
    const original = { ...q }
    const next = tick(q, 123)
    expect(tick(q, 0)).toEqual(original)
    expect(next).toMatchObject({ id: q.id, sector: q.sector, turnover: q.turnover })
    expect(next.price).toBeGreaterThan(0)
    expect(next).toEqual(tick(original, 123))
    expect(Date.parse(next.timestamp) - Date.parse(q.timestamp)).toBe(123000)
  }
  expect(() => tick(quotes[0], -1)).toThrow()
  expect(() => tick({ ...quotes[0], mode: 'delayed' }, 1)).toThrow()
})

it('declares demo data capabilities and refuses unconfigured feeds without silent fallback', async () => {
  const q = quotes[0]
  expect(await demoProvider.series(q.id, '1M')).toEqual(history(q, '1M'))
  expect(await demoProvider.snapshot('FX')).toMatchObject({ rates: fx, mode: 'demo' })
  await expect(demoProvider.series('unknown', '1D')).rejects.toMatchObject({ code: 'unsupported' })
  for (const feed of demoProvider.metadata.markets) {
    for (const mode of ['live', 'delayed'] as const) {
      const adapter = providerFor(feed, mode)
      expect(adapter.metadata.status).toBe('unconfigured')
      await expect(adapter.snapshot(feed)).rejects.toMatchObject({ code: 'unconfigured' })
      await expect(adapter.series(q.id, '1D')).rejects.toMatchObject({ code: 'unconfigured' })
    }
  }
})
