import { describe, expect, test } from 'vitest'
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
