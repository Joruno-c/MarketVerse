import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { StockGroup, StockSnapshot, WorldItem } from '@marketverse/shared'
import { useAtlasCache } from './data'
import { stockGroupSnapshot } from './stockGroup'

const listing = (symbol: string): WorldItem => ({
  id: 'NYSE:stock:' + symbol + ':USD',
  kind: 'stock',
  exchange: 'NYSE',
  market: 'US',
  name: '测试公司 ' + symbol,
  currency: 'USD',
  sector: '工业',
  symbol,
  ref: symbol,
  category: '股票',
})
const a = listing('EXA'),
  b = listing('EXB'),
  c = listing('EXC')
function sample({ id }: WorldItem, price = 10): StockSnapshot {
  return {
    quote: {
      id,
      mode: 'delayed',
      source: 'AShareAPI · 交易日日线（仅日期）',
      timestamp: '2026-12-18T00:00:00.000Z',
      price,
    },
    day: '2026-12-18',
    history: {
      source: 'AShareAPI · 日线（复权口径未列）',
      daily: true,
      points: [{ time: Date.parse('2026-12-18') / 1000, value: price }],
    },
  }
}
function seed(items = [a, b, c]) {
  useAtlasCache.setState({ markets: {} })
  useAtlasCache.getState().add('US/public', {
    market: 'US',
    items,
    count: items.length,
    priced: items.filter((i) => !!i.quote).length,
    classified: items.length,
    source: '本机',
    notes: [],
    asOf: '2026-12-18',
    cursor: 1,
    reset: true,
    loading: false,
    canRefresh: false,
    canHistory: true,
  })
}
function respond(
  packet: StockGroup = { results: [sample(b), sample(a)], gaps: [] },
  during = () => {},
) {
  const http = vi.fn(async () => {
    during()
    return Response.json(packet)
  })
  vi.stubGlobal('fetch', http)
  return http
}
const snapshot = (items = [a, b]) => stockGroupSnapshot(items, new AbortController().signal)
const board = () => useAtlasCache.getState().markets['US/public']

describe('manual public group quotes', () => {
  beforeEach(() => seed())
  afterEach(() => {
    useAtlasCache.setState({ markets: {} })
    vi.unstubAllGlobals()
  })
  it('keeps a discarded pre-open row out of the stored price and explains only the affected result', async () => {
    respond({ results: [sample(a), { ...sample(b), ignoredUnopened: true }], gaps: [] })
    const result = await snapshot()
    expect(result[0]).not.toMatchObject({ ignoredUnopened: true })
    expect(result[1]).toMatchObject({ ignoredUnopened: true })
    expect(board().lookup.get(b.id)?.quote).not.toHaveProperty('ignoredUnopened')
  })
  it('only requests selected codes, commits once and preserves the ordering and gap reasons', async () => {
    const http = respond({
      results: [sample(b, 21), sample(a, 27)],
      gaps: [{ id: c.id, reason: 'range' }],
    })
    const patch = vi.fn()
    const stop = useAtlasCache.subscribe(patch)
    const results = await snapshot([a, c, b])
    stop()
    expect(results).toMatchObject([
      { quote: { price: 27 } },
      { reason: 'range' },
      { quote: { price: 21 } },
    ])
    expect(http).toHaveBeenCalledExactlyOnceWith(
      '/api/world/US/stocks?mode=public&ids=' + encodeURIComponent([a.id, c.id, b.id].join(',')),
      expect.objectContaining({ mode: 'same-origin', cache: 'no-store' }),
    )
    expect(patch).toHaveBeenCalledTimes(1)
    expect(board().status?.priced).toBe(2)
    expect(board().lookup.get(c.id)?.quote).toBeUndefined()
  })
  it('never sends an unresolvable, hidden or ineligible code', async () => {
    const http = respond()
    for (const list of [
      [a],
      [b, b],
      [a, listing('UNLISTED')],
      [a, { ...b, ref: 'CORRECTED' }],
      [a, { ...b, kind: 'security' as const }],
      [a, { ...b, usNonCommon: 'preferred' as const }],
      [a, { ...b, currency: 'CNY' as const }],
      [a, b, c, a, b, c],
    ])
      await expect(snapshot(list)).rejects.toThrow()
    expect(http).not.toHaveBeenCalled()
  })
  it('rechecks identity and the newest price after I/O', async () => {
    const live = {
      ...sample(b, 49).quote,
      timestamp: '2026-12-18T20:59:00Z',
      source: '成交',
      mode: 'live' as const,
    }
    respond(undefined, () =>
      seed([
        { ...a, ref: 'OTHER' },
        { ...b, quote: live },
      ]),
    )
    expect(await snapshot()).toMatchObject([{ reason: 'changed' }, { reason: 'kept' }])
    expect(board().lookup.get(a.id)?.quote).toBeUndefined()
    expect(board().lookup.get(b.id)?.quote?.price).toBe(49)
  })
  it('rejects duplicates, mismatched instruments, mixed calendars and spoofed sources before applying any row', async () => {
    const p = sample(a),
      q = sample(b)
    for (const item of [
      q,
      sample(c),
      { ...p, quote: { ...p.quote, mode: 'live' as const } },
      { ...p, day: '2026-12-17' },
      { ...p, quote: { ...p.quote, source: 'AShareAPI · 盘中日线（仅日期）' } },
      { ...p, quote: { ...p.quote, price: 0 } },
      { ...p, history: { ...p.history, daily: false } },
    ]) {
      respond({ results: [q, item], gaps: [] })
      await expect(snapshot()).rejects.toThrow(/多股报价/)
      expect(board().status?.priced).toBe(0)
    }
    for (const gaps of [[], [{ id: b.id, reason: 'zero' }], [{ id: a.id, reason: 'kept' }]]) {
      respond({ results: [q], gaps } as StockGroup)
      await expect(snapshot()).rejects.toThrow()
      expect(board().status?.priced).toBe(0)
    }
  })
  it('discards late responses including a transport that ignores abort', async () => {
    const controller = new AbortController()
    respond(undefined, () => controller.abort())
    await expect(stockGroupSnapshot([a, b], controller.signal)).rejects.toMatchObject({
      name: 'AbortError',
    })
    expect(board().status?.priced).toBe(0)
  })
})
