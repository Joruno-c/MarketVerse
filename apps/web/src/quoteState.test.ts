import { describe, expect, test } from 'vitest'
import { hkPilotIds } from '@marketverse/market-engine'
import type { FxSnapshot, RealRow } from '@marketverse/shared'
import {
  expireMarket,
  failureMessage,
  gatewayFailure,
  readFx,
  readMarket,
  updateMarket,
} from './quoteState'

const now = Date.parse('2026-12-11T15:00:00Z')
const apple: RealRow = {
  id: 'NASDAQ:stock:AAPL:USD',
  source: 'EODHD · 公开样本',
  mode: 'delayed',
  price: 202,
  timestamp: '2026-12-11T14:45:00Z',
}
const amazon = { ...apple, id: 'NASDAQ:stock:AMZN:USD', price: 220 }
const live = { ...apple, mode: 'live' as const, source: 'Finnhub' }
const slots = [apple.id, amazon.id]
const both = readMarket('US', { rows: [apple, amazon], slots, expires: now + 1000 }, now)
const fx: FxSnapshot = {
  source: 'ECB',
  asOf: '2026-12-11',
  rates: { USD: 1, CNY: 0.14, HKD: 0.13 },
}

describe('精选行情快照', () => {
  test('读取同一缓存不延长有效时间，刷新过程中到期即退出估值', () => {
    const second = readMarket(
      'US',
      { rows: [apple, amazon], slots, expires: now + 1000 },
      now + 900,
    )
    expect(second.expires).toBe(both.expires)
    expect(second.localExpiry).toBe(false)
    expect(readMarket('US', { rows: [apple] }, now)).toMatchObject({
      expires: now + 900_000,
      localExpiry: true,
    })
    expect(expireMarket(second, now + 999)).toBe(second)
    const expired = expireMarket({ ...second, pending: true }, now + 1000)
    expect(expired).toMatchObject({
      issue: 'expired',
      connection: 'Offline',
      rows: [],
      pending: true,
      expected: 2,
      slots,
    })
    expect(expired?.frozen).toEqual(second.rows)
    expect(expireMarket(expired, now + 2000)).toBe(expired)
    expect(() => readMarket('US', { rows: [apple], expires: now }, now)).toThrow('expired')
    expect(() => readMarket('US', { rows: [apple], expires: NaN }, now)).toThrow('invalid')
    expect(readMarket('US', { rows: [live], expires: now }, now).expires).toBeUndefined()
  })

  test('缺报时只保留旧楼，恢复、切换来源及缩小请求范围时清除旧快照', () => {
    const one = updateMarket(both, readMarket('US', { rows: [apple], slots }, now), now)
    expect(one.rows.map((q) => q.id)).toEqual([apple.id])
    expect(one.frozen?.map((q) => q.id)).toEqual([amazon.id])
    const gone = updateMarket(one, { rows: [], stream: false, connection: 'Offline' }, now)
    expect(gone.rows).toEqual([])
    expect(gone.frozen).toHaveLength(2)
    expect(updateMarket(gone, both, now).frozen).toBeUndefined()
    for (const result of [
      { rows: [apple], slots: [apple.id] },
      { rows: [{ ...apple, source: 'EODHD · 延迟' }], slots },
      { rows: [live] },
    ]) {
      const changed = updateMarket(gone, readMarket('US', result, now), now)
      expect(changed.frozen).toBeUndefined()
      expect(changed.slots).toEqual(result.slots)
    }
    expect(updateMarket(gone, { rows: [], stream: true }, now).frozen).toBeUndefined()
  })

  test('拒绝跨市场、重复、混源和错误覆盖数量，未提供范围时不猜测', () => {
    for (const data of [
      { rows: [] },
      { rows: [apple, apple] },
      { rows: [apple, { ...live, id: amazon.id }] },
      { rows: [apple, { ...amazon, source: 'EODHD · 延迟' }] },
      { rows: [apple], expected: 0 },
      { rows: [apple], expected: 9999 },
      { rows: [apple], slots: [apple.id, apple.id] },
      { rows: [apple], slots: [amazon.id] },
      { rows: [apple], slots: [apple.id, 'HKEX:stock:0700.HK:HKD'] },
      { rows: [apple], slots, expected: 1 },
    ])
      expect(() => readMarket('US', data, now)).toThrow('invalid')
    expect(() => readMarket('HK', { rows: [apple] }, now)).toThrow('invalid')
    expect(readMarket('US', { rows: [apple] }, now).expected).toBeUndefined()
  })

  test('只在网关明确指定来源时提示相应美股授权，忽略原始错误文本', () => {
    const data = { code: 'unconfigured', error: '不应直接展示给用户的响应' }
    const unknown = failureMessage('US', gatewayFailure(data))
    expect(unknown).not.toMatch(/不应|FINNHUB|EODHD/)
    expect(failureMessage('US', gatewayFailure({ ...data, stream: true }))).toContain(
      'FINNHUB_API_KEY',
    )
    expect(failureMessage('US', gatewayFailure({ ...data, stream: false }))).toContain(
      'EODHD_API_TOKEN',
    )
    expect(failureMessage('HK', gatewayFailure(data))).toContain('TUSHARE_TOKEN')
    expect(failureMessage('CN', gatewayFailure(data))).toContain('EODHD_API_TOKEN')
    expect(gatewayFailure({ retryAfterMs: -1 }).delay).toBeUndefined()
    expect(gatewayFailure({ retryAfterMs: 2 ** 32 }).delay).toBe(2_147_483_647)
  })

  test('港股旧网关只接受日终报价，延迟源需要显式匹配的来源标签', () => {
    const delayed = { ...apple, id: 'HKEX:stock:0700.HK:HKD', source: 'EODHD · 延迟' }
    const daily = { ...delayed, source: 'Tushare · 港股日终', timestamp: '2026-12-11T00:00:00Z' }
    const old = readMarket('HK', { rows: [daily] }, now)
    expect(old.hkVendor).toBe('tushare')
    expect(() => readMarket('HK', { rows: [delayed] }, now)).toThrow('invalid')
    expect(() => readMarket('HK', { rows: [daily], hkVendor: 'eodhd' }, now)).toThrow('invalid')
    expect(() => readMarket('HK', { rows: [delayed], hkVendor: 'other' }, now)).toThrow('invalid')
    const error = gatewayFailure({ hkVendor: 'eodhd', code: 'unconfigured' })
    expect(failureMessage('HK', error)).toContain('EODHD_API_TOKEN')
    const missing = updateMarket(old, { rows: [], hkVendor: error.hkVendor }, now)
    expect(missing.frozen).toBeUndefined()
  })

  test('拒绝失效或方向错误的外汇参考价', () => {
    expect(readFx(fx, now)).toEqual(fx)
    for (const data of [
      { ...fx, rates: { ...fx.rates, CNY: 0 } },
      { ...fx, rates: { ...fx.rates, USD: 0.13 } },
      { ...fx, rates: { ...fx.rates, HKD: NaN } },
      { ...fx, rates: { ...fx.rates, HKD: Number.MIN_VALUE } },
      { ...fx, asOf: '2026-12-12' },
      { ...fx, asOf: '2026-02-30' },
      { ...fx, source: '' },
    ])
      expect(() => readFx(data, now)).toThrow('invalid')
  })
})
test('缓存重放不续期，乱序不覆盖，断线后旧价不能恢复估值', () => {
  const repeat = readMarket('US', { rows: [apple, amazon], slots }, now + 500)
  expect(updateMarket(both, repeat, now + 500).expires).toBe(both.expires)
  const older = readMarket(
    'US',
    { rows: [{ ...apple, price: 333, timestamp: '2026-12-11T14:44:00Z' }] },
    now + 300,
  )
  expect(updateMarket(both, older, now + 300).rows.some((q) => q.price === 333)).toBe(false)
  const offline = updateMarket(both, { rows: [], issue: 'offline' }, now + 400)
  expect(updateMarket(offline, older, now + 500).rows).toEqual([])
  expect(
    updateMarket(
      offline,
      readMarket('US', { rows: [{ ...apple, timestamp: '2026-12-11T14:46:00Z' }] }, now),
      now + 510,
    ).rows,
  ).toHaveLength(1)
})
test('过期缓存即使在断线后重放，也不能自行产生新的有效期', () => {
  const expired = expireMarket(both, now + 1000)
  const stale = readMarket('US', { rows: [apple, amazon], slots }, now + 2000)
  expect(updateMarket(expired, stale, now + 2000).rows).toEqual([])
})
test('仅接受与直播报价一一匹配的本次收件信息，损坏时不影响可用报价', () => {
  const update = {
    id: live.id,
    price: live.price,
    source: live.source,
    timestamp: live.timestamp,
    seq: 2,
    generation: 1,
    receivedAtMs: now,
  }
  const read = (updates: unknown[]) =>
    readMarket(
      'US',
      {
        rows: [live],
        diagnostics: {
          session: '9c18792e-3fd7-41b1-a1f9-12cb00ef002f',
          startedAtMs: now - 5000,
          updates,
        },
      },
      now,
    )
  expect(read([update]).diagnostics?.updates).toEqual([update])
  for (const change of [
    { price: 0 },
    { source: 'Kraken' },
    { id: amazon.id },
    { timestamp: 'bad' },
    { seq: 0 },
    { seq: 1.5 },
    { generation: -1 },
    { receivedAtMs: Infinity },
  ]) {
    const result = read([{ ...update, ...change }])
    expect(result.rows[0].price).toBe(live.price)
    expect(result.diagnostics).toBeUndefined()
  }
  expect(read([update, update]).diagnostics).toBeUndefined()
})
test('仅白名单港元数据、实时标签和来源完全一致时启用推送，缺价不切回延迟报价', () => {
  const timestamp = '2026-12-14T02:15:00Z'
  const at = Date.parse(timestamp)
  const row: RealRow = {
    id: 'HKEX:stock:0700.HK:HKD',
    source: 'HK · 授权成交',
    mode: 'live',
    timestamp,
    price: 520,
  }
  const packet = { rows: [row], stream: true, hkVendor: 'live', expected: 5 }
  const futu = { ...packet, hkProvider: 'futu', slots: [...hkPilotIds] }
  expect(readMarket('HK', futu, at)).toMatchObject({ hkProvider: 'futu', rows: [{ price: 520 }] })
  for (const invalid of [
    { ...futu, hkProvider: 'unknown' },
    { ...futu, slots: [row.id], expected: 1 },
    { ...futu, rows: [{ ...row, minutes: {} }] },
    { ...futu, rows: [{ ...row, recent: {} }] },
  ])
    expect(() => readMarket('HK', invalid as typeof futu, at)).toThrow()
  const error = gatewayFailure({ ...futu, code: 'unconfigured' })
  expect(failureMessage('HK', error)).toContain('富途 OpenD')
  const market = readMarket('HK', packet, at)
  expect(market).toMatchObject({
    stream: true,
    hkVendor: 'live',
    rows: [{ price: 520, currency: 'HKD' }],
  })
  expect(market.expires).toBeUndefined()
  for (const inconsistent of [
    { hkVendor: undefined },
    { hkVendor: 'eodhd' },
    { stream: false },
    { stream: undefined },
    { rows: [{ ...row, mode: 'delayed' as const }] },
    { rows: [{ ...row, source: 'Finnhub' }] },
    { rows: [{ ...row, currency: 'CNY' }] },
    { rows: [{ ...row, market: 'US' }] },
    { rows: [{ ...row, id: 'HKEX:stock:0941.HK:HKD' }] },
    { rows: [{ ...row, timestamp: '2026-12-14T04:14:00Z' }] },
    { rows: [row, { ...row, id: 'HKEX:stock:9988.HK:HKD', kind: 'etf' }] },
    { slots: ['HKEX:stock:0941.HK:HKD', row.id], expected: 2 },
  ])
    expect(() => readMarket('HK', { ...packet, ...inconsistent }, at)).toThrow('invalid')
  expect(() => readMarket('US', { ...packet, rows: [{ ...row, id: apple.id }] }, at)).toThrow(
    'invalid',
  )
  const fail = gatewayFailure({ code: 'unconfigured', hkVendor: 'live', stream: true })
  expect(failureMessage('HK', fail)).toContain('港股推送')
  expect(failureMessage('HK', fail)).not.toContain('TUSHARE')
  const off = updateMarket(
    market,
    { rows: [], stream: true, hkVendor: 'live', connection: 'Reconnecting' },
    at,
  )
  expect(off.rows).toEqual([])
  expect(off.frozen).toHaveLength(1)
  const delayed = readMarket(
    'HK',
    { rows: [{ ...row, mode: 'delayed', source: 'Tushare · 港股日终' }] },
    at,
  )
  const switched = updateMarket(off, delayed, at)
  expect(switched.frozen).toBeUndefined()
  expect(switched.diagnostics).toBeUndefined()
  expect(switched.rows[0].minutes).toBeUndefined()
})
test('明确的港股空快照清空现价和冻结楼高，省略单一柜台也拒绝同刻或更旧的报价反弹', () => {
  const timestamp = '2026-12-14T02:15:00Z'
  const at = Date.parse(timestamp)
  const row: RealRow = {
    id: 'HKEX:stock:0700.HK:HKD',
    source: 'HK · 授权成交',
    mode: 'live',
    timestamp,
    price: 520,
  }
  const other = { ...row, id: 'HKEX:stock:9988.HK:HKD', price: 109 }
  const metadata = { stream: true, hkVendor: 'live', expected: 2, slots: [row.id, other.id] }
  const snapshot = (...rows: RealRow[]) => readMarket('HK', { ...metadata, rows }, at + 2000)
  const initial = snapshot(row, other)
  const missing = updateMarket(initial, snapshot(other), at)
  expect(missing.rows.map((q) => q.id)).toEqual([other.id])
  expect(missing.frozen).toBeUndefined()
  expect(missing.withdrawn?.get(row.id)).toBe(at)
  const offline = updateMarket(
    missing,
    { rows: [], hkVendor: 'live', stream: true, connection: 'Reconnecting' },
    at,
  )
  expect(offline.frozen?.map((q) => q.id)).toEqual([other.id])
  const empty = updateMarket(offline, snapshot(), at)
  expect(empty).toMatchObject({ ...metadata, connection: 'Connected', rows: [] })
  expect(empty.frozen).toBeUndefined()
  expect(empty.withdrawn?.size).toBe(2)
  const stale = updateMarket(
    empty,
    snapshot(row, { ...other, timestamp: '2026-12-14T02:14:59Z' }),
    at,
  )
  expect(stale.rows).toEqual([])
  expect(stale.frozen).toBeUndefined()
  const fresh = updateMarket(
    stale,
    snapshot({ ...row, timestamp: '2026-12-14T02:15:01Z', price: 525 }),
    at + 1000,
  )
  expect(fresh.rows.map((q) => q.price)).toEqual([525])
  expect(fresh.withdrawn?.has(row.id)).toBe(false)
  expect(fresh.withdrawn?.get(other.id)).toBe(at)
  expect(() =>
    readMarket('HK', { ...metadata, rows: [row] }, Date.parse('2026-12-14T05:02:00Z')),
  ).toThrow('invalid')
  expect(() => readMarket('HK', { ...metadata, rows: [], stream: false }, at)).toThrow('invalid')
  expect(() => readMarket('US', { rows: [], stream: true }, at)).toThrow('invalid')
  expect(() => readMarket('HK', { rows: [], stream: false }, at)).toThrow('invalid')
})
