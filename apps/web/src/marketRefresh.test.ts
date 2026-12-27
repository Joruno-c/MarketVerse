import { expect, it } from 'vitest'
import { hkPilotIds } from '@marketverse/market-engine'
import { receiveMarket } from './marketRefresh'
import { readMarket, type MarketState } from './quoteState'

const now = Date.parse('2026-12-18T15:00:00Z')
const series = {
  id: 'NASDAQ:stock:AAPL:USD',
  market: 'US' as const,
  unit: 'shares' as const,
  source: 'Finnhub',
  basis: 'traded',
  coverage: 'window',
}
const apple = {
  id: series.id,
  source: series.source,
  mode: 'live' as const,
  timestamp: new Date(now - 1000).toISOString(),
  price: 101.25,
  recent: { ...series, bars: [{ start: now - 60_000, close: 102, volume: 22, vwap: 101 }] },
  minutes: {
    ...series,
    current: { start: now - 60_000, volume: 22, revision: 0 },
    history: [{ start: now - 120_000, volume: 14, revision: 1 }],
  },
}
const second = {
  ...apple,
  id: 'NASDAQ:stock:NVDA:USD',
  price: 210,
  minutes: undefined,
  recent: undefined,
}
const read = () =>
  readMarket('US', structuredClone({ rows: [apple, second], slots: [apple.id, second.id] }), now)

it('相同报价批次复用，跨分钟仍刷新状态，单标的变化不重建另一根 K 线', () => {
  const original = receiveMarket(undefined, read(), now)
  expect(receiveMarket(original, read(), now + 1500)).toBe(original)
  const minute = receiveMarket(original, read(), now + 60000)
  expect(minute).not.toBe(original)
  expect(minute.rows).toBe(original.rows)
  const change = read()
  change.rows.find((q) => q.id === second.id)!.price = 211
  const updated = receiveMarket(original, change, now + 5000)
  expect(updated.rows).not.toBe(original.rows)
  expect(updated.rows.find((q) => q.id === apple.id)).toBe(
    original.rows.find((q) => q.id === apple.id),
  )
  expect(updated.rows.find((q) => q.id === second.id)?.price).toBe(211)
  expect(original.rows.find((q) => q.id === second.id)?.price).toBe(210)
})

it('价格不变时的分时修正、成交量、缺值和来源都必须可见', () => {
  const original = receiveMarket(undefined, read(), now)
  for (const correct of [
    (q: typeof apple) => {
      q.recent.bars[0].vwap += 0.001
    },
    (q: typeof apple) => {
      q.recent.bars[0].close -= 1
    },
    (q: typeof apple) => {
      q.recent.bars[0].start -= 1
    },
    (q: typeof apple) => {
      q.recent.bars[0].volume = 0
    },
    (q: typeof apple) => {
      q.minutes.current.revision++
    },
    (q: typeof apple) => {
      q.minutes.history[0].volume++
    },
    (q: typeof apple) => {
      q.minutes.history[0].revision++
    },
    (q: typeof apple) => {
      q.minutes.basis = 'other'
    },
    (q: typeof apple) => {
      q.recent.coverage = 'other'
    },
    (q: typeof apple) => {
      q.minutes.source = 'other'
    },
  ]) {
    const q = structuredClone(apple)
    correct(q)
    const next = readMarket('US', { rows: [q, second], slots: [apple.id, second.id] }, now)
    const result = receiveMarket(original, next, now + 1)
    expect(result.rows.find((r) => r.id === apple.id)).toBe(
      next.rows.find((r) => r.id === apple.id),
    )
  }
  const changed = read()
  changed.rows[0].marketCap = 0
  expect(receiveMarket(original, changed, now + 100).rows[0].marketCap).toBe(0)
})

it('相同报价的数据诊断单独更新，断线后重新报告连接状态', () => {
  const first = read()
  const diagnostics = {
    startedAtMs: now - 5000,
    session: '45f7e762-634e-4784-9d2f-da572449cc26',
    updates: [
      {
        id: apple.id,
        timestamp: apple.timestamp,
        price: apple.price,
        source: apple.source,
        seq: 1,
        generation: 1,
        receivedAtMs: now,
      },
    ],
  }
  const original = receiveMarket(undefined, { ...first, diagnostics }, now)
  const same = receiveMarket(original, structuredClone({ ...first, diagnostics }), now + 200)
  expect(same).toBe(original)
  const changes = structuredClone(diagnostics)
  changes.updates[0].generation++
  const next = receiveMarket(original, { ...read(), diagnostics: changes }, now + 500)
  expect(next.diagnostics).toEqual(changes)
  expect(next.rows).toBe(original.rows)
  const restored = receiveMarket(
    { ...original, connection: 'Offline' },
    structuredClone({ ...first, diagnostics }),
    now + 1000,
  )
  expect(restored.connection).toBe('Connected')
})

it('即使港股列表暂时为空，切换到 OpenD 也清掉旧来源的撤价记录', () => {
  const empty: MarketState = {
    rows: [],
    stream: true,
    connection: 'Connected',
    hkVendor: 'live',
    slots: [...hkPilotIds],
  }
  const before = {
    ...receiveMarket(undefined, empty, now),
    withdrawn: new Map([[hkPilotIds[0], now]]),
  }
  const switched = receiveMarket(before, { ...empty, hkProvider: 'futu' }, now + 1)
  expect(switched.hkProvider).toBe('futu')
  expect(switched.withdrawn).toBeUndefined()
  expect(switched).not.toBe(before)
})

it('部分撤价和恢复维持原行身份，旧价格绝不按后到顺序覆盖新价', () => {
  const before = receiveMarket(undefined, read(), now)
  const stale = read()
  stale.rows[0].timestamp = new Date(now - 5000).toISOString()
  stale.rows[0].price = 1000
  const limited = receiveMarket(before, stale, now + 10)
  expect(limited.rows).toHaveLength(1)
  expect(limited.rows[0]).toBe(before.rows[1])
  expect(limited.frozen?.[0]).toBe(before.rows[0])
  const restored = receiveMarket(limited, read(), now + 20)
  expect(restored.rows).toEqual(before.rows)
  expect(restored.frozen).toBeUndefined()
})
