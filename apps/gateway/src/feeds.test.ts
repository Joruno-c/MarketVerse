import { KrakenTicker } from '@marketverse/market-engine/server'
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
