import { expect, it } from 'vitest'
import { FeedDiagnostics } from './feedDiagnostics'
import type { RealRow } from '@marketverse/shared'

const now = Date.parse('2026-12-14T15:22:18Z')
const ids = ['A', 'B', 'C', 'D', 'E'].map((s) => 'NASDAQ:stock:' + s + ':USD')
const rows: RealRow[] = ids.map((id) => ({
  id,
  price: 110,
  source: 'Finnhub',
  mode: 'live',
  timestamp: new Date(now).toISOString(),
}))

it('观察窗口按挂牌去重，重连、初始快照和重放独立计数，序号只跟随已采用的价格', () => {
  const d = new FeedDiagnostics('US', 'Finnhub', true, now - 1000)
  const send = d.observe
  for (const [i, id] of ids.entries()) {
    send({ kind: 'request', id, receivedAtMs: now - 1000 })
    send({ kind: 'snapshot', id, receivedAtMs: now - 900 })
    if (i < 4) send({ kind: 'confirm', id, receivedAtMs: now - 800 })
    if (i < 3) {
      const trade = {
        kind: 'trade',
        id,
        receivedAtMs: now,
        time: now,
        price: 110,
        volume: 10,
        fingerprint: 'test-only',
        latest: true,
      } as const
      send(trade)
      send(trade)
    }
  }
  const a = d.payload(rows)
  expect(a.summary).toMatchObject({
    requested: 5,
    confirmed: 4,
    active: 3,
    confirmationRate: 0.8,
    tradeCoverage: 0.6,
    trades: 3,
    duplicates: 3,
    snapshots: 5,
    snapshotOnly: 2,
  })
  expect(a.updates).toHaveLength(3)
  expect(a.updates[0]).toMatchObject({ id: ids[0], seq: 1, generation: 1, receivedAtMs: now })
  expect(d.payload(rows)).toEqual(a)
  expect(d.payload(rows.map((row) => ({ ...row, price: 100 }))).updates).toEqual([])
  expect(d.payload(rows.map((row) => ({ ...row, source: 'other' }))).updates).toEqual([])
  expect(JSON.stringify(a)).not.toContain('test-only')
  send({ kind: 'disconnect', id: ids[0], receivedAtMs: now + 1 })
  send({ kind: 'request', id: ids[0], receivedAtMs: now + 2 })
  const b = d.payload(rows)
  expect(b.summary).toMatchObject({ requested: 5, active: 3, disconnects: 1 })
  expect(b.updates.map((u) => u.id)).not.toContain(ids[0])
})

it('分母为零、来源无确认、缺权限、未知和无成交不相混', () => {
  const d = new FeedDiagnostics('US', 'Finnhub', false, now)
  expect(d.payload([]).summary).toMatchObject({ confirmationRate: null, tradeCoverage: null })
  for (const id of ids) d.observe({ kind: 'request', id, receivedAtMs: now })
  d.observe({ kind: 'denied', id: ids[0], receivedAtMs: now })
  d.observe({ kind: 'snapshot', id: ids[1], receivedAtMs: now })
  d.observe({ kind: 'confirm', id: ids[2], receivedAtMs: now })
  expect(d.payload([]).summary).toMatchObject({
    confirmationRate: null,
    tradeCoverage: 0,
    noPermission: 1,
    snapshotOnly: 1,
    noTrades: 1,
    unknown: 2,
  })
})

it('拒绝畸形、旧会话和非交易时段的报文；按新鲜标记分配序号', () => {
  const d = new FeedDiagnostics('US', 'Finnhub', false, now - 500)
  const id = ids[0]
  const emit = d.observe
  emit({ kind: 'request', id, receivedAtMs: now - 500 })
  const trade = {
    kind: 'trade',
    id,
    receivedAtMs: now,
    time: now,
    price: 110,
    volume: 1,
    latest: true,
    fingerprint: '1',
  } as const
  emit({ ...trade, time: now - 600 })
  emit({ ...trade, time: now - 300, volume: -1 })
  emit({ ...trade, time: now - 100, fingerprint: '2' })
  emit({ ...trade, time: now - 50, fingerprint: '3' })
  emit(trade)
  expect(d.payload(rows).updates[0]).toMatchObject({ seq: 3, price: 110 })
  emit({ kind: 'disconnect', id, receivedAtMs: now + 1 })
  emit({ ...trade, time: now + 2, receivedAtMs: now + 2 })
  expect(d.payload(rows).updates).toEqual([])
})
