import { expect, it } from 'vitest'
import type { Quote } from '@marketverse/shared'
import {
  buildHistory,
  compareTimestamps,
  concentration,
  defaultThresholds,
  makeSnapshotValuer,
  snapshotMetrics,
  summarize,
  type Transaction,
  type Portfolio,
  type Operation,
} from './index'

const usd: Quote = {
  id: 'EX:stock:ONE:USD',
  symbol: 'ONE',
  name: '示例',
  exchange: 'EX',
  kind: 'stock',
  currency: 'USD',
  sector: '工业',
  market: 'US',
  source: '实时源',
  mode: 'live',
  timestamp: '2026-11-30T23:59:00Z',
  price: 937,
  change: 8,
  absoluteChange: 14,
  marketCap: 789,
  rvol: 11,
  turnover: 777,
  volume: 456,
  turnover24h: 561,
}
const hk: Quote = { ...usd, id: 'HK:stock:TWO:HKD', symbol: 'TWO', currency: 'HKD', market: 'HK' }
const at = (n: number) => new Date(Date.UTC(2026, 0, 1, 0, 0, n)).toISOString()
let id = 0
function tx(type: Operation, price: string, overrides: Partial<Transaction> = {}): Transaction {
  return {
    type,
    id: String(++id),
    price,
    fee: '0',
    fxRate: '1',
    currency: 'USD',
    quantity: '1',
    timestamp: at(0),
    assetId: ['set', 'buy', 'sell'].includes(type) ? usd.id : undefined,
    ...overrides,
  }
}
function city(...transactions: Transaction[]): Portfolio {
  return {
    id: 'city',
    name: '回放',
    transactions,
    layout: {},
    thresholds: [...defaultThresholds],
    manual: false,
  }
}
const sample = (n: number, total: number, size = 0) => ({ at: at(n), total, size })

it('uses exact instants across offsets for ledger and snapshot boundaries', () => {
  const date = '2025-01-01T00:00:00.000100Z'
  expect(compareTimestamps(date, '2025-01-01T08:00:00.0001+08:00')).toBe(0)
  expect(compareTimestamps(date, '2024-12-31T22:00:00.00009-02:00')).toBeGreaterThan(0)
  expect(compareTimestamps(date, '2025-01-01T00:00:00.000101Z')).toBeLessThan(0)
  expect(() => compareTimestamps(date, '2025-02-29T00:00:00Z')).toThrow()
})

it('starts empty and rejects out-of-range seeks', () => {
  const h = buildHistory(city(), [])
  expect(h.steps).toEqual([{ total: 0, cash: 0, count: 0, flow: 0, netInvested: 0, profit: 0 }])
  expect(h.at(0)).toMatchObject({ total: 0, cash: 0, holdings: [], profit: 0 })
  for (const i of [-1, 0.1, 1, NaN, Infinity]) expect(() => h.at(i)).toThrow(RangeError)
})

it('orders exact UTC instants and sub-millisecond ties, detaching both input and output', () => {
  const add = tx('buy', '2', { timestamp: '2026-01-01T08:00:00.0012+08:00' })
  const pay = tx('deposit', '3', { timestamp: '2026-01-01T00:00:00.00119Z' })
  const sell = tx('sell', '3', { timestamp: '2026-01-01T00:00:00.00120Z' })
  const p = city(add, sell, pay)
  const quote = { ...usd }
  const h = buildHistory(p, [quote])
  expect(p.transactions).toEqual([add, sell, pay])
  expect(h.steps.map((s) => s.tx?.id)).toEqual([undefined, pay.id, add.id, sell.id])
  expect(h.at(1)).toMatchObject({ cash: 3, holdings: [] })
  expect(h.at(2)).toMatchObject({
    cash: 1,
    holdings: [{ value: 2, quote: { symbol: 'ONE', timestamp: add.timestamp } }],
  })
  expect(h.at(3)).toMatchObject({ cash: 4, holdings: [], profit: 1 })
  add.price = '3'
  quote.symbol = 'CHANGED'
  expect(h.steps[2].tx?.price).toBe('2')
  h.steps[2].tx!.price = '4'
  h.at(2).holdings[0].quote.name = 'mutated'
  expect(h.at(2).holdings[0]).toMatchObject({ value: 2, quote: { symbol: 'ONE', name: '示例' } })
})

it('tracks both kinds of external cash flow separately from booked gains', () => {
  const h = buildHistory(
    city(
      tx('deposit', '100'),
      tx('set', '10', { quantity: '3' }),
      tx('buy', '20', { fee: '0.5' }),
      tx('sell', '16', { fee: '1' }),
      tx('dividend', '5'),
      tx('fee', '2'),
      tx('withdrawal', '10'),
      tx('set', '50'),
      tx('set', '50', { quantity: '0' }),
      tx('buy', '15'),
    ),
    [usd],
  )
  expect(h.steps.map((s) => s.flow)).toEqual([0, 100, 30, 0, 0, 0, 0, -10, 12.5, -50, 0])
  expect(h.steps.map((s) => s.netInvested)).toEqual([
    0, 100, 130, 130, 130, 130, 130, 120, 132.5, 82.5, 82.5,
  ])
  expect(h.steps.map((s) => s.profit)).toEqual([0, 0, 0, -0.5, 2, 7, 5, 5, 5, 5, 5])
  expect(h.steps.map((s) => s.count)).toEqual([0, 0, 1, 1, 1, 1, 1, 1, 1, 0, 1])
  expect(h.at(4)).toMatchObject({
    cash: 94.5,
    total: 132,
    realized: 3.5,
    profit: 2,
    unrealized: 0,
    holdings: [{ quantity: '3', avgPrice: '12.5', cost: 37.5, value: 37.5 }],
  })
  expect(h.at(9)).toMatchObject({ cash: 87.5, total: 87.5, holdings: [] })
  expect(h.at(10)).toMatchObject({ holdings: [{ avgPrice: '15', value: 15 }], profit: 5 })
  for (const [i, s] of h.steps.entries()) {
    const result = h.at(i)
    expect(result).toMatchObject({ total: s.total, cash: s.cash, profit: s.profit })
    expect(result.holdings).toHaveLength(s.count)
  }
})

it('uses historical FX and average unit costs without leaking any contemporary quote fields', () => {
  const fields = { currency: 'HKD', assetId: hk.id } as const
  const p = city(
    tx('deposit', '200', { currency: 'HKD', fxRate: '0.10' }),
    tx('set', '10', { ...fields, quantity: '2', fxRate: '0.1' }),
    tx('buy', '20', { ...fields, fxRate: '0.2', fee: '0.1' }),
    tx('sell', '25', { ...fields, fxRate: '0.18', fee: '0.5' }),
    tx('sell', '18', { ...fields, quantity: '2', fxRate: '0.12' }),
  )
  const h = buildHistory(p, [hk])
  expect(h.at(4)).toMatchObject({
    cash: 20.39,
    total: 24.39,
    profit: 2.39,
    fees: 0.11,
    realized: 2.1,
    fx: 0.4,
    unrealized: 0,
    holdings: [
      {
        avgPrice: '13.333333333333',
        avgFx: '0.15',
        quantity: '2',
        cost: 4,
        value: 4,
        unrealized: 0,
        fx: 0,
      },
    ],
  })
  expect(h.at(5)).toMatchObject({
    cash: 24.71,
    profit: 2.71,
    realized: 3.22,
    fx: -0.4,
    holdings: [],
  })
  const q = h.at(4).holdings[0].quote
  expect(q).toMatchObject({
    symbol: 'TWO',
    source: '本机账面成本',
    price: 13.333333333333,
    timestamp: at(0),
  })
  for (const field of [q.change, q.volume, q.marketCap, q.turnover, q.rvol]) expect(field).toBeNaN()
  expect(q).not.toHaveProperty('absoluteChange')
  expect(q).not.toHaveProperty('turnover24h')
  expect(h.at(4)).toEqual(buildHistory(p, [{ ...hk, price: NaN, change: NaN, mode: 'demo' }]).at(4))
})

it('rounds amounts only at presentation and leaves tiny positions valid', () => {
  const h = buildHistory(
    city(
      tx('deposit', '0.005'),
      tx('deposit', '0.005'),
      tx('fee', '0.005'),
      tx('buy', '0.000000000001', { quantity: '0.000000000001' }),
    ),
    [usd],
  )
  expect(h.steps.map((s) => s.flow)).toEqual([0, 0.01, 0.01, 0, 0])
  expect(h.steps[2].netInvested).toBe(0.01)
  expect(h.at(3)).toMatchObject({ cash: 0.01, total: 0.01, profit: -0.01 })
  expect(h.at(4)).toMatchObject({
    cash: 0,
    total: 0.01,
    profit: -0.01,
    holdings: [{ avgPrice: '0.000000000001', value: 0 }],
  })
})

it('validates every transaction even if a later event could hide the error', () => {
  expect(() => buildHistory(city(tx('sell', '2'), tx('set', '5')), [usd])).toThrow(/持仓不足/)
  expect(() => buildHistory(city(tx('buy', '4'), tx('deposit', '5')), [usd])).toThrow(/现金/)
  expect(() => buildHistory(city(tx('set', '3')), [])).toThrow(/持仓/)
  const row = tx('deposit', '1')
  expect(() => buildHistory(city(row, row), [])).toThrow(/重复/)
})

it('supports 10,000 transactions, repeated random seeks and immutable checkpoints', () => {
  const rows = Array.from({ length: 9999 }, (_, i) => tx('buy', '0.1', { timestamp: at(i) }))
  const h = buildHistory(city(tx('deposit', '1000'), ...rows), [usd])
  expect(h.steps).toHaveLength(10_001)
  for (const index of [10000, 64, 65, 63, 129, 9999, 64, 9876, 5000, 10000]) {
    const cash = (10000 - (index - 1)) / 10
    expect(h.steps[index]).toMatchObject({ cash, total: 1000, profit: 0 })
    expect(h.at(index)).toMatchObject({
      cash,
      holdings: [{ quantity: String(index - 1), avgPrice: '0.1', value: (index - 1) / 10 }],
    })
  }
})

it('matches independent replays across late insertions, checkpoint boundaries and reverse seeks', () => {
  const p = city(tx('deposit', '10000'))
  for (let i = 1; i <= 400; i++) {
    const quote = i % 2 ? usd : hk
    p.transactions.push(
      tx(i % 31 ? 'buy' : 'set', String(i + 1), {
        timestamp: at(i % 29 ? i : i - 29),
        quantity: i % 31 ? '0.1' : '0.5',
        currency: quote.currency,
        assetId: quote.id,
        fxRate: quote.currency === 'USD' ? '1' : '0.125',
      }),
    )
  }
  p.transactions.push(tx('set', '2', { timestamp: at(2) }), tx('sell', '3', { timestamp: at(2) }))
  const price = makeSnapshotValuer(p, [hk, usd])
  const sizes = [
    0, 1, 63, 64, 65, 129, 256, 257, 400, 401, 402, 403, 401, 0, 129, 128, 64, 403, 403,
  ]
  for (const [i, size] of sizes.entries()) {
    const marks = [
      { ...usd, price: 10 + i },
      { ...hk, price: 20 - i },
    ]
    const rates = { USD: 1, HKD: 0.1 + i / 1000, CNY: 0.14 }
    const full = summarize({ ...p, transactions: p.transactions.slice(0, size) }, marks, rates)
    expect(price(size, marks, rates)).toEqual(full)
  }
})

it('never substitutes catalog marks or leaves a failed journal prefix partially committed', () => {
  const p = city(
    tx('deposit', '10'),
    tx('buy', '20', { timestamp: at(2) }),
    tx('deposit', '20', { timestamp: at(1) }),
  )
  const value = makeSnapshotValuer(p, [usd])
  const rates = { USD: 1, HKD: 0.1, CNY: 0.1 }
  expect(value(3, [usd], rates).total).toBe(947)
  expect(() => value(2, [usd], rates)).toThrow('现金')
  expect(() => value(3, [], rates)).toThrow('报价')
  expect(() => value(3, [{ ...usd, currency: 'HKD' }], rates)).toThrow('报价')
  expect(value(3, [{ ...usd, price: 30 }], rates).total).toBe(40)
  for (const size of [-1, 1.5, NaN, 4]) expect(() => value(size, [usd], rates)).toThrow(RangeError)
})

it('excludes cash from individual and top-three weights and computes HHI without rounding weights', () => {
  const assets = ['A', 'B', 'C', 'D'].map((symbol) => ({
    ...usd,
    id: 'EX:stock:' + symbol + ':USD',
    symbol,
  }))
  const history = buildHistory(
    city(
      tx('deposit', '900'),
      ...[10, 20, 30, 40].map((n, i) => tx('set', String(n), { assetId: assets[i].id })),
    ),
    assets,
  )
  expect(concentration(history.at(1))).toEqual({ largest: 0, top3: 0, hhi: 0 })
  expect(concentration(history.at(2))).toEqual({ symbol: 'A', largest: 100, top3: 100, hhi: 10000 })
  expect(concentration(history.at(3))).toEqual({
    symbol: 'B',
    largest: 66.67,
    top3: 100,
    hhi: 5555.56,
  })
  const current = history.at(5)
  expect(concentration(current)).toEqual({ symbol: 'D', largest: 40, top3: 90, hhi: 3000 })
  expect(current.holdings.map((h) => h.quote.symbol)).toEqual(['A', 'B', 'C', 'D'])
})

it('computes only the observed peak-to-trough drawdown even after a recovery', () => {
  const samples = [100, 120, 90, 110, 80, 140].map((value, i) => sample(i, value))
  expect(snapshotMetrics(samples, [])).toEqual({ start: 0, returnPct: 40, drawdownPct: -33.33 })
  expect(snapshotMetrics([sample(1, 10), sample(2, 0)], [])).toEqual({
    start: 0,
    returnPct: -100,
    drawdownPct: -100,
  })
  expect(snapshotMetrics([sample(1, 0), sample(2, 2), sample(3, 3)], [])).toEqual({
    start: 1,
    returnPct: 50,
    drawdownPct: 0,
  })
})

it.each(['deposit', 'withdrawal', 'set'] as const)(
  'restarts at the first recorded snapshot after a %s',
  (type) => {
    const rows = [tx(type, '50', { timestamp: at(3) })]
    const samples = [sample(1, 100), sample(2, 80), sample(4, 130, 1), sample(6, 143, 1)]
    expect(snapshotMetrics(samples.slice(0, -1), rows)).toBeUndefined()
    expect(snapshotMetrics(samples, rows)).toEqual({ start: 2, returnPct: 10, drawdownPct: 0 })
  },
)

it('resets on backdated entries, even if hidden among multiple recent operations', () => {
  const rows = [
    tx('dividend', '2', { timestamp: at(2) }),
    tx('fee', '1', { timestamp: at(4) }),
    tx('sell', '11', { timestamp: at(1) }),
    tx('buy', '10', { timestamp: at(6) }),
  ]
  const samples = [sample(1, 100), sample(3, 102, 1), sample(5, 110, 3), sample(6, 99, 4)]
  expect(snapshotMetrics(samples.slice(0, 2), rows)).toEqual({
    start: 0,
    returnPct: 2,
    drawdownPct: 0,
  })
  expect(snapshotMetrics(samples, rows)).toEqual({ start: 2, returnPct: -10, drawdownPct: -10 })
})

it('respects sub-millisecond boundaries for late cash-neutral entries', () => {
  const instant = (digits: string) => '2026-01-01T00:00:00.' + digits + 'Z'
  const rows = [tx('dividend', '1', { timestamp: instant('0002') })]
  const first = { ...sample(0, 100), at: instant('00015') }
  const next = { ...sample(0, 101, 1), at: instant('0003') }
  expect(snapshotMetrics([first, next], rows)).toEqual({ start: 0, returnPct: 1, drawdownPct: 0 })
  expect(snapshotMetrics([{ ...first, at: instant('0002') }, next], rows)).toBeUndefined()
})

it('declines to measure incomparable or malformed snapshot sequences', () => {
  const first = sample(1, 100)
  const second = sample(2, 110)
  for (const samples of [
    [],
    [first],
    [first, first],
    [second, first],
    [sample(1, 0), second],
    [first, { ...second, at: 'bad' }],
    [first, sample(2, Infinity)],
    [first, sample(2, -1)],
    [first, sample(2, 110, 1)],
    [first, sample(2, 110, 0.5)],
    [first, sample(2, 110, -1)],
  ]) {
    expect(snapshotMetrics(samples, [])).toBeUndefined()
  }
  const rows = [tx('buy', '2', { timestamp: at(3) })]
  expect(snapshotMetrics([first, sample(2, 110, 1)], rows)).toBeUndefined()
  expect(snapshotMetrics([sample(4, 100, 1), sample(5, 110, 0)], rows)).toBeUndefined()
})
