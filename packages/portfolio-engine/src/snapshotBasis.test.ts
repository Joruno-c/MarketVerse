import { expect, it } from 'vitest'
import type { Transaction } from './types'
import { snapshotBasis } from './snapshotBasis'

const stamp = (d: number) => new Date(Date.UTC(2024, 5, d, 15)).toISOString()
const q = {
  id: 'NASDAQ:stock:AAPL:USD',
  currency: 'USD',
  kind: 'stock',
  source: '同源时点',
} as const
const start = {
  at: stamp(1),
  mode: 'market' as const,
  quantity: '10',
  quote: { ...q, price: 100, timestamp: stamp(1) },
}
const end = {
  at: stamp(8),
  mode: 'market' as const,
  quantity: '20',
  quote: { ...q, price: 50, timestamp: stamp(8) },
}
const event = (d: number, id = 'split.' + d): Transaction => ({
  id: 'row.' + d,
  type: 'split',
  assetId: q.id,
  timestamp: stamp(d),
  currency: q.currency,
  price: '1',
  quantity: '1',
  fxRate: '1',
  fee: '0',
  split: { id, mode: 'market', factor: '2', quantityAdjusted: false },
})

it('只调整起点，按生效时间处理本柜台事件，原流水和终点不变', () => {
  const events = [event(6), { ...event(3), assetId: 'NYSE:stock:IBM:USD' }, event(4)]
  const before = structuredClone({ events, start, end })
  expect(snapshotBasis(start, end, events)).toEqual({
    quantity: '40',
    price: '25',
    applied: ['split.4', 'split.6'],
  })
  expect(snapshotBasis(start, end, events)).toEqual({
    quantity: '40',
    price: '25',
    applied: ['split.4', 'split.6'],
  })
  expect({ events, start, end }).toEqual(before)
  expect(snapshotBasis(start, end, [])).toEqual({ quantity: '10', price: '100', applied: [] })
})

it('重复、同日冲突、补录跨起点、缺失数量口径、旧拆股价和不支持的合股均拒绝', () => {
  const tx = event(3)
  for (const rows of [
    [tx, tx],
    [tx, event(4, tx.split!.id)],
    [tx, { ...event(4), timestamp: stamp(3) }],
    [event(1)],
    [event(9)],
    [{ ...tx, split: { ...tx.split!, factor: '0.5' } }],
    [{ ...tx, split: { ...tx.split!, quantityAdjusted: true } }],
    [{ ...tx, split: { ...tx.split!, mode: 'demo' as const } }],
    [{ ...tx, currency: 'HKD' as const }],
  ])
    expect(() => snapshotBasis(start, end, rows)).toThrow()
  for (const timestamp of [stamp(2), stamp(3)]) {
    expect(() =>
      snapshotBasis(
        start,
        { ...end, quote: { ...end.quote, source: 'EODHD · 交易日收盘', timestamp } },
        [tx],
      ),
    ).toThrow()
  }
  expect(() =>
    snapshotBasis({ ...start, quote: { ...start.quote, timestamp: stamp(3) } }, end, [tx]),
  ).toThrow()
})
