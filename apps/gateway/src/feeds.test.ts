import { HkLive, hkPilotListings, KrakenTicker } from '@marketverse/market-engine/server'
import { quotes } from '@marketverse/market-engine'
import { describe, expect, it, vi } from 'vitest'
import { config, gatewayOptions, Feeds } from './feeds'

// Exercise server-only configuration with a synthetic lookup. Never open .env
// or read user settings to decide whether tests are allowed to contact a vendor.
describe('行情批量授权开关', () => {
  const options = (values: Record<string, string>) => gatewayOptions((key) => values[key] ?? '')
  it('端到端与安装测试不继承本机授权、私人路径与可选数据源', () => {
    vi.stubEnv('MARKETVERSE_TEST', '1')
    vi.stubEnv('WORLD_QUOTES_FILE', 'fixture')
    vi.stubEnv('EODHD_API_TOKEN', 'synthetic')
    vi.stubEnv('MARKETVERSE_HK_EODHD', 'true')
    try {
      expect(config()).toEqual(options({}))
    } finally {
      vi.unstubAllEnvs()
    }
  })
  it('精选港股备选源要求独立开关，与整所日终、公司数据和目录分开', () => {
    const other = {
      EODHD_API_TOKEN: 'synthetic',
      MARKETVERSE_HK_EOD_BULK: 'true',
      EODHD_FULL_MARKET: 'true',
    }
    for (const selected of ['', '1', 'TRUE', 'false'])
      expect(options({ ...other, MARKETVERSE_HK_EODHD: selected }).hkVendor).toBe('tushare')
    expect(options({ MARKETVERSE_HK_EODHD: 'true' })).toMatchObject({
      hkVendor: 'eodhd',
      hkEodBulk: false,
      full: false,
      corporateEod: false,
      tushareHKWorld: false,
      hkex: false,
    })
  })
  it('北交所总股本要求令牌、内地市场和日指标三个授权条件', () => {
    const args = { TUSHARE_CN_WORLD: 'true', TUSHARE_BJ_SHARES: 'true', TUSHARE_TOKEN: 'fixture' }
    expect(options(args).tushareBJShares).toBe(true)
    for (const key of Object.keys(args))
      expect(options({ ...args, [key]: '' }).tushareBJShares).toBe(false)
    expect(options({ ...args, TUSHARE_BJ_SHARES: 'TRUE' }).tushareBJShares).toBe(false)
  })
  it('keeps market scans off even if credentials and single-symbol access are present', () => {
    const configured = {
      EODHD_API_TOKEN: 'synthetic',
      EODHD_FULL_MARKET: 'true',
      ALPACA_API_KEY: 'fixture',
      ALPACA_API_SECRET: 'fixture',
    }
    for (const values of [
      {},
      configured,
      {
        ...configured,
        MARKETVERSE_HK_EOD_BULK: '1',
        MARKETVERSE_US_EOD_BULK: 'TRUE',
        MARKETVERSE_ALPACA_SCAN: 'yes',
        VITE_MARKETVERSE_ALPACA_SCAN: 'true',
      },
    ])
      expect(options(values)).toMatchObject({ eodBulk: false, hkEodBulk: false, alpacaScan: false })
  })
  it('does not activate additional vendors or markets when one flag is enabled', () => {
    for (const [key, selected] of [
      ['MARKETVERSE_HK_EOD_BULK', 'hkEodBulk'],
      ['MARKETVERSE_US_EOD_BULK', 'eodBulk'],
      ['MARKETVERSE_ALPACA_SCAN', 'alpacaScan'],
    ]) {
      expect(options({ [key]: 'true' })).toMatchObject({
        eodBulk: false,
        hkEodBulk: false,
        alpacaScan: false,
        [selected]: true,
        full: false,
        eastmoney: false,
        tencent: false,
        hkex: false,
        tushareHKWorld: false,
      })
    }
  })
})
it('默认关闭会话统计；同一成交重复取快照时保持原序号，公开接口不暴露内部指纹', async () => {
  const q = quotes.find((q) => q.market === 'CRYPTO')!
  for (const enabled of [false, true]) {
    const opts = gatewayOptions((k) =>
      k === 'MARKETVERSE_FEED_DIAGNOSTICS' && enabled ? 'true' : '',
    )
    const crypto = new KrakenTicker(() => {
      throw Error('禁止联网')
    })
    const t = Date.now()
    vi.spyOn(crypto, 'read').mockResolvedValue([
      { id: q.id, price: 25, source: 'Kraken', mode: 'live', timestamp: new Date(t).toISOString() },
    ])
    const feeds = new Feeds(opts, undefined, crypto)
    crypto.observer?.({ kind: 'request', id: q.id, receivedAtMs: t })
    crypto.observer?.({
      kind: 'ticker',
      id: q.id,
      receivedAtMs: t,
      time: t,
      price: 25,
      latest: true,
    })
    const first = await feeds.snapshot('CRYPTO')
    if (enabled) {
      expect(first).toMatchObject({
        diagnostics: {
          summary: { active: 1, tickers: 1, trades: 0 },
          updates: [{ id: q.id, price: 25, seq: 1 }],
        },
      })
      expect(await feeds.snapshot('CRYPTO')).toEqual(first)
    } else {
      expect(crypto.observer).toBeUndefined()
      expect(first).not.toHaveProperty('diagnostics')
    }
    feeds.close()
  }
})
it('港股试点开关独立，默认、旧开关、凭证和未核准协议不能自行开通', async () => {
  const request = vi.fn<typeof fetch>()
  const options = (settings: Record<string, string>) => gatewayOptions((k) => settings[k] ?? '')
  const key = { HK_LIVE_API_KEY: 'SENSITIVE-LOCAL-VALUE' }
  const on = { MARKETVERSE_HK_LIVE: 'true' }
  const old = { MARKETVERSE_HK_EODHD: 'true' }
  for (const vars of [{}, key, old, { ...key, HKEX_AUTHORIZED: 'true' }]) {
    const feed = new Feeds(options(vars), request)
    expect(feed.hkVendor).toBe('MARKETVERSE_HK_EODHD' in vars ? 'eodhd' : 'tushare')
    feed.close()
  }
  for (const [vars, code] of [
    [on, 'unconfigured'],
    [{ ...on, ...key }, 'unsupported'],
    [{ ...on, ...key, ...old }, 'unconfigured'],
  ] as const) {
    const feed = new Feeds(options(vars), request)
    expect(feed.hkVendor).toBe('live')
    await expect(async () => feed.snapshot('HK')).rejects.toMatchObject({ code })
    expect(() => feed.history('HK', '0700.HK', '1Y')).toThrow('unsupported')
    feed.close()
  }
  expect(request).not.toHaveBeenCalled()
})
it('获准试点复用连接，快照与失败响应的名单一致，切源后关闭旧连接', async () => {
  const request = vi.fn<typeof fetch>()
  const close = vi.fn()
  const connect = vi.fn(() => ({ subscribe: vi.fn(), unsubscribe: vi.fn(), close }))
  const opts = gatewayOptions((k) =>
    k === 'MARKETVERSE_HK_LIVE' ? 'true' : k === 'HK_LIVE_API_KEY' ? 'SENSITIVE-LOCAL-VALUE' : '',
  )
  const feed = new Feeds(
    opts,
    request,
    undefined,
    undefined,
    undefined,
    undefined,
    new HkLive(connect),
  )
  for (let i = 0; i < 2; i++)
    expect(await feed.snapshot('HK')).toMatchObject({
      hkVendor: 'live',
      stream: true,
      expected: 5,
      slots: hkPilotListings.map((q) => q.id),
      rows: [],
    })
  expect(connect).toHaveBeenCalledOnce()
  opts.hkLiveEnabled = false
  expect(() => feed.snapshot('HK')).toThrow('unconfigured')
  expect(close).toHaveBeenCalledOnce()
  expect(request).not.toHaveBeenCalled()
  feed.close()
})
it('撤销港元柜台唯一成交后网关返回有效的空快照，收件诊断也不再暴露已撤的价格', async () => {
  const request = vi.fn<typeof fetch>()
  const instant = Date.parse('2026-12-14T02:10:00Z')
  const identity = { symbol: '0700.HK', currency: 'HKD', market: 'HK', kind: 'stock' }
  let post!: (frame: unknown) => void
  const stream = new HkLive(
    (send) => {
      post = send
      return {
        subscribe() {
          send({ ...identity, type: 'subscribed', complete: true })
        },
        close: vi.fn(),
        unsubscribe: vi.fn(),
      }
    },
    () => instant,
  )
  const opts = {
    ...gatewayOptions((k) =>
      k === 'MARKETVERSE_HK_LIVE' ? 'true' : k === 'HK_LIVE_API_KEY' ? 'SENSITIVE-LOCAL-VALUE' : '',
    ),
    diagnostics: true,
  }
  const feed = new Feeds(opts, request, undefined, undefined, undefined, undefined, stream)
  try {
    const event = { ...identity, time: instant, tradeId: 'gateway' }
    await feed.snapshot('HK')
    post({ ...event, type: 'trade', price: 520, size: 30, unit: 'shares' })
    expect(await feed.snapshot('HK')).toMatchObject({
      rows: [{ price: 520 }],
      diagnostics: { updates: [{ price: 520 }] },
    })
    post({ ...event, type: 'cancel' })
    expect(await feed.snapshot('HK')).toMatchObject({
      hkVendor: 'live',
      stream: true,
      expected: 5,
      rows: [],
      diagnostics: { updates: [] },
    })
    expect(request).not.toHaveBeenCalled()
  } finally {
    feed.close()
  }
})
