import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { HkTransport } from '@marketverse/market-engine/server'
import { createHkProvider } from './hkProvider'
import { config, Feeds, gatewayOptions } from './feeds'
import { verifyFeeds } from './acceptance'
import { createFutuTransport } from './futu'

vi.mock('./futu', () => ({ createFutuTransport: vi.fn() }))
const open = Date.parse('2026-12-14T02:10:00Z')
const options = gatewayOptions((key) =>
  ['MARKETVERSE_HK_LIVE', 'MARKETVERSE_HK_OPEND'].includes(key) ? 'true' : '',
)
const close = vi.fn()
const connect = vi.fn<HkTransport>((receive) => ({
  subscribe(symbols) {
    for (const symbol of symbols) {
      const id = { symbol, market: 'HK', kind: 'stock', currency: 'HKD' }
      receive({ ...id, type: 'subscribed', complete: false })
      receive({
        ...id,
        type: 'trade',
        time: Date.now(),
        price: 70,
        tradeId: 'print',
        size: 5,
        unit: 'shares',
      })
    }
  },
  unsubscribe: vi.fn(),
  close,
}))

beforeEach(() => {
  vi.useFakeTimers().setSystemTime(open)
  vi.mocked(createFutuTransport).mockReturnValue(connect)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.clearAllMocks()
})

test('默认、旧密钥、延迟源冲突和测试环境都不能接入本机 OpenD', async () => {
  vi.stubEnv('MARKETVERSE_TEST', '1')
  vi.stubEnv('MARKETVERSE_HK_LIVE', 'true')
  vi.stubEnv('MARKETVERSE_HK_OPEND', 'true')
  for (const keys of [
    config(),
    {},
    { ...options, hkLiveEnabled: false },
    { ...options, hkOpenD: false },
    { ...options, hkLiveKey: 'conflicting-key' },
    { ...options, hkVendor: 'eodhd' as const },
  ])
    expect(createHkProvider(keys)).toBeUndefined()
  const feed = new Feeds({ ...options, hkVendor: 'eodhd' })
  await expect(feed.snapshot('HK')).rejects.toMatchObject({ code: 'unconfigured' })
  feed.close()
  expect(createFutuTransport).not.toHaveBeenCalled()
  expect(connect).not.toHaveBeenCalled()
})

test('仅在交易时段首次读取时连接，午休清空收盘前报价，下午重新订阅', async () => {
  expect(createHkProvider(options)).toMatchObject({ complete: false, quota: 5 })
  const request = vi.fn()
  const feed = new Feeds(options, request)
  try {
    expect(feed.hkMetadata()).toMatchObject({ hkProvider: 'futu', hkVendor: 'live', expected: 5 })
    expect(connect).not.toHaveBeenCalled()
    const data = await feed.snapshot('HK')
    expect(data).toMatchObject({
      hkProvider: 'futu',
      rows: Array(5).fill({ price: 70, mode: 'live' }),
    })
    expect(JSON.stringify(data)).not.toMatch(/minutes|recent|VWAP/)
    vi.setSystemTime(Date.parse('2026-12-14T04:01:00Z'))
    expect(await feed.snapshot('HK')).toMatchObject({ hkProvider: 'futu', rows: [] })
    expect(close).toHaveBeenCalledOnce()
    vi.setSystemTime(Date.parse('2026-12-14T05:01:00Z'))
    expect(await feed.snapshot('HK')).toMatchObject({ rows: Array(5).fill({ price: 70 }) })
    expect(connect).toHaveBeenCalledTimes(2)
    expect(request).not.toHaveBeenCalled()
  } finally {
    feed.close()
  }
})

test('短检不要求虚构的密钥，不在休市、开关冲突时发起连接', async () => {
  const check = async (keys = options) =>
    (await verifyFeeds(keys, undefined, undefined, 'hk-live'))[0]
  expect((await check({ ...options, hkLiveKey: 'old-key' })).ok).toBe(false)
  vi.setSystemTime(Date.parse('2026-12-26T02:15:00Z'))
  expect((await check()).evidence).toContain('未连接')
  expect(connect).not.toHaveBeenCalled()
  vi.setSystemTime(open)
  expect(await check()).toMatchObject({ ok: true, evidence: expect.stringContaining('5 / 5') })
  expect(close).toHaveBeenCalledOnce()
})
