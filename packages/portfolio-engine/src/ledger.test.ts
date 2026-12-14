import { expect, it } from 'vitest'
import type { Quote } from '@marketverse/shared'
import {
  buildingLevel,
  defaultThresholds,
  summarize,
  type Operation,
  type Transaction,
} from './index'

const usd: Quote = {
  id: 'EX:stock:ONE:USD',
  symbol: 'ONE',
  exchange: 'EX',
  kind: 'stock',
  currency: 'USD',
  market: 'US',
  name: '示例',
  sector: '工业',
  price: 20,
  change: 0,
  marketCap: 1,
  volume: 1,
  turnover: 1,
  rvol: 1,
  timestamp: '2026-01-01T00:00:00Z',
  source: 'test',
  mode: 'demo',
}
const hkd: Quote = { ...usd, id: 'HK:stock:TWO:HKD', market: 'HK', currency: 'HKD', price: 18 }
const fx = { USD: 1, HKD: 0.12, CNY: 0.2 }
let nextId = 0
function tx(type: Operation, price: string, fields: Partial<Transaction> = {}): Transaction {
  return {
    id: String(nextId++),
    type,
    price,
    currency: 'USD',
    quantity: '1',
    fee: '0',
    fxRate: '1',
    timestamp: '2026-01-01T00:00:00Z',
    assetId: ['sell', 'buy', 'set'].includes(type) ? usd.id : undefined,
    ...fields,
  }
}
function replay(transactions: Transaction[], quotes = [usd, hkd], rates = fx) {
  return summarize(
    {
      id: 'one',
      name: '测试',
      manual: false,
      layout: {},
      thresholds: defaultThresholds,
      transactions,
    },
    quotes,
    rates,
  )
}

it('previews market shocks without changing contributions, cash or source quotes', () => {
  const p = {
    id: 'p',
    name: '压力测试',
    manual: false,
    layout: {},
    thresholds: defaultThresholds,
    transactions: [tx('deposit', '100'), tx('buy', '20')],
  }
  const base = summarize(p, [usd], fx)
  expect(summarize(p, [usd], fx, -50)).toMatchObject({
    cash: 80,
    contributions: 100,
    total: 90,
    profit: -10,
  })
  expect(summarize(p, [usd], fx, 25)).toMatchObject({ cash: 80, total: 105, profit: 5 })
  expect(summarize(p, [usd], fx)).toEqual(base)
  expect(() => summarize(p, [usd], fx, 51)).toThrow()
})

it('keeps deposits and withdrawals out of investment gains, including foreign cash flows', () => {
  expect(replay([])).toMatchObject({ holdings: [], total: 0, profit: 0 })
  const cny = { currency: 'CNY', fxRate: '0.2' } as const
  expect(
    replay([
      tx('deposit', '100', cny),
      tx('withdrawal', '50', cny),
      tx('dividend', '5', cny),
      tx('fee', '10', cny),
    ]),
  ).toMatchObject({
    cash: 9,
    total: 9,
    contributions: 20,
    withdrawals: 10,
    fees: 2,
    dividends: 1,
    fx: 0,
    profit: -1,
  })
})

it('uses weighted average cost for partial sells and books each fee once', () => {
  const result = replay([
    tx('deposit', '1000'),
    tx('buy', '10', { quantity: '3', fee: '0.40' }),
    tx('buy', '15', { quantity: '2', fee: '0.60' }),
    tx('sell', '16', { quantity: '2', fee: '0.50' }),
    tx('dividend', '5'),
    tx('fee', '3'),
    tx('withdrawal', '250'),
  ])
  expect(result).toMatchObject({
    cash: 722.5,
    total: 782.5,
    contributions: 1000,
    withdrawals: 250,
    realized: 8,
    unrealized: 24,
    fx: 0,
    fees: 4.5,
    dividends: 5,
    profit: 32.5,
    holdings: [{ quantity: '3', avgPrice: '12', avgFx: '1', cost: 36, value: 60 }],
  })
})

it('splits price and currency gains consistently at sale and valuation rates', () => {
  const symbol = { currency: 'HKD', assetId: hkd.id } as const
  const orders = [
    tx('deposit', '200', { currency: 'HKD', fxRate: '0.10' }),
    tx('set', '10', { ...symbol, quantity: '2', fxRate: '0.1' }),
    tx('buy', '20', { ...symbol, fxRate: '0.2', fee: '0.1' }),
    tx('sell', '25', { ...symbol, fxRate: '0.18', fee: '0.5' }),
  ]
  expect(replay(orders)).toMatchObject({
    cash: 20.39,
    total: 24.71,
    contributions: 22,
    profit: 2.71,
    realized: 2.1,
    unrealized: 1.12,
    fx: -0.4,
    fees: 0.11,
    holdings: [
      {
        quantity: '2',
        avgPrice: '13.333333333333',
        avgFx: '0.15',
        cost: 4,
        value: 4.32,
        unrealized: 1.12,
        fx: -0.8,
      },
    ],
  })
  orders.push(tx('sell', '18', { ...symbol, quantity: '2', fxRate: '0.12' }))
  expect(replay(orders)).toMatchObject({
    holdings: [],
    cash: 24.71,
    total: 24.71,
    realized: 3.22,
    unrealized: 0,
    fx: -0.4,
    profit: 2.71,
  })
})

it('treats a position edit as the net change of contributed cost, without manufacturing a sale', () => {
  const rows = [
    tx('set', '10', { quantity: '5' }),
    tx('set', '20', { quantity: '3' }),
    tx('sell', '22'),
    tx('set', '15'),
  ]
  expect(replay(rows)).toMatchObject({
    cash: 22,
    contributions: 60,
    withdrawals: 25,
    realized: 2,
    unrealized: 5,
    profit: 7,
  })
  rows.push(tx('set', '15', { quantity: '0' }))
  expect(replay(rows)).toMatchObject({
    holdings: [],
    cash: 22,
    contributions: 60,
    withdrawals: 40,
    realized: 2,
    unrealized: 0,
    profit: 2,
  })
})

it('keeps sub-cent inputs exact, displays half cents away from zero and never rounds away a deficit', () => {
  expect(replay([tx('deposit', '0.3'), tx('buy', '0.1', { quantity: '3' })]).cash).toBe(0)
  expect(replay([tx('deposit', '0.005')]).total).toBe(0.01)
  expect(replay([tx('set', '20.005')]).profit).toBe(-0.01)
  expect(() =>
    replay([tx('deposit', '0.299999999999'), tx('buy', '0.1', { quantity: '3' })]),
  ).toThrow(/现金/)
  const tiny = { ...usd, price: 0.00000082, kind: 'crypto' } as const
  expect(replay([tx('set', '0.00000071', { quantity: '1000000' })], [tiny])).toMatchObject({
    total: 0.82,
    profit: 0.11,
    holdings: [{ avgPrice: '0.00000071' }],
  })
  const fraction = '0.000000000001'
  expect(replay([tx('set', fraction, { quantity: fraction })]).holdings[0]).toMatchObject({
    quantity: fraction,
    avgPrice: fraction,
  })
})

it('orders by absolute timestamps with stable ties and leaves the source journal untouched', () => {
  const buy = tx('buy', '10', { timestamp: '2026-01-01T00:00:00Z' })
  const deposit = tx('deposit', '10', { timestamp: '2026-01-01T07:59:00+08:00' })
  const sell = tx('sell', '12', { timestamp: '2026-01-01T08:00:00+08:00' })
  const input = [buy, sell, deposit]
  expect(replay(input)).toMatchObject({ cash: 12, profit: 2, holdings: [] })
  expect(input).toEqual([buy, sell, deposit])
  expect(() => replay([sell, deposit, buy])).toThrow(/持仓不足/)
  expect(
    replay([
      { ...buy, timestamp: '2026-01-01T00:00:00.0009Z' },
      { ...deposit, timestamp: '2026-01-01T00:00:00.00015Z' },
    ]).cash,
  ).toBe(0)
})

it('rejects unsupported, malformed and unfunded events', () => {
  const deposit = tx('deposit', '50')
  const bad = [
    deposit,
    tx('buy', '51'),
    tx('buy', '50', { fee: '0.01' }),
    tx('sell', '1'),
    tx('withdrawal', '51'),
    tx('fee', '51'),
    tx('buy', '1', { quantity: '0' }),
    tx('set', '1', { fee: '1' }),
    tx('fee', '2', { fee: '3' }),
    tx('buy', '1', { assetId: 'unknown' }),
    tx('buy', '1', { fee: '-1' }),
    tx('buy', '1', { assetId: hkd.id }),
    tx('deposit', '10', { assetId: usd.id }),
    tx('dividend', '1', { quantity: '2' }),
    tx('buy', '1', { fxRate: '1.01' }),
    tx('deposit', '1', { currency: 'HKD', fxRate: '0' }),
    tx('deposit', '1', { timestamp: '2026-02-30T12:00:00Z' }),
    tx('deposit', '1', { timestamp: '2026-02-26' }),
    tx('deposit', '1', { currency: 'EUR' as Transaction['currency'] }),
    tx('loan' as Operation, '500'),
    ...['1e2', 'NaN', 'Infinity', '0', '-10', '0.0000000000001'].map((value) =>
      tx('deposit', value),
    ),
  ]
  for (const row of bad) expect(() => replay([deposit, row])).toThrow()
  expect(() => replay([tx('set', '3')], [{ ...usd, price: NaN }])).toThrow(/报价/)
  expect(() => replay([tx('set', '3')], [usd], { ...fx, USD: 0 })).toThrow(/汇率/)
})

it('uses inclusive value thresholds and validates seven ordered levels', () => {
  expect(buildingLevel(999.99)).toBe(1)
  expect(buildingLevel(1_000)).toBe(2)
  expect(buildingLevel(500_000)).toBe(8)
  expect(buildingLevel(5, [1, 2, 3, 4, 5, 6, 7])).toBe(6)
  expect(() => buildingLevel(3, [1, 2, 2, 3, 4, 5, 6])).toThrow()
})
