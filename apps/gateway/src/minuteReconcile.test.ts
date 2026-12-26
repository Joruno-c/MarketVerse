import { expect, it } from 'vitest'
import type { RealRow } from '@marketverse/shared'
import { MinuteReconcile } from './minuteReconcile'

const id = 'NASDAQ:stock:NVDA:USD'
const start = Date.parse('2026-12-14T15:00:00Z')
function row(volume: number): RealRow {
  return {
    id,
    price: 4,
    source: 'Finnhub',
    mode: 'live',
    timestamp: new Date(start).toISOString(),
    minutes: {
      id,
      market: 'US',
      unit: 'shares',
      coverage: 'test',
      basis: 'raw',
      source: 'Finnhub',
      history: [],
      current: { start, volume },
    },
  }
}
it('逐笔独立重算，按稳定指纹去重，同毫秒不同成交和有效迟到保留，宽限期不能提前', () => {
  const r = new MinuteReconcile('US', 'Finnhub')
  const e = {
    kind: 'trade',
    id,
    receivedAtMs: start + 400,
    time: start + 100,
    price: 4,
    volume: 20,
    latest: true,
    fingerprint: 'a',
  } as const
  r.observe({ kind: 'request', id, receivedAtMs: start - 6000 })
  expect(r.observe(e)).toBe('accepted')
  expect(r.observe(e)).toBe('duplicate')
  r.observe({ ...e, fingerprint: 'b', volume: 10 })
  expect(r.compare(row(30), start + 61999)).toBe('missing')
  expect(r.compare(row(30), start + 62000)).toBe('match')
  r.observe({
    ...e,
    receivedAtMs: start + 64000,
    time: start + 50,
    latest: false,
    fingerprint: 'c',
    volume: 4,
  })
  expect(r.compare(row(30), start + 64000)).toBe('mismatch')
  expect(r.compare(row(34), start + 64000)).toBe('match')
  for (const key of ['id', 'source', 'unit', 'market'] as const) {
    const wrong = row(34)
    Object.assign(wrong.minutes!, { [key]: 'wrong' })
    expect(r.compare(wrong, start + 64000)).not.toBe('match')
  }
  r.observe({ ...e, volume: NaN, fingerprint: 'bad' })
  expect(r.compare(row(34), start + 64000)).not.toBe('match')
})
it('订阅之前的部分分钟、断线与更正不得当作完整验证', () => {
  const r = new MinuteReconcile('US', 'Finnhub')
  const e = {
    kind: 'trade',
    id,
    receivedAtMs: start + 100,
    time: start + 100,
    price: 4,
    volume: 20,
    latest: true,
    fingerprint: 'a',
  } as const
  for (const begin of [start + 1, start - 4000, start - 10000]) {
    r.observe({ kind: 'request', id, receivedAtMs: begin })
    r.observe(e)
    expect(r.compare(row(20), start + 62000)).toBe(begin === start - 10000 ? 'match' : 'missing')
  }
  r.observe({ kind: 'correction', id, time: e.time, receivedAtMs: start + 62000 })
  expect(r.compare(row(20), start + 62000)).not.toBe('match')
  r.observe({ kind: 'disconnect', id, receivedAtMs: start + 62100 })
  expect(r.compare(row(20), start + 63000)).toBe('missing')
})
it('Kraken 仅独立核对订阅后的累计 OHLC，基础币跨 UTC 日分桶', () => {
  const t = Date.parse('2026-12-14T23:59:00Z')
  const source = 'Kraken'
  const q = 'KRAKEN:crypto:BTC:USD'
  const r = new MinuteReconcile('CRYPTO', source)
  const event = { kind: 'ohlc', id: q, time: t, receivedAtMs: t + 4000, volume: 3.5 } as const
  r.observe({ kind: 'request', id: q, receivedAtMs: t - 1 })
  r.observe(event)
  r.observe(event)
  r.observe({ ...event, volume: 2.5, receivedAtMs: t + 58000 })
  r.observe({ ...event, time: t + 60000, receivedAtMs: t + 61000, volume: 1 })
  const a = row(2.5)
  a.id = q
  a.source = source
  Object.assign(a.minutes!, {
    market: 'CRYPTO',
    source,
    unit: 'base',
    id: q,
    current: { start: t, volume: 2.5 },
  })
  expect(r.compare(a, t + 62000)).toBe('match')
  a.minutes!.current = { start: t + 60000, volume: 1 }
  expect(r.compare(a, t + 122000)).toBe('match')
})
